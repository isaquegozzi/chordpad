import { isMinorChordToken, parseChord } from './chords';
import {
  createKeySignature,
  mod12,
  parseKey,
  spellBassNote,
  spellPitchClass,
} from './notes';
import type {
  CapoSuggestion,
  ChordToken,
  EnharmonicPreference,
  KeyMode,
  KeySignature,
  NoteName,
  PitchClass,
  SongDocument,
  SongLine,
  TransposeOptions,
} from './types';

// Diatonic pitch-class profiles for automatic key estimation (chord root + quality)
const MAJOR_DIATONIC_DEGREES: ReadonlyArray<{ interval: number; expectedMinor: boolean; weight: number }> = [
  { interval: 0, expectedMinor: false, weight: 3.5 }, // I
  { interval: 2, expectedMinor: true, weight: 1.5 },  // ii
  { interval: 4, expectedMinor: true, weight: 1.2 },  // iii
  { interval: 5, expectedMinor: false, weight: 2.5 }, // IV
  { interval: 7, expectedMinor: false, weight: 3.0 }, // V
  { interval: 9, expectedMinor: true, weight: 2.0 },  // vi
  { interval: 11, expectedMinor: true, weight: 0.6 }, // vii°
];

const MINOR_DIATONIC_DEGREES: ReadonlyArray<{ interval: number; expectedMinor: boolean; weight: number }> = [
  { interval: 0, expectedMinor: true, weight: 3.5 },  // i
  { interval: 2, expectedMinor: true, weight: 0.9 },  // ii°
  { interval: 3, expectedMinor: false, weight: 2.0 }, // III
  { interval: 5, expectedMinor: true, weight: 2.2 },  // iv
  { interval: 7, expectedMinor: false, weight: 2.5 }, // V (harmonic)
  { interval: 7, expectedMinor: true, weight: 1.5 },  // v (natural)
  { interval: 8, expectedMinor: false, weight: 2.0 }, // VI
  { interval: 10, expectedMinor: false, weight: 2.0 }, // VII
];

// Guitar-friendly open-chord key comfort scores for Capo recommendations
const OPEN_MAJOR_KEY_COMFORT: Partial<Record<PitchClass, number>> = {
  7: 100, // G
  0: 96,  // C
  2: 92,  // D
  9: 86,  // A
  4: 82,  // E
};

const OPEN_MINOR_KEY_COMFORT: Partial<Record<PitchClass, number>> = {
  4: 100, // Em
  9: 96,  // Am
  2: 90,  // Dm
};

export function collectChords(doc: SongDocument): ChordToken[] {
  const result: ChordToken[] = [];
  for (const section of doc.sections) {
    for (const line of section.lines) {
      if (line.kind === 'lyric') {
        for (const seg of line.segments) {
          if (seg.chord && !seg.chord.isNoChord && seg.chord.root) {
            result.push(seg.chord);
          }
        }
      } else if (line.kind === 'chord-only') {
        for (const chord of line.chords) {
          if (!chord.isNoChord && chord.root) {
            result.push(chord);
          }
        }
      }
    }
  }
  return result;
}

/**
 * Detects the most probable musical key of a SongDocument.
 * Prefers explicit `{key:}` metadata; otherwise scores all 24 major/minor keys.
 */
export function detectKey(doc: SongDocument): KeySignature | null {
  if (doc.metadata.key) {
    const parsed = parseKey(doc.metadata.key);
    if (parsed) return parsed;
  }

  const chords = collectChords(doc);
  if (chords.length === 0) return null;

  const firstChord = chords[0]!;
  const lastChord = chords[chords.length - 1]!;

  // Determine whether the source prefers flats or sharps to pick natural enharmonic label
  let flatVotes = 0;
  let sharpVotes = 0;
  for (const c of chords) {
    if (c.root?.accidental === -1) flatVotes += 1;
    if (c.root?.accidental === 1) sharpVotes += 1;
  }
  const keyPref: EnharmonicPreference =
    flatVotes > sharpVotes ? 'flats' : sharpVotes > flatVotes ? 'sharps' : 'auto';

  let bestScore = -Infinity;
  let bestKey: KeySignature | null = null;

  for (let pc = 0; pc < 12; pc += 1) {
    for (const mode of ['major', 'minor'] as KeyMode[]) {
      const degrees = mode === 'major' ? MAJOR_DIATONIC_DEGREES : MINOR_DIATONIC_DEGREES;
      let score = 0;

      for (const chord of chords) {
        const interval = mod12(chord.root!.pitchClass - pc);
        const chordIsMinor = isMinorChordToken(chord);
        const match = degrees.find(
          (d) => d.interval === interval && d.expectedMinor === chordIsMinor,
        );
        if (match) {
          score += match.weight;
        } else {
          // Slight penalty for non-diatonic chord roots/qualities
          score -= 0.75;
        }
      }

      // Strong cadence bonuses for first and last chords matching tonic
      const firstIsTonic =
        firstChord.root!.pitchClass === pc &&
        isMinorChordToken(firstChord) === (mode === 'minor');
      const lastIsTonic =
        lastChord.root!.pitchClass === pc &&
        isMinorChordToken(lastChord) === (mode === 'minor');

      if (firstIsTonic) score += 3.5;
      if (lastIsTonic) score += 4.5;

      if (score > bestScore) {
        bestScore = score;
        bestKey = createKeySignature(pc as PitchClass, mode, keyPref === 'auto' ? 'auto' : 'auto');
        // If the original song explicitly uses Gb instead of F# etc., honor it on exact pitch match
        if (keyPref !== 'auto' && (pc === 1 || pc === 6 || pc === 3 || pc === 8 || pc === 10)) {
          const candidate = createKeySignature(pc as PitchClass, mode, keyPref);
          // Only override with Gb/C# when genuinely used in the source chords
          if (chords.some((c) => c.root?.display === candidate.root.display)) {
            bestKey = candidate;
          }
        }
      }
    }
  }

  return bestKey;
}

export function getSemitoneDistance(fromKey: KeySignature, toKey: KeySignature): number {
  const diff = mod12(toKey.root.pitchClass - fromKey.root.pitchClass);
  return diff > 6 ? diff - 12 : diff;
}

export function transposeKey(
  key: KeySignature,
  semitones: number,
  preference: EnharmonicPreference = 'auto',
): KeySignature {
  if (semitones === 0 && preference === 'auto') {
    return key;
  }
  const nextPc = mod12(key.root.pitchClass + semitones);
  return createKeySignature(nextPc, key.mode, preference);
}

export function transposeNote(
  note: NoteName,
  semitones: number,
  targetKey?: KeySignature | null,
  preference: EnharmonicPreference = 'auto',
): NoteName {
  const nextPc = mod12(note.pitchClass + semitones);
  return spellPitchClass(nextPc, targetKey, preference);
}

export function transposeChord(
  chord: ChordToken,
  semitones: number,
  targetKey?: KeySignature | null,
  preference: EnharmonicPreference = 'auto',
): ChordToken {
  if (chord.isNoChord || !chord.root) {
    return chord;
  }

  // Even when semitones === 0, allow re-spelling if explicit sharps/flats preference is requested
  if (semitones === 0 && preference === 'auto' && !targetKey) {
    return chord;
  }

  const nextRoot = transposeNote(chord.root, semitones, targetKey, preference);
  let nextBass: NoteName | null = null;
  if (chord.bass) {
    const nextBassPc = mod12(chord.bass.pitchClass + semitones);
    nextBass = spellBassNote(
      nextBassPc,
      nextRoot,
      isMinorChordToken(chord),
      targetKey,
      preference,
    );
  }

  const display = `${nextRoot.display}${chord.suffix}${nextBass ? `/${nextBass.display}` : ''}`;

  return {
    ...chord,
    root: nextRoot,
    bass: nextBass,
    display,
  };
}

function transposeLine(
  line: SongLine,
  semitones: number,
  targetKey: KeySignature | null,
  preference: EnharmonicPreference,
): SongLine {
  if (line.kind === 'lyric') {
    return {
      ...line,
      segments: line.segments.map((seg) => ({
        ...seg,
        chord: seg.chord ? transposeChord(seg.chord, semitones, targetKey, preference) : null,
      })),
    };
  }
  if (line.kind === 'chord-only') {
    return {
      ...line,
      chords: line.chords.map((c) => transposeChord(c, semitones, targetKey, preference)),
    };
  }
  return line;
}

export function transposeDocument(
  doc: SongDocument,
  semitones: number,
  options: TransposeOptions = {},
): SongDocument {
  const preference = options.preference ?? 'auto';
  const sourceKey = detectKey(doc);
  const resolvedTargetKey =
    options.targetKey !== undefined
      ? options.targetKey
      : sourceKey
        ? transposeKey(sourceKey, semitones, preference)
        : null;

  if (semitones === 0 && preference === 'auto' && !options.targetKey) {
    return doc;
  }

  const nextMetadata = {
    ...doc.metadata,
    ...(doc.metadata.key && resolvedTargetKey ? { key: resolvedTargetKey.display } : {}),
  };

  return {
    ...doc,
    metadata: nextMetadata,
    sections: doc.sections.map((section) => ({
      ...section,
      lines: section.lines.map((line) =>
        transposeLine(line, semitones, resolvedTargetKey, preference),
      ),
    })),
  };
}

/**
 * Applies a guitar capo: sounding key remains `soundingKey`, while played chord shapes
 * are transposed down by `capo` semitones.
 */
export function applyCapo(
  doc: SongDocument,
  capo: number,
  preference: EnharmonicPreference = 'auto',
): SongDocument {
  const clampedCapo = Math.max(0, Math.min(11, Math.round(capo)));
  if (clampedCapo === 0) return doc;

  const soundingKey = detectKey(doc);
  const playedKey = soundingKey ? transposeKey(soundingKey, -clampedCapo, preference) : null;
  const transposed = transposeDocument(doc, -clampedCapo, {
    targetKey: playedKey,
    preference,
  });

  return {
    ...transposed,
    metadata: {
      ...doc.metadata,
      capo: clampedCapo,
    },
  };
}

/**
 * Suggests comfortable capo positions (0..maxCapo) for guitarists,
 * prioritizing open-chord keys (G, C, D, A, E for major; Em, Am, Dm for minor).
 */
export function suggestCapoPositions(
  soundingKey: KeySignature,
  maxCapo = 7,
): CapoSuggestion[] {
  const comfortTable =
    soundingKey.mode === 'minor' ? OPEN_MINOR_KEY_COMFORT : OPEN_MAJOR_KEY_COMFORT;

  const suggestions: CapoSuggestion[] = [];

  for (let capo = 0; capo <= Math.min(11, maxCapo); capo += 1) {
    const playedKey = transposeKey(soundingKey, -capo, 'auto');
    const baseComfort = comfortTable[playedKey.root.pitchClass];
    if (baseComfort === undefined) continue;

    // Slightly favor lower capo frets to preserve guitar register/timbre
    const fretPenalty = capo * 3.5;
    const score = Math.round(baseComfort - fretPenalty);

    suggestions.push({
      capo,
      soundingKey,
      playedKey,
      score,
      recommended: false,
    });
  }

  suggestions.sort((a, b) => b.score - a.score);
  if (suggestions[0]) {
    suggestions[0].recommended = true;
  }

  return suggestions;
}

const DIRECTIVE_LINE_REGEX = /^\{\s*([a-zA-Z0-9_-]+)(?:\s*:\s*(.*?))?\s*\}$/;
const KEY_DIRECTIVE_LINE_REGEX = /^(\s*\{\s*(?:key|k)\s*:\s*)(.*?)(\s*\}\s*)$/i;

/**
 * Transposes raw ChordPro text in place, preserving original whitespace,
 * directives, `#` comment lines, and `{sot}...{eot}` / `{start_of_tab}...{end_of_tab}`
 * tablature blocks while updating `{key:}` and inline `[Chord]` tokens.
 */
export function transposeChordProText(
  raw: string,
  semitones: number,
  options: TransposeOptions = {},
): string {
  const preference = options.preference ?? 'auto';
  if (semitones === 0 && preference === 'auto' && options.targetKey === undefined) {
    return raw;
  }

  // Split while preserving original line endings (\r\n, \n, or \r)
  const parts = raw.split(/(\r\n|\n|\r)/);

  // Pass 1: find the first active {key:} / {k:} directive outside comments and tab blocks
  let sourceKey: KeySignature | null = null;
  let inTabScan = false;
  for (let i = 0; i < parts.length; i += 2) {
    const trimmed = (parts[i] ?? '').trim();
    if (trimmed.startsWith('#')) continue;

    const dirMatch = DIRECTIVE_LINE_REGEX.exec(trimmed);
    const dirName = dirMatch?.[1]?.toLowerCase();
    if (inTabScan) {
      if (dirName === 'end_of_tab' || dirName === 'eot') {
        inTabScan = false;
      }
      continue;
    }
    if (dirName === 'start_of_tab' || dirName === 'sot') {
      inTabScan = true;
      continue;
    }
    if ((dirName === 'key' || dirName === 'k') && dirMatch?.[2] !== undefined) {
      sourceKey = parseKey(dirMatch[2]);
      if (sourceKey) break;
    }
  }

  const targetKey =
    options.targetKey !== undefined
      ? options.targetKey
      : sourceKey
        ? transposeKey(sourceKey, semitones, preference)
        : null;

  // Pass 2: transpose chords and {key:} only outside `#` comments and tab blocks
  let inTab = false;
  let keyReplaced = false;

  for (let i = 0; i < parts.length; i += 2) {
    const line = parts[i] ?? '';
    const trimmed = line.trim();

    if (trimmed.startsWith('#')) {
      continue;
    }

    const dirMatch = DIRECTIVE_LINE_REGEX.exec(trimmed);
    const dirName = dirMatch?.[1]?.toLowerCase();

    if (inTab) {
      if (dirName === 'end_of_tab' || dirName === 'eot') {
        inTab = false;
      }
      continue;
    }

    if (dirName === 'start_of_tab' || dirName === 'sot') {
      inTab = true;
      continue;
    }

    if ((dirName === 'key' || dirName === 'k') && KEY_DIRECTIVE_LINE_REGEX.test(line)) {
      if (!keyReplaced && targetKey) {
        parts[i] = line.replace(KEY_DIRECTIVE_LINE_REGEX, `$1${targetKey.display}$3`);
        keyReplaced = true;
      }
      continue;
    }

    parts[i] = line.replace(/\[([^\]]+)\]/g, (full, inner: string) => {
      const chord = parseChord(inner);
      if (!chord) return full;
      const next = transposeChord(chord, semitones, targetKey, preference);
      return `[${next.display}]`;
    });
  }

  return parts.join('');
}
