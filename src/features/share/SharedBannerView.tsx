import { useEffect, useMemo, useState } from 'react';
import { BookmarkPlus, Maximize2, Minus, Plus, X } from 'lucide-react';
import { SheetRenderer } from '@/components/SheetRenderer';
import { prepareSharedSongPreview } from '@/core/share';
import type { SongRecord } from '@/core/storage';
import { getTranslations } from '@/i18n/translations';
import { useChordPadStore } from '@/store/useChordPadStore';

export function SharedBannerView() {
  const {
    sharedPayload,
    settings,
    saveSharedToLibrary,
    dismissSharedPayload,
    openStageForSong,
  } = useChordPadStore();

  const t = getTranslations(settings.locale);
  const [transpose, setTranspose] = useState(0);

  useEffect(() => {
    setTranspose(0);
  }, [sharedPayload]);

  const previewSongs = useMemo(() => {
    if (!sharedPayload) return [];
    if (sharedPayload.kind === 'song') {
      return [
        {
          title: sharedPayload.title,
          artist: sharedPayload.artist ?? '',
          key: sharedPayload.key,
          keyOverride: undefined as string | undefined,
          capo: sharedPayload.capo ?? 0,
          capoOverride: undefined as number | undefined,
          tempo: sharedPayload.tempo,
          timeSignature: sharedPayload.timeSignature,
          content: sharedPayload.content,
          notes: undefined as string | undefined,
        },
      ];
    }
    return sharedPayload.songs.map((s) => ({
      title: s.title,
      artist: s.artist ?? '',
      key: s.key,
      keyOverride: s.keyOverride,
      capo: s.capo ?? 0,
      capoOverride: s.capoOverride,
      tempo: s.tempo,
      timeSignature: s.timeSignature,
      content: s.content,
      notes: s.notes,
    }));
  }, [sharedPayload]);

  if (!sharedPayload) return null;

  const first = previewSongs[0];

  const handleOpenStage = () => {
    if (!first) return;
    const ephemeral: SongRecord = {
      id: 'shared-preview-song',
      title: first.title,
      artist: first.artist,
      content: first.content,
      key: first.key,
      capo: first.capo,
      tempo: first.tempo,
      timeSignature: first.timeSignature,
      tags: [],
      createdAt: Date.now(),
      updatedAt: Date.now(),
    };
    const preview = prepareSharedSongPreview(first, {
      transposeOffset: transpose,
      preference: settings.enharmonicPreference,
    });
    openStageForSong(ephemeral, {
      keyOverride: preview.soundingKey?.display,
      capoOverride: preview.effectiveCapo,
    });
  };

  return (
    <div
      data-testid="shared-preview-view"
      className="flex min-h-0 flex-1 flex-col overflow-y-auto bg-[var(--cp-bg)]"
    >
      {/* Banner */}
      <div className="border-b border-amber-500/30 bg-amber-500/10 px-6 py-3.5">
        <div className="mx-auto flex max-w-4xl flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-amber-400">
              {t.sharedBannerTitle}
            </p>
            <h1 className="text-lg font-bold">
              {sharedPayload.kind === 'song' ? sharedPayload.title : sharedPayload.name}
            </h1>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {sharedPayload.kind === 'song' && (
              <>
                <div className="flex items-center rounded-lg border border-[var(--cp-border)] bg-[var(--cp-surface)]">
                  <button
                    type="button"
                    onClick={() => setTranspose((v) => v - 1)}
                    aria-label="Transpose down"
                    className="px-2 py-1.5 hover:bg-[var(--cp-surface-2)] rounded-l-lg"
                  >
                    <Minus className="h-3.5 w-3.5" />
                  </button>
                  <span className="px-2.5 font-mono text-xs font-bold">
                    {transpose === 0 ? '0' : transpose > 0 ? `+${transpose}` : transpose}
                  </span>
                  <button
                    type="button"
                    onClick={() => setTranspose((v) => v + 1)}
                    aria-label="Transpose up"
                    className="px-2 py-1.5 hover:bg-[var(--cp-surface-2)] rounded-r-lg"
                  >
                    <Plus className="h-3.5 w-3.5" />
                  </button>
                </div>

                <button
                  type="button"
                  onClick={handleOpenStage}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--cp-border)] bg-[var(--cp-surface)] px-3 py-1.5 text-xs font-semibold hover:bg-[var(--cp-surface-2)]"
                >
                  <Maximize2 className="h-3.5 w-3.5" />
                  {t.stageMode}
                </button>
              </>
            )}

            <button
              type="button"
              data-testid="save-shared-btn"
              onClick={() => void saveSharedToLibrary()}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--cp-accent)] px-3.5 py-1.5 text-xs font-bold text-zinc-950 hover:opacity-95"
            >
              <BookmarkPlus className="h-3.5 w-3.5" />
              {t.saveToLibrary}
            </button>

            <button
              type="button"
              onClick={dismissSharedPayload}
              className="inline-flex items-center gap-1 rounded-lg border border-[var(--cp-border)] px-2.5 py-1.5 text-xs text-[var(--cp-muted)] hover:bg-[var(--cp-surface-2)]"
            >
              <X className="h-3.5 w-3.5" />
              {t.dismissShared}
            </button>
          </div>
        </div>
      </div>

      {/* Rendered Shared Song(s) */}
      <div className="mx-auto w-full max-w-4xl space-y-8 p-6">
        {previewSongs.map((item, idx) => {
          const preview = prepareSharedSongPreview(item, {
            transposeOffset: sharedPayload.kind === 'song' ? transpose : 0,
            preference: settings.enharmonicPreference,
          });
          const displayKey = preview.soundingKey?.display;

          return (
            <article
              key={`${item.title}-${idx}`}
              className="rounded-2xl border border-[var(--cp-border)] bg-[var(--cp-surface)] p-6"
            >
              <header className="mb-4 border-b border-[var(--cp-border)] pb-3">
                <h2 className="text-xl font-bold">{item.title}</h2>
                <p className="text-xs text-[var(--cp-muted)]">
                  {[
                    item.artist,
                    displayKey ? `${t.keyLabel}: ${displayKey}` : '',
                    preview.effectiveCapo > 0 ? `Capo ${preview.effectiveCapo}` : '',
                  ]
                    .filter(Boolean)
                    .join(' • ')}
                </p>
                {item.notes && (
                  <p className="mt-2 text-xs italic text-amber-400">{item.notes}</p>
                )}
              </header>
              <SheetRenderer
                doc={preview.doc}
                showChords
                columns={1}
                fontSizePx={settings.previewFontSize}
                interactiveChords
                t={t}
              />
            </article>
          );
        })}
      </div>
    </div>
  );
}
