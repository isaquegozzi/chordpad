import { compressToEncodedURIComponent } from 'lz-string';
import { describe, expect, it } from 'vitest';
import { collectChords } from '@/core/music';
import {
  buildShareUrl,
  decodeSharePayload,
  encodeSharePayload,
  parseShareHash,
  prepareSharedSongPreview,
  type SharedSetlistPayload,
  type SharedSongPayload,
} from '@/core/share';

describe('share URL codec (LZ-string)', () => {
  it('roundtrips a song payload through compressed URL hash cleanly', () => {
    const payload: SharedSongPayload = {
      v: 1,
      kind: 'song',
      title: 'Luz da Manhã',
      artist: 'ChordPad Demo',
      key: 'G',
      capo: 2,
      tempo: 84,
      timeSignature: '4/4',
      tags: ['mpb', 'acústico'],
      content: '{title: Luz da Manhã}\n{key: G}\n[G7M]Quando o sol [D/F#]nasce aqui',
    };

    const url = buildShareUrl(payload, 'https://isaquegozzi.github.io/chordpad/');
    expect(url).toContain('#s=');
    const parsedUrl = new URL(url);
    const decoded = parseShareHash(parsedUrl.hash);
    expect(decoded).toEqual(payload);
  });

  it('roundtrips a setlist payload with per-song overrides', () => {
    const payload: SharedSetlistPayload = {
      v: 1,
      kind: 'setlist',
      name: 'Ensaio Domingo',
      date: '2026-12-05',
      songs: [
        {
          title: 'Amazing Grace',
          key: 'G',
          keyOverride: 'F',
          capoOverride: 0,
          content: '[G]Amazing [C]grace',
          notes: 'Start softly',
        },
      ],
    };

    const encoded = encodeSharePayload(payload);
    expect(decodeSharePayload(encoded)).toEqual(payload);
  });

  it('rejects malformed, wrong-version, or non-share hashes safely', () => {
    expect(parseShareHash('')).toBeNull();
    expect(parseShareHash('#other=123')).toBeNull();
    expect(decodeSharePayload('not-valid-lz-payload!!!')).toBeNull();

    const wrongVersionV2 = compressToEncodedURIComponent(
      JSON.stringify({
        v: 2,
        kind: 'song',
        title: 'T',
        content: 'C',
      }),
    );
    expect(decodeSharePayload(wrongVersionV2)).toBeNull();
    expect(parseShareHash(`#s=${wrongVersionV2}`)).toBeNull();

    const wrongVersionV99 = compressToEncodedURIComponent(
      JSON.stringify({
        v: 99,
        kind: 'setlist',
        name: 'Future Setlist',
        songs: [],
      }),
    );
    expect(decodeSharePayload(wrongVersionV99)).toBeNull();

    const missingVersion = compressToEncodedURIComponent(
      JSON.stringify({
        kind: 'song',
        title: 'No Version',
        content: '[C]Test',
      }),
    );
    expect(decodeSharePayload(missingVersion)).toBeNull();

    const unknownKind = compressToEncodedURIComponent(
      JSON.stringify({
        v: 1,
        kind: 'playlist',
        title: 'Invalid Kind',
      }),
    );
    expect(decodeSharePayload(unknownKind)).toBeNull();
  });

  it('transposes shared setlist preview chords to match keyOverride and capoOverride', () => {
    const previewF = prepareSharedSongPreview({
      key: 'G',
      keyOverride: 'F',
      content: '{key: G}\n[G]Amazing [G7]grace, how [C]sweet the [G]sound [Em7] [D]',
    });

    expect(previewF.soundingKey?.display).toBe('F');
    expect(previewF.semitones).toBe(-2);
    expect(collectChords(previewF.doc).map((c) => c.display)).toEqual([
      'F',
      'F7',
      'Bb',
      'F',
      'Dm7',
      'C',
    ]);

    // Enharmonic Gb override from G (-1) uses flat spelling even if global preference is sharps
    const previewGb = prepareSharedSongPreview(
      {
        key: 'G',
        keyOverride: 'Gb',
        content: '{key: G}\n[G] [D/F#] [Em7] [C9]',
      },
      { preference: 'sharps' },
    );
    expect(previewGb.soundingKey?.display).toBe('Gb');
    expect(collectChords(previewGb.doc).map((c) => c.display)).toEqual([
      'Gb',
      'Db/F',
      'Ebm7',
      'B9',
    ]);

    // Enharmonic respell F# -> Gb (0 semitones)
    const respellGb = prepareSharedSongPreview({
      key: 'F#',
      keyOverride: 'Gb',
      content: '{key: F#}\n[F#] [C#] [D#m]',
    });
    expect(respellGb.soundingKey?.display).toBe('Gb');
    expect(collectChords(respellGb.doc).map((c) => c.display)).toEqual(['Gb', 'Db', 'Ebm']);

    // Combined keyOverride + capoOverride
    const withCapo = prepareSharedSongPreview({
      key: 'G',
      keyOverride: 'Bb',
      capoOverride: 3,
      content: '{key: G}\n[G] [D/F#] [Em7] [C9]',
    });
    expect(withCapo.soundingKey?.display).toBe('Bb');
    expect(withCapo.playedKey?.display).toBe('G');
    expect(withCapo.effectiveCapo).toBe(3);
    expect(collectChords(withCapo.doc).map((c) => c.display)).toEqual([
      'G',
      'D/F#',
      'Em7',
      'C9',
    ]);

    // Single shared song live transpose updates soundingKey and chords
    const liveSingle = prepareSharedSongPreview(
      {
        key: 'G',
        content: '{key: G}\n[G] [D/F#] [Em7] [C]',
      },
      { transposeOffset: 2 },
    );
    expect(liveSingle.soundingKey?.display).toBe('A');
    expect(collectChords(liveSingle.doc).map((c) => c.display)).toEqual([
      'A',
      'E/G#',
      'F#m7',
      'D',
    ]);
  });
});
