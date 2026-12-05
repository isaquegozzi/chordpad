import { useState } from 'react';
import { ListMusic, Music2, Plus, Search } from 'lucide-react';
import { ModalDialog } from '@/components/ModalDialog';
import { getTranslations } from '@/i18n/translations';
import { useChordPadStore } from '@/store/useChordPadStore';

export function CommandPalette() {
  const {
    songs,
    setlists,
    settings,
    commandPaletteOpen,
    setCommandPaletteOpen,
    selectSong,
    selectSetlist,
    createNewSong,
    createNewSetlist,
  } = useChordPadStore();

  const [query, setQuery] = useState('');
  const t = getTranslations(settings.locale);

  const q = query.trim().toLowerCase();
  const matchedSongs = songs.filter(
    (s) =>
      !q ||
      s.title.toLowerCase().includes(q) ||
      s.artist.toLowerCase().includes(q) ||
      (s.key ?? '').toLowerCase().includes(q),
  );
  const matchedSetlists = setlists.filter(
    (sl) => !q || sl.name.toLowerCase().includes(q),
  );

  const close = () => {
    setQuery('');
    setCommandPaletteOpen(false);
  };

  return (
    <ModalDialog
      open={commandPaletteOpen}
      onClose={close}
      title="ChordPad — Quick Jump (Ctrl/Cmd + K)"
      closeLabel={t.close}
      maxWidthClass="w-[min(92vw,34rem)]"
    >
      <div className="space-y-4">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-[var(--cp-muted)]" />
          <input
            type="search"
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t.commandPalettePlaceholder}
            className="w-full rounded-xl border border-[var(--cp-border)] bg-[var(--cp-bg)] py-2.5 pl-10 pr-3 text-sm text-[var(--cp-text)] focus:border-[var(--cp-accent)] focus:outline-none"
          />
        </div>

        <div className="max-h-72 space-y-3 overflow-y-auto">
          <div>
            <p className="mb-1.5 px-2 text-[11px] font-semibold uppercase tracking-wider text-[var(--cp-muted)]">
              {t.songs}
            </p>
            <div className="space-y-0.5">
              {matchedSongs.map((song) => (
                <button
                  key={song.id}
                  type="button"
                  onClick={() => {
                    selectSong(song.id);
                    close();
                  }}
                  className="flex w-full items-center justify-between rounded-lg px-2.5 py-2 text-left text-sm hover:bg-[var(--cp-surface-2)]"
                >
                  <span className="flex items-center gap-2 truncate">
                    <Music2 className="h-4 w-4 shrink-0 text-[var(--cp-accent)]" />
                    <span className="truncate font-medium">{song.title}</span>
                    {song.artist && (
                      <span className="truncate text-xs text-[var(--cp-muted)]">
                        — {song.artist}
                      </span>
                    )}
                  </span>
                  {song.key && (
                    <span className="rounded bg-[var(--cp-surface-2)] px-1.5 py-0.5 font-mono text-xs font-bold text-[var(--cp-chord)]">
                      {song.key}
                    </span>
                  )}
                </button>
              ))}
            </div>
          </div>

          {matchedSetlists.length > 0 && (
            <div>
              <p className="mb-1.5 px-2 text-[11px] font-semibold uppercase tracking-wider text-[var(--cp-muted)]">
                {t.setlists}
              </p>
              <div className="space-y-0.5">
                {matchedSetlists.map((sl) => (
                  <button
                    key={sl.id}
                    type="button"
                    onClick={() => {
                      selectSetlist(sl.id);
                      close();
                    }}
                    className="flex w-full items-center justify-between rounded-lg px-2.5 py-2 text-left text-sm hover:bg-[var(--cp-surface-2)]"
                  >
                    <span className="flex items-center gap-2 truncate">
                      <ListMusic className="h-4 w-4 shrink-0 text-sky-400" />
                      <span className="truncate font-medium">{sl.name}</span>
                    </span>
                    <span className="text-xs text-[var(--cp-muted)]">
                      {sl.items.length} {t.songs.toLowerCase()}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}

          <div className="border-t border-[var(--cp-border)] pt-2 flex gap-2">
            <button
              type="button"
              onClick={async () => {
                await createNewSong();
                close();
              }}
              className="flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-[var(--cp-border)] py-2 text-xs font-medium hover:bg-[var(--cp-surface-2)]"
            >
              <Plus className="h-3.5 w-3.5" />
              {t.newSong}
            </button>
            <button
              type="button"
              onClick={async () => {
                await createNewSetlist();
                close();
              }}
              className="flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-[var(--cp-border)] py-2 text-xs font-medium hover:bg-[var(--cp-surface-2)]"
            >
              <Plus className="h-3.5 w-3.5" />
              {t.newSetlist}
            </button>
          </div>
        </div>
      </div>
    </ModalDialog>
  );
}
