import { openDB, type DBSchema, type IDBPDatabase } from 'idb';
import { convertPlainTextToChordPro, detectFormat, parseSong } from '@/core/music';
import { SEED_SETLISTS, SEED_SONGS } from './seeds';
import {
  DEFAULT_SETTINGS,
  type AppSettings,
  type ChordPadBackup,
  type SetlistRecord,
  type SongRecord,
} from './types';

interface ChordPadDB extends DBSchema {
  songs: {
    key: string;
    value: SongRecord;
    indexes: { 'by-updated': number };
  };
  setlists: {
    key: string;
    value: SetlistRecord;
    indexes: { 'by-updated': number };
  };
  meta: {
    key: string;
    value: unknown;
  };
}

const DB_NAME = 'chordpad-db';
const DB_VERSION = 1;
const SETTINGS_KEY = 'app-settings';
const SEEDED_KEY = 'seeded-v1';

// In-memory fallback when IndexedDB is unavailable (e.g., strict private browsing)
class MemoryFallbackStore {
  songs = new Map<string, SongRecord>();
  setlists = new Map<string, SetlistRecord>();
  meta = new Map<string, unknown>();
}

let dbPromise: Promise<IDBPDatabase<ChordPadDB>> | null = null;
let memoryFallback: MemoryFallbackStore | null = null;

function isIndexedDbAvailable(): boolean {
  return typeof indexedDB !== 'undefined';
}

async function getDb(): Promise<IDBPDatabase<ChordPadDB> | null> {
  if (!isIndexedDbAvailable()) {
    if (!memoryFallback) memoryFallback = new MemoryFallbackStore();
    return null;
  }
  if (!dbPromise) {
    dbPromise = openDB<ChordPadDB>(DB_NAME, DB_VERSION, {
      upgrade(db) {
        if (!db.objectStoreNames.contains('songs')) {
          const songStore = db.createObjectStore('songs', { keyPath: 'id' });
          songStore.createIndex('by-updated', 'updatedAt');
        }
        if (!db.objectStoreNames.contains('setlists')) {
          const setlistStore = db.createObjectStore('setlists', { keyPath: 'id' });
          setlistStore.createIndex('by-updated', 'updatedAt');
        }
        if (!db.objectStoreNames.contains('meta')) {
          db.createObjectStore('meta');
        }
      },
    }).catch(() => {
      if (!memoryFallback) memoryFallback = new MemoryFallbackStore();
      return null as unknown as IDBPDatabase<ChordPadDB>;
    });
  }
  return dbPromise;
}

export async function resetDbConnectionForTests(): Promise<void> {
  if (dbPromise) {
    const db = await dbPromise.catch(() => null);
    db?.close();
  }
  dbPromise = null;
  memoryFallback = null;
}

export function createId(prefix = 'id'): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}-${crypto.randomUUID()}`;
  }
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 9)}`;
}

export async function seedIfEmpty(): Promise<boolean> {
  const db = await getDb();
  if (!db && memoryFallback) {
    if (memoryFallback.meta.get(SEEDED_KEY)) return false;
    for (const s of SEED_SONGS) memoryFallback.songs.set(s.id, s);
    for (const sl of SEED_SETLISTS) memoryFallback.setlists.set(sl.id, sl);
    memoryFallback.meta.set(SEEDED_KEY, true);
    return true;
  }

  if (!db) return false;
  const alreadySeeded = await db.get('meta', SEEDED_KEY);
  const existingCount = await db.count('songs');
  if (alreadySeeded || existingCount > 0) return false;

  const tx = db.transaction(['songs', 'setlists', 'meta'], 'readwrite');
  for (const song of SEED_SONGS) {
    await tx.objectStore('songs').put(song);
  }
  for (const setlist of SEED_SETLISTS) {
    await tx.objectStore('setlists').put(setlist);
  }
  await tx.objectStore('meta').put(true, SEEDED_KEY);
  await tx.done;
  return true;
}

export async function listSongs(): Promise<SongRecord[]> {
  const db = await getDb();
  const songs = db
    ? await db.getAll('songs')
    : Array.from(memoryFallback?.songs.values() ?? []);
  return songs.sort((a, b) => b.updatedAt - a.updatedAt);
}

export async function getSong(id: string): Promise<SongRecord | undefined> {
  const db = await getDb();
  if (!db) return memoryFallback?.songs.get(id);
  return db.get('songs', id);
}

export async function saveSong(song: SongRecord): Promise<SongRecord> {
  const record: SongRecord = {
    ...song,
    updatedAt: Date.now(),
  };
  const db = await getDb();
  if (!db) {
    memoryFallback?.songs.set(record.id, record);
    return record;
  }
  await db.put('songs', record);
  return record;
}

export async function deleteSong(id: string): Promise<void> {
  const db = await getDb();
  if (!db) {
    memoryFallback?.songs.delete(id);
    return;
  }
  await db.delete('songs', id);
}

export async function listSetlists(): Promise<SetlistRecord[]> {
  const db = await getDb();
  const list = db
    ? await db.getAll('setlists')
    : Array.from(memoryFallback?.setlists.values() ?? []);
  return list.sort((a, b) => b.updatedAt - a.updatedAt);
}

export async function getSetlist(id: string): Promise<SetlistRecord | undefined> {
  const db = await getDb();
  if (!db) return memoryFallback?.setlists.get(id);
  return db.get('setlists', id);
}

export async function saveSetlist(setlist: SetlistRecord): Promise<SetlistRecord> {
  const record: SetlistRecord = {
    ...setlist,
    updatedAt: Date.now(),
  };
  const db = await getDb();
  if (!db) {
    memoryFallback?.setlists.set(record.id, record);
    return record;
  }
  await db.put('setlists', record);
  return record;
}

export async function deleteSetlist(id: string): Promise<void> {
  const db = await getDb();
  if (!db) {
    memoryFallback?.setlists.delete(id);
    return;
  }
  await db.delete('setlists', id);
}

export async function getSettings(): Promise<AppSettings> {
  const db = await getDb();
  const saved = db
    ? ((await db.get('meta', SETTINGS_KEY)) as Partial<AppSettings> | undefined)
    : (memoryFallback?.meta.get(SETTINGS_KEY) as Partial<AppSettings> | undefined);
  return { ...DEFAULT_SETTINGS, ...(saved ?? {}) };
}

export async function saveSettings(settings: AppSettings): Promise<AppSettings> {
  const db = await getDb();
  if (!db) {
    memoryFallback?.meta.set(SETTINGS_KEY, settings);
    return settings;
  }
  await db.put('meta', settings, SETTINGS_KEY);
  return settings;
}

export async function exportBackup(): Promise<ChordPadBackup> {
  const [songs, setlists] = await Promise.all([listSongs(), listSetlists()]);
  return {
    app: 'chordpad',
    version: 1,
    exportedAt: new Date().toISOString(),
    songs,
    setlists,
  };
}

export function validateBackup(raw: unknown): ChordPadBackup {
  if (!raw || typeof raw !== 'object') {
    throw new Error('Invalid backup payload.');
  }
  const obj = raw as Record<string, unknown>;
  if (obj.app !== 'chordpad' || obj.version !== 1) {
    throw new Error('Unsupported ChordPad backup format or version.');
  }
  if (!Array.isArray(obj.songs) || !Array.isArray(obj.setlists)) {
    throw new Error('Backup must contain songs and setlists arrays.');
  }
  const songs: SongRecord[] = obj.songs
    .filter((s): s is Record<string, unknown> => Boolean(s && typeof s === 'object'))
    .map((s) => ({
      id: typeof s.id === 'string' && s.id ? s.id : createId('song'),
      title: typeof s.title === 'string' && s.title.trim() ? s.title.trim() : 'Untitled Song',
      artist: typeof s.artist === 'string' ? s.artist : '',
      content: typeof s.content === 'string' ? s.content : '',
      key: typeof s.key === 'string' ? s.key : undefined,
      capo: typeof s.capo === 'number' ? Math.max(0, Math.min(11, Math.round(s.capo))) : 0,
      tempo: typeof s.tempo === 'number' && s.tempo > 0 ? s.tempo : undefined,
      timeSignature: typeof s.timeSignature === 'string' ? s.timeSignature : undefined,
      tags: Array.isArray(s.tags) ? s.tags.filter((t): t is string => typeof t === 'string') : [],
      createdAt: typeof s.createdAt === 'number' ? s.createdAt : Date.now(),
      updatedAt: typeof s.updatedAt === 'number' ? s.updatedAt : Date.now(),
    }));

  const setlists: SetlistRecord[] = obj.setlists
    .filter((sl): sl is Record<string, unknown> => Boolean(sl && typeof sl === 'object'))
    .map((sl) => ({
      id: typeof sl.id === 'string' && sl.id ? sl.id : createId('setlist'),
      name: typeof sl.name === 'string' && sl.name.trim() ? sl.name.trim() : 'Imported Setlist',
      date: typeof sl.date === 'string' ? sl.date : undefined,
      notes: typeof sl.notes === 'string' ? sl.notes : undefined,
      items: Array.isArray(sl.items)
        ? sl.items
            .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === 'object'))
            .map((item) => ({
              id: typeof item.id === 'string' && item.id ? item.id : createId('item'),
              songId: typeof item.songId === 'string' ? item.songId : '',
              keyOverride: typeof item.keyOverride === 'string' ? item.keyOverride : undefined,
              capoOverride:
                typeof item.capoOverride === 'number'
                  ? Math.max(0, Math.min(11, Math.round(item.capoOverride)))
                  : undefined,
              notes: typeof item.notes === 'string' ? item.notes : undefined,
            }))
            .filter((item) => item.songId.length > 0)
        : [],
      createdAt: typeof sl.createdAt === 'number' ? sl.createdAt : Date.now(),
      updatedAt: typeof sl.updatedAt === 'number' ? sl.updatedAt : Date.now(),
    }));

  return {
    app: 'chordpad',
    version: 1,
    exportedAt: typeof obj.exportedAt === 'string' ? obj.exportedAt : new Date().toISOString(),
    songs,
    setlists,
  };
}

export async function importBackup(raw: unknown): Promise<{ songsImported: number; setlistsImported: number }> {
  const backup = validateBackup(raw);
  for (const song of backup.songs) {
    await saveSong(song);
  }
  for (const setlist of backup.setlists) {
    await saveSetlist(setlist);
  }
  return {
    songsImported: backup.songs.length,
    setlistsImported: backup.setlists.length,
  };
}

export function createSongFromRawText(filename: string, rawContent: string): SongRecord {
  const format = detectFormat(rawContent);
  const content = format === 'plaintext' ? convertPlainTextToChordPro(rawContent) : rawContent;
  const doc = parseSong(content, 'chordpro');
  const baseName = filename.replace(/\.(cho|chordpro|chopro|pro|txt)$/i, '').trim();
  const now = Date.now();

  return {
    id: createId('song'),
    title: doc.metadata.title || baseName || 'Nova Música',
    artist: doc.metadata.artist || '',
    content,
    key: doc.metadata.key,
    capo: doc.metadata.capo ?? 0,
    tempo: doc.metadata.tempo,
    timeSignature: doc.metadata.timeSignature,
    tags: doc.metadata.tags ?? [],
    createdAt: now,
    updatedAt: now,
  };
}

export function sanitizeFilename(name: string): string {
  return (
    name
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-zA-Z0-9_-]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .toLowerCase() || 'chordpad-song'
  );
}
