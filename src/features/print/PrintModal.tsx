import { useMemo, useState } from 'react';
import { Printer } from 'lucide-react';
import { ModalDialog } from '@/components/ModalDialog';
import { SheetRenderer } from '@/components/SheetRenderer';
import {
  applyCapo,
  detectKey,
  getSemitoneDistance,
  mod12,
  parseKey,
  parseSong,
  transposeDocument,
  transposeKey,
  type SongDocument,
} from '@/core/music';
import { getTranslations } from '@/i18n/translations';
import { useChordPadStore } from '@/store/useChordPadStore';

interface PreparedPrintEntry {
  id: string;
  title: string;
  artist: string;
  soundingKey?: string;
  playedKey?: string;
  capo: number;
  tempo?: number;
  timeSignature?: string;
  notes?: string;
  doc: SongDocument;
}

export function PrintModal() {
  const {
    print,
    closePrint,
    songs,
    setlists,
    settings,
    transposeOffset,
    transposeTargetKey,
    capoOverride,
  } = useChordPadStore();

  const t = getTranslations(settings.locale);
  const [columns, setColumns] = useState<1 | 2>(1);
  const [fontSize, setFontSize] = useState(14);
  const [showChords, setShowChords] = useState(true);
  const [includeToc, setIncludeToc] = useState(true);

  const { headerTitle, headerSubtitle, entries } = useMemo(() => {
    if (!print.open) {
      return { headerTitle: '', headerSubtitle: '', entries: [] as PreparedPrintEntry[] };
    }

    if (print.mode === 'song' && print.songId) {
      const song = songs.find((s) => s.id === print.songId);
      if (!song) return { headerTitle: '', headerSubtitle: '', entries: [] };

      const rawDoc = parseSong(song.content);
      const sourceKey = detectKey(rawDoc);
      const parsedExplicitTarget = transposeTargetKey ? parseKey(transposeTargetKey) : null;
      const explicitTargetKey =
        parsedExplicitTarget &&
        sourceKey &&
        parsedExplicitTarget.root.pitchClass ===
          mod12(sourceKey.root.pitchClass + transposeOffset) &&
        parsedExplicitTarget.mode === sourceKey.mode
          ? parsedExplicitTarget
          : null;
      const effectivePreference = explicitTargetKey ? 'auto' : settings.enharmonicPreference;
      const sounding =
        explicitTargetKey ??
        (sourceKey ? transposeKey(sourceKey, transposeOffset, settings.enharmonicPreference) : null);
      const capo = capoOverride ?? song.capo ?? 0;

      const transposed = transposeDocument(rawDoc, transposeOffset, {
        ...(explicitTargetKey ? { targetKey: explicitTargetKey } : {}),
        preference: effectivePreference,
      });
      const finalDoc = capo > 0 ? applyCapo(transposed, capo, effectivePreference) : transposed;
      const played =
        sounding && capo > 0 ? transposeKey(sounding, -capo, effectivePreference) : sounding;

      return {
        headerTitle: song.title,
        headerSubtitle: song.artist,
        entries: [
          {
            id: song.id,
            title: song.title,
            artist: song.artist,
            soundingKey: sounding?.display,
            playedKey: played?.display,
            capo,
            tempo: song.tempo,
            timeSignature: song.timeSignature,
            doc: finalDoc,
          },
        ],
      };
    }

    if (print.mode === 'setlist' && print.setlistId) {
      const sl = setlists.find((s) => s.id === print.setlistId);
      if (!sl) return { headerTitle: '', headerSubtitle: '', entries: [] };

      const list: PreparedPrintEntry[] = [];
      for (const item of sl.items) {
        const song = songs.find((s) => s.id === item.songId);
        if (!song) continue;
        const rawDoc = parseSong(song.content);
        const sourceKey = detectKey(rawDoc);
        const overrideKey = item.keyOverride ? parseKey(item.keyOverride) : null;
        const semitones =
          sourceKey && overrideKey ? getSemitoneDistance(sourceKey, overrideKey) : 0;
        const sounding = overrideKey ?? sourceKey;
        const capo = item.capoOverride ?? song.capo ?? 0;

        const effectivePreference = overrideKey ? 'auto' : settings.enharmonicPreference;
        const needsTranspose =
          semitones !== 0 || (overrideKey !== null && overrideKey.display !== sourceKey?.display);
        const transposed = needsTranspose
          ? transposeDocument(rawDoc, semitones, {
              targetKey: sounding,
              preference: effectivePreference,
            })
          : rawDoc;
        const finalDoc =
          capo > 0 ? applyCapo(transposed, capo, effectivePreference) : transposed;
        const played =
          sounding && capo > 0 ? transposeKey(sounding, -capo, effectivePreference) : sounding;

        list.push({
          id: item.id,
          title: song.title,
          artist: song.artist,
          soundingKey: sounding?.display,
          playedKey: played?.display,
          capo,
          tempo: song.tempo,
          timeSignature: song.timeSignature,
          notes: item.notes,
          doc: finalDoc,
        });
      }

      return {
        headerTitle: sl.name,
        headerSubtitle: [sl.date, sl.notes].filter(Boolean).join(' • '),
        entries: list,
      };
    }

    return { headerTitle: '', headerSubtitle: '', entries: [] };
  }, [
    print,
    songs,
    setlists,
    settings.enharmonicPreference,
    transposeOffset,
    transposeTargetKey,
    capoOverride,
  ]);

  const printableBody = (
    <div className="space-y-8 text-zinc-900">
      {print.mode === 'setlist' && includeToc && entries.length > 1 && (
        <section className="print-song-page border-b border-zinc-200 pb-6">
          <h1 className="text-2xl font-extrabold tracking-tight">{headerTitle}</h1>
          {headerSubtitle && <p className="mt-1 text-sm text-zinc-600">{headerSubtitle}</p>}
          <ol className="mt-6 space-y-2 border-t border-zinc-200 pt-4">
            {entries.map((entry, idx) => (
              <li
                key={entry.id}
                className="flex items-baseline justify-between border-b border-dotted border-zinc-300 pb-1.5 text-sm"
              >
                <span>
                  <strong className="mr-2 font-mono">{idx + 1}.</strong>
                  <span className="font-semibold">{entry.title}</span>
                  {entry.artist && (
                    <span className="ml-1.5 text-xs text-zinc-500">— {entry.artist}</span>
                  )}
                </span>
                <span className="font-mono text-xs font-bold text-zinc-800">
                  {entry.soundingKey ?? ''}
                  {entry.capo > 0 ? ` (Capo ${entry.capo})` : ''}
                </span>
              </li>
            ))}
          </ol>
        </section>
      )}

      {entries.map((entry, idx) => (
        <article key={entry.id} className="print-song-page">
          <header className="mb-4 border-b-2 border-zinc-900 pb-2.5">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h2 className="text-xl font-extrabold tracking-tight">
                {print.mode === 'setlist' ? `${idx + 1}. ` : ''}
                {entry.title}
              </h2>
              <div className="flex flex-wrap items-center gap-2 font-mono text-xs font-bold">
                {entry.soundingKey && (
                  <span className="rounded border border-zinc-400 px-2 py-0.5">
                    {t.keyLabel}: {entry.soundingKey}
                  </span>
                )}
                {entry.capo > 0 && (
                  <span className="rounded border border-zinc-400 px-2 py-0.5">
                    Capo {entry.capo}
                    {entry.playedKey ? ` (${entry.playedKey})` : ''}
                  </span>
                )}
                {entry.tempo && <span>{entry.tempo} BPM</span>}
                {entry.timeSignature && <span>{entry.timeSignature}</span>}
              </div>
            </div>
            {entry.artist && <p className="mt-0.5 text-xs text-zinc-600">{entry.artist}</p>}
            {entry.notes && (
              <p className="mt-2 rounded bg-zinc-100 px-2.5 py-1 text-xs italic text-zinc-700">
                {entry.notes}
              </p>
            )}
          </header>

          <SheetRenderer
            doc={entry.doc}
            showChords={showChords}
            columns={columns}
            fontSizePx={fontSize}
            interactiveChords={false}
            printMode
          />
        </article>
      ))}
    </div>
  );

  return (
    <>
      <ModalDialog
        open={print.open}
        onClose={closePrint}
        title={t.printOptionsTitle}
        closeLabel={t.close}
        maxWidthClass="w-[min(96vw,54rem)]"
      >
        <div className="space-y-4">
          {/* Print controls */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--cp-border)] bg-[var(--cp-bg)] p-3 text-xs">
            <div className="flex flex-wrap items-center gap-4">
              <label className="flex items-center gap-2">
                <span className="text-[var(--cp-muted)]">{t.columns}:</span>
                <select
                  value={columns}
                  onChange={(e) => setColumns(Number(e.target.value) as 1 | 2)}
                  className="rounded border border-[var(--cp-border)] bg-[var(--cp-surface)] px-2 py-1"
                >
                  <option value={1}>1</option>
                  <option value={2}>2</option>
                </select>
              </label>

              <label className="flex items-center gap-2">
                <span className="text-[var(--cp-muted)]">{t.fontSize}:</span>
                <input
                  type="range"
                  min={11}
                  max={18}
                  value={fontSize}
                  onChange={(e) => setFontSize(Number(e.target.value))}
                  className="w-24"
                />
                <span className="font-mono">{fontSize}px</span>
              </label>

              <label className="flex items-center gap-1.5">
                <input
                  type="checkbox"
                  checked={showChords}
                  onChange={(e) => setShowChords(e.target.checked)}
                />
                <span>{t.showChords}</span>
              </label>

              {print.mode === 'setlist' && entries.length > 1 && (
                <label className="flex items-center gap-1.5">
                  <input
                    type="checkbox"
                    checked={includeToc}
                    onChange={(e) => setIncludeToc(e.target.checked)}
                  />
                  <span>{t.includeToc}</span>
                </label>
              )}
            </div>

            <button
              type="button"
              data-testid="trigger-print-btn"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--cp-accent)] px-4 py-2 text-xs font-bold text-zinc-950 hover:opacity-95"
            >
              <Printer className="h-3.5 w-3.5" />
              {t.printNow}
            </button>
          </div>

          {/* Paper preview */}
          <div
            data-testid="print-preview-paper"
            className="max-h-[58dvh] overflow-y-auto rounded-xl border border-zinc-300 bg-white p-8 shadow-inner"
          >
            {printableBody}
          </div>
        </div>
      </ModalDialog>

      {/* Dedicated crisp print output mounted only when print modal is active */}
      {print.open && (
        <div className="print-only-container">{printableBody}</div>
      )}
    </>
  );
}
