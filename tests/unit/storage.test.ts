import 'fake-indexeddb/auto';
import { beforeEach, describe, expect, it } from 'vitest';
import {
  createSongFromRawText,
  deleteSetlist,
  deleteSong,
  exportBackup,
  getSettings,
  getSong,
  importBackup,
  listSetlists,
  listSongs,
  resetDbConnectionForTests,
  sanitizeFilename,
  saveSetlist,
  saveSettings,
  saveSong,
  seedIfEmpty,
} from '@/core/storage';

describe('local-first IndexedDB storage', () => {
  beforeEach(async () => {
    await resetDbConnectionForTests();
    await new Promise<void>((resolve) => {
      const req = indexedDB.deleteDatabase('chordpad-db');
      req.onsuccess = () => resolve();
      req.onerror = () => resolve();
      req.onblocked = () => resolve();
    });
  });

  it('seeds demo songs and setlist once when database is empty', async () => {
    const first = await seedIfEmpty();
    expect(first).toBe(true);

    const songs = await listSongs();
    const setlists = await listSetlists();
    expect(songs.length).toBeGreaterThanOrEqual(3);
    expect(setlists.length).toBeGreaterThanOrEqual(1);

    const second = await seedIfEmpty();
    expect(second).toBe(false);
  });

  it('supports full song and setlist CRUD + settings persistence', async () => {
    const created = createSongFromRawText(
      'Minha Cifra.txt',
      'Tom: D\n\nD        A/C#\nBrilha o sol na estrada',
    );
    expect(created.title).toBe('Minha Cifra');
    expect(created.key).toBe('D');
    expect(created.content).toContain('[D]Brilha o [A/C#]sol');

    await saveSong(created);
    const loaded = await getSong(created.id);
    expect(loaded?.title).toBe('Minha Cifra');

    const setlist = await saveSetlist({
      id: 'sl-test',
      name: 'Show Acústico',
      items: [{ id: 'it-1', songId: created.id, keyOverride: 'E', capoOverride: 2 }],
      createdAt: Date.now(),
      updatedAt: Date.now(),
    });
    expect((await listSetlists()).some((s) => s.id === setlist.id)).toBe(true);

    const currentSettings = await getSettings();
    await saveSettings({ ...currentSettings, stageFontSize: 28, locale: 'en' });
    const updatedSettings = await getSettings();
    expect(updatedSettings.stageFontSize).toBe(28);
    expect(updatedSettings.locale).toBe('en');

    // Backup export + wipe + re-import
    const backup = await exportBackup();
    await deleteSong(created.id);
    await deleteSetlist(setlist.id);
    expect(await getSong(created.id)).toBeUndefined();

    const imported = await importBackup(backup);
    expect(imported.songsImported).toBe(1);
    expect(imported.setlistsImported).toBe(1);
    expect((await getSong(created.id))?.title).toBe('Minha Cifra');
  });

  it('sanitizes filenames cleanly including Portuguese accents', () => {
    expect(sanitizeFilename('Canção da Manhã (Ao Vivo)')).toBe('cancao-da-manha-ao-vivo');
  });
});
