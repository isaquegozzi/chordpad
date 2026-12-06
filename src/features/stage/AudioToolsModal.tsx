import { useEffect, useRef, useState } from 'react';
import { Minus, Pause, Play, Plus, Volume2, VolumeX } from 'lucide-react';
import { ModalDialog } from '@/components/ModalDialog';
import { GUITAR_TUNING_NOTES, metronome, parseBeatsPerBar, playReferencePitch } from '@/core/audio';
import { getTranslations } from '@/i18n/translations';
import { useChordPadStore } from '@/store/useChordPadStore';

const TIME_SIGNATURES = [
  { label: '2/4', beats: 2 },
  { label: '3/4', beats: 3 },
  { label: '4/4', beats: 4 },
  { label: '6/8', beats: 6 },
];

export function AudioToolsModal() {
  const {
    audioToolOpen,
    setAudioToolOpen,
    songs,
    activeSongId,
    settings,
    updateActiveSong,
  } = useChordPadStore();

  const t = getTranslations(settings.locale);
  const activeSong = songs.find((s) => s.id === activeSongId);

  const [bpm, setBpm] = useState(activeSong?.tempo ?? 90);
  const [beatsPerBar, setBeatsPerBar] = useState(() =>
    parseBeatsPerBar(activeSong?.timeSignature),
  );
  const [running, setRunning] = useState(false);
  const [muted, setMuted] = useState(false);
  const [currentBeat, setCurrentBeat] = useState(-1);
  const tapTimesRef = useRef<number[]>([]);

  // Lifecycle effect: subscribe while modal is open and stop metronome only on close/unmount
  useEffect(() => {
    if (!audioToolOpen) {
      metronome.stop();
      setRunning(false);
      setCurrentBeat(-1);
      return;
    }

    const unsub = metronome.subscribe((beat) => setCurrentBeat(beat));
    return () => {
      unsub();
      metronome.stop();
      setRunning(false);
      setCurrentBeat(-1);
    };
  }, [audioToolOpen]);

  // Sync song tempo and time signature into local state without stopping a running metronome
  useEffect(() => {
    if (!audioToolOpen) return;
    setBpm(activeSong?.tempo ?? 90);
    setBeatsPerBar(parseBeatsPerBar(activeSong?.timeSignature));
  }, [audioToolOpen, activeSong?.id, activeSong?.tempo, activeSong?.timeSignature]);

  // Live in-place parameter updates to the running metronome engine
  useEffect(() => {
    if (!audioToolOpen) return;
    metronome.setBpm(bpm);
  }, [audioToolOpen, bpm]);

  useEffect(() => {
    if (!audioToolOpen) return;
    metronome.setBeatsPerBar(beatsPerBar);
  }, [audioToolOpen, beatsPerBar]);

  useEffect(() => {
    if (!audioToolOpen) return;
    metronome.setMuted(muted);
  }, [audioToolOpen, muted]);

  const applyBpm = (next: number) => {
    const clamped = Math.max(40, Math.min(240, Math.round(next)));
    setBpm(clamped);
    metronome.setBpm(clamped);
    if (activeSong) {
      void updateActiveSong({ tempo: clamped });
    }
  };

  const handleTapTempo = () => {
    const now = performance.now();
    const recent = tapTimesRef.current.filter((ts) => now - ts < 2500);
    recent.push(now);
    tapTimesRef.current = recent.slice(-6);

    if (recent.length >= 2) {
      let sum = 0;
      for (let i = 1; i < recent.length; i += 1) {
        sum += recent[i]! - recent[i - 1]!;
      }
      const avgMs = sum / (recent.length - 1);
      if (avgMs > 0) {
        applyBpm(60000 / avgMs);
      }
    }
  };

  return (
    <ModalDialog
      open={audioToolOpen}
      onClose={() => setAudioToolOpen(false)}
      title={`${t.metronome} & ${t.tuner}`}
      closeLabel={t.close}
      maxWidthClass="w-[min(94vw,32rem)]"
    >
      <div className="space-y-6">
        {/* Metronome section */}
        <section className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-xs font-bold uppercase tracking-wider text-[var(--cp-muted)]">
              {t.metronome}
            </h2>
            <button
              type="button"
              data-testid="audio-metronome-mute"
              onClick={() => {
                const next = !muted;
                setMuted(next);
                metronome.setMuted(next);
              }}
              className="inline-flex items-center gap-1 rounded-md border border-[var(--cp-border)] px-2 py-1 text-xs"
            >
              {muted ? <VolumeX className="h-3.5 w-3.5" /> : <Volume2 className="h-3.5 w-3.5" />}
              {muted ? t.visualOnly : t.soundOn}
            </button>
          </div>

          {/* Beat visual dots */}
          <div data-testid="audio-metronome-dots" className="flex items-center justify-center gap-3 py-2">
            {Array.from({ length: beatsPerBar }, (_, idx) => {
              const active = running && currentBeat === idx;
              return (
                <div
                  key={idx}
                  data-testid="audio-metronome-dot"
                  className={[
                    'h-4 w-4 rounded-full transition-all duration-75',
                    active
                      ? idx === 0
                        ? 'scale-125 bg-amber-400 shadow-[0_0_14px_rgba(251,191,36,0.8)]'
                        : 'scale-115 bg-sky-400 shadow-[0_0_10px_rgba(56,189,248,0.7)]'
                      : 'bg-[var(--cp-surface-2)] border border-[var(--cp-border)]',
                  ].join(' ')}
                />
              );
            })}
          </div>

          {/* BPM Display & Controls */}
          <div className="flex items-center justify-center gap-4">
            <button
              type="button"
              onClick={() => applyBpm(bpm - 1)}
              aria-label="Decrease BPM"
              className="rounded-xl border border-[var(--cp-border)] p-2.5 hover:bg-[var(--cp-surface-2)]"
            >
              <Minus className="h-4 w-4" />
            </button>
            <div className="text-center">
              <div className="font-mono text-4xl font-extrabold tracking-tight">{bpm}</div>
              <div className="text-[11px] uppercase tracking-widest text-[var(--cp-muted)]">
                BPM
              </div>
            </div>
            <button
              type="button"
              onClick={() => applyBpm(bpm + 1)}
              aria-label="Increase BPM"
              className="rounded-xl border border-[var(--cp-border)] p-2.5 hover:bg-[var(--cp-surface-2)]"
            >
              <Plus className="h-4 w-4" />
            </button>
          </div>

          <input
            type="range"
            min={40}
            max={240}
            value={bpm}
            onChange={(e) => applyBpm(Number(e.target.value))}
            aria-label="BPM slider"
            className="w-full"
          />

          {/* Time signatures & actions */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1">
              <span className="mr-1 text-xs text-[var(--cp-muted)]">{t.timeSignature}:</span>
              {TIME_SIGNATURES.map((ts) => (
                <button
                  key={ts.label}
                  type="button"
                  onClick={() => {
                    setBeatsPerBar(ts.beats);
                    metronome.setBeatsPerBar(ts.beats);
                    if (activeSong) {
                      void updateActiveSong({ timeSignature: ts.label });
                    }
                  }}
                  className={[
                    'rounded-md px-2 py-1 font-mono text-xs font-semibold',
                    beatsPerBar === ts.beats
                      ? 'bg-[var(--cp-accent)] text-zinc-950'
                      : 'bg-[var(--cp-surface-2)] text-[var(--cp-text)]',
                  ].join(' ')}
                >
                  {ts.label}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleTapTempo}
                className="rounded-lg border border-[var(--cp-border)] px-3 py-1.5 text-xs font-semibold hover:bg-[var(--cp-surface-2)]"
              >
                {t.tapTempo}
              </button>
              <button
                type="button"
                data-testid="audio-metronome-toggle"
                onClick={() => {
                  metronome.setBpm(bpm);
                  metronome.setBeatsPerBar(beatsPerBar);
                  metronome.setMuted(muted);
                  const next = metronome.toggle();
                  setRunning(next);
                  if (!next) setCurrentBeat(-1);
                }}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--cp-accent)] px-4 py-1.5 text-xs font-bold text-zinc-950"
              >
                {running ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
                {running ? t.pause : t.play}
              </button>
            </div>
          </div>
        </section>

        {/* Reference Tuner Section */}
        <section className="border-t border-[var(--cp-border)] pt-5 space-y-3">
          <h2 className="text-xs font-bold uppercase tracking-wider text-[var(--cp-muted)]">
            {t.tunerReference}
          </h2>
          <div className="grid grid-cols-4 gap-2 sm:grid-cols-7">
            {GUITAR_TUNING_NOTES.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => playReferencePitch(item.frequency)}
                className="flex flex-col items-center justify-center rounded-xl border border-[var(--cp-border)] bg-[var(--cp-bg)] py-2.5 hover:border-[var(--cp-accent)] hover:bg-[var(--cp-accent-soft)] transition-colors"
              >
                <span className="text-[10px] text-[var(--cp-muted)]">{item.label}</span>
                <span className="font-mono text-sm font-bold text-[var(--cp-chord)]">
                  {item.note}
                </span>
                <span className="font-mono text-[9px] text-[var(--cp-muted)]">
                  {Math.round(item.frequency)}Hz
                </span>
              </button>
            ))}
          </div>
        </section>
      </div>
    </ModalDialog>
  );
}
