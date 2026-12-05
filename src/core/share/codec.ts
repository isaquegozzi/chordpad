import { compressToEncodedURIComponent, decompressFromEncodedURIComponent } from 'lz-string';

export const SHARE_HASH_PREFIX = '#s=';
const MAX_DECOMPRESSED_BYTES = 120_000;

export interface SharedSongPayload {
  v: 1;
  kind: 'song';
  title: string;
  artist?: string;
  key?: string;
  capo?: number;
  tempo?: number;
  timeSignature?: string;
  tags?: string[];
  content: string;
}

export interface SharedSetlistSong {
  title: string;
  artist?: string;
  key?: string;
  capo?: number;
  tempo?: number;
  timeSignature?: string;
  content: string;
  keyOverride?: string;
  capoOverride?: number;
  notes?: string;
}

export interface SharedSetlistPayload {
  v: 1;
  kind: 'setlist';
  name: string;
  date?: string;
  notes?: string;
  songs: SharedSetlistSong[];
}

export type SharePayload = SharedSongPayload | SharedSetlistPayload;

export function encodeSharePayload(payload: SharePayload): string {
  const json = JSON.stringify(payload);
  return compressToEncodedURIComponent(json);
}

export function buildShareUrl(payload: SharePayload, currentHref: string): string {
  const encoded = encodeSharePayload(payload);
  const url = new URL(currentHref);
  url.hash = `${SHARE_HASH_PREFIX}${encoded}`;
  return url.toString();
}

function clampCapo(val: unknown): number | undefined {
  if (typeof val !== 'number' || Number.isNaN(val)) return undefined;
  return Math.max(0, Math.min(11, Math.round(val)));
}

function clampTempo(val: unknown): number | undefined {
  if (typeof val !== 'number' || Number.isNaN(val)) return undefined;
  if (val < 20 || val > 320) return undefined;
  return Math.round(val);
}

export function decodeSharePayload(encoded: string): SharePayload | null {
  if (!encoded || encoded.length > 80_000) return null;
  let json: string | null;
  try {
    json = decompressFromEncodedURIComponent(encoded);
  } catch {
    return null;
  }
  if (!json || json.length > MAX_DECOMPRESSED_BYTES) return null;

  let parsed: unknown;
  try {
    parsed = JSON.parse(json);
  } catch {
    return null;
  }

  if (!parsed || typeof parsed !== 'object') return null;
  const obj = parsed as Record<string, unknown>;
  if (obj.v !== 1) return null;

  if (obj.kind === 'song') {
    if (typeof obj.title !== 'string' || typeof obj.content !== 'string') return null;
    return {
      v: 1,
      kind: 'song',
      title: obj.title.slice(0, 160),
      artist: typeof obj.artist === 'string' ? obj.artist.slice(0, 160) : undefined,
      key: typeof obj.key === 'string' ? obj.key.slice(0, 10) : undefined,
      capo: clampCapo(obj.capo),
      tempo: clampTempo(obj.tempo),
      timeSignature: typeof obj.timeSignature === 'string' ? obj.timeSignature.slice(0, 12) : undefined,
      tags: Array.isArray(obj.tags)
        ? obj.tags.filter((t): t is string => typeof t === 'string').slice(0, 16)
        : undefined,
      content: obj.content,
    };
  }

  if (obj.kind === 'setlist') {
    if (typeof obj.name !== 'string' || !Array.isArray(obj.songs)) return null;
    const songs: SharedSetlistSong[] = obj.songs
      .filter((s): s is Record<string, unknown> => Boolean(s && typeof s === 'object'))
      .filter((s) => typeof s.title === 'string' && typeof s.content === 'string')
      .slice(0, 40)
      .map((s) => ({
        title: (s.title as string).slice(0, 160),
        artist: typeof s.artist === 'string' ? s.artist.slice(0, 160) : undefined,
        key: typeof s.key === 'string' ? s.key.slice(0, 10) : undefined,
        capo: clampCapo(s.capo),
        tempo: clampTempo(s.tempo),
        timeSignature: typeof s.timeSignature === 'string' ? s.timeSignature.slice(0, 12) : undefined,
        content: s.content as string,
        keyOverride: typeof s.keyOverride === 'string' ? s.keyOverride.slice(0, 10) : undefined,
        capoOverride: clampCapo(s.capoOverride),
        notes: typeof s.notes === 'string' ? s.notes.slice(0, 400) : undefined,
      }));

    return {
      v: 1,
      kind: 'setlist',
      name: obj.name.slice(0, 160),
      date: typeof obj.date === 'string' ? obj.date.slice(0, 32) : undefined,
      notes: typeof obj.notes === 'string' ? obj.notes.slice(0, 400) : undefined,
      songs,
    };
  }

  return null;
}

export function parseShareHash(hash: string): SharePayload | null {
  if (!hash.startsWith(SHARE_HASH_PREFIX)) return null;
  const encoded = hash.slice(SHARE_HASH_PREFIX.length);
  return decodeSharePayload(encoded);
}
