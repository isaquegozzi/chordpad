import { useRef, useState } from 'react';
import {
  Download,
  ListMusic,
  Music2,
  Plus,
  Search,
  Trash2,
  Upload,
  WifiOff,
  X,
} from 'lucide-react';
import { detectKey, parseSong } from '@/core/music';
import { getTranslations } from '@/i18n/translations';
import { useChordPadStore } from '@/store/useChordPadStore';

interface SidebarProps {
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

export function Sidebar({ mobileOpen, onCloseMobile }: SidebarProps) {
  const {
    songs,
    setlists,
    settings,
    activeView,
    activeSongId,
    activeSetlistId,
    setActiveView,
    selectSong,
    selectSetlist,
    createNewSong,
    createNewSetlist,
    deleteSong,
    deleteSetlist,
    importFiles,
    downloadBackup,
    showToast,
  } = useChordPadStore();

  const t = getTranslations(settings.locale);
  const [query, setQuery] = useState('');
  const [isDragOver, setIsDragOver] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const normalizedQuery = query.trim().toLowerCase();

  const filteredSongs = songs.filter((song) => {
    if (!normalizedQuery) return true;
    return (
      song.title.toLowerCase().includes(normalizedQuery) ||
      song.artist.toLowerCase().includes(normalizedQuery) ||
      (song.key ?? '').toLowerCase().includes(normalizedQuery) ||
      song.tags.some((tag) => tag.toLowerCase().includes(normalizedQuery))
    );
  });

  const filteredSetlists = setlists.filter((sl) => {
    if (!normalizedQuery) return true;
    return (
      sl.name.toLowerCase().includes(normalizedQuery) ||
      (sl.notes ?? '').toLowerCase().includes(normalizedQuery)
    );
  });

  const handleImport = async (files: FileList | File[]) => {
    try {
      const count = await importFiles(files);
      showToast(
        settings.locale === 'en'
          ? `Imported ${count} item(s) locally.`
          : `${count} item(ns) importado(s) localmente.`,
      );
    } catch {
      showToast(
        settings.locale === 'en'
          ? 'Could not parse imported file.'
          : 'Não foi possível ler o arquivo importado.',
      );
    }
  };

  const content = (
    <aside
      onDragOver={(e) => {
        e.preventDefault();
        setIsDragOver(true);
      }}
      onDragLeave={() => setIsDragOver(false)}
      onDrop={(e) => {
        e.preventDefault();
        setIsDragOver(false);
        if (e.dataTransfer.files.length > 0) {
          void handleImport(e.dataTransfer.files);
        }
      }}
      className={[
        'flex h-full w-72 flex-col border-r border-[var(--cp-border)] bg-[var(--cp-surface)] transition-colors',
        isDragOver ? 'ring-2 ring-inset ring-[var(--cp-accent)]' : '',
      ].join(' ')}
    >
      {/* Brand header */}
      <div className="flex items-center justify-between border-b border-[var(--cp-border)] px-4 py-3.5">
        <div className="flex items-center gap-2.5">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[var(--cp-accent-soft)] text-[var(--cp-accent)]">
            <Music2 className="h-4.5 w-4.5" />
          </div>
          <div>
            <div className="flex items-center gap-1.5">
              <span className="text-sm font-bold tracking-tight">ChordPad</span>
              <span
                className="inline-flex items-center gap-1 rounded-full bg-emerald-500/12 px-1.5 py-0.5 text-[10px] font-medium text-emerald-500"
                title={t.offlineReady}
              >
                <WifiOff className="h-2.5 w-2.5" />
                offline
              </span>
            </div>
            <p className="text-[11px] text-[var(--cp-muted)]">{t.appTagline}</p>
          </div>
        </div>
        <button
          type="button"
          onClick={onCloseMobile}
          aria-label={t.close}
          className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-[var(--cp-muted)] hover:bg-[var(--cp-surface-2)] lg:hidden"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* Mode tabs */}
      <div className="grid grid-cols-2 gap-1 border-b border-[var(--cp-border)] p-2">
        <button
          type="button"
          onClick={() => setActiveView('editor')}
          className={[
            'flex items-center justify-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium transition-colors',
            activeView === 'editor'
              ? 'bg-[var(--cp-accent-soft)] text-[var(--cp-accent)]'
              : 'text-[var(--cp-muted)] hover:bg-[var(--cp-surface-2)] hover:text-[var(--cp-text)]',
          ].join(' ')}
        >
          <Music2 className="h-3.5 w-3.5" />
          {t.songs}
          <span className="ml-0.5 rounded-full bg-[var(--cp-surface-2)] px-1.5 text-[10px] text-[var(--cp-muted)]">
            {songs.length}
          </span>
        </button>
        <button
          type="button"
          onClick={() => setActiveView('setlists')}
          className={[
            'flex items-center justify-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium transition-colors',
            activeView === 'setlists'
              ? 'bg-[var(--cp-accent-soft)] text-[var(--cp-accent)]'
              : 'text-[var(--cp-muted)] hover:bg-[var(--cp-surface-2)] hover:text-[var(--cp-text)]',
          ].join(' ')}
        >
          <ListMusic className="h-3.5 w-3.5" />
          {t.setlists}
          <span className="ml-0.5 rounded-full bg-[var(--cp-surface-2)] px-1.5 text-[10px] text-[var(--cp-muted)]">
            {setlists.length}
          </span>
        </button>
      </div>

      {/* Search & create */}
      <div className="space-y-2 border-b border-[var(--cp-border)] p-3">
        <div className="relative">
          <Search className="pointer-events-none absolute left-2.5 top-2.5 h-3.5 w-3.5 text-[var(--cp-muted)]" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t.searchPlaceholder}
            aria-label={t.searchPlaceholder}
            className="w-full rounded-lg border border-[var(--cp-border)] bg-[var(--cp-bg)] py-1.5 pl-8 pr-2.5 text-xs text-[var(--cp-text)] placeholder:text-[var(--cp-muted)] focus:border-[var(--cp-accent)] focus:outline-none"
          />
        </div>
        <button
          type="button"
          onClick={async () => {
            if (activeView === 'setlists') {
              await createNewSetlist();
            } else {
              await createNewSong();
            }
            onCloseMobile();
          }}
          className="flex w-full items-center justify-center gap-1.5 rounded-lg bg-[var(--cp-accent)] px-3 py-1.5 text-xs font-semibold text-zinc-950 hover:opacity-95 transition-opacity"
        >
          <Plus className="h-3.5 w-3.5" />
          {activeView === 'setlists' ? t.newSetlist : t.newSong}
        </button>
      </div>

      {/* List */}
      <div className="flex-1 overflow-y-auto p-2">
        {activeView === 'editor' ? (
          filteredSongs.length === 0 ? (
            <p className="px-3 py-6 text-center text-xs text-[var(--cp-muted)]">
              {t.noSongsMatch}
            </p>
          ) : (
            <ul className="space-y-1">
              {filteredSongs.map((song) => {
                const isActive = song.id === activeSongId;
                const displayKey = song.key || detectKey(parseSong(song.content))?.display;
                return (
                  <li key={song.id} className="group relative">
                    <button
                      type="button"
                      onClick={() => {
                        selectSong(song.id);
                        onCloseMobile();
                      }}
                      className={[
                        'flex w-full items-start justify-between gap-2 rounded-lg px-2.5 py-2 text-left transition-colors',
                        isActive
                          ? 'bg-[var(--cp-accent-soft)] text-[var(--cp-text)]'
                          : 'hover:bg-[var(--cp-surface-2)]',
                      ].join(' ')}
                    >
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-xs font-semibold">{song.title}</p>
                        <p className="truncate text-[11px] text-[var(--cp-muted)]">
                          {song.artist || '—'}
                        </p>
                      </div>
                      <div className="flex shrink-0 items-center gap-1">
                        {displayKey && (
                          <span className="rounded bg-[var(--cp-surface-2)] px-1.5 py-0.5 font-mono text-[10px] font-bold text-[var(--cp-chord)]">
                            {displayKey}
                          </span>
                        )}
                        {song.capo > 0 && (
                          <span className="rounded bg-[var(--cp-surface-2)] px-1 py-0.5 font-mono text-[10px] text-[var(--cp-muted)]">
                            C{song.capo}
                          </span>
                        )}
                      </div>
                    </button>
                    {songs.length > 1 && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          if (window.confirm(t.deleteSongConfirm)) {
                            void deleteSong(song.id);
                          }
                        }}
                        aria-label={`${t.delete} ${song.title}`}
                        className="absolute right-1.5 bottom-1.5 hidden rounded p-1 text-[var(--cp-muted)] hover:bg-[var(--cp-bg)] hover:text-[var(--cp-danger)] group-hover:inline-flex"
                      >
                        <Trash2 className="h-3 w-3" />
                      </button>
                    )}
                  </li>
                );
              })}
            </ul>
          )
        ) : filteredSetlists.length === 0 ? (
          <p className="px-3 py-6 text-center text-xs text-[var(--cp-muted)]">
            {t.noSongsMatch}
          </p>
        ) : (
          <ul className="space-y-1">
            {filteredSetlists.map((sl) => {
              const isActive = sl.id === activeSetlistId;
              return (
                <li key={sl.id} className="group relative">
                  <button
                    type="button"
                    onClick={() => {
                      selectSetlist(sl.id);
                      onCloseMobile();
                    }}
                    className={[
                      'flex w-full items-start justify-between gap-2 rounded-lg px-2.5 py-2 text-left transition-colors',
                      isActive
                        ? 'bg-[var(--cp-accent-soft)] text-[var(--cp-text)]'
                        : 'hover:bg-[var(--cp-surface-2)]',
                    ].join(' ')}
                  >
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-xs font-semibold">{sl.name}</p>
                      <p className="truncate text-[11px] text-[var(--cp-muted)]">
                        {sl.items.length} {t.songs.toLowerCase()}
                        {sl.date ? ` • ${sl.date}` : ''}
                      </p>
                    </div>
                  </button>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      void deleteSetlist(sl.id);
                    }}
                    aria-label={`${t.delete} ${sl.name}`}
                    className="absolute right-1.5 top-2 hidden rounded p-1 text-[var(--cp-muted)] hover:bg-[var(--cp-bg)] hover:text-[var(--cp-danger)] group-hover:inline-flex"
                  >
                    <Trash2 className="h-3 w-3" />
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </div>

      {/* Footer import / export */}
      <div className="border-t border-[var(--cp-border)] p-2.5 space-y-1.5">
        <input
          ref={fileInputRef}
          type="file"
          multiple
          accept=".cho,.chordpro,.chopro,.pro,.txt,.json"
          className="hidden"
          onChange={(e) => {
            if (e.target.files && e.target.files.length > 0) {
              void handleImport(e.target.files);
              e.target.value = '';
            }
          }}
        />
        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          className="flex w-full items-center justify-center gap-1.5 rounded-lg border border-[var(--cp-border)] bg-[var(--cp-bg)] px-2.5 py-1.5 text-xs font-medium text-[var(--cp-text)] hover:bg-[var(--cp-surface-2)]"
        >
          <Upload className="h-3.5 w-3.5" />
          {t.importFiles}
        </button>
        <button
          type="button"
          onClick={() => void downloadBackup()}
          className="flex w-full items-center justify-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium text-[var(--cp-muted)] hover:bg-[var(--cp-surface-2)] hover:text-[var(--cp-text)]"
        >
          <Download className="h-3.5 w-3.5" />
          {t.exportBackup}
        </button>
      </div>
    </aside>
  );

  return (
    <>
      <div className="no-print hidden h-full shrink-0 lg:block">{content}</div>
      {mobileOpen && (
        <div className="no-print fixed inset-0 z-40 flex lg:hidden">
          <div className="relative z-10 h-full shadow-2xl">{content}</div>
          <button
            type="button"
            aria-label={t.close}
            onClick={onCloseMobile}
            className="flex-1 bg-black/55 backdrop-blur-xs"
          />
        </div>
      )}
    </>
  );
}
