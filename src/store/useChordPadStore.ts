import { create } from 'zustand';
import {
  detectKey,
  mod12,
  parseKey,
  parseSong,
  transposeChordProText,
  type EnharmonicPreference,
} from '@/core/music';
import { parseShareHash, type SharePayload } from '@/core/share';
import {
  createId,
  createSongFromRawText,
  DEFAULT_SETTINGS,
  deleteSetlist as dbDeleteSetlist,
  deleteSong as dbDeleteSong,
  exportBackup,
  getSettings,
  importBackup,
  listSetlists,
  listSongs,
  saveSetlist as dbSaveSetlist,
  saveSettings as dbSaveSettings,
  saveSong as dbSaveSong,
  seedIfEmpty,
  type AppSettings,
  type SetlistItem,
  type SetlistRecord,
  type SongRecord,
} from '@/core/storage';

export type MainView = 'editor' | 'setlists';

export interface StageContext {
  active: boolean;
  setlistId?: string;
  songIds: string[];
  currentIndex: number;
  /** Temporary ad-hoc songs (e.g., from a shared link not yet saved) */
  ephemeralSongs?: SongRecord[];
  /** Per-index overrides from a setlist */
  overrides?: Array<{ keyOverride?: string; capoOverride?: number; notes?: string }>;
}

export interface PrintContext {
  open: boolean;
  mode: 'song' | 'setlist';
  songId?: string;
  setlistId?: string;
}

interface ChordPadState {
  initialized: boolean;
  songs: SongRecord[];
  setlists: SetlistRecord[];
  settings: AppSettings;

  activeView: MainView;
  activeSongId: string | null;
  activeSetlistId: string | null;

  /** Non-destructive live transpose semitone offset for active song in editor */
  transposeOffset: number;
  /** Optional explicit enharmonic target key selected directly from Key Picker (e.g. Gb vs F#) */
  transposeTargetKey: string | null;
  /** Non-destructive live capo preview for active song */
  capoOverride: number | null;

  /** Active shared payload decoded from #s=... */
  sharedPayload: SharePayload | null;

  stage: StageContext;
  print: PrintContext;
  shareModalTarget: { kind: 'song'; id: string } | { kind: 'setlist'; id: string } | null;
  audioToolOpen: boolean;
  commandPaletteOpen: boolean;
  toastMessage: string | null;

  // Actions
  init: () => Promise<void>;
  setActiveView: (view: MainView) => void;
  selectSong: (id: string) => void;
  selectSetlist: (id: string) => void;
  createNewSong: () => Promise<SongRecord>;
  updateActiveSong: (patch: Partial<SongRecord>) => Promise<void>;
  deleteSong: (id: string) => Promise<void>;

  setTransposeOffset: (offset: number, targetKey?: string | null) => void;
  setCapoOverride: (capo: number | null) => void;
  commitTransposeToActiveSong: (preference?: EnharmonicPreference) => Promise<void>;

  createNewSetlist: (name?: string) => Promise<SetlistRecord>;
  updateSetlist: (setlist: SetlistRecord) => Promise<void>;
  deleteSetlist: (id: string) => Promise<void>;
  addSongToSetlist: (setlistId: string, songId: string) => Promise<void>;
  removeItemFromSetlist: (setlistId: string, itemId: string) => Promise<void>;
  moveSetlistItem: (setlistId: string, fromIndex: number, toIndex: number) => Promise<void>;
  updateSetlistItem: (setlistId: string, itemId: string, patch: Partial<SetlistItem>) => Promise<void>;

  updateSettings: (patch: Partial<AppSettings>) => Promise<void>;
  importFiles: (files: FileList | File[]) => Promise<number>;
  downloadBackup: () => Promise<void>;

  openStageForSong: (song: SongRecord, overrides?: { keyOverride?: string; capoOverride?: number }) => void;
  openStageForSetlist: (setlistId: string, startIndex?: number) => void;
  setStageIndex: (index: number) => void;
  closeStage: () => void;

  openPrintSong: (songId: string) => void;
  openPrintSetlist: (setlistId: string) => void;
  closePrint: () => void;

  openShareModal: (target: { kind: 'song'; id: string } | { kind: 'setlist'; id: string } | null) => void;
  saveSharedToLibrary: () => Promise<void>;
  dismissSharedPayload: () => void;

  setAudioToolOpen: (open: boolean) => void;
  setCommandPaletteOpen: (open: boolean) => void;
  showToast: (msg: string) => void;
}

let toastTimer: ReturnType<typeof setTimeout> | null = null;

function applyDocumentTheme(theme: AppSettings['theme']) {
  if (typeof document === 'undefined') return;
  document.documentElement.dataset.theme = theme;
}

export const useChordPadStore = create<ChordPadState>((set, get) => ({
  initialized: false,
  songs: [],
  setlists: [],
  settings: DEFAULT_SETTINGS,

  activeView: 'editor',
  activeSongId: null,
  activeSetlistId: null,
  transposeOffset: 0,
  transposeTargetKey: null,
  capoOverride: null,
  sharedPayload: null,

  stage: {
    active: false,
    songIds: [],
    currentIndex: 0,
  },
  print: {
    open: false,
    mode: 'song',
  },
  shareModalTarget: null,
  audioToolOpen: false,
  commandPaletteOpen: false,
  toastMessage: null,

  init: async () => {
    if (get().initialized) return;
    await seedIfEmpty();
    const [songs, setlists, settings] = await Promise.all([
      listSongs(),
      listSetlists(),
      getSettings(),
    ]);

    applyDocumentTheme(settings.theme);

    const hashPayload =
      typeof window !== 'undefined' ? parseShareHash(window.location.hash) : null;

    set({
      initialized: true,
      songs,
      setlists,
      settings,
      activeSongId: songs[0]?.id ?? null,
      activeSetlistId: setlists[0]?.id ?? null,
      sharedPayload: hashPayload,
    });

    if (typeof window !== 'undefined') {
      window.addEventListener('hashchange', () => {
        const nextShared = parseShareHash(window.location.hash);
        if (nextShared) {
          set({
            sharedPayload: nextShared,
            shareModalTarget: null,
            print: { open: false, mode: 'song' },
            commandPaletteOpen: false,
            audioToolOpen: false,
          });
        }
      });
    }
  },

  setActiveView: (view) => set({ activeView: view }),

  selectSong: (id) =>
    set({
      activeSongId: id,
      activeView: 'editor',
      transposeOffset: 0,
      transposeTargetKey: null,
      capoOverride: null,
    }),

  selectSetlist: (id) =>
    set({
      activeSetlistId: id,
      activeView: 'setlists',
    }),

  createNewSong: async () => {
    const now = Date.now();
    const isEn = get().settings.locale === 'en';
    const title = isEn ? 'Untitled Song' : 'Nova Música';
    const song: SongRecord = {
      id: createId('song'),
      title,
      artist: '',
      key: 'G',
      capo: 0,
      tempo: 90,
      timeSignature: '4/4',
      tags: [],
      createdAt: now,
      updatedAt: now,
      content: `{title: ${title}}
{key: G}
{tempo: 90}
{time: 4/4}

{start_of_verse: ${isEn ? 'Verse 1' : 'Verso 1'}}
[G]   [D/F#]   [Em7]   [C9]
{end_of_verse}
`,
    };
    set((state) => ({
      songs: [song, ...state.songs],
      activeSongId: song.id,
      activeView: 'editor',
      transposeOffset: 0,
      transposeTargetKey: null,
      capoOverride: null,
    }));
    const saved = await dbSaveSong(song);
    set((state) => ({
      songs: state.songs.map((s) => (s.id === saved.id ? { ...s, updatedAt: saved.updatedAt } : s)),
    }));
    return saved;
  },

  updateActiveSong: async (patch) => {
    const state = get();
    const current = state.songs.find((s) => s.id === state.activeSongId);
    if (!current) return;

    const merged: SongRecord = {
      ...current,
      ...patch,
      updatedAt: Date.now(),
    };

    // Sync lightweight metadata from ChordPro directives when content changes
    if (patch.content !== undefined && patch.title === undefined) {
      const parsed = parseSong(patch.content);
      if (parsed.metadata.title) merged.title = parsed.metadata.title;
      if (parsed.metadata.artist !== undefined) merged.artist = parsed.metadata.artist;
      if (parsed.metadata.key) merged.key = parsed.metadata.key;
      if (parsed.metadata.capo !== undefined) merged.capo = parsed.metadata.capo;
      if (parsed.metadata.tempo !== undefined) merged.tempo = parsed.metadata.tempo;
      if (parsed.metadata.timeSignature !== undefined) {
        merged.timeSignature = parsed.metadata.timeSignature;
      }
      if (parsed.metadata.tags) merged.tags = parsed.metadata.tags;
    }

    set((s) => ({
      songs: s.songs.map((item) => (item.id === merged.id ? merged : item)),
    }));
    await dbSaveSong(merged);
  },

  deleteSong: async (id) => {
    await dbDeleteSong(id);
    // Also clean references from setlists
    const updatedSetlists: SetlistRecord[] = [];
    for (const sl of get().setlists) {
      if (sl.items.some((it) => it.songId === id)) {
        const cleaned = {
          ...sl,
          items: sl.items.filter((it) => it.songId !== id),
          updatedAt: Date.now(),
        };
        await dbSaveSetlist(cleaned);
        updatedSetlists.push(cleaned);
      } else {
        updatedSetlists.push(sl);
      }
    }

    set((state) => {
      const remaining = state.songs.filter((s) => s.id !== id);
      const nextActive =
        state.activeSongId === id ? (remaining[0]?.id ?? null) : state.activeSongId;
      return {
        songs: remaining,
        setlists: updatedSetlists,
        activeSongId: nextActive,
        transposeOffset: 0,
        transposeTargetKey: null,
        capoOverride: null,
      };
    });
  },

  setTransposeOffset: (offset, targetKey = null) =>
    set({ transposeOffset: offset, transposeTargetKey: targetKey }),

  setCapoOverride: (capo) => set({ capoOverride: capo }),

  commitTransposeToActiveSong: async (pref) => {
    const state = get();
    const song = state.songs.find((s) => s.id === state.activeSongId);
    if (!song) return;

    const sourceKey = detectKey(parseSong(song.content));
    const parsedExplicitTarget = state.transposeTargetKey
      ? parseKey(state.transposeTargetKey)
      : null;
    const explicitTargetKey =
      parsedExplicitTarget &&
      (!sourceKey ||
        (parsedExplicitTarget.root.pitchClass ===
          mod12(sourceKey.root.pitchClass + state.transposeOffset) &&
          parsedExplicitTarget.mode === sourceKey.mode))
        ? parsedExplicitTarget
        : null;
    if (state.transposeOffset === 0 && !explicitTargetKey) return;

    const preference = pref ?? (explicitTargetKey ? 'auto' : state.settings.enharmonicPreference);
    const nextContent = transposeChordProText(song.content, state.transposeOffset, {
      ...(explicitTargetKey ? { targetKey: explicitTargetKey } : {}),
      preference,
    });
    const parsed = parseSong(nextContent);
    const nextKey =
      explicitTargetKey?.display ?? parsed.metadata.key ?? detectKey(parsed)?.display ?? song.key;

    await state.updateActiveSong({
      content: nextContent,
      key: nextKey,
    });
    set({ transposeOffset: 0, transposeTargetKey: null });
    get().showToast(
      state.settings.locale === 'en'
        ? `Transposed permanently to ${nextKey ?? ''}`
        : `Cifra transposta definitivamente para ${nextKey ?? ''}`,
    );
  },

  createNewSetlist: async (name) => {
    const now = Date.now();
    const isEn = get().settings.locale === 'en';
    const record: SetlistRecord = {
      id: createId('setlist'),
      name: name?.trim() || (isEn ? 'New Setlist' : 'Novo Repertório'),
      date: new Date().toISOString().slice(0, 10),
      notes: '',
      items: [],
      createdAt: now,
      updatedAt: now,
    };
    set((state) => ({
      setlists: [record, ...state.setlists],
      activeSetlistId: record.id,
      activeView: 'setlists',
    }));
    const saved = await dbSaveSetlist(record);
    return saved;
  },

  updateSetlist: async (setlist) => {
    const saved = await dbSaveSetlist(setlist);
    set((state) => ({
      setlists: state.setlists.map((s) => (s.id === saved.id ? saved : s)),
    }));
  },

  deleteSetlist: async (id) => {
    await dbDeleteSetlist(id);
    set((state) => {
      const remaining = state.setlists.filter((s) => s.id !== id);
      return {
        setlists: remaining,
        activeSetlistId:
          state.activeSetlistId === id ? (remaining[0]?.id ?? null) : state.activeSetlistId,
      };
    });
  },

  addSongToSetlist: async (setlistId, songId) => {
    const sl = get().setlists.find((s) => s.id === setlistId);
    if (!sl) return;
    const item: SetlistItem = {
      id: createId('item'),
      songId,
    };
    await get().updateSetlist({
      ...sl,
      items: [...sl.items, item],
    });
  },

  removeItemFromSetlist: async (setlistId, itemId) => {
    const sl = get().setlists.find((s) => s.id === setlistId);
    if (!sl) return;
    await get().updateSetlist({
      ...sl,
      items: sl.items.filter((it) => it.id !== itemId),
    });
  },

  moveSetlistItem: async (setlistId, fromIndex, toIndex) => {
    const sl = get().setlists.find((s) => s.id === setlistId);
    if (!sl) return;
    if (toIndex < 0 || toIndex >= sl.items.length || fromIndex === toIndex) return;
    const items = [...sl.items];
    const [moved] = items.splice(fromIndex, 1);
    if (!moved) return;
    items.splice(toIndex, 0, moved);
    await get().updateSetlist({ ...sl, items });
  },

  updateSetlistItem: async (setlistId, itemId, patch) => {
    const sl = get().setlists.find((s) => s.id === setlistId);
    if (!sl) return;
    await get().updateSetlist({
      ...sl,
      items: sl.items.map((it) => (it.id === itemId ? { ...it, ...patch } : it)),
    });
  },

  updateSettings: async (patch) => {
    const next = { ...get().settings, ...patch };
    applyDocumentTheme(next.theme);
    set({ settings: next });
    await dbSaveSettings(next);
  },

  importFiles: async (files) => {
    const fileArray = Array.from(files);
    let count = 0;

    for (const file of fileArray) {
      const text = await file.text();
      if (file.name.toLowerCase().endsWith('.json')) {
        const parsed = JSON.parse(text) as unknown;
        const result = await importBackup(parsed);
        count += result.songsImported + result.setlistsImported;
      } else {
        const song = createSongFromRawText(file.name, text);
        await dbSaveSong(song);
        count += 1;
      }
    }

    const [songs, setlists] = await Promise.all([listSongs(), listSetlists()]);
    set({
      songs,
      setlists,
      activeSongId: songs[0]?.id ?? get().activeSongId,
      transposeOffset: 0,
      transposeTargetKey: null,
      capoOverride: null,
    });
    return count;
  },

  downloadBackup: async () => {
    const backup = await exportBackup();
    const blob = new Blob([JSON.stringify(backup, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `chordpad-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  },

  openStageForSong: (song, overrides) => {
    const existsInLib = get().songs.some((s) => s.id === song.id);
    set({
      stage: {
        active: true,
        songIds: [song.id],
        currentIndex: 0,
        ephemeralSongs: existsInLib ? undefined : [song],
        overrides: overrides ? [overrides] : undefined,
      },
    });
  },

  openStageForSetlist: (setlistId, startIndex = 0) => {
    const sl = get().setlists.find((s) => s.id === setlistId);
    if (!sl || sl.items.length === 0) return;
    set({
      stage: {
        active: true,
        setlistId: sl.id,
        songIds: sl.items.map((it) => it.songId),
        currentIndex: Math.max(0, Math.min(sl.items.length - 1, startIndex)),
        overrides: sl.items.map((it) => ({
          keyOverride: it.keyOverride,
          capoOverride: it.capoOverride,
          notes: it.notes,
        })),
      },
    });
  },

  setStageIndex: (index) =>
    set((state) => ({
      stage: {
        ...state.stage,
        currentIndex: Math.max(0, Math.min(state.stage.songIds.length - 1, index)),
      },
    })),

  closeStage: () =>
    set({
      stage: {
        active: false,
        songIds: [],
        currentIndex: 0,
      },
    }),

  openPrintSong: (songId) => set({ print: { open: true, mode: 'song', songId } }),

  openPrintSetlist: (setlistId) => set({ print: { open: true, mode: 'setlist', setlistId } }),

  closePrint: () => set({ print: { open: false, mode: 'song' } }),

  openShareModal: (target) => set({ shareModalTarget: target }),

  saveSharedToLibrary: async () => {
    const payload = get().sharedPayload;
    if (!payload) return;

    const now = Date.now();
    if (payload.kind === 'song') {
      const record: SongRecord = {
        id: createId('song'),
        title: payload.title,
        artist: payload.artist ?? '',
        content: payload.content,
        key: payload.key,
        capo: payload.capo ?? 0,
        tempo: payload.tempo,
        timeSignature: payload.timeSignature,
        tags: payload.tags ?? [],
        createdAt: now,
        updatedAt: now,
      };
      const saved = await dbSaveSong(record);
      if (typeof window !== 'undefined') {
        window.history.replaceState(null, '', window.location.pathname + window.location.search);
      }
      set((state) => ({
        songs: [saved, ...state.songs],
        activeSongId: saved.id,
        activeView: 'editor',
        sharedPayload: null,
        transposeOffset: 0,
        transposeTargetKey: null,
        capoOverride: null,
      }));
      get().showToast(
        get().settings.locale === 'en'
          ? `"${saved.title}" saved to your library!`
          : `"${saved.title}" salva na sua biblioteca!`,
      );
      return;
    }

    // Shared setlist: save each song + setlist
    const createdItems: SetlistItem[] = [];
    const newSongs: SongRecord[] = [];

    for (const s of payload.songs) {
      const record: SongRecord = {
        id: createId('song'),
        title: s.title,
        artist: s.artist ?? '',
        content: s.content,
        key: s.key,
        capo: s.capo ?? 0,
        tempo: s.tempo,
        timeSignature: s.timeSignature,
        tags: [],
        createdAt: now,
        updatedAt: now,
      };
      const saved = await dbSaveSong(record);
      newSongs.push(saved);
      createdItems.push({
        id: createId('item'),
        songId: saved.id,
        keyOverride: s.keyOverride,
        capoOverride: s.capoOverride,
        notes: s.notes,
      });
    }

    const setlist: SetlistRecord = {
      id: createId('setlist'),
      name: payload.name,
      date: payload.date,
      notes: payload.notes,
      items: createdItems,
      createdAt: now,
      updatedAt: now,
    };
    const savedSetlist = await dbSaveSetlist(setlist);

    if (typeof window !== 'undefined') {
      window.history.replaceState(null, '', window.location.pathname + window.location.search);
    }

    set((state) => ({
      songs: [...newSongs, ...state.songs],
      setlists: [savedSetlist, ...state.setlists],
      activeSetlistId: savedSetlist.id,
      activeView: 'setlists',
      sharedPayload: null,
    }));

    get().showToast(
      get().settings.locale === 'en'
        ? `Setlist "${savedSetlist.name}" imported!`
        : `Repertório "${savedSetlist.name}" importado!`,
    );
  },

  dismissSharedPayload: () => {
    if (typeof window !== 'undefined') {
      window.history.replaceState(null, '', window.location.pathname + window.location.search);
    }
    set({ sharedPayload: null });
  },

  setAudioToolOpen: (open) => set({ audioToolOpen: open }),

  setCommandPaletteOpen: (open) => set({ commandPaletteOpen: open }),

  showToast: (msg) => {
    if (toastTimer) clearTimeout(toastTimer);
    set({ toastMessage: msg });
    toastTimer = setTimeout(() => {
      set({ toastMessage: null });
    }, 3200);
  },
}));
