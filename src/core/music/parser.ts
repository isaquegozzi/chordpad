import { AMBIGUOUS_CHORD_WORDS, parseChord } from './chords';
import type {
  ChordToken,
  LyricSegment,
  ParseWarning,
  SectionType,
  SongDocument,
  SongLine,
  SongMetadata,
  SongSection,
  SourceFormat,
} from './types';

const STRUCTURAL_CHORD_LINE_TOKENS = new Set(['|', '||', '/', '-', '.', ':', '•', '~', '—']);
const REPEAT_TOKEN_REGEX = /^(?:\(?x?\d+x?\)?|\(?\d+x\)?)$/i;

const DIRECTIVE_REGEX = /^\{\s*([a-zA-Z0-9_-]+)(?:\s*:\s*(.*?))?\s*\}$/;

const SECTION_KEYWORDS: ReadonlyArray<{ pattern: RegExp; type: SectionType }> = [
  { pattern: /^(?:pre[- ]?chorus|pr[eé][- ]?refr[aã]o)/i, type: 'pre-chorus' },
  { pattern: /^(?:chorus|refr[aã]o|coro)/i, type: 'chorus' },
  { pattern: /^(?:verse|verso|estrofe)/i, type: 'verse' },
  { pattern: /^(?:bridge|ponte)/i, type: 'bridge' },
  { pattern: /^(?:intro|introdu[çc][aã]o)/i, type: 'intro' },
  { pattern: /^(?:outro|final|encerramento|coda)/i, type: 'outro' },
  { pattern: /^(?:solo|instrumental)/i, type: 'solo' },
  { pattern: /^(?:interlude|interl[úu]dio|passagem)/i, type: 'interlude' },
  { pattern: /^(?:tag|turnaround)/i, type: 'tag' },
];

function inferSectionType(label: string): SectionType {
  const cleaned = label.trim();
  for (const entry of SECTION_KEYWORDS) {
    if (entry.pattern.test(cleaned)) {
      return entry.type;
    }
  }
  return 'unknown';
}

function parsePlainTextSectionHeader(line: string): { type: SectionType; label: string } | null {
  const trimmed = line.trim();
  if (!trimmed) return null;

  // Bracketed section header like [Refrão], [Intro], [Verso 1] — must NOT be a chord
  const bracketMatch = /^\[([^\]]+)\]$/.exec(trimmed);
  if (bracketMatch) {
    const inner = bracketMatch[1]!.trim();
    if (parseChord(inner) !== null) return null;
    const type = inferSectionType(inner);
    if (type !== 'unknown' || /^[A-Za-zÀ-ÿ0-9\s\-().]+$/.test(inner)) {
      return { type, label: inner };
    }
  }

  // Colon header like "Refrão:", "Verso 1:", "Ponte:", "Intro:"
  const colonMatch = /^([A-Za-zÀ-ÿ][A-Za-zÀ-ÿ0-9\s-]{1,28}):$/.exec(trimmed);
  if (colonMatch) {
    const inner = colonMatch[1]!.trim();
    const type = inferSectionType(inner);
    if (type !== 'unknown') {
      return { type, label: inner };
    }
  }

  return null;
}

/**
 * Classifies whether a plain-text line is a line of chords rather than lyrics.
 * Includes safeguards for ambiguous Portuguese/English words ("A", "E", "Em", "Am").
 */
export function isChordLine(line: string, nextLine?: string): boolean {
  const trimmed = line.trim();
  if (!trimmed) return false;
  if (trimmed.startsWith('{') || trimmed.startsWith('#')) return false;
  if (parsePlainTextSectionHeader(trimmed)) return false;

  const rawTokens = trimmed.split(/\s+/);
  let chordCount = 0;
  let nonChordCount = 0;
  let unambiguousChordCount = 0;

  for (const token of rawTokens) {
    if (STRUCTURAL_CHORD_LINE_TOKENS.has(token) || REPEAT_TOKEN_REGEX.test(token)) {
      continue;
    }
    // Strip trailing punctuation like parentheses around optional chords "(G)" or comma
    const cleaned = token.replace(/^[|(]+|[|),]+$/g, '');
    if (!cleaned) continue;

    const parsed = parseChord(cleaned);
    if (parsed) {
      chordCount += 1;
      if (!AMBIGUOUS_CHORD_WORDS.has(cleaned)) {
        unambiguousChordCount += 1;
      }
    } else {
      nonChordCount += 1;
    }
  }

  const totalMusicalTokens = chordCount + nonChordCount;
  if (totalMusicalTokens === 0 || chordCount === 0) return false;

  const ratio = chordCount / totalMusicalTokens;
  if (totalMusicalTokens <= 2 && nonChordCount > 0) return false;
  if (ratio < 0.8) return false;

  // Safeguard: if EVERY token is an ambiguous natural-language word ("A", "E", "Em", "Am")
  if (unambiguousChordCount === 0) {
    const hasWideSpacing = /\s{2,}/.test(trimmed);
    const hasLeadingIndent = /^\s{2,}/.test(line);
    const hasFollowingLyric =
      nextLine !== undefined &&
      nextLine.trim().length > 0 &&
      !isPlainTextLikelyChordTokensOnly(nextLine);

    if (chordCount === 1) {
      return hasLeadingIndent && hasFollowingLyric;
    }
    return hasWideSpacing || hasFollowingLyric;
  }

  return true;
}

function isPlainTextLikelyChordTokensOnly(line: string): boolean {
  const tokens = line.trim().split(/\s+/).filter(Boolean);
  if (tokens.length === 0) return false;
  let valid = 0;
  for (const t of tokens) {
    const cleaned = t.replace(/^[|(]+|[|),]+$/g, '');
    if (STRUCTURAL_CHORD_LINE_TOKENS.has(t) || (cleaned && parseChord(cleaned))) {
      valid += 1;
    }
  }
  return valid / tokens.length >= 0.8;
}

/**
 * Automatically detects whether raw input uses ChordPro syntax or plain-text chord-over-lyrics.
 */
export function detectFormat(input: string): SourceFormat {
  const lines = input.replace(/\r\n?/g, '\n').split('\n');
  let chordProSignals = 0;
  let plainChordLines = 0;

  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i]!;
    const trimmed = line.trim();
    if (!trimmed) continue;

    if (DIRECTIVE_REGEX.test(trimmed)) {
      chordProSignals += 3;
      continue;
    }

    // Inline bracketed chord: [Am7]word or word [G]word
    const inlineMatches = line.match(/\[([^\]]+)\]/g);
    if (inlineMatches) {
      let validInline = 0;
      for (const m of inlineMatches) {
        const inner = m.slice(1, -1);
        if (parseChord(inner)) validInline += 1;
      }
      if (validInline > 0) {
        chordProSignals += validInline * 2;
        continue;
      }
    }

    if (isChordLine(line, lines[i + 1])) {
      plainChordLines += 1;
    }
  }

  if (chordProSignals > 0) return 'chordpro';
  if (plainChordLines > 0) return 'plaintext';
  return 'chordpro';
}

function createEmptyMetadata(): SongMetadata {
  return { custom: {} };
}

function parseInlineChordProLine(
  line: string,
  sourceLine: number,
  warnings: ParseWarning[],
): SongLine {
  const segments: LyricSegment[] = [];
  let i = 0;
  let currentChord: ChordToken | null = null;
  let textBuffer = '';

  const flush = () => {
    if (currentChord !== null || textBuffer.length > 0) {
      segments.push({ chord: currentChord, text: textBuffer });
      currentChord = null;
      textBuffer = '';
    }
  };

  while (i < line.length) {
    const ch = line[i]!;
    if (ch === '[') {
      const closeIdx = line.indexOf(']', i + 1);
      if (closeIdx === -1) {
        warnings.push({
          line: sourceLine,
          column: i + 1,
          code: 'UNCLOSED_CHORD_BRACKET',
          message: 'Unclosed "[" bracket in chord token.',
        });
        textBuffer += line.slice(i);
        break;
      }

      const rawChord = line.slice(i + 1, closeIdx);
      const parsed = parseChord(rawChord);
      if (parsed) {
        flush();
        currentChord = parsed;
      } else {
        // Non-chord bracket content is preserved as literal text + subtle warning
        warnings.push({
          line: sourceLine,
          column: i + 1,
          code: 'INVALID_CHORD_TOKEN',
          message: `Unrecognized chord symbol "[${rawChord}]".`,
        });
        textBuffer += line.slice(i, closeIdx + 1);
      }
      i = closeIdx + 1;
    } else {
      textBuffer += ch;
      i += 1;
    }
  }

  flush();

  // Check if line contains only chords and whitespace/separators
  const hasChords = segments.some((s) => s.chord !== null);
  const onlyWhitespaceText = segments.every((s) => s.text.trim().length === 0);
  if (hasChords && onlyWhitespaceText) {
    return {
      kind: 'chord-only',
      chords: segments.map((s) => s.chord!).filter(Boolean),
      sourceLine,
    };
  }

  return {
    kind: 'lyric',
    segments,
    sourceLine,
  };
}

export function parseChordPro(input: string): SongDocument {
  const rawLines = input.replace(/\r\n?/g, '\n').split('\n');
  const metadata = createEmptyMetadata();
  const warnings: ParseWarning[] = [];
  const sections: SongSection[] = [];

  let sectionCounter = 0;
  const state: { currentSection: SongSection | null } = { currentSection: null };
  let activeBlock: { type: SectionType; startLine: number } | null = null;

  const ensureSection = (type: SectionType = 'unknown', label?: string): SongSection => {
    if (!state.currentSection) {
      sectionCounter += 1;
      state.currentSection = {
        id: `sec-${sectionCounter}`,
        type,
        ...(label ? { label } : {}),
        lines: [],
      };
      sections.push(state.currentSection);
    }
    return state.currentSection;
  };

  const startNewSection = (type: SectionType, label?: string): SongSection => {
    sectionCounter += 1;
    state.currentSection = {
      id: `sec-${sectionCounter}`,
      type,
      ...(label ? { label } : {}),
      lines: [],
    };
    sections.push(state.currentSection);
    return state.currentSection;
  };

  for (let idx = 0; idx < rawLines.length; idx += 1) {
    const lineNum = idx + 1;
    const rawLine = rawLines[idx]!;
    const trimmed = rawLine.trim();

    // ChordPro comments start with '#'
    if (trimmed.startsWith('#')) {
      continue;
    }

    // Inside tab or grid block: keep raw text until closing directive
    if (activeBlock && (activeBlock.type === 'tab' || activeBlock.type === 'grid')) {
      const dirMatch = DIRECTIVE_REGEX.exec(trimmed);
      if (dirMatch) {
        const name = dirMatch[1]!.toLowerCase();
        if (
          (activeBlock.type === 'tab' && (name === 'end_of_tab' || name === 'eot')) ||
          (activeBlock.type === 'grid' && (name === 'end_of_grid' || name === 'eog'))
        ) {
          activeBlock = null;
          state.currentSection = null;
          continue;
        }
      }
      ensureSection(activeBlock.type).lines.push({
        kind: activeBlock.type,
        text: rawLine,
        sourceLine: lineNum,
      });
      continue;
    }

    // Directives: {directive: value} or {directive}
    const dirMatch = DIRECTIVE_REGEX.exec(trimmed);
    if (dirMatch) {
      const name = dirMatch[1]!.toLowerCase();
      const value = (dirMatch[2] ?? '').trim();

      switch (name) {
        case 'title':
        case 't':
          metadata.title = value;
          break;
        case 'subtitle':
        case 'st':
          metadata.subtitle = value;
          break;
        case 'artist':
          metadata.artist = value;
          break;
        case 'composer':
          metadata.composer = value;
          break;
        case 'key':
        case 'k':
          metadata.key = value;
          break;
        case 'capo': {
          const parsedCapo = Number.parseInt(value, 10);
          if (!Number.isNaN(parsedCapo) && parsedCapo >= 0 && parsedCapo <= 11) {
            metadata.capo = parsedCapo;
          } else {
            warnings.push({
              line: lineNum,
              code: 'INVALID_CAPO',
              message: `Invalid capo value "${value}". Expected 0–11.`,
            });
          }
          break;
        }
        case 'tempo':
        case 'bpm': {
          const parsedTempo = Number.parseInt(value, 10);
          if (!Number.isNaN(parsedTempo) && parsedTempo > 0) {
            metadata.tempo = parsedTempo;
          }
          break;
        }
        case 'time':
          metadata.timeSignature = value;
          break;
        case 'tuning':
          metadata.tuning = value;
          break;
        case 'tags':
        case 'tag':
          metadata.tags = value
            .split(',')
            .map((t) => t.trim())
            .filter(Boolean);
          break;
        case 'start_of_chorus':
        case 'soc':
          activeBlock = { type: 'chorus', startLine: lineNum };
          startNewSection('chorus', value || 'Refrão');
          break;
        case 'end_of_chorus':
        case 'eoc':
          activeBlock = null;
          state.currentSection = null;
          break;
        case 'start_of_verse':
        case 'sov':
          activeBlock = { type: 'verse', startLine: lineNum };
          startNewSection('verse', value || 'Verso');
          break;
        case 'end_of_verse':
        case 'eov':
          activeBlock = null;
          state.currentSection = null;
          break;
        case 'start_of_bridge':
        case 'sob':
          activeBlock = { type: 'bridge', startLine: lineNum };
          startNewSection('bridge', value || 'Ponte');
          break;
        case 'end_of_bridge':
        case 'eob':
          activeBlock = null;
          state.currentSection = null;
          break;
        case 'start_of_tab':
        case 'sot':
          activeBlock = { type: 'tab', startLine: lineNum };
          startNewSection('tab', value || 'Tab');
          break;
        case 'start_of_grid':
        case 'sog':
          activeBlock = { type: 'grid', startLine: lineNum };
          startNewSection('grid', value || 'Grade');
          break;
        case 'comment':
        case 'c': {
          // If comment is a known section header outside an active block, start a labeled section
          const inferred = !activeBlock ? inferSectionType(value) : 'unknown';
          if (inferred !== 'unknown') {
            startNewSection(inferred, value);
          } else {
            ensureSection().lines.push({
              kind: 'comment',
              text: value,
              style: 'default',
              sourceLine: lineNum,
            });
          }
          break;
        }
        case 'comment_italic':
        case 'ci':
          ensureSection().lines.push({
            kind: 'comment',
            text: value,
            style: 'italic',
            sourceLine: lineNum,
          });
          break;
        case 'comment_box':
        case 'cb':
          ensureSection().lines.push({
            kind: 'comment',
            text: value,
            style: 'box',
            sourceLine: lineNum,
          });
          break;
        default:
          if (value) {
            metadata.custom[name] = value;
          } else {
            warnings.push({
              line: lineNum,
              code: 'UNKNOWN_DIRECTIVE',
              message: `Unknown directive "{${name}}".`,
            });
          }
          break;
      }
      continue;
    }

    // Plain-text section header inside loose ChordPro
    const plainHeader = parsePlainTextSectionHeader(rawLine);
    if (plainHeader && !activeBlock) {
      startNewSection(plainHeader.type, plainHeader.label);
      continue;
    }

    if (trimmed.length === 0) {
      if (state.currentSection && state.currentSection.lines.length > 0) {
        if (!activeBlock) {
          state.currentSection = null;
        } else {
          state.currentSection.lines.push({ kind: 'empty', sourceLine: lineNum });
        }
      }
      continue;
    }

    ensureSection().lines.push(parseInlineChordProLine(rawLine, lineNum, warnings));
  }

  if (activeBlock) {
    warnings.push({
      line: activeBlock.startLine,
      code: 'UNCLOSED_SECTION',
      message: `Unclosed section block "${activeBlock.type}".`,
    });
  }

  // Drop trailing empty lines inside sections
  const cleanedSections = sections
    .map((sec) => {
      const lines = [...sec.lines];
      while (lines.length > 0 && lines[lines.length - 1]!.kind === 'empty') {
        lines.pop();
      }
      return { ...sec, lines };
    })
    .filter((sec) => sec.lines.length > 0);

  return {
    format: 'chordpro',
    metadata,
    sections: cleanedSections,
    warnings,
  };
}

interface PositionedChord {
  column: number;
  chord: ChordToken;
}

function extractPositionedChords(chordLine: string): PositionedChord[] {
  const results: PositionedChord[] = [];
  const regex = /\S+/g;
  let match: RegExpExecArray | null;

  while ((match = regex.exec(chordLine)) !== null) {
    const rawToken = match[0];
    if (STRUCTURAL_CHORD_LINE_TOKENS.has(rawToken) || REPEAT_TOKEN_REGEX.test(rawToken)) {
      continue;
    }
    const cleaned = rawToken.replace(/^[|(]+|[|),]+$/g, '');
    const parsed = parseChord(cleaned);
    if (parsed) {
      results.push({ column: match.index, chord: parsed });
    }
  }

  return results;
}

function mergeChordAndLyricLine(
  chordLine: string,
  lyricLine: string,
  sourceLine: number,
): SongLine {
  const positioned = extractPositionedChords(chordLine);
  if (positioned.length === 0) {
    return {
      kind: 'lyric',
      segments: [{ chord: null, text: lyricLine }],
      sourceLine,
    };
  }

  const segments: LyricSegment[] = [];
  let cursor = 0;

  for (const item of positioned) {
    const col = Math.min(item.column, lyricLine.length);
    if (col > cursor) {
      const slice = lyricLine.slice(cursor, col);
      if (segments.length > 0) {
        segments[segments.length - 1]!.text += slice;
      } else {
        segments.push({ chord: null, text: slice });
      }
      cursor = col;
    }

    segments.push({
      chord: item.chord,
      text: '',
    });
  }

  if (cursor < lyricLine.length) {
    segments[segments.length - 1]!.text += lyricLine.slice(cursor);
  }

  return {
    kind: 'lyric',
    segments,
    sourceLine,
  };
}

export function parsePlainText(input: string): SongDocument {
  const rawLines = input.replace(/\r\n?/g, '\n').split('\n');
  const metadata = createEmptyMetadata();
  const warnings: ParseWarning[] = [];
  const sections: SongSection[] = [];

  let sectionCounter = 0;
  let currentSection: SongSection | null = null;

  const ensureSection = (type: SectionType = 'unknown', label?: string): SongSection => {
    if (!currentSection) {
      sectionCounter += 1;
      currentSection = {
        id: `sec-${sectionCounter}`,
        type,
        ...(label ? { label } : {}),
        lines: [],
      };
      sections.push(currentSection);
    }
    return currentSection;
  };

  const startNewSection = (type: SectionType, label?: string): SongSection => {
    sectionCounter += 1;
    currentSection = {
      id: `sec-${sectionCounter}`,
      type,
      ...(label ? { label } : {}),
      lines: [],
    };
    sections.push(currentSection);
    return currentSection;
  };

  for (let i = 0; i < rawLines.length; i += 1) {
    const lineNum = i + 1;
    const rawLine = rawLines[i]!;
    const trimmed = rawLine.trim();

    if (!trimmed) {
      currentSection = null;
      continue;
    }

    // Detect simple metadata header lines like "Tom: G" or "Key: G" or "Capo: 2" at the top
    if (sections.length === 0) {
      const metaKey = /^(?:tom|key)\s*:\s*([A-G][#b♯♭]?m?)$/i.exec(trimmed);
      if (metaKey) {
        metadata.key = metaKey[1]!;
        continue;
      }
      const metaCapo = /^(?:capo|capotraste)\s*:\s*(\d+)/i.exec(trimmed);
      if (metaCapo) {
        const val = Number.parseInt(metaCapo[1]!, 10);
        if (val >= 0 && val <= 11) metadata.capo = val;
        continue;
      }
    }

    const header = parsePlainTextSectionHeader(rawLine);
    if (header) {
      startNewSection(header.type, header.label);
      continue;
    }

    const nextLine = rawLines[i + 1];
    if (isChordLine(rawLine, nextLine)) {
      const nextTrimmed = nextLine?.trim() ?? '';
      const nextIsLyric =
        nextLine !== undefined &&
        nextTrimmed.length > 0 &&
        !isChordLine(nextLine, rawLines[i + 2]) &&
        !parsePlainTextSectionHeader(nextLine);

      if (nextIsLyric) {
        ensureSection().lines.push(mergeChordAndLyricLine(rawLine, nextLine, lineNum));
        i += 1; // consume paired lyric line
      } else {
        const chords = extractPositionedChords(rawLine).map((p) => p.chord);
        ensureSection().lines.push({
          kind: 'chord-only',
          chords,
          sourceLine: lineNum,
        });
      }
      continue;
    }

    ensureSection().lines.push({
      kind: 'lyric',
      segments: [{ chord: null, text: rawLine }],
      sourceLine: lineNum,
    });
  }

  return {
    format: 'plaintext',
    metadata,
    sections: sections.filter((s) => s.lines.length > 0),
    warnings,
  };
}

export function parseSong(input: string, forceFormat?: SourceFormat): SongDocument {
  const format = forceFormat ?? detectFormat(input);
  return format === 'plaintext' ? parsePlainText(input) : parseChordPro(input);
}

export function serializeToChordPro(doc: SongDocument): string {
  const out: string[] = [];

  if (doc.metadata.title) out.push(`{title: ${doc.metadata.title}}`);
  if (doc.metadata.subtitle) out.push(`{subtitle: ${doc.metadata.subtitle}}`);
  if (doc.metadata.artist) out.push(`{artist: ${doc.metadata.artist}}`);
  if (doc.metadata.key) out.push(`{key: ${doc.metadata.key}}`);
  if (doc.metadata.capo && doc.metadata.capo > 0) out.push(`{capo: ${doc.metadata.capo}}`);
  if (doc.metadata.tempo) out.push(`{tempo: ${doc.metadata.tempo}}`);
  if (doc.metadata.timeSignature) out.push(`{time: ${doc.metadata.timeSignature}}`);
  if (doc.metadata.tags && doc.metadata.tags.length > 0) {
    out.push(`{tags: ${doc.metadata.tags.join(', ')}}`);
  }

  if (out.length > 0 && doc.sections.length > 0) {
    out.push('');
  }

  doc.sections.forEach((section, secIdx) => {
    const wrapTag =
      section.type === 'chorus'
        ? ['start_of_chorus', 'end_of_chorus']
        : section.type === 'verse'
          ? ['start_of_verse', 'end_of_verse']
          : section.type === 'bridge'
            ? ['start_of_bridge', 'end_of_bridge']
            : section.type === 'tab'
              ? ['start_of_tab', 'end_of_tab']
              : section.type === 'grid'
                ? ['start_of_grid', 'end_of_grid']
                : null;

    if (wrapTag) {
      out.push(section.label ? `{${wrapTag[0]}: ${section.label}}` : `{${wrapTag[0]}}`);
    } else if (section.label) {
      out.push(`{comment: ${section.label}}`);
    }

    for (const line of section.lines) {
      if (line.kind === 'lyric') {
        const text = line.segments
          .map((seg) => (seg.chord ? `[${seg.chord.display}]${seg.text}` : seg.text))
          .join('');
        out.push(text);
      } else if (line.kind === 'chord-only') {
        out.push(line.chords.map((c) => `[${c.display}]`).join(' '));
      } else if (line.kind === 'comment') {
        const dir =
          line.style === 'italic'
            ? 'comment_italic'
            : line.style === 'box'
              ? 'comment_box'
              : 'comment';
        out.push(`{${dir}: ${line.text}}`);
      } else if (line.kind === 'tab' || line.kind === 'grid') {
        out.push(line.text);
      } else {
        out.push('');
      }
    }

    if (wrapTag) {
      out.push(`{${wrapTag[1]}}`);
    }

    if (secIdx < doc.sections.length - 1) {
      out.push('');
    }
  });

  return out.join('\n').trim() + '\n';
}

export function serializeToPlainText(doc: SongDocument): string {
  const out: string[] = [];

  if (doc.metadata.title) out.push(doc.metadata.title);
  if (doc.metadata.artist) out.push(doc.metadata.artist);
  if (doc.metadata.key) {
    const capoSuffix = doc.metadata.capo ? ` | Capo: ${doc.metadata.capo}` : '';
    out.push(`Tom: ${doc.metadata.key}${capoSuffix}`);
  }
  if (out.length > 0 && doc.sections.length > 0) out.push('');

  doc.sections.forEach((section, secIdx) => {
    if (section.label) {
      out.push(`[${section.label}]`);
    }

    for (const line of section.lines) {
      if (line.kind === 'lyric') {
        let chordLine = '';
        let lyricLine = '';
        let hasAnyChord = false;

        for (const seg of line.segments) {
          if (seg.chord) {
            hasAnyChord = true;
            const targetCol = Math.max(lyricLine.length, chordLine.length > 0 ? chordLine.length + 1 : 0);
            chordLine = chordLine.padEnd(targetCol, ' ') + seg.chord.display;
            if (targetCol > lyricLine.length) {
              lyricLine = lyricLine.padEnd(targetCol, ' ');
            }
          }
          lyricLine += seg.text;
        }

        if (hasAnyChord) out.push(chordLine.trimEnd());
        out.push(lyricLine.trimEnd());
      } else if (line.kind === 'chord-only') {
        out.push(line.chords.map((c) => c.display).join('   '));
      } else if (line.kind === 'comment') {
        out.push(`(${line.text})`);
      } else if (line.kind === 'tab' || line.kind === 'grid') {
        out.push(line.text);
      } else {
        out.push('');
      }
    }

    if (secIdx < doc.sections.length - 1) {
      out.push('');
    }
  });

  return out.join('\n').trim() + '\n';
}

export function convertPlainTextToChordPro(input: string): string {
  const doc = parsePlainText(input);
  return serializeToChordPro(doc);
}
