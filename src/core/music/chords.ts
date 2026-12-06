import { mod12, normalizeAccidentalText, parseNote, spellPitchClass } from './notes';
import type { ChordQuality, ChordToken, NoteName } from './types';

const NO_CHORD_REGEX = /^(?:N\.?C\.?|N\/C)$/i;

/**
 * Validates the suffix of a chord after root note and before optional '/bass'.
 * Supports standard pop/rock, jazz, classical, and Brazilian/MPB cipher syntax:
 * e.g. m, maj7, 7M, 7+, m7(b5), 7(b9/13), sus4, add9, dim7, °, ø, 5, 5-, 6/9, m(maj7), aug, +.
 */
const SUFFIX_TOKEN_REGEX =
  /^(?:maj|min|dim|aug|sus|add|m|M|\+|-|°|º|ø|Ø|Δ|△|7M|7\+|5-|5\+|6\/9|69|9\+|9-|11\+|13-|13\+|b5|#5|b9|#9|#11|b13|2|4|5|6|7|9|11|13|\((?:maj|min|dim|aug|sus|add|m|M|\+|-|b|#|\/|,|\s|2|4|5|6|7|9|11|13)+\)|\/[2-9]|\/1[13]|\*)*$/;

const ROOT_PREFIX_REGEX = /^([A-G](?:##|bb|#|b)?)(.*)$/;

function splitRootSuffixBass(normalized: string): {
  rootStr: string;
  suffix: string;
  bassStr?: string;
} | null {
  // Find the last '/' outside parentheses to separate optional slash bass
  let depth = 0;
  let lastTopLevelSlash = -1;
  for (let i = 0; i < normalized.length; i += 1) {
    const ch = normalized[i]!;
    if (ch === '(') depth += 1;
    else if (ch === ')') depth -= 1;
    else if (ch === '/' && depth === 0) lastTopLevelSlash = i;
  }

  let mainPart = normalized;
  let bassStr: string | undefined;

  if (lastTopLevelSlash !== -1) {
    const candidateBass = normalized.slice(lastTopLevelSlash + 1);
    if (/^[A-G](?:##|bb|#|b)?$/.test(candidateBass)) {
      mainPart = normalized.slice(0, lastTopLevelSlash);
      bassStr = candidateBass;
    } else if (/^[a-gH-Z]/.test(candidateBass)) {
      // Reject malformed slash bass like G/H or D/f#
      return null;
    }
  }

  const rootMatch = ROOT_PREFIX_REGEX.exec(mainPart);
  if (!rootMatch) return null;

  return {
    rootStr: rootMatch[1]!,
    suffix: rootMatch[2] ?? '',
    bassStr,
  };
}

/**
 * Words that look superficially like chords in natural Portuguese/English prose.
 * Used by plain-text chord-line heuristics to avoid misclassifying lyrics as chords.
 */
export const AMBIGUOUS_CHORD_WORDS = new Set(['A', 'E', 'Em', 'Am']);

function classifyQuality(suffix: string): ChordQuality {
  const s = suffix.replace(/\*/g, '').trim();
  if (!s) return 'major';
  if (/^(?:5)$/.test(s)) return 'power';
  if (/^(?:ø|Ø|m7?\(b5\)|m7?b5|m5-\/?7|m7-5)/i.test(s)) return 'half-diminished';
  if (/^(?:dim|°|º)/i.test(s)) return 'diminished';
  if (/^(?:aug|\+)/i.test(s)) return 'augmented';
  if (/^sus2/i.test(s)) return 'suspended2';
  if (/^sus4?|^7sus4/i.test(s)) return 'suspended4';
  if (/^m(?!aj)/i.test(s) || /^-/.test(s)) return 'minor';
  if (/^(?:maj|7M|7\+|M7|Δ|△)/i.test(s)) return 'major';
  if (/^(?:7|9|11|13)/.test(s)) return 'dominant';
  return 'major';
}

export function isMinorChordToken(chord: ChordToken): boolean {
  return (
    chord.quality === 'minor' ||
    chord.quality === 'diminished' ||
    chord.quality === 'half-diminished'
  );
}

/**
 * Parses a single chord symbol into a structured ChordToken.
 * Returns null if the token is not a valid musical chord.
 */
export function parseChord(raw: string): ChordToken | null {
  const trimmed = raw.trim();
  if (!trimmed || trimmed.length > 32) return null;

  if (NO_CHORD_REGEX.test(trimmed)) {
    return {
      raw: trimmed,
      display: 'N.C.',
      isNoChord: true,
      suffix: '',
      quality: 'unknown',
      bass: null,
    };
  }

  const normalized = normalizeAccidentalText(trimmed);
  const parts = splitRootSuffixBass(normalized);
  if (!parts) return null;

  const { rootStr, suffix, bassStr } = parts;

  // Validate suffix strictly so regular words like "Amazing", "Bridge", "Chorus", "Intro", "Empathy" are rejected
  if (suffix.length > 0) {
    if (!SUFFIX_TOKEN_REGEX.test(suffix)) {
      return null;
    }
    // Reject pathological invalid suffixes like "mm", "mmm", "77", "mM" without numeric extension
    if (/^[mM]{2,}$/.test(suffix)) {
      return null;
    }
    // Reject dangling unclosed parentheses
    const opens = (suffix.match(/\(/g) ?? []).length;
    const closes = (suffix.match(/\)/g) ?? []).length;
    if (opens !== closes) {
      return null;
    }
  }

  const root = parseNote(rootStr);
  if (!root) return null;

  let bass: NoteName | null = null;
  if (bassStr !== undefined) {
    bass = parseNote(bassStr);
    if (!bass) return null;
  }

  const display = `${root.display}${suffix}${bass ? `/${bass.display}` : ''}`;

  return {
    raw: trimmed,
    display,
    root,
    suffix,
    quality: classifyQuality(suffix),
    bass,
  };
}

export function isValidChord(raw: string): boolean {
  return parseChord(raw) !== null;
}

/**
 * Computes MIDI note numbers for playing a musical voicing of a chord via Web Audio API.
 */
export function chordToMidiNotes(chord: ChordToken, baseOctave = 4): number[] {
  if (chord.isNoChord || !chord.root) return [];

  const rootBase = (baseOctave + 1) * 12 + chord.root.pitchClass;
  const intervals: number[] = [0];

  switch (chord.quality) {
    case 'power':
      intervals.push(7, 12);
      break;
    case 'minor':
      intervals.push(3, 7);
      break;
    case 'diminished':
      intervals.push(3, 6);
      break;
    case 'half-diminished':
      intervals.push(3, 6, 10);
      break;
    case 'augmented':
      intervals.push(4, 8);
      break;
    case 'suspended2':
      intervals.push(2, 7);
      break;
    case 'suspended4':
      intervals.push(5, 7);
      break;
    default:
      intervals.push(4, 7);
      break;
  }

  const s = chord.suffix;
  // Add 6th / 7th / 9th extensions when present (M7 and 7M are case-sensitive!)
  const hasMaj7 = /(?:maj7|Δ|△)/i.test(s) || /(?:7M|7\+|M7)/.test(s);
  const hasDim7 = /(?:dim7|°7|º7)/i.test(s);
  const hasDom7 = !hasMaj7 && !hasDim7 && /(?:7|9|11|13)/.test(s) && !/^add(?:9|11|13)/i.test(s);
  const has6 = /(?:^|[^1])6(?!\/?9?)/.test(s) || /6\/9|69/.test(s);
  const has9 = /(?:9|add9|add2)/i.test(s);
  const hasFlat9 = /b9|9-/.test(s);
  const hasSharp9 = /#9|9\+/.test(s);
  const hasFlat5 = /b5|5-/.test(s);
  const hasSharp5 = /#5|5\+/.test(s);

  if (hasFlat5) {
    const idx = intervals.indexOf(7);
    if (idx !== -1) intervals[idx] = 6;
  } else if (hasSharp5) {
    const idx = intervals.indexOf(7);
    if (idx !== -1) intervals[idx] = 8;
  }

  if (has6) intervals.push(9);
  if (hasMaj7) intervals.push(11);
  else if (hasDim7) intervals.push(9);
  else if (hasDom7 && !intervals.includes(10)) intervals.push(10);

  if (hasFlat9) intervals.push(13);
  else if (hasSharp9) intervals.push(15);
  else if (has9) intervals.push(14);

  const uniqueIntervals = Array.from(new Set(intervals)).sort((a, b) => a - b);
  const notes = uniqueIntervals.map((interval) => rootBase + interval);

  // Place slash-chord bass below the voicing
  if (chord.bass && chord.bass.pitchClass !== chord.root.pitchClass) {
    let bassMidi = baseOctave * 12 + chord.bass.pitchClass;
    while (bassMidi >= rootBase) {
      bassMidi -= 12;
    }
    notes.unshift(bassMidi);
  }

  return notes;
}

/**
 * Returns human-readable note names in a chord voicing (e.g. D/F# -> ["F#", "D", "A"]).
 */
export function chordToneNames(chord: ChordToken): string[] {
  const midi = chordToMidiNotes(chord, 4);
  const seen = new Set<number>();
  const names: string[] = [];
  const pref =
    chord.root?.accidental === -1
      ? 'flats'
      : chord.root?.accidental === 1
        ? 'sharps'
        : 'auto';

  for (const n of midi) {
    const pc = mod12(n);
    if (seen.has(pc)) continue;
    seen.add(pc);
    if (chord.bass && pc === chord.bass.pitchClass) {
      names.push(chord.bass.display);
    } else if (chord.root && pc === chord.root.pitchClass) {
      names.push(chord.root.display);
    } else {
      names.push(spellPitchClass(pc, null, pref).display);
    }
  }
  return names;
}
