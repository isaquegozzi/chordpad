import { useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  GripVertical,
  Maximize2,
  Play,
  Plus,
  Printer,
  Share2,
  Trash2,
} from 'lucide-react';
import { ALL_MAJOR_KEYS, ALL_MINOR_KEYS, detectKey, parseSong } from '@/core/music';
import { getTranslations } from '@/i18n/translations';
import { useChordPadStore } from '@/store/useChordPadStore';

export function SetlistsWorkspace() {
  const {
    songs,
    setlists,
    activeSetlistId,
    settings,
    updateSetlist,
    addSongToSetlist,
    removeItemFromSetlist,
    moveSetlistItem,
    updateSetlistItem,
    openStageForSetlist,
    openPrintSetlist,
    openShareModal,
    selectSong,
  } = useChordPadStore();

  const t = getTranslations(settings.locale);
  const [dragIdx, setDragIdx] = useState<number | null>(null);
  const [selectedSongToAdd, setSelectedSongToAdd] = useState<string>('');

  const setlist = setlists.find((s) => s.id === activeSetlistId) ?? null;

  if (!setlist) {
    return (
      <div className="flex flex-1 items-center justify-center p-8 text-sm text-[var(--cp-muted)]">
        {t.emptySetlist}
      </div>
    );
  }

  const allKeys = [...ALL_MAJOR_KEYS, ...ALL_MINOR_KEYS];

  return (
    <div className="flex min-h-0 flex-1 flex-col overflow-y-auto bg-[var(--cp-bg)]">
      {/* Header */}
      <div className="border-b border-[var(--cp-border)] bg-[var(--cp-surface)] px-6 py-4">
        <div className="mx-auto flex max-w-4xl flex-wrap items-start justify-between gap-4">
          <div className="min-w-0 flex-1 space-y-2">
            <input
              type="text"
              data-testid="setlist-name-input"
              value={setlist.name}
              onChange={(e) => void updateSetlist({ ...setlist, name: e.target.value })}
              aria-label="Setlist name"
              className="w-full rounded-lg bg-transparent px-1.5 py-0.5 text-xl font-bold tracking-tight hover:bg-[var(--cp-surface-2)] focus:bg-[var(--cp-bg)] focus:outline-none focus:ring-1 focus:ring-[var(--cp-accent)]"
            />
            <div className="flex flex-wrap items-center gap-3">
              <input
                type="date"
                value={setlist.date ?? ''}
                onChange={(e) => void updateSetlist({ ...setlist, date: e.target.value })}
                aria-label="Setlist date"
                className="rounded-lg border border-[var(--cp-border)] bg-[var(--cp-bg)] px-2.5 py-1 text-xs"
              />
              <input
                type="text"
                value={setlist.notes ?? ''}
                onChange={(e) => void updateSetlist({ ...setlist, notes: e.target.value })}
                placeholder={t.performanceNote}
                aria-label={t.performanceNote}
                className="min-w-[14rem] flex-1 rounded-lg border border-[var(--cp-border)] bg-[var(--cp-bg)] px-2.5 py-1 text-xs placeholder:text-[var(--cp-muted)]"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={setlist.items.length === 0}
              onClick={() => openShareModal({ kind: 'setlist', id: setlist.id })}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--cp-border)] bg-[var(--cp-bg)] px-3 py-2 text-xs font-medium hover:bg-[var(--cp-surface-2)] disabled:opacity-40"
            >
              <Share2 className="h-3.5 w-3.5" />
              {t.shareSetlist}
            </button>

            <button
              type="button"
              disabled={setlist.items.length === 0}
              onClick={() => openPrintSetlist(setlist.id)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--cp-border)] bg-[var(--cp-bg)] px-3 py-2 text-xs font-medium hover:bg-[var(--cp-surface-2)] disabled:opacity-40"
            >
              <Printer className="h-3.5 w-3.5" />
              {t.printSetlistPdf}
            </button>

            <button
              type="button"
              data-testid="launch-setlist-stage-btn"
              disabled={setlist.items.length === 0}
              onClick={() => openStageForSetlist(setlist.id, 0)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--cp-accent)] px-3.5 py-2 text-xs font-bold text-zinc-950 hover:opacity-95 disabled:opacity-40"
            >
              <Maximize2 className="h-3.5 w-3.5" />
              {t.playSetlistStage}
            </button>
          </div>
        </div>
      </div>

      {/* Items List */}
      <div className="mx-auto w-full max-w-4xl flex-1 space-y-4 p-6">
        {setlist.items.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-[var(--cp-border)] p-8 text-center text-sm text-[var(--cp-muted)]">
            {t.emptySetlist}
          </div>
        ) : (
          <ol className="space-y-2.5">
            {setlist.items.map((item, idx) => {
              const song = songs.find((s) => s.id === item.songId);
              if (!song) return null;
              const baseKey = song.key || detectKey(parseSong(song.content))?.display || '—';

              return (
                <li
                  key={item.id}
                  draggable
                  onDragStart={() => setDragIdx(idx)}
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={() => {
                    if (dragIdx !== null && dragIdx !== idx) {
                      void moveSetlistItem(setlist.id, dragIdx, idx);
                    }
                    setDragIdx(null);
                  }}
                  className="rounded-xl border border-[var(--cp-border)] bg-[var(--cp-surface)] p-3.5 shadow-xs transition-colors hover:border-[var(--cp-accent)]/40"
                >
                  <div className="flex flex-wrap items-center gap-3">
                    <div className="flex items-center gap-1 text-[var(--cp-muted)]">
                      <GripVertical className="h-4 w-4 cursor-grab" />
                      <span className="w-5 text-center font-mono text-xs font-bold">
                        {idx + 1}
                      </span>
                    </div>

                    <div className="min-w-0 flex-1">
                      <button
                        type="button"
                        onClick={() => selectSong(song.id)}
                        className="text-left text-sm font-semibold hover:text-[var(--cp-accent)] hover:underline"
                      >
                        {song.title}
                      </button>
                      <p className="truncate text-xs text-[var(--cp-muted)]">
                        {song.artist || '—'} • {t.keyLabel}: {baseKey}
                        {song.tempo ? ` • ${song.tempo} BPM` : ''}
                      </p>
                    </div>

                    {/* Per-setlist Key Override */}
                    <label className="flex items-center gap-1.5 text-xs">
                      <span className="text-[var(--cp-muted)]">{t.keyLabel}:</span>
                      <select
                        value={item.keyOverride ?? ''}
                        aria-label={`${t.keyOverride} ${song.title}`}
                        onChange={(e) =>
                          void updateSetlistItem(setlist.id, item.id, {
                            keyOverride: e.target.value || undefined,
                          })
                        }
                        className="rounded-md border border-[var(--cp-border)] bg-[var(--cp-bg)] px-2 py-1 font-mono text-xs font-bold text-[var(--cp-chord)]"
                      >
                        <option value="">
                          {t.defaultFromSong} ({baseKey})
                        </option>
                        {allKeys.map((k) => (
                          <option key={k.display} value={k.display}>
                            {k.display}
                          </option>
                        ))}
                      </select>
                    </label>

                    {/* Per-setlist Capo Override */}
                    <label className="flex items-center gap-1.5 text-xs">
                      <span className="text-[var(--cp-muted)]">{t.capoOverride}:</span>
                      <select
                        value={item.capoOverride === undefined ? '' : String(item.capoOverride)}
                        aria-label={`${t.capoOverride} ${song.title}`}
                        onChange={(e) =>
                          void updateSetlistItem(setlist.id, item.id, {
                            capoOverride:
                              e.target.value === '' ? undefined : Number(e.target.value),
                          })
                        }
                        className="rounded-md border border-[var(--cp-border)] bg-[var(--cp-bg)] px-2 py-1 font-mono text-xs"
                      >
                        <option value="">
                          {t.defaultFromSong} ({song.capo})
                        </option>
                        {Array.from({ length: 12 }, (_, n) => (
                          <option key={n} value={n}>
                            {n === 0 ? '0' : t.capoFret(n)}
                          </option>
                        ))}
                      </select>
                    </label>

                    {/* Reorder + Play + Remove */}
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        disabled={idx === 0}
                        onClick={() => void moveSetlistItem(setlist.id, idx, idx - 1)}
                        aria-label="Move up"
                        className="rounded-md p-1.5 text-[var(--cp-muted)] hover:bg-[var(--cp-surface-2)] disabled:opacity-30"
                      >
                        <ArrowUp className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        disabled={idx === setlist.items.length - 1}
                        onClick={() => void moveSetlistItem(setlist.id, idx, idx + 1)}
                        aria-label="Move down"
                        className="rounded-md p-1.5 text-[var(--cp-muted)] hover:bg-[var(--cp-surface-2)] disabled:opacity-30"
                      >
                        <ArrowDown className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => openStageForSetlist(setlist.id, idx)}
                        title={t.stageMode}
                        className="rounded-md p-1.5 text-[var(--cp-accent)] hover:bg-[var(--cp-accent-soft)]"
                      >
                        <Play className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => void removeItemFromSetlist(setlist.id, item.id)}
                        aria-label={`${t.delete} ${song.title}`}
                        className="rounded-md p-1.5 text-[var(--cp-muted)] hover:bg-[var(--cp-surface-2)] hover:text-[var(--cp-danger)]"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>

                  {/* Per-item stage note */}
                  <div className="mt-2.5 pl-9">
                    <input
                      type="text"
                      value={item.notes ?? ''}
                      onChange={(e) =>
                        void updateSetlistItem(setlist.id, item.id, { notes: e.target.value })
                      }
                      placeholder={t.performanceNote}
                      className="w-full rounded-md border border-transparent bg-[var(--cp-bg)]/60 px-2.5 py-1 text-xs text-[var(--cp-text)] placeholder:text-[var(--cp-muted)] focus:border-[var(--cp-border)] focus:outline-none"
                    />
                  </div>
                </li>
              );
            })}
          </ol>
        )}

        {/* Add Song to Setlist Picker */}
        <div className="flex flex-wrap items-center gap-2 rounded-xl border border-[var(--cp-border)] bg-[var(--cp-surface)] p-3.5">
          <select
            value={selectedSongToAdd}
            onChange={(e) => setSelectedSongToAdd(e.target.value)}
            aria-label={t.addSongToSetlist}
            className="min-w-[14rem] flex-1 rounded-lg border border-[var(--cp-border)] bg-[var(--cp-bg)] px-3 py-2 text-xs"
          >
            <option value="">{t.addSongToSetlist}…</option>
            {songs.map((s) => (
              <option key={s.id} value={s.id}>
                {s.title} {s.artist ? `— ${s.artist}` : ''} {s.key ? `(${s.key})` : ''}
              </option>
            ))}
          </select>
          <button
            type="button"
            disabled={!selectedSongToAdd}
            onClick={async () => {
              if (!selectedSongToAdd) return;
              await addSongToSetlist(setlist.id, selectedSongToAdd);
              setSelectedSongToAdd('');
            }}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--cp-accent)] px-3.5 py-2 text-xs font-bold text-zinc-950 disabled:opacity-40"
          >
            <Plus className="h-3.5 w-3.5" />
            {t.addSongToSetlist}
          </button>
        </div>
      </div>
    </div>
  );
}
