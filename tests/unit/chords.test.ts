import { describe, expect, it } from 'vitest';
import {
  chordToMidiNotes,
  chordToneNames,
  isValidChord,
  parseChord,
} from '@/core/music';

describe('parseChord', () => {
  it('parses basic triads, accidentals, and unicode accidental symbols', () => {
    const c = parseChord('C');
    expect(c).toMatchObject({
      display: 'C',
      quality: 'major',
      suffix: '',
      bass: null,
      root: { letter: 'C', accidental: 0, pitchClass: 0 },
    });

    const fSharpMinor = parseChord('F♯m');
    expect(fSharpMinor).toMatchObject({
      display: 'F#m',
      quality: 'minor',
      suffix: 'm',
      root: { letter: 'F', accidental: 1, pitchClass: 6 },
    });

    const bFlat = parseChord('B♭maj7');
    expect(bFlat).toMatchObject({
      display: 'Bbmaj7',
      quality: 'major',
      suffix: 'maj7',
      root: { letter: 'B', accidental: -1, pitchClass: 10 },
    });
  });

  it('parses complex jazz, pop, and Brazilian MPB chord extensions', () => {
    const samples = [
      { raw: 'C7M(9)', quality: 'major', suffix: '7M(9)' },
      { raw: 'Bm7(b5)', quality: 'half-diminished', suffix: 'm7(b5)' },
      { raw: 'G7(b9/13)', quality: 'dominant', suffix: '7(b9/13)' },
      { raw: 'F#m7(11)', quality: 'minor', suffix: 'm7(11)' },
      { raw: 'Dadd9', quality: 'major', suffix: 'add9' },
      { raw: 'Gsus4', quality: 'suspended4', suffix: 'sus4' },
      { raw: 'Asus2', quality: 'suspended2', suffix: 'sus2' },
      { raw: 'C°', quality: 'diminished', suffix: '°' },
      { raw: 'Bø', quality: 'half-diminished', suffix: 'ø' },
      { raw: 'E5', quality: 'power', suffix: '5' },
      { raw: 'A7+', quality: 'major', suffix: '7+' },
      { raw: 'Bm5-/7', quality: 'half-diminished', suffix: 'm5-/7' },
    ];

    for (const s of samples) {
      const parsed = parseChord(s.raw);
      expect(parsed, `failed to parse ${s.raw}`).not.toBeNull();
      expect(parsed?.quality).toBe(s.quality);
      expect(parsed?.suffix).toBe(s.suffix);
    }
  });

  it('parses slash chords and keeps root, suffix, and bass cleanly separated', () => {
    const parsed = parseChord('D7(9)/F#');
    expect(parsed).not.toBeNull();
    expect(parsed?.root?.display).toBe('D');
    expect(parsed?.suffix).toBe('7(9)');
    expect(parsed?.bass?.display).toBe('F#');
    expect(parsed?.display).toBe('D7(9)/F#');
  });

  it('parses no-chord markers without a root', () => {
    for (const token of ['N.C.', 'NC', 'n.c.', 'N/C']) {
      const parsed = parseChord(token);
      expect(parsed?.isNoChord).toBe(true);
      expect(parsed?.display).toBe('N.C.');
    }
  });

  it('rejects regular words, section labels, and malformed symbols', () => {
    const invalid = [
      '',
      'Amazing',
      'Bridge',
      'Chorus',
      'Refrão',
      'Intro',
      'Empathy',
      'Canto',
      'mm',
      'C(9',
      'H7',
      'a',
      'em',
      'G/H',
      'D/f#',
    ];
    for (const word of invalid) {
      expect(isValidChord(word), `unexpectedly accepted "${word}"`).toBe(false);
    }

    // Reject oversized / ReDoS-shaped inputs immediately
    const pathological = `C${'maj'.repeat(20)}!`;
    expect(parseChord(pathological)).toBeNull();
    expect(parseChord(`C${'7'.repeat(40)}`)).toBeNull();
  });
});

describe('chordToMidiNotes & chordToneNames', () => {
  it('builds accurate triad, seventh, and inverted slash voicings', () => {
    const dOverFSharp = parseChord('D/F#')!;
    const midi = chordToMidiNotes(dOverFSharp, 4);
    // Bass F# must sit strictly below D4 (62)
    expect(midi[0]).toBeLessThan(62);
    expect(midi[0]! % 12).toBe(6); // F#
    expect(chordToneNames(dOverFSharp)).toEqual(['F#', 'D', 'A']);

    const cMaj7 = parseChord('Cmaj7')!;
    expect(chordToMidiNotes(cMaj7, 4)).toEqual([60, 64, 67, 71]);
    expect(chordToneNames(cMaj7)).toEqual(['C', 'E', 'G', 'B']);

    const bHalfDim = parseChord('Bm7(b5)')!;
    expect(chordToMidiNotes(bHalfDim, 3)).toEqual([59, 62, 65, 69]);
  });
});
