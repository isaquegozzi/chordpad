import type { EnharmonicPreference } from '@/core/music';

export interface SongRecord {
  id: string;
  title: string;
  artist: string;
  content: string;
  key?: string;
  capo: number;
  tempo?: number;
  timeSignature?: string;
  tags: string[];
  createdAt: number;
  updatedAt: number;
}

export interface SetlistItem {
  id: string;
  songId: string;
  keyOverride?: string;
  capoOverride?: number;
  notes?: string;
}

export interface SetlistRecord {
  id: string;
  name: string;
  date?: string;
  notes?: string;
  items: SetlistItem[];
  createdAt: number;
  updatedAt: number;
}

export type ThemeMode = 'system' | 'light' | 'dark';
export type StageTheme = 'oled' | 'sepia' | 'daylight';
export type Locale = 'pt-BR' | 'en';
export type PedalMode = 'scroll' | 'song' | 'autoscroll';

export interface AppSettings {
  theme: ThemeMode;
  stageTheme: StageTheme;
  locale: Locale;
  enharmonicPreference: EnharmonicPreference;
  editorFontSize: number;
  previewFontSize: number;
  stageFontSize: number;
  previewColumns: 1 | 2;
  stageColumns: 1 | 2;
  showChords: boolean;
  pedalMode: PedalMode;
}

export const DEFAULT_SETTINGS: AppSettings = {
  theme: 'dark',
  stageTheme: 'oled',
  locale: 'pt-BR',
  enharmonicPreference: 'auto',
  editorFontSize: 14,
  previewFontSize: 16,
  stageFontSize: 22,
  previewColumns: 1,
  stageColumns: 1,
  showChords: true,
  pedalMode: 'scroll',
};

export interface ChordPadBackup {
  app: 'chordpad';
  version: 1;
  exportedAt: string;
  songs: SongRecord[];
  setlists: SetlistRecord[];
}
