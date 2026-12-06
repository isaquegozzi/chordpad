import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Columns2,
  Expand,
  Keyboard,
  ListMusic,
  Pause,
  Play,
  Shrink,
  SunMoon,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { SheetRenderer } from '@/components/SheetRenderer';
import { metronome, parseBeatsPerBar } from '@/core/audio';
import {
  applyCapo,
  detectKey,
  getSemitoneDistance,
  parseKey,
  parseSong,
  transposeDocument,
  transposeKey,
} from '@/core/music';
import type { PedalMode, StageTheme } from '@/core/storage';
import { getTranslations } from '@/i18n/translations';
import { useChordPadStore } from '@/store/useChordPadStore';

interface WakeLockSentinelLike {
  release: () => Promise<void>;
}

export function StageMode() {
  const {
    stage,
    songs,
    settings,
    setStageIndex,
    closeStage,
    updateSettings,
  } = useChordPadStore();

  const t = getTranslations(settings.locale);

  const containerRef = useRef<HTMLDivElement | null>(null);
  const scrollAreaRef = useRef<HTMLDivElement | null>(null);
  const wakeLockRef = useRef<WakeLockSentinelLike | null>(null);

  const [hudVisible, setHudVisible] = useState(true);
  const [autoScroll, setAutoScroll] = useState(false);
  const [scrollSpeed, setScrollSpeed] = useState(32); // px/sec
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [wakeLockActive, setWakeLockActive] = useState(false);
  const [metronomeOn, setMetronomeOn] = useState(false);
  const [metronomeMuted, setMetronomeMuted] = useState(true); // Visual-only default for stage safety
  const [activeBeat, setActiveBeat] = useState(-1);
  const [showTracksDrawer, setShowTracksDrawer] = useState(false);
  const [showShortcuts, setShowShortcuts] = useState(false);

  const currentSongId = stage.songIds[stage.currentIndex];
  const currentSong = useMemo(() => {
    if (!currentSongId) return null;
    return (
      songs.find((s) => s.id === currentSongId) ??
      stage.ephemeralSongs?.find((s) => s.id === currentSongId) ??
      null
    );
  }, [currentSongId, songs, stage.ephemeralSongs]);

  const currentOverride = stage.overrides?.[stage.currentIndex];

  const { renderedDoc, soundingKey, playedKey, effectiveCapo } = useMemo(() => {
    if (!currentSong) {
      return { renderedDoc: null, soundingKey: null, playedKey: null, effectiveCapo: 0 };
    }
    const baseDoc = parseSong(currentSong.content);
    const sourceKey = detectKey(baseDoc);
    const overrideKey = currentOverride?.keyOverride
      ? parseKey(currentOverride.keyOverride)
      : null;

    const semitones =
      sourceKey && overrideKey ? getSemitoneDistance(sourceKey, overrideKey) : 0;

    const effectiveKey =
      overrideKey ??
      (sourceKey ? transposeKey(sourceKey, semitones, settings.enharmonicPreference) : null);

    const capo = currentOverride?.capoOverride ?? currentSong.capo ?? 0;

    const effectivePreference = overrideKey ? 'auto' : settings.enharmonicPreference;
    const needsTranspose =
      semitones !== 0 || (overrideKey !== null && overrideKey.display !== sourceKey?.display);
    const transposed = needsTranspose
      ? transposeDocument(baseDoc, semitones, {
          targetKey: effectiveKey,
          preference: effectivePreference,
        })
      : baseDoc;

    const finalDoc =
      capo > 0 ? applyCapo(transposed, capo, effectivePreference) : transposed;

    const played =
      effectiveKey && capo > 0
        ? transposeKey(effectiveKey, -capo, effectivePreference)
        : effectiveKey;

    return {
      renderedDoc: finalDoc,
      soundingKey: effectiveKey,
      playedKey: played,
      effectiveCapo: capo,
    };
  }, [currentSong, currentOverride, settings.enharmonicPreference]);

  // Reset scroll to top when switching song in setlist
  useEffect(() => {
    if (scrollAreaRef.current) {
      scrollAreaRef.current.scrollTop = 0;
    }
    setAutoScroll(false);
  }, [stage.currentIndex, currentSongId]);

  // Screen Wake Lock API so phone/tablet stays awake on stage
  useEffect(() => {
    if (!stage.active) return;

    let cancelled = false;
    const acquireWakeLock = async () => {
      try {
        const nav = navigator as Navigator & {
          wakeLock?: { request: (type: 'screen') => Promise<WakeLockSentinelLike> };
        };
        if (nav.wakeLock && !cancelled) {
          wakeLockRef.current = await nav.wakeLock.request('screen');
          if (!cancelled) setWakeLockActive(true);
        }
      } catch {
        setWakeLockActive(false);
      }
    };

    void acquireWakeLock();
    const onVisibility = () => {
      if (document.visibilityState === 'visible') {
        void acquireWakeLock();
      }
    };
    document.addEventListener('visibilitychange', onVisibility);

    return () => {
      cancelled = true;
      document.removeEventListener('visibilitychange', onVisibility);
      void wakeLockRef.current?.release().catch(() => {});
      wakeLockRef.current = null;
      setWakeLockActive(false);
    };
  }, [stage.active]);

  // Track Fullscreen API state
  useEffect(() => {
    const onFsChange = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  // Auto-hide HUD after 4s when scrolling is running
  useEffect(() => {
    if (!stage.active || !autoScroll || showTracksDrawer || showShortcuts) return;
    const timer = setTimeout(() => setHudVisible(false), 3800);
    return () => clearTimeout(timer);
  }, [stage.active, autoScroll, hudVisible, showTracksDrawer, showShortcuts]);

  // Smooth rAF auto-scroll with sub-pixel fractional accumulator
  useEffect(() => {
    if (!stage.active || !autoScroll) return;

    let rafId = 0;
    let lastTime = performance.now();
    let carry = 0;

    const tick = (now: number) => {
      const dt = Math.min(0.1, (now - lastTime) / 1000);
      lastTime = now;

      const el = scrollAreaRef.current;
      if (el) {
        carry += scrollSpeed * dt;
        const step = Math.floor(carry);
        if (step >= 1) {
          el.scrollTop += step;
          carry -= step;
        }
        if (el.scrollTop + el.clientHeight >= el.scrollHeight - 2) {
          setAutoScroll(false);
          return;
        }
      }
      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [stage.active, autoScroll, scrollSpeed]);

  const stageBpm = currentSong?.tempo ?? renderedDoc?.metadata.tempo ?? 90;
  const stageBeatsPerBar = parseBeatsPerBar(
    currentSong?.timeSignature ?? renderedDoc?.metadata.timeSignature,
  );

  // Lifecycle effect: subscribe while Stage Mode is active and stop cleanly only on exit/unmount
  useEffect(() => {
    if (!stage.active) return;

    const unsub = metronome.subscribe((beat) => setActiveBeat(beat));
    return () => {
      unsub();
      metronome.stop();
      setMetronomeOn(false);
      setActiveBeat(-1);
    };
  }, [stage.active]);

  // Live in-place metronome updates without stopping a running metronome
  useEffect(() => {
    if (!stage.active) return;
    metronome.setBpm(stageBpm);
  }, [stage.active, stageBpm]);

  useEffect(() => {
    if (!stage.active) return;
    metronome.setBeatsPerBar(stageBeatsPerBar);
  }, [stage.active, stageBeatsPerBar]);

  useEffect(() => {
    if (!stage.active) return;
    metronome.setMuted(metronomeMuted);
  }, [stage.active, metronomeMuted]);

  const toggleMetronome = useCallback(() => {
    metronome.setBpm(stageBpm);
    metronome.setBeatsPerBar(stageBeatsPerBar);
    metronome.setMuted(metronomeMuted);
    const running = metronome.toggle();
    setMetronomeOn(running);
    if (!running) setActiveBeat(-1);
  }, [stageBpm, stageBeatsPerBar, metronomeMuted]);

  const toggleFullscreen = useCallback(async () => {
    try {
      if (!document.fullscreenElement && containerRef.current) {
        await containerRef.current.requestFullscreen();
      } else if (document.fullscreenElement) {
        await document.exitFullscreen();
      }
    } catch {
      // Ignore fullscreen denial in non-gesture contexts
    }
  }, []);

  const stepPage = useCallback((direction: 1 | -1) => {
    const el = scrollAreaRef.current;
    if (!el) return;
    const delta = Math.max(160, Math.round(el.clientHeight * 0.72));
    el.scrollBy({ top: direction * delta, behavior: 'smooth' });
  }, []);

  const hasMultiple = stage.songIds.length > 1;
  const goPrev = useCallback(() => {
    if (stage.currentIndex > 0) setStageIndex(stage.currentIndex - 1);
  }, [stage.currentIndex, setStageIndex]);

  const goNext = useCallback(() => {
    if (stage.currentIndex < stage.songIds.length - 1) setStageIndex(stage.currentIndex + 1);
  }, [stage.currentIndex, stage.songIds.length, setStageIndex]);

  // Keyboard & Bluetooth Page-Turner Pedal handler
  useEffect(() => {
    if (!stage.active) return;

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLSelectElement) return;

      const pedalMode: PedalMode = settings.pedalMode;

      switch (e.key) {
        case 'Escape':
          e.preventDefault();
          if (document.fullscreenElement) {
            void document.exitFullscreen().catch(() => {});
          }
          closeStage();
          break;
        case ' ':
          e.preventDefault();
          setAutoScroll((v) => !v);
          break;
        case 'PageDown':
        case 'ArrowDown':
          e.preventDefault();
          if (pedalMode === 'song') goNext();
          else if (pedalMode === 'autoscroll') setAutoScroll((v) => !v);
          else stepPage(1);
          break;
        case 'PageUp':
        case 'ArrowUp':
          e.preventDefault();
          if (pedalMode === 'song') goPrev();
          else if (pedalMode === 'autoscroll') setAutoScroll((v) => !v);
          else stepPage(-1);
          break;
        case 'ArrowRight':
        case 'n':
        case 'N':
          if (hasMultiple) {
            e.preventDefault();
            goNext();
          }
          break;
        case 'ArrowLeft':
        case 'p':
        case 'P':
          if (hasMultiple) {
            e.preventDefault();
            goPrev();
          }
          break;
        case '+':
        case '=':
          e.preventDefault();
          void updateSettings({ stageFontSize: Math.min(40, settings.stageFontSize + 2) });
          break;
        case '-':
          e.preventDefault();
          void updateSettings({ stageFontSize: Math.max(14, settings.stageFontSize - 2) });
          break;
        case 'm':
        case 'M':
          e.preventDefault();
          toggleMetronome();
          break;
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    stage.active,
    settings.pedalMode,
    settings.stageFontSize,
    hasMultiple,
    goNext,
    goPrev,
    stepPage,
    closeStage,
    updateSettings,
    toggleMetronome,
  ]);

  if (!stage.active || !currentSong || !renderedDoc) return null;

  const cycleStageTheme = () => {
    const order: StageTheme[] = ['oled', 'sepia', 'daylight'];
    const idx = order.indexOf(settings.stageTheme);
    const next = order[(idx + 1) % order.length]!;
    void updateSettings({ stageTheme: next });
  };

  return (
    <div
      ref={containerRef}
      data-testid="stage-mode-overlay"
      onMouseMove={() => setHudVisible(true)}
      onTouchStart={() => setHudVisible(true)}
      className={[
        'no-print fixed inset-0 z-50 flex flex-col transition-colors',
        `stage-theme-${settings.stageTheme}`,
      ].join(' ')}
      style={{
        backgroundColor: 'var(--stage-bg)',
        color: 'var(--stage-text)',
      }}
    >
      {/* Top Stage HUD */}
      <header
        className={[
          'flex flex-wrap items-center justify-between gap-2 border-b px-4 py-2.5 transition-opacity duration-300',
          hudVisible ? 'opacity-100' : 'opacity-15 hover:opacity-100',
        ].join(' ')}
        style={{
          backgroundColor: 'var(--stage-surface)',
          borderColor: 'var(--stage-border)',
        }}
      >
        <div className="flex min-w-0 items-center gap-3">
          {hasMultiple && (
            <button
              type="button"
              onClick={() => setShowTracksDrawer((v) => !v)}
              className="inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-semibold"
              style={{ borderColor: 'var(--stage-border)' }}
            >
              <ListMusic className="h-3.5 w-3.5" />
              <span className="font-mono">
                {stage.currentIndex + 1}/{stage.songIds.length}
              </span>
            </button>
          )}
          <div className="min-w-0">
            <h1 data-testid="stage-song-title" className="truncate text-base font-bold">
              {currentSong.title}
            </h1>
            <div
              className="flex flex-wrap items-center gap-2 text-xs"
              style={{ color: 'var(--stage-muted)' }}
            >
              {soundingKey && (
                <span>
                  {t.keyLabel}:{' '}
                  <strong className="font-mono" style={{ color: 'var(--stage-chord)' }}>
                    {soundingKey.display}
                  </strong>
                </span>
              )}
              {effectiveCapo > 0 && playedKey && (
                <span>
                  • {t.capoLabel} {effectiveCapo} ({playedKey.display})
                </span>
              )}
              {currentSong.tempo && <span>• {currentSong.tempo} BPM</span>}
              {wakeLockActive && (
                <span className="rounded-full bg-emerald-500/15 px-1.5 py-0.5 text-[10px] font-medium text-emerald-400">
                  {t.wakeLockActive}
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Visual Metronome Beat Indicator + Controls */}
        <div className="flex flex-wrap items-center gap-1.5">
          {metronomeOn && (
            <div
              data-testid="stage-metronome-dots"
              className="mr-1 flex items-center gap-1"
              aria-label="Metronome beat"
            >
              {Array.from({ length: stageBeatsPerBar }, (_, b) => (
                <span
                  key={b}
                  data-testid="stage-metronome-dot"
                  className={[
                    'h-2.5 w-2.5 rounded-full transition-transform',
                    activeBeat === b
                      ? b === 0
                        ? 'scale-125 bg-amber-400'
                        : 'scale-110 bg-sky-400'
                      : 'bg-zinc-600/50',
                  ].join(' ')}
                />
              ))}
            </div>
          )}

          <button
            type="button"
            data-testid="stage-metronome-toggle"
            onClick={toggleMetronome}
            className={[
              'inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-medium',
              metronomeOn ? 'border-amber-400 text-amber-400' : '',
            ].join(' ')}
            style={metronomeOn ? undefined : { borderColor: 'var(--stage-border)' }}
          >
            {metronomeMuted ? <VolumeX className="h-3.5 w-3.5" /> : <Volume2 className="h-3.5 w-3.5" />}
            <span>{stageBpm}</span>
          </button>

          <button
            type="button"
            data-testid="stage-metronome-mute"
            onClick={() => {
              const next = !metronomeMuted;
              setMetronomeMuted(next);
              metronome.setMuted(next);
            }}
            title={metronomeMuted ? t.visualOnly : t.soundOn}
            className="rounded-lg border px-2 py-1.5 text-[11px]"
            style={{ borderColor: 'var(--stage-border)' }}
          >
            {metronomeMuted ? t.visualOnly : t.soundOn}
          </button>

          <button
            type="button"
            onClick={() =>
              void updateSettings({ stageFontSize: Math.max(14, settings.stageFontSize - 2) })
            }
            data-testid="stage-font-dec"
            className="rounded-lg border px-2 py-1.5 font-mono text-xs font-semibold"
            style={{ borderColor: 'var(--stage-border)' }}
          >
            A-
          </button>
          <button
            type="button"
            onClick={() =>
              void updateSettings({ stageFontSize: Math.min(40, settings.stageFontSize + 2) })
            }
            data-testid="stage-font-inc"
            className="rounded-lg border px-2 py-1.5 font-mono text-xs font-semibold"
            style={{ borderColor: 'var(--stage-border)' }}
          >
            A+
          </button>

          <button
            type="button"
            onClick={() =>
              void updateSettings({ stageColumns: settings.stageColumns === 1 ? 2 : 1 })
            }
            title={t.columns}
            className="inline-flex items-center gap-1 rounded-lg border px-2 py-1.5 text-xs"
            style={{ borderColor: 'var(--stage-border)' }}
          >
            <Columns2 className="h-3.5 w-3.5" />
            {settings.stageColumns}
          </button>

          <button
            type="button"
            onClick={cycleStageTheme}
            title="OLED / Sepia / Daylight"
            className="rounded-lg border p-1.5"
            style={{ borderColor: 'var(--stage-border)' }}
          >
            <SunMoon className="h-4 w-4" />
          </button>

          <button
            type="button"
            onClick={() => setShowShortcuts((v) => !v)}
            title={t.pedalShortcuts}
            className="rounded-lg border p-1.5"
            style={{ borderColor: 'var(--stage-border)' }}
          >
            <Keyboard className="h-4 w-4" />
          </button>

          <button
            type="button"
            onClick={() => void toggleFullscreen()}
            title="Fullscreen"
            className="hidden rounded-lg border p-1.5 sm:inline-flex"
            style={{ borderColor: 'var(--stage-border)' }}
          >
            {isFullscreen ? <Shrink className="h-4 w-4" /> : <Expand className="h-4 w-4" />}
          </button>

          <button
            type="button"
            data-testid="exit-stage-btn"
            onClick={() => {
              if (document.fullscreenElement) {
                void document.exitFullscreen().catch(() => {});
              }
              closeStage();
            }}
            className="inline-flex items-center gap-1 rounded-lg bg-red-500/15 px-2.5 py-1.5 text-xs font-semibold text-red-400 hover:bg-red-500/25"
          >
            <X className="h-4 w-4" />
            <span className="hidden sm:inline">{t.exitStage}</span>
          </button>
        </div>
      </header>

      {/* Optional Pedal / Shortcuts panel */}
      {showShortcuts && (
        <div
          className="border-b px-5 py-3 text-xs"
          style={{
            backgroundColor: 'var(--stage-surface)',
            borderColor: 'var(--stage-border)',
          }}
        >
          <div className="mx-auto flex max-w-4xl flex-wrap items-center justify-between gap-4">
            <div className="flex flex-wrap items-center gap-2">
              <label htmlFor="stage-pedal-mode" className="font-semibold">
                {t.pedalModeLabel}:
              </label>
              <select
                id="stage-pedal-mode"
                value={settings.pedalMode}
                onChange={(e) =>
                  void updateSettings({ pedalMode: e.target.value as PedalMode })
                }
                className="rounded-md border px-2 py-1 text-xs"
                style={{
                  backgroundColor: 'var(--stage-bg)',
                  borderColor: 'var(--stage-border)',
                  color: 'var(--stage-text)',
                }}
              >
                <option value="scroll">{t.pedalModeScroll}</option>
                <option value="song">{t.pedalModeSong}</option>
                <option value="autoscroll">{t.pedalModeAutoScroll}</option>
              </select>
            </div>
            <div className="flex flex-wrap gap-3 font-mono text-[11px]" style={{ color: 'var(--stage-muted)' }}>
              <span>Space: Auto-Scroll</span>
              <span>PgUp/PgDn: Pedal</span>
              <span>←/→: Setlist</span>
              <span>+/-: Font</span>
              <span>M: Metronome</span>
              <span>Esc: Exit</span>
            </div>
          </div>
        </div>
      )}

      {/* Main Content + Optional Setlist Drawer */}
      <div className="relative flex min-h-0 flex-1">
        {showTracksDrawer && hasMultiple && (
          <aside
            className="w-64 shrink-0 overflow-y-auto border-r p-3"
            style={{
              backgroundColor: 'var(--stage-surface)',
              borderColor: 'var(--stage-border)',
            }}
          >
            <p className="mb-2 text-xs font-bold uppercase tracking-wider" style={{ color: 'var(--stage-muted)' }}>
              {t.setlists}
            </p>
            <ol className="space-y-1">
              {stage.songIds.map((id, idx) => {
                const s = songs.find((x) => x.id === id);
                if (!s) return null;
                const ov = stage.overrides?.[idx];
                const active = idx === stage.currentIndex;
                return (
                  <li key={`${id}-${idx}`}>
                    <button
                      type="button"
                      onClick={() => {
                        setStageIndex(idx);
                        setShowTracksDrawer(false);
                      }}
                      className={[
                        'flex w-full items-center justify-between rounded-lg px-2.5 py-2 text-left text-xs',
                        active ? 'bg-amber-500/20 font-bold text-amber-300' : 'hover:bg-white/5',
                      ].join(' ')}
                    >
                      <span className="truncate">
                        {idx + 1}. {s.title}
                      </span>
                      <span className="ml-2 shrink-0 font-mono text-[11px] opacity-80">
                        {ov?.keyOverride ?? s.key ?? ''}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ol>
          </aside>
        )}

        <main
          ref={scrollAreaRef}
          className="min-h-0 flex-1 overflow-y-auto px-6 py-8 sm:px-12"
        >
          <div className="mx-auto max-w-5xl pb-32">
            {currentOverride?.notes && (
              <div
                className="mb-6 rounded-xl border px-4 py-2.5 text-sm font-medium"
                style={{
                  backgroundColor: 'var(--stage-surface)',
                  borderColor: 'var(--stage-section-border)',
                }}
              >
                {currentOverride.notes}
              </div>
            )}

            <SheetRenderer
              doc={renderedDoc}
              showChords={settings.showChords}
              columns={settings.stageColumns}
              fontSizePx={settings.stageFontSize}
              interactiveChords={false}
              stageMode
              t={t}
            />
          </div>
        </main>
      </div>

      {/* Bottom Floating Control Bar (Auto-Scroll + Setlist Prev/Next) */}
      <footer
        className={[
          'flex flex-wrap items-center justify-between gap-3 border-t px-4 py-2.5 transition-opacity duration-300',
          hudVisible ? 'opacity-100' : 'opacity-15 hover:opacity-100',
        ].join(' ')}
        style={{
          backgroundColor: 'var(--stage-surface)',
          borderColor: 'var(--stage-border)',
        }}
      >
        {/* Auto-scroll controls */}
        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            data-testid="stage-autoscroll-toggle"
            onClick={() => setAutoScroll((v) => !v)}
            className="inline-flex items-center gap-1.5 rounded-lg bg-amber-500 px-3 py-1.5 text-xs font-bold text-zinc-950 hover:bg-amber-400"
          >
            {autoScroll ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
            {t.autoScroll}: {autoScroll ? t.pause : t.play}
          </button>

          <label className="flex items-center gap-2 text-xs">
            <span style={{ color: 'var(--stage-muted)' }}>{t.speed}</span>
            <input
              type="range"
              min={10}
              max={150}
              step={2}
              value={scrollSpeed}
              onChange={(e) => setScrollSpeed(Number(e.target.value))}
              className="w-28 sm:w-36"
            />
            <span className="w-14 font-mono text-[11px]">{scrollSpeed} px/s</span>
          </label>
        </div>

        {/* Setlist Prev/Next */}
        {hasMultiple && (
          <div className="flex items-center gap-2">
            <button
              type="button"
              data-testid="stage-prev-song"
              disabled={stage.currentIndex === 0}
              onClick={goPrev}
              className="inline-flex items-center gap-1 rounded-lg border px-3 py-1.5 text-xs font-semibold disabled:opacity-40"
              style={{ borderColor: 'var(--stage-border)' }}
            >
              <ChevronLeft className="h-4 w-4" />
              {t.prevSong}
            </button>
            <button
              type="button"
              data-testid="stage-next-song"
              disabled={stage.currentIndex >= stage.songIds.length - 1}
              onClick={goNext}
              className="inline-flex items-center gap-1 rounded-lg border px-3 py-1.5 text-xs font-semibold disabled:opacity-40"
              style={{ borderColor: 'var(--stage-border)' }}
            >
              {t.nextSong}
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        )}
      </footer>
    </div>
  );
}
