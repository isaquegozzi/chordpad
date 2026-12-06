import 'fake-indexeddb/auto';
import fs from 'node:fs';
import path from 'node:path';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ModalDialog } from '@/components/ModalDialog';
import {
  DEFAULT_SETTINGS,
  resetDbConnectionForTests,
  saveSong,
  type SongRecord,
} from '@/core/storage';
import { EditorWorkspace } from '@/features/editor/EditorWorkspace';
import { PrintModal } from '@/features/print/PrintModal';
import { SharedBannerView } from '@/features/share/SharedBannerView';
import { StageMode } from '@/features/stage/StageMode';
import { useChordPadStore } from '@/store/useChordPadStore';

// Zustand uses getInitialState() during React SSR (renderToStaticMarkup);
// delegate hook calls to live getState() so SSR assertions see real store updates.
vi.mock('@/store/useChordPadStore', async (importOriginal) => {
  const mod = await importOriginal<typeof import('@/store/useChordPadStore')>();
  const real = mod.useChordPadStore;
  const wrapped = Object.assign(() => real.getState(), real);
  return { ...mod, useChordPadStore: wrapped };
});

describe('UI and store regression checks', () => {
  beforeEach(async () => {
    await resetDbConnectionForTests();
    await new Promise<void>((resolve) => {
      const req = indexedDB.deleteDatabase('chordpad-db');
      req.onsuccess = () => resolve();
      req.onerror = () => resolve();
      req.onblocked = () => resolve();
    });
    useChordPadStore.setState({
      initialized: true,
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
      print: { open: false, mode: 'song' },
      stage: { active: false, songIds: [], currentIndex: 0 },
    });
  });

  it('adds no-print to ModalDialog <dialog> and hides dialog + backdrop in @media print CSS', () => {
    const html = renderToStaticMarkup(
      createElement(ModalDialog, {
        open: true,
        onClose: () => {},
        title: 'Print Preview',
        maxWidthClass: 'w-[min(96vw,54rem)]',
        children: createElement('p', null, 'Modal body'),
      }),
    );

    expect(html).toMatch(/<dialog\b[^>]*class="[^"]*\bno-print\b[^"]*"/);
    expect(html).toContain('w-[min(96vw,54rem)]');

    const cssPath = path.resolve(process.cwd(), 'src/index.css');
    const css = fs.readFileSync(cssPath, 'utf8');
    const printBlock = css.slice(css.indexOf('@media print'));
    expect(printBlock).toContain('dialog.no-print');
    expect(printBlock).toContain('dialog.no-print::backdrop');
    expect(printBlock).toContain('display: none !important;');
  });

  it('renders transposed chords matching keyOverride in SharedBannerView setlist preview', () => {
    useChordPadStore.setState({
      sharedPayload: {
        v: 1,
        kind: 'setlist',
        name: 'Sunday Set',
        songs: [
          {
            title: 'Amazing Grace',
            artist: 'Traditional',
            key: 'G',
            keyOverride: 'F',
            content: '{key: G}\nA[G]mazing [G7]grace, how [C]sweet the [G]sound [Em7] [D]',
          },
        ],
      },
    });

    const html = renderToStaticMarkup(createElement(SharedBannerView));
    expect(html).toContain('F');
    expect(html).toContain('>F7<');
    expect(html).toContain('>Bb<');
    expect(html).toContain('>Dm7<');
    expect(html).not.toContain('>G7<');
    expect(html).not.toContain('>Em7<');

    // Invalid/unparseable keyOverride must not render raw untrusted text in header
    useChordPadStore.setState({
      sharedPayload: {
        v: 1,
        kind: 'setlist',
        name: 'Invalid Override Set',
        songs: [
          {
            title: 'Fallback Song',
            key: 'Gb',
            keyOverride: 'NOT_A_KEY',
            content: '{key: Gb}\n[Gb]Line [Db]two',
          },
        ],
      },
    });
    const sanitizedHtml = renderToStaticMarkup(createElement(SharedBannerView));
    expect(sanitizedHtml).not.toContain('NOT_A_KEY');
    expect(sanitizedHtml).toContain('Gb');
    expect(sanitizedHtml).not.toContain('>F#<');
  });

  it('supports direct Gb key selection in EditorWorkspace and preserves Gb after commit across Editor, Print, and Stage', async () => {
    const song: SongRecord = {
      id: 'song-gb-test',
      title: 'Test Song',
      artist: 'Tester',
      key: 'G',
      capo: 0,
      tempo: 90,
      timeSignature: '4/4',
      tags: [],
      createdAt: Date.now(),
      updatedAt: Date.now(),
      content: '{title: Test Song}\n{key: G}\n[G7M]Hello [D/F#]world [Em7]today [C9]now',
    };
    await saveSong(song);

    useChordPadStore.setState({
      songs: [song],
      activeSongId: song.id,
      transposeOffset: -1,
      transposeTargetKey: 'Gb',
    });

    const html = renderToStaticMarkup(createElement(EditorWorkspace));
    expect(html).toContain('>Gb<');
    expect(html).toContain('>Gb7M<');
    expect(html).toContain('>Db/F<');
    expect(html).toContain('>Ebm7<');
    expect(html).toContain('>B9<');
    expect(html).not.toContain('>F#7M<');

    await useChordPadStore.getState().commitTransposeToActiveSong();
    const updated = useChordPadStore.getState().songs.find((s) => s.id === song.id)!;
    expect(updated.key).toBe('Gb');
    expect(updated.content).toContain('{key: Gb}');
    expect(updated.content).toContain('[Gb7M]Hello [Db/F]world [Ebm7]today [B9]now');
    expect(useChordPadStore.getState().transposeOffset).toBe(0);
    expect(useChordPadStore.getState().transposeTargetKey).toBeNull();

    // After commit (transposeOffset=0, transposeTargetKey=null), Gb must NOT collapse back to F#
    const editorAfterCommit = renderToStaticMarkup(createElement(EditorWorkspace));
    expect(editorAfterCommit).toContain('>Gb<');
    expect(editorAfterCommit).not.toContain('>F#<');
    expect(editorAfterCommit).toContain('>Gb7M<');

    useChordPadStore.setState({ print: { open: true, mode: 'song', songId: song.id } });
    const printHtml = renderToStaticMarkup(createElement(PrintModal));
    expect(printHtml).toContain(': Gb<');
    expect(printHtml).not.toContain(': F#<');
    expect(printHtml).toContain('>Gb7M<');

    useChordPadStore.setState({
      stage: { active: true, songIds: [song.id], currentIndex: 0 },
    });
    const stageHtml = renderToStaticMarkup(createElement(StageMode));
    expect(stageHtml).toContain('>Gb<');
    expect(stageHtml).not.toContain('>F#<');
    expect(stageHtml).toContain('>Gb7M<');
  });

  it('preserves directly authored {key: Gb} without collapsing to F# in Editor, Print, and Stage', () => {
    const authoredGb: SongRecord = {
      id: 'song-authored-gb',
      title: 'Authored Gb',
      artist: 'Author',
      key: 'Gb',
      capo: 0,
      tempo: 80,
      timeSignature: '4/4',
      tags: [],
      createdAt: Date.now(),
      updatedAt: Date.now(),
      content: '{title: Authored Gb}\n{key: Gb}\n[Gb]Peace [Db]and [Ebm]grace [B]here',
    };

    useChordPadStore.setState({
      songs: [authoredGb],
      activeSongId: authoredGb.id,
      print: { open: true, mode: 'song', songId: authoredGb.id },
      stage: { active: true, songIds: [authoredGb.id], currentIndex: 0 },
    });

    const editorHtml = renderToStaticMarkup(createElement(EditorWorkspace));
    expect(editorHtml).toContain('>Gb<');
    expect(editorHtml).not.toContain('>F#<');

    const printHtml = renderToStaticMarkup(createElement(PrintModal));
    expect(printHtml).toContain(': Gb<');
    expect(printHtml).not.toContain(': F#<');

    const stageHtml = renderToStaticMarkup(createElement(StageMode));
    expect(stageHtml).toContain('>Gb<');
    expect(stageHtml).not.toContain('>F#<');
  });
});
