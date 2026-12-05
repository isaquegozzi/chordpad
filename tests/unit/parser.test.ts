import { describe, expect, it } from 'vitest';
import {
  convertPlainTextToChordPro,
  detectFormat,
  isChordLine,
  parseChordPro,
  parsePlainText,
  parseSong,
  serializeToChordPro,
  serializeToPlainText,
} from '@/core/music';

describe('isChordLine heuristics (Portuguese & English false-positive guards)', () => {
  it('rejects natural Portuguese and English lyric lines containing A, E, Em, Am', () => {
    expect(isChordLine('A cada dia eu canto')).toBe(false);
    expect(isChordLine('E a luz brilhou na escuridão')).toBe(false);
    expect(isChordLine('Em todo tempo vejo tua paz')).toBe(false);
    expect(isChordLine('Am I dreaming right now')).toBe(false);
    expect(isChordLine('A')).toBe(false);
    expect(isChordLine('Em')).toBe(false);
    expect(isChordLine('[Refrão]')).toBe(false);
    expect(isChordLine('Intro:')).toBe(false);
  });

  it('accepts genuine chord lines including rhythmic bars and repeats', () => {
    expect(isChordLine('G   D/F#   Em7   C9')).toBe(true);
    expect(isChordLine('Em   C   G   D')).toBe(true);
    expect(isChordLine('A       E       F#m     D')).toBe(true);
    expect(isChordLine('| G . D/F# . | Em7 . C9 . | (2x)')).toBe(true);
    expect(isChordLine('Em   Am', 'Quando a noite cai devagar')).toBe(true);
    expect(isChordLine('      Em', 'Canto sob a luz da manhã')).toBe(true);
  });
});

describe('detectFormat', () => {
  it('detects ChordPro vs plain text accurately', () => {
    expect(detectFormat('{title: Demo}\n[G]Hello [D]world')).toBe('chordpro');
    expect(detectFormat('[Am]Just inline [F]chords')).toBe('chordpro');
    expect(detectFormat('G        D/F#     Em7\nQuando o sol nascer aqui')).toBe('plaintext');
  });
});

describe('parseChordPro', () => {
  it('parses metadata, sections, inline chords, comments, tabs, and ignores # lines', () => {
    const src = `# Comment ignored by parser
{title: Amazing Grace}
{artist: Traditional}
{key: G}
{capo: 2}
{tempo: 72}
{time: 3/4}
{tags: folk, classic}

{start_of_verse: Verse 1}
A[G]mazing [G7]grace, how [C]sweet the [G]sound
That saved a [Em]wretch like [D]me
{end_of_verse}

{soc: Chorus}
{ci: Sing softly}
[G]   [D/F#]   [Em7]   [C9]
{eoc}

{sot: Intro Tab}
e|---3---2---0---|
{eot}`;

    const doc = parseChordPro(src);
    expect(doc.format).toBe('chordpro');
    expect(doc.warnings).toHaveLength(0);
    expect(doc.metadata).toMatchObject({
      title: 'Amazing Grace',
      artist: 'Traditional',
      key: 'G',
      capo: 2,
      tempo: 72,
      timeSignature: '3/4',
      tags: ['folk', 'classic'],
    });

    expect(doc.sections).toHaveLength(3);
    expect(doc.sections[0]).toMatchObject({ type: 'verse', label: 'Verse 1' });
    const firstLine = doc.sections[0]!.lines[0]!;
    expect(firstLine.kind).toBe('lyric');
    if (firstLine.kind === 'lyric') {
      expect(firstLine.segments.map((s) => [s.chord?.display ?? null, s.text])).toEqual([
        [null, 'A'],
        ['G', 'mazing '],
        ['G7', 'grace, how '],
        ['C', 'sweet the '],
        ['G', 'sound'],
      ]);
    }

    expect(doc.sections[1]).toMatchObject({ type: 'chorus', label: 'Chorus' });
    expect(doc.sections[1]!.lines[0]).toMatchObject({
      kind: 'comment',
      style: 'italic',
      text: 'Sing softly',
    });
    expect(doc.sections[1]!.lines[1]).toMatchObject({
      kind: 'chord-only',
    });

    expect(doc.sections[2]).toMatchObject({ type: 'tab', label: 'Intro Tab' });
    expect(doc.sections[2]!.lines[0]).toMatchObject({
      kind: 'tab',
      text: 'e|---3---2---0---|',
    });
  });

  it('collects non-fatal warnings on malformed syntax without crashing', () => {
    const broken = `{capo: 99}
{soc}
[G]Line with [unclosed
[NotAChord] text`;

    const doc = parseChordPro(broken);
    const codes = doc.warnings.map((w) => w.code);
    expect(codes).toContain('INVALID_CAPO');
    expect(codes).toContain('UNCLOSED_CHORD_BRACKET');
    expect(codes).toContain('INVALID_CHORD_TOKEN');
    expect(codes).toContain('UNCLOSED_SECTION');
  });
});

describe('parsePlainText & conversion to ChordPro', () => {
  it('aligns chords above lyrics into inline segments and detects section headers', () => {
    const plain = `Tom: G

[Intro]
G   D/F#   Em7   C9

[Verso 1]
G              D/F#
Quando o vento sopra forte
Em7             C9      D
A esperança não vai cair`;

    const doc = parseSong(plain);
    expect(doc.format).toBe('plaintext');
    expect(doc.metadata.key).toBe('G');
    expect(doc.sections.map((s) => [s.type, s.label])).toEqual([
      ['intro', 'Intro'],
      ['verse', 'Verso 1'],
    ]);

    const chordPro = convertPlainTextToChordPro(plain);
    expect(chordPro).toContain('{key: G}');
    expect(chordPro).toContain('[G]Quando o vento [D/F#]sopra forte');
    expect(chordPro).toContain('[Em7]A esperança não [C9]vai cair[D]');

    // Roundtrip back to plain text preserves chords and lyrics
    const reparsed = parseChordPro(chordPro);
    const exportedPlain = serializeToPlainText(reparsed);
    expect(exportedPlain).toContain('D/F#');
    expect(exportedPlain).toContain('Quando o vento sopra forte');
    expect(serializeToChordPro(reparsed)).toContain('[D/F#]');
  });

  it('keeps chords extending beyond end of short lyric lines', () => {
    const plain = `C        G        Am7   F
Sim`;
    const doc = parsePlainText(plain);
    const line = doc.sections[0]!.lines[0]!;
    expect(line.kind).toBe('lyric');
    if (line.kind === 'lyric') {
      expect(line.segments.map((s) => s.chord?.display)).toEqual(['C', 'G', 'Am7', 'F']);
    }
  });
});
