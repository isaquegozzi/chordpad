import { useState } from 'react';
import { Volume2, X } from 'lucide-react';
import { playChordVoicing } from '@/core/audio';
import { chordToneNames, type ChordToken, type SongDocument } from '@/core/music';
import type { Translations } from '@/i18n/translations';

interface SheetRendererProps {
  doc: SongDocument;
  showChords: boolean;
  columns: 1 | 2;
  fontSizePx: number;
  interactiveChords?: boolean;
  stageMode?: boolean;
  printMode?: boolean;
  t?: Translations;
}

export function SheetRenderer({
  doc,
  showChords,
  columns,
  fontSizePx,
  interactiveChords = true,
  stageMode = false,
  printMode = false,
  t,
}: SheetRendererProps) {
  const [selectedChord, setSelectedChord] = useState<ChordToken | null>(null);

  const handleChordClick = (chord: ChordToken) => {
    if (!interactiveChords || chord.isNoChord) return;
    setSelectedChord(chord);
    playChordVoicing(chord);
  };

  return (
    <div
      className={[
        'relative',
        columns === 2 ? 'sheet-columns-2' : '',
        printMode ? 'print-sheet' : '',
      ].join(' ')}
      style={{
        fontSize: `${fontSizePx}px`,
        ['--sheet-chord' as string]: stageMode ? 'var(--stage-chord)' : undefined,
      }}
    >
      {/* Floating chord-reference chip when a chord is clicked */}
      {interactiveChords && selectedChord && !printMode && (
        <div
          className="no-print sticky top-2 z-20 mb-4 flex items-center justify-between gap-3 rounded-xl border border-[var(--cp-border)] bg-[var(--cp-surface)]/95 px-3.5 py-2 text-sm shadow-lg backdrop-blur"
          role="status"
        >
          <div className="flex flex-wrap items-center gap-2.5">
            <span className="font-mono text-base font-bold text-[var(--cp-chord)]">
              {selectedChord.display}
            </span>
            <span className="text-xs text-[var(--cp-muted)]">
              {t?.chordNotesLabel ?? 'Notas'}:{' '}
              <strong className="font-mono text-[var(--cp-text)]">
                {chordToneNames(selectedChord).join(' – ')}
              </strong>
            </span>
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => playChordVoicing(selectedChord)}
              className="inline-flex items-center gap-1 rounded-lg bg-[var(--cp-accent-soft)] px-2.5 py-1 text-xs font-medium text-[var(--cp-accent)] hover:opacity-90"
            >
              <Volume2 className="h-3.5 w-3.5" />
              {t?.playChord ?? 'Ouvir'}
            </button>
            <button
              type="button"
              onClick={() => setSelectedChord(null)}
              aria-label={t?.close ?? 'Close'}
              className="inline-flex h-6 w-6 items-center justify-center rounded-md text-[var(--cp-muted)] hover:bg-[var(--cp-surface-2)]"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      )}

      <div className="space-y-6">
        {doc.sections.map((section) => {
          const isChorus = section.type === 'chorus';
          return (
            <section
              key={section.id}
              className={[
                'sheet-section',
                isChorus
                  ? 'border-l-3 pl-4'
                  : '',
              ].join(' ')}
              style={
                isChorus
                  ? {
                      borderColor: stageMode
                        ? 'var(--stage-section-border)'
                        : printMode
                          ? '#0f172a'
                          : 'var(--cp-section-border)',
                    }
                  : undefined
              }
            >
              {section.label && (
                <h3
                  className="mb-2 text-[0.72em] font-bold uppercase tracking-[0.12em]"
                  style={{
                    color: stageMode
                      ? 'var(--stage-muted)'
                      : printMode
                        ? '#475569'
                        : 'var(--cp-muted)',
                  }}
                >
                  {section.label}
                </h3>
              )}

              <div className="space-y-2.5">
                {section.lines.map((line, lineIdx) => {
                  if (line.kind === 'empty') {
                    return <div key={lineIdx} className="h-3" aria-hidden="true" />;
                  }

                  if (line.kind === 'comment') {
                    return (
                      <p
                        key={lineIdx}
                        className={[
                          'text-[0.82em]',
                          line.style === 'italic' ? 'italic' : '',
                          line.style === 'box'
                            ? 'inline-block rounded-md border px-2.5 py-1 font-medium'
                            : '',
                        ].join(' ')}
                        style={{
                          color: stageMode ? 'var(--stage-muted)' : 'var(--cp-muted)',
                          borderColor: stageMode ? 'var(--stage-border)' : 'var(--cp-border)',
                        }}
                      >
                        {line.text}
                      </p>
                    );
                  }

                  if (line.kind === 'tab' || line.kind === 'grid') {
                    return (
                      <pre
                        key={lineIdx}
                        className="overflow-x-auto font-mono text-[0.78em] leading-snug"
                      >
                        {line.text}
                      </pre>
                    );
                  }

                  if (line.kind === 'chord-only') {
                    if (!showChords) return null;
                    return (
                      <div key={lineIdx} className="flex flex-wrap items-center gap-3 py-0.5">
                        {line.chords.map((chord, cIdx) =>
                          interactiveChords && !printMode ? (
                            <button
                              key={cIdx}
                              type="button"
                              onClick={() => handleChordClick(chord)}
                              className="chord-badge chord-badge-interactive text-[0.95em]"
                            >
                              {chord.display}
                            </button>
                          ) : (
                            <span key={cIdx} className="chord-badge text-[0.95em]">
                              {chord.display}
                            </span>
                          ),
                        )}
                      </div>
                    );
                  }

                  // Lyric line with aligned chord segments
                  return (
                    <div key={lineIdx} className="chord-line">
                      {line.segments.map((seg, segIdx) => (
                        <span key={segIdx} className="chord-segment">
                          {showChords && seg.chord && (
                            interactiveChords && !printMode ? (
                              <button
                                type="button"
                                onClick={() => handleChordClick(seg.chord!)}
                                className="chord-badge chord-badge-interactive"
                              >
                                {seg.chord.display}
                              </button>
                            ) : (
                              <span className="chord-badge">{seg.chord.display}</span>
                            )
                          )}
                          <span className="chord-lyric-text">
                            {seg.text.length > 0 ? seg.text : '\u00A0'}
                          </span>
                        </span>
                      ))}
                    </div>
                  );
                })}
              </div>
            </section>
          );
        })}
      </div>
    </div>
  );
}
