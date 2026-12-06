import {
  applyCapo,
  detectKey,
  getSemitoneDistance,
  parseKey,
  parseSong,
  transposeDocument,
  transposeKey,
  type EnharmonicPreference,
  type KeySignature,
  type SongDocument,
} from '@/core/music';

export interface SharedPreviewSongInput {
  content: string;
  key?: string;
  keyOverride?: string;
  capo?: number;
  capoOverride?: number;
}

export interface PreparedSharedSongPreview {
  doc: SongDocument;
  sourceKey: KeySignature | null;
  soundingKey: KeySignature | null;
  playedKey: KeySignature | null;
  effectiveCapo: number;
  semitones: number;
}

/**
 * Prepares a shared song or shared setlist entry for rendering, applying
 * per-song setlist `keyOverride` transposition, live preview transpose offset,
 * and effective capo shapes consistently.
 */
export function prepareSharedSongPreview(
  item: SharedPreviewSongInput,
  options: { transposeOffset?: number; preference?: EnharmonicPreference } = {},
): PreparedSharedSongPreview {
  const transposeOffset = options.transposeOffset ?? 0;
  const preference = options.preference ?? 'auto';

  const parsed = parseSong(item.content);
  const sourceKey =
    (parsed.metadata.key ? parseKey(parsed.metadata.key) : null) ??
    (item.key ? parseKey(item.key) : null) ??
    detectKey(parsed);
  const overrideKey = item.keyOverride ? parseKey(item.keyOverride) : null;

  const overrideSemitones =
    sourceKey && overrideKey ? getSemitoneDistance(sourceKey, overrideKey) : 0;
  const totalSemitones = overrideSemitones + transposeOffset;

  const soundingKey =
    transposeOffset !== 0
      ? overrideKey
        ? transposeKey(overrideKey, transposeOffset, preference)
        : sourceKey
          ? transposeKey(sourceKey, totalSemitones, preference)
          : null
      : overrideKey ??
        (preference !== 'auto' && sourceKey ? transposeKey(sourceKey, 0, preference) : sourceKey);

  const effectivePreference: EnharmonicPreference =
    overrideKey && transposeOffset === 0 ? 'auto' : preference;

  const needsTranspose =
    totalSemitones !== 0 ||
    effectivePreference !== 'auto' ||
    (overrideKey !== null && overrideKey.display !== sourceKey?.display);

  const transposed = needsTranspose
    ? transposeDocument(parsed, totalSemitones, {
        ...(soundingKey ? { targetKey: soundingKey } : {}),
        preference: effectivePreference,
      })
    : parsed;

  const effectiveCapo = item.capoOverride ?? item.capo ?? 0;
  const doc =
    effectiveCapo > 0 ? applyCapo(transposed, effectiveCapo, effectivePreference) : transposed;
  const playedKey =
    soundingKey && effectiveCapo > 0
      ? transposeKey(soundingKey, -effectiveCapo, effectivePreference)
      : soundingKey;

  return {
    doc,
    sourceKey,
    soundingKey,
    playedKey,
    effectiveCapo,
    semitones: totalSemitones,
  };
}
