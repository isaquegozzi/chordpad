import { describe, expect, it } from 'vitest';
import {
  ALL_MAJOR_KEYS,
  applyCapo,
  collectChords,
  detectKey,
  getSemitoneDistance,
  parseChord,
  parseChordPro,
  parseKey,
  suggestCapoPositions,
  transposeChord,
  transposeChordProText,
  transposeDocument,
  transposeKey,
} from '@/core/music';

function chordList(raw: string, semitones: number, pref: 'auto' | 'sharps' | 'flats' = 'auto') {
  const doc = parseChordPro(raw);
  const transposed = transposeDocument(doc, semitones, { preference: pref });
  return {
    key: transposed.metadata.key,
    chords: collectChords(transposed).map((c) => c.display),
  };
}

describe('enharmonic transposition engine', () => {
  it('respects key signatures when transposing between sharp and flat keys', () => {
    const gSong = '{key: G}\n[G] [D/F#] [Em7] [C9]';

    // G -> Ab (+1): flats everywhere, and Eb/G keeps natural G
    expect(chordList(gSong, 1)).toEqual({
      key: 'Ab',
      chords: ['Ab', 'Eb/G', 'Fm7', 'Db9'],
    });

    // G -> F (-2): uses Bb (never A#), C/E, Dm7
    expect(chordList(gSong, -2)).toEqual({
      key: 'F',
      chords: ['F', 'C/E', 'Dm7', 'Bb9'],
    });

    // G -> Db (+6): avoids theoretical C# / Cb messes
    expect(chordList(gSong, 6)).toEqual({
      key: 'Db',
      chords: ['Db', 'Ab/C', 'Bbm7', 'Gb9'],
    });
  });

  it('handles harmonic minor leading tones and slash-chord 3rds accurately', () => {
    // Dm -> Gm (+5): Gm has Bb & Eb, yet dominant V/3 MUST be D/F# (not D/Gb)!
    const dmSong = '{key: Dm}\n[Dm] [Gm] [A/C#] [Bb]';
    expect(chordList(dmSong, 5)).toEqual({
      key: 'Gm',
      chords: ['Gm', 'Cm', 'D/F#', 'Eb'],
    });

    // Em -> Dm (-2): Em has F# & D#, Dm keeps Bb and A7/C#
    const emSong = '{key: Em}\n[Em] [C] [G] [D/F#] [B7/D#]';
    expect(chordList(emSong, -2)).toEqual({
      key: 'Dm',
      chords: ['Dm', 'Bb', 'F', 'C/E', 'A7/C#'],
    });

    // Minor 3rd in slash chord: Cm/Eb in G major stays Eb (never D#)
    const cmSlash = parseChord('Cm/Eb')!;
    const transposed = transposeChord(cmSlash, 0, parseKey('G'), 'auto');
    expect(transposed.display).toBe('Cm/Eb');
  });

  it('preserves interval alterations inside suffix without corrupting them', () => {
    const jazz = '{key: C}\n[C7M(9)/E] [Bm7(b5)] [E7(b9)] [Am7(11)] [N.C.]';
    const transposed = transposeDocument(parseChordPro(jazz), 2);
    const line = transposed.sections[0]!.lines[0]!;
    expect(line.kind).toBe('chord-only');
    if (line.kind === 'chord-only') {
      expect(line.chords.map((c) => c.display)).toEqual([
        'D7M(9)/F#',
        'C#m7(b5)',
        'F#7(b9)',
        'Bm7(11)',
        'N.C.',
      ]);
    }
  });

  it('respects explicit sharps and flats overrides', () => {
    const cSong = '{key: C}\n[C] [F] [G]';
    expect(chordList(cSong, 1, 'sharps')).toEqual({
      key: 'C#',
      chords: ['C#', 'F#', 'G#'],
    });
    expect(chordList(cSong, 1, 'flats')).toEqual({
      key: 'Db',
      chords: ['Db', 'Gb', 'Ab'],
    });
  });

  it('transposes raw ChordPro text in place while preserving directives and lyrics', () => {
    const src = '{title: Test}\n{key: G}\n[G]Grace and [D/F#]peace in [Em]every [C]step';
    const out = transposeChordProText(src, -2);
    expect(out).toBe('{title: Test}\n{key: F}\n[F]Grace and [C/E]peace in [Dm]every [Bb]step');
  });

  it('preserves {sot}...{eot}, {start_of_tab}...{end_of_tab}, and # comment lines untouched', () => {
    const src = [
      '{title: Tab & Comments}',
      '# [G] Comment chord and {key: C} must stay untouched',
      '  # Indented [Em7] comment must stay untouched',
      '{key: G}',
      '[G]Verse [D/F#]line',
      '{sot: Intro}',
      'e|--[G]--0--2--3--|',
      'B|--[D]--3--2--0--|',
      '{key: A}',
      '{eot}',
      '{start_of_tab}',
      'G|--[Em]--0--[C]--|',
      '{end_of_tab}',
      '{START_OF_TAB: Solo}',
      'D|--[Am]--2--[D7]--|',
      '{END_OF_TAB}',
      '[Em]Chorus [C]line',
    ].join('\r\n');

    const expected = [
      '{title: Tab & Comments}',
      '# [G] Comment chord and {key: C} must stay untouched',
      '  # Indented [Em7] comment must stay untouched',
      '{key: F}',
      '[F]Verse [C/E]line',
      '{sot: Intro}',
      'e|--[G]--0--2--3--|',
      'B|--[D]--3--2--0--|',
      '{key: A}',
      '{eot}',
      '{start_of_tab}',
      'G|--[Em]--0--[C]--|',
      '{end_of_tab}',
      '{START_OF_TAB: Solo}',
      'D|--[Am]--2--[D7]--|',
      '{END_OF_TAB}',
      '[Dm]Chorus [Bb]line',
    ].join('\r\n');

    expect(transposeChordProText(src, -2)).toBe(expected);
  });

  it('supports Gb in ALL_MAJOR_KEYS and transposes/respells accurately to Gb', () => {
    expect(ALL_MAJOR_KEYS.map((k) => k.display)).toContain('Gb');
    expect(ALL_MAJOR_KEYS.map((k) => k.display)).toContain('F#');

    const gbKey = parseKey('Gb')!;
    const gSong = '{key: G}\n[G] [D/F#] [Em7] [C9]';

    const docInGb = transposeDocument(parseChordPro(gSong), -1, { targetKey: gbKey });
    expect(docInGb.metadata.key).toBe('Gb');
    expect(collectChords(docInGb).map((c) => c.display)).toEqual(['Gb', 'Db/F', 'Ebm7', 'B9']);

    expect(transposeChordProText(gSong, -1, { targetKey: gbKey })).toBe(
      '{key: Gb}\n[Gb] [Db/F] [Ebm7] [B9]',
    );

    // Zero-semitone enharmonic respelling F# -> Gb
    const fSharpSong = '{key: F#}\n[F#] [C#] [D#m7] [B]';
    expect(transposeChordProText(fSharpSong, 0, { targetKey: gbKey })).toBe(
      '{key: Gb}\n[Gb] [Db] [Ebm7] [B]',
    );

    // Zero-semitone no-op without targetKey preserves existing Gb untouched
    const gbSong = '{key: Gb}\n[Gb] [Db]';
    expect(transposeChordProText(gbSong, 0)).toBe(gbSong);

    // transposeKey at 0 semitones in 'auto' mode preserves non-canonical key spellings
    expect(transposeKey(parseKey('Gb')!, 0, 'auto').display).toBe('Gb');
    expect(transposeKey(parseKey('C#')!, 0, 'auto').display).toBe('C#');
    expect(transposeKey(parseKey('D#m')!, 0, 'auto').display).toBe('D#m');
    // Explicit sharp/flat preference still respells at 0 semitones
    expect(transposeKey(parseKey('Gb')!, 0, 'sharps').display).toBe('F#');
  });

  it('preserves exact pitch classes across a full 12-semitone chromatic cycle', () => {
    const src = '{key: G}\n[G] [D/F#] [Em7] [C7M(9)] [Am7] [Bm7(b5)]';
    let doc = parseChordPro(src);
    for (let step = 0; step < 12; step += 1) {
      doc = transposeDocument(doc, 1);
    }
    expect(doc.metadata.key).toBe('G');
    expect(collectChords(doc).map((c) => c.display)).toEqual([
      'G',
      'D/F#',
      'Em7',
      'C7M(9)',
      'Am7',
      'Bm7(b5)',
    ]);
    expect(getSemitoneDistance(parseKey('G')!, parseKey('F')!)).toBe(-2);
    expect(getSemitoneDistance(parseKey('C')!, parseKey('G')!)).toBe(-5);
  });
});

describe('detectKey', () => {
  it('prefers explicit {key:} metadata when present', () => {
    const doc = parseChordPro('{key: Eb}\n[Cm] [Ab] [Eb] [Bb]');
    expect(detectKey(doc)?.display).toBe('Eb');
  });

  it('detects major and minor keys automatically from chord progressions', () => {
    const majorDoc = parseChordPro('[G]Line 1 [C]Line 2 [D]Line 3 [Em]Line 4 [G]End');
    expect(detectKey(majorDoc)?.display).toBe('G');

    const minorDoc = parseChordPro('[Am]Line 1 [F]Line 2 [C]Line 3 [G]Line 4 [E7]Line 5 [Am]End');
    expect(detectKey(minorDoc)?.display).toBe('Am');

    const flatDoc = parseChordPro('[Bb]One [Eb]Two [F]Three [Gm]Four [Bb]Five');
    expect(detectKey(flatDoc)?.display).toBe('Bb');
  });
});

describe('Capo calculator & suggestions', () => {
  it('transposes played shapes down by capo frets while preserving sounding key metadata', () => {
    const doc = parseChordPro('{key: Bb}\n[Bb] [F/A] [Gm7] [Eb9]');
    const withCapo = applyCapo(doc, 3);
    expect(withCapo.metadata.key).toBe('Bb');
    expect(withCapo.metadata.capo).toBe(3);
    expect(collectChords(withCapo).map((c) => c.display)).toEqual(['G', 'D/F#', 'Em7', 'C9']);
  });

  it('recommends guitarist-friendly open-chord capo positions', () => {
    const bbSuggestions = suggestCapoPositions(parseKey('Bb')!);
    expect(bbSuggestions[0]).toMatchObject({
      capo: 3,
      recommended: true,
    });
    expect(bbSuggestions[0]!.playedKey.display).toBe('G');
    expect(bbSuggestions.some((s) => s.capo === 1 && s.playedKey.display === 'A')).toBe(true);

    const fSharpMinorSuggestions = suggestCapoPositions(parseKey('F#m')!);
    expect(fSharpMinorSuggestions[0]).toMatchObject({
      capo: 2,
      recommended: true,
    });
    expect(fSharpMinorSuggestions[0]!.playedKey.display).toBe('Em');
  });
});
