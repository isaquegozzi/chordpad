import { useMemo, useRef, useState } from 'react';
import {
  Check,
  Columns2,
  Download,
  Eye,
  EyeOff,
  FileCode2,
  Maximize2,
  Minus,
  Music,
  Plus,
  Printer,
  RotateCcw,
  Share2,
  Sparkles,
  Wand2,
} from 'lucide-react';
import { SheetRenderer } from '@/components/SheetRenderer';
import {
  ALL_MAJOR_KEYS,
  ALL_MINOR_KEYS,
  applyCapo,
  convertPlainTextToChordPro,
  detectFormat,
  detectKey,
  getSemitoneDistance,
  mod12,
  parseKey,
  parseSong,
  suggestCapoPositions,
  transposeDocument,
  transposeKey,
  type EnharmonicPreference,
} from '@/core/music';
import { sanitizeFilename } from '@/core/storage';
import { getTranslations } from '@/i18n/translations';
import { useChordPadStore } from '@/store/useChordPadStore';

export function EditorWorkspace() {
  const {
    songs,
    activeSongId,
    settings,
    transposeOffset,
    transposeTargetKey,
    capoOverride,
    updateActiveSong,
    setTransposeOffset,
    setCapoOverride,
    commitTransposeToActiveSong,
    updateSettings,
    openStageForSong,
    openPrintSong,
    openShareModal,
    setAudioToolOpen,
    showToast,
  } = useChordPadStore();

  const t = getTranslations(settings.locale);
  const [mobileTab, setMobileTab] = useState<'edit' | 'preview'>('edit');
  const [keyMenuOpen, setKeyMenuOpen] = useState(false);
  const [capoMenuOpen, setCapoMenuOpen] = useState(false);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);

  const activeSong = songs.find((s) => s.id === activeSongId) ?? null;

  const parsedRaw = useMemo(
    () => (activeSong ? parseSong(activeSong.content) : null),
    [activeSong],
  );

  const isPlainTextSource = useMemo(
    () => (activeSong ? detectFormat(activeSong.content) === 'plaintext' : false),
    [activeSong],
  );

  const detectedSourceKey = useMemo(
    () => (parsedRaw ? detectKey(parsedRaw) : null),
    [parsedRaw],
  );

  const explicitTargetKey = useMemo(() => {
    if (!transposeTargetKey || !detectedSourceKey) return null;
    const parsed = parseKey(transposeTargetKey);
    if (!parsed) return null;
    const expectedPc = mod12(detectedSourceKey.root.pitchClass + transposeOffset);
    if (parsed.root.pitchClass !== expectedPc || parsed.mode !== detectedSourceKey.mode) {
      return null;
    }
    return parsed;
  }, [transposeTargetKey, detectedSourceKey, transposeOffset]);

  const effectivePreference: EnharmonicPreference = explicitTargetKey
    ? 'auto'
    : settings.enharmonicPreference;

  const soundingKey = useMemo(() => {
    if (!detectedSourceKey) return null;
    if (explicitTargetKey) return explicitTargetKey;
    return transposeKey(detectedSourceKey, transposeOffset, settings.enharmonicPreference);
  }, [detectedSourceKey, explicitTargetKey, transposeOffset, settings.enharmonicPreference]);

  const effectiveCapo = capoOverride ?? activeSong?.capo ?? 0;

  const capoSuggestions = useMemo(
    () => (soundingKey ? suggestCapoPositions(soundingKey, 7) : []),
    [soundingKey],
  );

  const renderedDoc = useMemo(() => {
    if (!parsedRaw) return null;
    const transposed = transposeDocument(parsedRaw, transposeOffset, {
      ...(explicitTargetKey ? { targetKey: explicitTargetKey } : {}),
      preference: effectivePreference,
    });
    return effectiveCapo > 0
      ? applyCapo(transposed, effectiveCapo, effectivePreference)
      : transposed;
  }, [parsedRaw, transposeOffset, explicitTargetKey, effectiveCapo, effectivePreference]);

  const playedKey = useMemo(() => {
    if (!soundingKey) return null;
    return effectiveCapo > 0
      ? transposeKey(soundingKey, -effectiveCapo, effectivePreference)
      : soundingKey;
  }, [soundingKey, effectiveCapo, effectivePreference]);

  const hasTransposeChange =
    transposeOffset !== 0 ||
    (explicitTargetKey !== null && explicitTargetKey.display !== detectedSourceKey?.display);

  if (!activeSong || !renderedDoc) {
    return (
      <div className="flex flex-1 items-center justify-center p-8 text-sm text-[var(--cp-muted)]">
        {t.noSongsMatch}
      </div>
    );
  }

  const insertSnippet = (before: string, after = '') => {
    const el = textareaRef.current;
    if (!el) return;
    const start = el.selectionStart;
    const end = el.selectionEnd;
    const selected = activeSong.content.slice(start, end);
    const next =
      activeSong.content.slice(0, start) +
      before +
      selected +
      after +
      activeSong.content.slice(end);
    void updateActiveSong({ content: next });
    requestAnimationFrame(() => {
      el.focus();
      const cursor = start + before.length + selected.length;
      el.setSelectionRange(cursor, cursor);
    });
  };

  const handleConvertPlainText = () => {
    const converted = convertPlainTextToChordPro(activeSong.content);
    void updateActiveSong({ content: converted });
    showToast(
      settings.locale === 'en'
        ? 'Converted plain text to ChordPro!'
        : 'Convertido para ChordPro com sucesso!',
    );
  };

  const handleDownloadCho = () => {
    const blob = new Blob([activeSong.content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${sanitizeFilename(activeSong.title)}.cho`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleDirectKeySelect = (targetKeyStr: string) => {
    if (!detectedSourceKey) return;
    const allKeys = [...ALL_MAJOR_KEYS, ...ALL_MINOR_KEYS];
    const target = allKeys.find((k) => k.display === targetKeyStr);
    if (!target) return;
    const offset = getSemitoneDistance(detectedSourceKey, target);
    const isSourceKey = offset === 0 && target.display === detectedSourceKey.display;
    setTransposeOffset(offset, isSourceKey ? null : target.display);
    setKeyMenuOpen(false);
  };

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      {/* Compact Musical Toolbar */}
      <div className="no-print flex flex-wrap items-center justify-between gap-2 border-b border-[var(--cp-border)] bg-[var(--cp-surface)] px-4 py-2.5">
        {/* Editable Title & Artist */}
        <div className="flex min-w-0 flex-1 flex-wrap items-center gap-2">
          <input
            type="text"
            value={activeSong.title}
            onChange={(e) => void updateActiveSong({ title: e.target.value })}
            placeholder={t.titlePlaceholder}
            aria-label={t.titlePlaceholder}
            className="min-w-[10rem] max-w-[18rem] rounded-md bg-transparent px-1.5 py-0.5 text-sm font-bold text-[var(--cp-text)] hover:bg-[var(--cp-surface-2)] focus:bg-[var(--cp-bg)] focus:outline-none focus:ring-1 focus:ring-[var(--cp-accent)]"
          />
          <input
            type="text"
            value={activeSong.artist}
            onChange={(e) => void updateActiveSong({ artist: e.target.value })}
            placeholder={t.artistPlaceholder}
            aria-label={t.artistPlaceholder}
            className="min-w-[8rem] max-w-[15rem] rounded-md bg-transparent px-1.5 py-0.5 text-xs text-[var(--cp-muted)] hover:bg-[var(--cp-surface-2)] focus:bg-[var(--cp-bg)] focus:text-[var(--cp-text)] focus:outline-none focus:ring-1 focus:ring-[var(--cp-accent)]"
          />
        </div>

        {/* Musical Controls: Transpose, Capo, Audio, Stage, PDF, Share */}
        <div className="flex flex-wrap items-center gap-1.5">
          {/* Transpose Control + Key Popover */}
          <div className="relative flex items-center rounded-lg border border-[var(--cp-border)] bg-[var(--cp-bg)]">
            <button
              type="button"
              onClick={() => setTransposeOffset(transposeOffset - 1)}
              aria-label="Transpose down 1 semitone"
              className="px-2 py-1.5 text-xs hover:bg-[var(--cp-surface-2)] rounded-l-lg"
            >
              <Minus className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              data-testid="key-selector-btn"
              onClick={() => {
                setKeyMenuOpen((v) => !v);
                setCapoMenuOpen(false);
              }}
              className="flex items-center gap-1.5 border-x border-[var(--cp-border)] px-2.5 py-1 text-xs font-semibold"
            >
              <span className="text-[var(--cp-muted)]">{t.keyLabel}:</span>
              <span className="font-mono text-sm font-bold text-[var(--cp-chord)]">
                {soundingKey?.display ?? '—'}
              </span>
              {transposeOffset !== 0 && (
                <span className="rounded bg-[var(--cp-accent-soft)] px-1 font-mono text-[10px] text-[var(--cp-accent)]">
                  {transposeOffset > 0 ? `+${transposeOffset}` : transposeOffset}
                </span>
              )}
            </button>
            <button
              type="button"
              onClick={() => setTransposeOffset(transposeOffset + 1)}
              aria-label="Transpose up 1 semitone"
              className="px-2 py-1.5 text-xs hover:bg-[var(--cp-surface-2)] rounded-r-lg"
            >
              <Plus className="h-3.5 w-3.5" />
            </button>

            {keyMenuOpen && (
              <div className="absolute right-0 top-full z-30 mt-2 w-72 rounded-xl border border-[var(--cp-border)] bg-[var(--cp-surface)] p-3 shadow-xl">
                <div className="mb-2 flex items-center justify-between">
                  <span className="text-xs font-semibold">{t.keyLabel}</span>
                  <div className="flex rounded-md border border-[var(--cp-border)] p-0.5 text-[10px]">
                    {(['auto', 'sharps', 'flats'] as EnharmonicPreference[]).map((pref) => (
                      <button
                        key={pref}
                        type="button"
                        onClick={() => {
                          if (transposeTargetKey !== null) {
                            setTransposeOffset(transposeOffset, null);
                          }
                          void updateSettings({ enharmonicPreference: pref });
                        }}
                        className={[
                          'rounded px-1.5 py-0.5 font-medium',
                          settings.enharmonicPreference === pref
                            ? 'bg-[var(--cp-accent)] text-zinc-950'
                            : 'text-[var(--cp-muted)] hover:text-[var(--cp-text)]',
                        ].join(' ')}
                      >
                        {pref === 'auto' ? t.enharmonicAuto : pref === 'sharps' ? '#' : 'b'}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-6 gap-1 mb-2">
                  {(detectedSourceKey?.mode === 'minor' ? ALL_MINOR_KEYS : ALL_MAJOR_KEYS).map(
                    (k) => {
                      const active = soundingKey?.display === k.display;
                      return (
                        <button
                          key={k.display}
                          type="button"
                          onClick={() => handleDirectKeySelect(k.display)}
                          className={[
                            'rounded-md py-1 font-mono text-xs font-semibold transition-colors',
                            active
                              ? 'bg-[var(--cp-accent)] text-zinc-950'
                              : 'bg-[var(--cp-bg)] hover:bg-[var(--cp-surface-2)]',
                          ].join(' ')}
                        >
                          {k.display}
                        </button>
                      );
                    },
                  )}
                </div>

                {hasTransposeChange && (
                  <div className="flex gap-1.5 border-t border-[var(--cp-border)] pt-2">
                    <button
                      type="button"
                      onClick={() => {
                        void commitTransposeToActiveSong();
                        setKeyMenuOpen(false);
                      }}
                      className="flex flex-1 items-center justify-center gap-1 rounded-lg bg-[var(--cp-accent)] px-2 py-1.5 text-[11px] font-semibold text-zinc-950"
                    >
                      <Check className="h-3 w-3" />
                      {t.applyToSource}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setTransposeOffset(0);
                        setKeyMenuOpen(false);
                      }}
                      title={t.resetTranspose}
                      className="rounded-lg border border-[var(--cp-border)] px-2 py-1.5 text-xs hover:bg-[var(--cp-surface-2)]"
                    >
                      <RotateCcw className="h-3.5 w-3.5" />
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Capo Control + Smart Recommendations */}
          <div className="relative">
            <button
              type="button"
              data-testid="capo-selector-btn"
              onClick={() => {
                setCapoMenuOpen((v) => !v);
                setKeyMenuOpen(false);
              }}
              className={[
                'flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition-colors',
                effectiveCapo > 0
                  ? 'border-[var(--cp-accent)] bg-[var(--cp-accent-soft)] text-[var(--cp-accent)]'
                  : 'border-[var(--cp-border)] bg-[var(--cp-bg)] text-[var(--cp-text)] hover:bg-[var(--cp-surface-2)]',
              ].join(' ')}
            >
              <span>{t.capoLabel}:</span>
              <span className="font-mono">
                {effectiveCapo > 0 ? effectiveCapo : '0'}
              </span>
              {effectiveCapo > 0 && playedKey && (
                <span className="hidden text-[11px] opacity-85 sm:inline">
                  ({playedKey.display})
                </span>
              )}
            </button>

            {capoMenuOpen && (
              <div className="absolute right-0 top-full z-30 mt-2 w-72 rounded-xl border border-[var(--cp-border)] bg-[var(--cp-surface)] p-3 shadow-xl">
                <div className="mb-2 flex items-center justify-between">
                  <span className="text-xs font-semibold">{t.capoLabel}</span>
                  {soundingKey && (
                    <span className="font-mono text-[11px] text-[var(--cp-muted)]">
                      {t.soundingKey(soundingKey.display)}
                    </span>
                  )}
                </div>

                {/* Fret grid 0..11 */}
                <div className="grid grid-cols-6 gap-1 mb-3">
                  {Array.from({ length: 12 }, (_, fret) => (
                    <button
                      key={fret}
                      type="button"
                      onClick={() => {
                        setCapoOverride(fret);
                        void updateActiveSong({ capo: fret });
                        setCapoMenuOpen(false);
                      }}
                      className={[
                        'rounded-md py-1 font-mono text-xs font-semibold',
                        effectiveCapo === fret
                          ? 'bg-[var(--cp-accent)] text-zinc-950'
                          : 'bg-[var(--cp-bg)] hover:bg-[var(--cp-surface-2)]',
                      ].join(' ')}
                    >
                      {fret === 0 ? 'Off' : fret}
                    </button>
                  ))}
                </div>

                {/* Smart Guitarist Capo Suggestions */}
                {capoSuggestions.length > 0 && (
                  <div className="border-t border-[var(--cp-border)] pt-2 space-y-1">
                    <p className="flex items-center gap-1 text-[11px] font-medium text-[var(--cp-muted)]">
                      <Sparkles className="h-3 w-3 text-[var(--cp-accent)]" />
                      {t.recommended}
                    </p>
                    {capoSuggestions.slice(0, 3).map((sug) => (
                      <button
                        key={sug.capo}
                        type="button"
                        onClick={() => {
                          setCapoOverride(sug.capo);
                          void updateActiveSong({ capo: sug.capo });
                          setCapoMenuOpen(false);
                        }}
                        className="flex w-full items-center justify-between rounded-lg px-2 py-1.5 text-left text-xs hover:bg-[var(--cp-surface-2)]"
                      >
                        <span>
                          {sug.capo === 0 ? t.capoNone : `${t.capoLabel} ${t.capoFret(sug.capo)}`}
                        </span>
                        <span className="font-mono font-bold text-[var(--cp-chord)]">
                          {t.playedShapes(sug.playedKey.display)}
                        </span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Audio Tools (Metronome & Tuner) */}
          <button
            type="button"
            onClick={() => setAudioToolOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--cp-border)] bg-[var(--cp-bg)] px-2.5 py-1.5 text-xs font-medium hover:bg-[var(--cp-surface-2)]"
          >
            <Music className="h-3.5 w-3.5 text-[var(--cp-accent)]" />
            <span className="hidden sm:inline">
              {activeSong.tempo ? `${activeSong.tempo} BPM` : t.metronome}
            </span>
          </button>

          {/* Share URL */}
          <button
            type="button"
            onClick={() => openShareModal({ kind: 'song', id: activeSong.id })}
            title={t.shareLink}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--cp-border)] bg-[var(--cp-bg)] px-2.5 py-1.5 text-xs font-medium hover:bg-[var(--cp-surface-2)]"
          >
            <Share2 className="h-3.5 w-3.5" />
            <span className="hidden xl:inline">{t.shareLink}</span>
          </button>

          {/* Print / PDF */}
          <button
            type="button"
            onClick={() => openPrintSong(activeSong.id)}
            title={t.printPdf}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--cp-border)] bg-[var(--cp-bg)] px-2.5 py-1.5 text-xs font-medium hover:bg-[var(--cp-surface-2)]"
          >
            <Printer className="h-3.5 w-3.5" />
            <span className="hidden xl:inline">{t.printPdf}</span>
          </button>

          {/* Export .cho */}
          <button
            type="button"
            onClick={handleDownloadCho}
            title={t.exportCho}
            className="inline-flex items-center gap-1 rounded-lg border border-[var(--cp-border)] bg-[var(--cp-bg)] px-2 py-1.5 text-xs font-medium hover:bg-[var(--cp-surface-2)]"
          >
            <Download className="h-3.5 w-3.5" />
          </button>

          {/* Stage Mode CTA */}
          <button
            type="button"
            data-testid="launch-stage-btn"
            onClick={() =>
              openStageForSong(activeSong, {
                keyOverride: soundingKey?.display,
                capoOverride: effectiveCapo,
              })
            }
            className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--cp-accent)] px-3 py-1.5 text-xs font-semibold text-zinc-950 hover:opacity-95"
          >
            <Maximize2 className="h-3.5 w-3.5" />
            <span>{t.stageMode}</span>
          </button>
        </div>
      </div>

      {/* Mobile Edit/Preview Tabs */}
      <div className="no-print flex border-b border-[var(--cp-border)] bg-[var(--cp-surface)] md:hidden">
        <button
          type="button"
          onClick={() => setMobileTab('edit')}
          className={[
            'flex-1 py-2 text-xs font-semibold border-b-2',
            mobileTab === 'edit'
              ? 'border-[var(--cp-accent)] text-[var(--cp-accent)]'
              : 'border-transparent text-[var(--cp-muted)]',
          ].join(' ')}
        >
          {t.editTab}
        </button>
        <button
          type="button"
          onClick={() => setMobileTab('preview')}
          className={[
            'flex-1 py-2 text-xs font-semibold border-b-2',
            mobileTab === 'preview'
              ? 'border-[var(--cp-accent)] text-[var(--cp-accent)]'
              : 'border-transparent text-[var(--cp-muted)]',
          ].join(' ')}
        >
          {t.previewTab}
        </button>
      </div>

      {/* Split View Panes */}
      <div className="grid min-h-0 flex-1 grid-cols-1 md:grid-cols-2">
        {/* Left Pane: ChordPro / Plain-Text Editor */}
        <div
          className={[
            'flex min-h-0 flex-col border-r border-[var(--cp-border)] bg-[var(--cp-bg)]',
            mobileTab === 'preview' ? 'hidden md:flex' : 'flex',
          ].join(' ')}
        >
          {/* Quick-insert snippet bar */}
          <div className="flex flex-wrap items-center justify-between gap-1.5 border-b border-[var(--cp-border)] bg-[var(--cp-surface)]/70 px-3 py-1.5">
            <div className="flex flex-wrap items-center gap-1">
              <FileCode2 className="mr-1 h-3.5 w-3.5 text-[var(--cp-muted)]" />
              <button
                type="button"
                onClick={() => insertSnippet('[', ']')}
                className="rounded border border-[var(--cp-border)] px-2 py-0.5 font-mono text-[11px] hover:bg-[var(--cp-surface-2)]"
              >
                [{t.insertChord}]
              </button>
              <button
                type="button"
                onClick={() => insertSnippet('\n{start_of_verse: Verso}\n', '\n{end_of_verse}\n')}
                className="rounded border border-[var(--cp-border)] px-2 py-0.5 text-[11px] hover:bg-[var(--cp-surface-2)]"
              >
                {t.insertVerse}
              </button>
              <button
                type="button"
                onClick={() => insertSnippet('\n{start_of_chorus: Refrão}\n', '\n{end_of_chorus}\n')}
                className="rounded border border-[var(--cp-border)] px-2 py-0.5 text-[11px] hover:bg-[var(--cp-surface-2)]"
              >
                {t.insertChorus}
              </button>
              <button
                type="button"
                onClick={() => insertSnippet('\n{start_of_bridge: Ponte}\n', '\n{end_of_bridge}\n')}
                className="rounded border border-[var(--cp-border)] px-2 py-0.5 text-[11px] hover:bg-[var(--cp-surface-2)]"
              >
                {t.insertBridge}
              </button>
              <button
                type="button"
                onClick={() => insertSnippet('{comment: ', '}')}
                className="rounded border border-[var(--cp-border)] px-2 py-0.5 text-[11px] hover:bg-[var(--cp-surface-2)]"
              >
                {t.insertComment}
              </button>
            </div>
            <span className="text-[11px] text-[var(--cp-muted)]">{t.saved}</span>
          </div>

          {/* Plain-text auto-detect conversion banner */}
          {isPlainTextSource && (
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-amber-500/30 bg-amber-500/10 px-3.5 py-2 text-xs">
              <span className="font-medium text-amber-400">{t.plainTextBanner}</span>
              <button
                type="button"
                data-testid="convert-chordpro-btn"
                onClick={handleConvertPlainText}
                className="inline-flex items-center gap-1 rounded-md bg-amber-500 px-2.5 py-1 text-[11px] font-semibold text-zinc-950 hover:bg-amber-400"
              >
                <Wand2 className="h-3 w-3" />
                {t.convertToChordPro}
              </button>
            </div>
          )}

          {/* Monospace Source Textarea */}
          <textarea
            ref={textareaRef}
            data-testid="chordpro-editor"
            value={activeSong.content}
            onChange={(e) => void updateActiveSong({ content: e.target.value })}
            spellCheck={false}
            aria-label="ChordPro editor"
            style={{ fontSize: `${settings.editorFontSize}px` }}
            className="min-h-0 flex-1 w-full resize-none bg-transparent p-4 font-mono leading-relaxed text-[var(--cp-text)] focus:outline-none"
          />
        </div>

        {/* Right Pane: Live Rendered Sheet */}
        <div
          className={[
            'flex min-h-0 flex-col bg-[var(--cp-surface)]',
            mobileTab === 'edit' ? 'hidden md:flex' : 'flex',
          ].join(' ')}
        >
          {/* Preview view controls */}
          <div className="flex items-center justify-between gap-2 border-b border-[var(--cp-border)] bg-[var(--cp-surface)]/80 px-4 py-1.5 text-xs">
            <div className="flex flex-wrap items-center gap-2 text-[var(--cp-muted)]">
              {soundingKey && (
                <span>
                  {t.keyLabel}:{' '}
                  <strong className="font-mono text-[var(--cp-chord)]">
                    {soundingKey.display}
                  </strong>
                </span>
              )}
              {effectiveCapo > 0 && playedKey && (
                <span className="rounded-full bg-[var(--cp-accent-soft)] px-2 py-0.5 text-[11px] font-medium text-[var(--cp-accent)]">
                  {t.capoLabel} {t.capoFret(effectiveCapo)} • {t.playedShapes(playedKey.display)}
                </span>
              )}
            </div>

            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => void updateSettings({ showChords: !settings.showChords })}
                className="inline-flex items-center gap-1 rounded px-2 py-1 text-[11px] text-[var(--cp-muted)] hover:bg-[var(--cp-surface-2)] hover:text-[var(--cp-text)]"
              >
                {settings.showChords ? <Eye className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5" />}
                {settings.showChords ? t.showChords : t.lyricsOnly}
              </button>
              <button
                type="button"
                onClick={() =>
                  void updateSettings({
                    previewColumns: settings.previewColumns === 1 ? 2 : 1,
                  })
                }
                title={t.columns}
                className={[
                  'inline-flex items-center gap-1 rounded px-2 py-1 text-[11px] hover:bg-[var(--cp-surface-2)]',
                  settings.previewColumns === 2
                    ? 'text-[var(--cp-accent)]'
                    : 'text-[var(--cp-muted)]',
                ].join(' ')}
              >
                <Columns2 className="h-3.5 w-3.5" />
                {settings.previewColumns}
              </button>
              <button
                type="button"
                onClick={() =>
                  void updateSettings({
                    previewFontSize: Math.max(12, settings.previewFontSize - 1),
                  })
                }
                aria-label="Decrease preview font size"
                className="rounded px-1.5 py-1 text-[11px] font-mono text-[var(--cp-muted)] hover:bg-[var(--cp-surface-2)]"
              >
                A-
              </button>
              <button
                type="button"
                onClick={() =>
                  void updateSettings({
                    previewFontSize: Math.min(26, settings.previewFontSize + 1),
                  })
                }
                aria-label="Increase preview font size"
                className="rounded px-1.5 py-1 text-[11px] font-mono text-[var(--cp-muted)] hover:bg-[var(--cp-surface-2)]"
              >
                A+
              </button>
            </div>
          </div>

          <div
            data-testid="sheet-preview"
            className="min-h-0 flex-1 overflow-y-auto px-6 py-5"
          >
            <header className="mb-5 border-b border-[var(--cp-border)] pb-3">
              <h2 className="text-xl font-bold tracking-tight">{activeSong.title}</h2>
              <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[var(--cp-muted)]">
                {activeSong.artist && <span>{activeSong.artist}</span>}
                {activeSong.tempo && <span>• {activeSong.tempo} BPM</span>}
                {activeSong.timeSignature && <span>• {activeSong.timeSignature}</span>}
              </div>
            </header>

            <SheetRenderer
              doc={renderedDoc}
              showChords={settings.showChords}
              columns={settings.previewColumns}
              fontSizePx={settings.previewFontSize}
              interactiveChords
              t={t}
            />
          </div>
        </div>
      </div>
    </div>
  );
}
