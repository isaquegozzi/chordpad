export type NoteLetter = 'A' | 'B' | 'C' | 'D' | 'E' | 'F' | 'G';

export type Accidental = -2 | -1 | 0 | 1 | 2;

export type PitchClass = 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11;

export interface NoteName {
  letter: NoteLetter;
  accidental: Accidental;
  pitchClass: PitchClass;
  display: string;
}

export type KeyMode = 'major' | 'minor';

export interface KeySignature {
  root: NoteName;
  mode: KeyMode;
  display: string;
}

export type EnharmonicPreference = 'auto' | 'sharps' | 'flats';

export type ChordQuality =
  | 'major'
  | 'minor'
  | 'diminished'
  | 'half-diminished'
  | 'augmented'
  | 'suspended2'
  | 'suspended4'
  | 'power'
  | 'dominant'
  | 'unknown';

export interface ChordToken {
  raw: string;
  display: string;
  isNoChord?: boolean;
  root?: NoteName;
  suffix: string;
  quality: ChordQuality;
  bass?: NoteName | null;
}

export type SectionType =
  | 'verse'
  | 'chorus'
  | 'pre-chorus'
  | 'bridge'
  | 'intro'
  | 'outro'
  | 'solo'
  | 'interlude'
  | 'tag'
  | 'tab'
  | 'grid'
  | 'unknown';

export interface LyricSegment {
  chord: ChordToken | null;
  text: string;
}

export type SongLine =
  | { kind: 'lyric'; segments: LyricSegment[]; sourceLine: number }
  | { kind: 'chord-only'; chords: ChordToken[]; sourceLine: number }
  | { kind: 'comment'; text: string; style: 'default' | 'italic' | 'box'; sourceLine: number }
  | { kind: 'tab'; text: string; sourceLine: number }
  | { kind: 'grid'; text: string; sourceLine: number }
  | { kind: 'empty'; sourceLine: number };

export interface SongSection {
  id: string;
  type: SectionType;
  label?: string;
  lines: SongLine[];
}

export interface SongMetadata {
  title?: string;
  subtitle?: string;
  artist?: string;
  composer?: string;
  key?: string;
  capo?: number;
  tempo?: number;
  timeSignature?: string;
  tuning?: string;
  tags?: string[];
  custom: Record<string, string>;
}

export interface ParseWarning {
  line: number;
  column?: number;
  code: string;
  message: string;
}

export type SourceFormat = 'chordpro' | 'plaintext';

export interface SongDocument {
  format: SourceFormat;
  metadata: SongMetadata;
  sections: SongSection[];
  warnings: ParseWarning[];
}

export interface TransposeOptions {
  targetKey?: KeySignature | null;
  preference?: EnharmonicPreference;
}

export interface CapoSuggestion {
  capo: number;
  soundingKey: KeySignature;
  playedKey: KeySignature;
  score: number;
  recommended: boolean;
}
