import type {
  Accidental,
  EnharmonicPreference,
  KeyMode,
  KeySignature,
  NoteLetter,
  NoteName,
  PitchClass,
} from './types';

export const LETTERS: readonly NoteLetter[] = ['C', 'D', 'E', 'F', 'G', 'A', 'B'] as const;

export const LETTER_TO_PITCH_CLASS: Record<NoteLetter, PitchClass> = {
  C: 0,
  D: 2,
  E: 4,
  F: 5,
  G: 7,
  A: 9,
  B: 11,
};

export const SHARP_SPELLING: readonly string[] = [
  'C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B',
] as const;

export const FLAT_SPELLING: readonly string[] = [
  'C', 'Db', 'D', 'Eb', 'E', 'F', 'Gb', 'G', 'Ab', 'A', 'Bb', 'B',
] as const;

/**
 * Practical 12-pitch-class spelling tables per key signature.
 * Respects diatonic scale degrees, raised leading tones in minor keys,
 * and common borrowed chords while avoiding impractical spellings (E#, B#, Cb, Fb).
 */
export const KEY_SPELLING_TABLES: Record<string, readonly string[]> = {
  // Major keys
  C: ['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'],
  G: ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'Bb', 'B'],
  D: ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'Bb', 'B'],
  A: ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'],
  E: ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'],
  B: ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'],
  'F#': ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'],
  Gb: ['C', 'Db', 'D', 'Eb', 'E', 'F', 'Gb', 'G', 'Ab', 'A', 'Bb', 'B'],
  Db: ['C', 'Db', 'D', 'Eb', 'E', 'F', 'Gb', 'G', 'Ab', 'A', 'Bb', 'B'],
  'C#': ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'],
  Ab: ['C', 'Db', 'D', 'Eb', 'E', 'F', 'Gb', 'G', 'Ab', 'A', 'Bb', 'B'],
  Eb: ['C', 'Db', 'D', 'Eb', 'E', 'F', 'Gb', 'G', 'Ab', 'A', 'Bb', 'B'],
  Bb: ['C', 'Db', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'],
  F: ['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'],

  // Minor keys (harmonic minor leading tones included)
  Am: ['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'G#', 'A', 'Bb', 'B'],
  Em: ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'Bb', 'B'],
  Bm: ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'],
  'F#m': ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'],
  'C#m': ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'],
  'G#m': ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'],
  'D#m': ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'],
  Ebm: ['C', 'Db', 'D', 'Eb', 'E', 'F', 'Gb', 'G', 'Ab', 'A', 'Bb', 'B'],
  Bbm: ['C', 'Db', 'D', 'Eb', 'E', 'F', 'Gb', 'G', 'Ab', 'A', 'Bb', 'B'],
  Fm: ['C', 'Db', 'D', 'Eb', 'E', 'F', 'Gb', 'G', 'Ab', 'A', 'Bb', 'B'],
  Cm: ['C', 'Db', 'D', 'Eb', 'E', 'F', 'Gb', 'G', 'Ab', 'A', 'Bb', 'B'],
  Gm: ['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'],
  Dm: ['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'],
};

/**
 * Canonical practical key root spelling for each pitch class in 'auto' mode.
 * Avoids theoretical keys like G# major, D# major, A# major, Cb major.
 */
export const CANONICAL_MAJOR_ROOTS: Record<PitchClass, string> = {
  0: 'C',
  1: 'Db',
  2: 'D',
  3: 'Eb',
  4: 'E',
  5: 'F',
  6: 'F#',
  7: 'G',
  8: 'Ab',
  9: 'A',
  10: 'Bb',
  11: 'B',
};

export const CANONICAL_MINOR_ROOTS: Record<PitchClass, string> = {
  0: 'C',
  1: 'C#',
  2: 'D',
  3: 'Eb',
  4: 'E',
  5: 'F',
  6: 'F#',
  7: 'G',
  8: 'G#',
  9: 'A',
  10: 'Bb',
  11: 'B',
};

const IMPRACTICAL_SPELLINGS = new Set(['E#', 'B#', 'Cb', 'Fb']);

export function mod12(n: number): PitchClass {
  return (((n % 12) + 12) % 12) as PitchClass;
}

export function normalizeAccidentalText(input: string): string {
  return input.replace(/♯/g, '#').replace(/♭/g, 'b');
}

export function accidentalToString(accidental: Accidental): string {
  switch (accidental) {
    case -2:
      return 'bb';
    case -1:
      return 'b';
    case 0:
      return '';
    case 1:
      return '#';
    case 2:
      return '##';
  }
}

export function createNote(letter: NoteLetter, accidental: Accidental = 0): NoteName {
  const pitchClass = mod12(LETTER_TO_PITCH_CLASS[letter] + accidental);
  return {
    letter,
    accidental,
    pitchClass,
    display: `${letter}${accidentalToString(accidental)}`,
  };
}

export function parseNote(raw: string): NoteName | null {
  const normalized = normalizeAccidentalText(raw.trim());
  const match = /^([A-G])(##|bb|#|b)?$/.exec(normalized);
  if (!match) return null;

  const letter = match[1] as NoteLetter;
  const accStr = match[2] ?? '';
  let accidental: Accidental = 0;
  if (accStr === '#') accidental = 1;
  else if (accStr === '##') accidental = 2;
  else if (accStr === 'b') accidental = -1;
  else if (accStr === 'bb') accidental = -2;

  return createNote(letter, accidental);
}

export function parseKey(raw: string): KeySignature | null {
  const trimmed = normalizeAccidentalText(raw.trim());
  if (!trimmed) return null;
  const match = /^([A-G](?:#|b)?)(m|min|minor|maj|major)?$/i.exec(trimmed);
  if (!match) return null;

  const rootStr = match[1]!;
  // Root letter must be valid A-G; normalize capitalization of root letter while preserving 'b'
  const rootNormalized = rootStr.charAt(0).toUpperCase() + rootStr.slice(1);
  const root = parseNote(rootNormalized);
  if (!root) return null;

  const modeToken = (match[2] ?? '').toLowerCase();
  const mode: KeyMode =
    modeToken === 'm' || modeToken === 'min' || modeToken === 'minor' ? 'minor' : 'major';

  return {
    root,
    mode,
    display: mode === 'minor' ? `${root.display}m` : root.display,
  };
}

export function createKeySignature(
  pitchClass: PitchClass,
  mode: KeyMode,
  preference: EnharmonicPreference = 'auto',
): KeySignature {
  let rootName: string;
  if (preference === 'sharps') {
    rootName = SHARP_SPELLING[pitchClass]!;
  } else if (preference === 'flats') {
    rootName = FLAT_SPELLING[pitchClass]!;
  } else {
    rootName =
      mode === 'minor' ? CANONICAL_MINOR_ROOTS[pitchClass] : CANONICAL_MAJOR_ROOTS[pitchClass];
  }

  const root = parseNote(rootName)!;
  return {
    root,
    mode,
    display: mode === 'minor' ? `${root.display}m` : root.display,
  };
}

export function spellPitchClass(
  pitchClass: PitchClass,
  targetKey?: KeySignature | null,
  preference: EnharmonicPreference = 'auto',
): NoteName {
  if (preference === 'sharps') {
    return parseNote(SHARP_SPELLING[pitchClass]!)!;
  }
  if (preference === 'flats') {
    return parseNote(FLAT_SPELLING[pitchClass]!)!;
  }

  if (targetKey) {
    const table = KEY_SPELLING_TABLES[targetKey.display];
    if (table) {
      return parseNote(table[pitchClass]!)!;
    }
    const fallbackKey = createKeySignature(targetKey.root.pitchClass, targetKey.mode, 'auto');
    const fallbackTable = KEY_SPELLING_TABLES[fallbackKey.display];
    if (fallbackTable) {
      return parseNote(fallbackTable[pitchClass]!)!;
    }
  }

  // Default balanced spelling when no key context is available
  return parseNote(KEY_SPELLING_TABLES.C![pitchClass]!)!;
}

/**
 * Spells a bass note relative to a chord root when the bass forms a diatonic
 * chord tone (minor/major 3rd or perfect 5th), preventing errors like D/Gb or Cm/D#.
 * Falls back to key spelling if diatonic interval spelling would be impractical (E#, B#, Cb, Fb, ##, bb).
 */
export function spellBassNote(
  bassPitchClass: PitchClass,
  chordRoot: NoteName,
  isMinorChord: boolean,
  targetKey?: KeySignature | null,
  preference: EnharmonicPreference = 'auto',
): NoteName {
  if (preference === 'sharps' || preference === 'flats') {
    return spellPitchClass(bassPitchClass, targetKey, preference);
  }

  const interval = mod12(bassPitchClass - chordRoot.pitchClass);
  let diatonicStep: number | null = null;

  if (interval === 3 && isMinorChord) {
    diatonicStep = 2; // minor 3rd
  } else if (interval === 4 && !isMinorChord) {
    diatonicStep = 2; // major 3rd
  } else if (interval === 7) {
    diatonicStep = 4; // perfect 5th
  }

  if (diatonicStep !== null) {
    const rootIndex = LETTERS.indexOf(chordRoot.letter);
    const targetLetter = LETTERS[(rootIndex + diatonicStep) % 7]!;
    const naturalPc = LETTER_TO_PITCH_CLASS[targetLetter];
    let diff = bassPitchClass - naturalPc;
    if (diff > 6) diff -= 12;
    if (diff < -6) diff += 12;

    if (diff >= -1 && diff <= 1) {
      const candidate = createNote(targetLetter, diff as Accidental);
      if (!IMPRACTICAL_SPELLINGS.has(candidate.display)) {
        return candidate;
      }
    }
  }

  return spellPitchClass(bassPitchClass, targetKey, preference);
}

export const ALL_MAJOR_KEYS: readonly KeySignature[] = [
  'C', 'Db', 'D', 'Eb', 'E', 'F', 'F#', 'Gb', 'G', 'Ab', 'A', 'Bb', 'B',
].map((k) => parseKey(k)!);

export const ALL_MINOR_KEYS: readonly KeySignature[] = [
  'Am', 'Bbm', 'Bm', 'Cm', 'C#m', 'Dm', 'Ebm', 'Em', 'Fm', 'F#m', 'Gm', 'G#m',
].map((k) => parseKey(k)!);
