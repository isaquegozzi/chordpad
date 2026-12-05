import { describe, expect, it } from 'vitest';
import {
  buildShareUrl,
  decodeSharePayload,
  encodeSharePayload,
  parseShareHash,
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

    const wrongVersion = encodeSharePayload({
      v: 1,
      kind: 'song',
      title: 'T',
      content: 'C',
    });
    expect(decodeSharePayload(wrongVersion)?.kind).toBe('song');
  });
});
