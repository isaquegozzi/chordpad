import type { Locale } from '@/core/storage';

export interface Translations {
  appTagline: string;
  songs: string;
  setlists: string;
  newSong: string;
  newSetlist: string;
  searchPlaceholder: string;
  noSongsMatch: string;
  importFiles: string;
  exportBackup: string;
  exportCho: string;
  stageMode: string;
  printPdf: string;
  shareLink: string;
  metronome: string;
  tuner: string;
  keyLabel: string;
  capoLabel: string;
  capoNone: string;
  capoFret: (n: number) => string;
  playedShapes: (k: string) => string;
  soundingKey: (k: string) => string;
  recommended: string;
  enharmonicAuto: string;
  enharmonicSharps: string;
  enharmonicFlats: string;
  applyToSource: string;
  resetTranspose: string;
  editTab: string;
  previewTab: string;
  plainTextBanner: string;
  convertToChordPro: string;
  showChords: string;
  lyricsOnly: string;
  columns: string;
  titlePlaceholder: string;
  artistPlaceholder: string;
  deleteSongConfirm: string;
  delete: string;
  cancel: string;
  close: string;
  save: string;
  saved: string;
  copyLink: string;
  linkCopied: string;
  shareDescription: string;
  shareWarningLength: string;
  sharedBannerTitle: string;
  saveToLibrary: string;
  dismissShared: string;
  autoScroll: string;
  speed: string;
  play: string;
  pause: string;
  tapTempo: string;
  timeSignature: string;
  soundOn: string;
  visualOnly: string;
  pedalShortcuts: string;
  pedalModeLabel: string;
  pedalModeScroll: string;
  pedalModeSong: string;
  pedalModeAutoScroll: string;
  prevSong: string;
  nextSong: string;
  exitStage: string;
  wakeLockActive: string;
  addSongToSetlist: string;
  emptySetlist: string;
  playSetlistStage: string;
  printSetlistPdf: string;
  shareSetlist: string;
  keyOverride: string;
  capoOverride: string;
  performanceNote: string;
  defaultFromSong: string;
  printOptionsTitle: string;
  printNow: string;
  paperSize: string;
  fontSize: string;
  includeToc: string;
  chordNotesLabel: string;
  playChord: string;
  tunerReference: string;
  offlineReady: string;
  commandPalettePlaceholder: string;
  insertChord: string;
  insertVerse: string;
  insertChorus: string;
  insertBridge: string;
  insertComment: string;
}

const ptBR: Translations = {
  appTagline: 'Cifras, repertórios e palco 100% offline',
  songs: 'Músicas',
  setlists: 'Repertórios',
  newSong: 'Nova música',
  newSetlist: 'Novo repertório',
  searchPlaceholder: 'Buscar música, artista, tom ou tag…',
  noSongsMatch: 'Nenhuma música encontrada.',
  importFiles: 'Importar .cho / .txt / .json',
  exportBackup: 'Backup JSON',
  exportCho: 'Exportar .cho',
  stageMode: 'Modo Palco',
  printPdf: 'PDF / Imprimir',
  shareLink: 'Compartilhar',
  metronome: 'Metrônomo',
  tuner: 'Afinação',
  keyLabel: 'Tom',
  capoLabel: 'Capo',
  capoNone: 'Sem capo',
  capoFret: (n) => `${n}ª casa`,
  playedShapes: (k) => `Formas de ${k}`,
  soundingKey: (k) => `Tom real ${k}`,
  recommended: 'Recomendado',
  enharmonicAuto: 'Auto',
  enharmonicSharps: 'Sustenidos (#)',
  enharmonicFlats: 'Bemóis (b)',
  applyToSource: 'Gravar transposição na cifra',
  resetTranspose: 'Resetar tom',
  editTab: 'Editor',
  previewTab: 'Cifra',
  plainTextBanner: 'Texto com acordes acima da letra detectado.',
  convertToChordPro: 'Converter para ChordPro',
  showChords: 'Acordes',
  lyricsOnly: 'Só letra',
  columns: 'Colunas',
  titlePlaceholder: 'Título da música',
  artistPlaceholder: 'Artista / Compositor',
  deleteSongConfirm: 'Tem certeza que deseja excluir esta música da sua biblioteca local?',
  delete: 'Excluir',
  cancel: 'Cancelar',
  close: 'Fechar',
  save: 'Salvar',
  saved: 'Salvo localmente',
  copyLink: 'Copiar link',
  linkCopied: 'Link copiado!',
  shareDescription:
    'A cifra inteira é comprimida no hash da URL (#s=...) — funciona sem servidor e sem cadastro.',
  shareWarningLength: 'Link longo; para repertórios muito grandes prefira Exportar Backup JSON.',
  sharedBannerTitle: 'Cifra compartilhada via link',
  saveToLibrary: 'Salvar na minha biblioteca',
  dismissShared: 'Voltar à minha biblioteca',
  autoScroll: 'Auto-Scroll',
  speed: 'Velocidade',
  play: 'Iniciar',
  pause: 'Pausar',
  tapTempo: 'Tap Tempo',
  timeSignature: 'Compasso',
  soundOn: 'Com áudio',
  visualOnly: 'Só visual',
  pedalShortcuts: 'Pedal e atalhos',
  pedalModeLabel: 'Ação do pedal (PageUp / PageDown)',
  pedalModeScroll: 'Rolar tela',
  pedalModeSong: 'Próxima / anterior música',
  pedalModeAutoScroll: 'Pausar / retomar Auto-Scroll',
  prevSong: 'Anterior',
  nextSong: 'Próxima',
  exitStage: 'Sair',
  wakeLockActive: 'Tela ativa',
  addSongToSetlist: 'Adicionar música ao repertório',
  emptySetlist: 'Nenhuma música neste repertório ainda. Adicione músicas da sua biblioteca abaixo.',
  playSetlistStage: 'Abrir no Modo Palco',
  printSetlistPdf: 'PDF do Repertório',
  shareSetlist: 'Compartilhar link',
  keyOverride: 'Tom neste repertório',
  capoOverride: 'Capo',
  performanceNote: 'Nota de palco / arranjo',
  defaultFromSong: 'Padrão da cifra',
  printOptionsTitle: 'Impressão / PDF limpo',
  printNow: 'Imprimir / Salvar PDF',
  paperSize: 'Formato',
  fontSize: 'Tamanho da fonte',
  includeToc: 'Incluir índice do repertório',
  chordNotesLabel: 'Notas do acorde',
  playChord: 'Ouvir acorde',
  tunerReference: 'Referência de afinação (Violão / A440)',
  offlineReady: '100% offline',
  commandPalettePlaceholder: 'Ir para música, repertório ou ação…',
  insertChord: 'Acorde',
  insertVerse: 'Verso',
  insertChorus: 'Refrão',
  insertBridge: 'Ponte',
  insertComment: 'Nota',
};

const en: Translations = {
  appTagline: '100% offline ChordPro, setlists & stage mode',
  songs: 'Songs',
  setlists: 'Setlists',
  newSong: 'New song',
  newSetlist: 'New setlist',
  searchPlaceholder: 'Search song, artist, key, or tag…',
  noSongsMatch: 'No songs found.',
  importFiles: 'Import .cho / .txt / .json',
  exportBackup: 'JSON Backup',
  exportCho: 'Export .cho',
  stageMode: 'Stage Mode',
  printPdf: 'PDF / Print',
  shareLink: 'Share',
  metronome: 'Metronome',
  tuner: 'Tuner',
  keyLabel: 'Key',
  capoLabel: 'Capo',
  capoNone: 'No capo',
  capoFret: (n) => `Fret ${n}`,
  playedShapes: (k) => `Play ${k} shapes`,
  soundingKey: (k) => `Sounding ${k}`,
  recommended: 'Recommended',
  enharmonicAuto: 'Auto',
  enharmonicSharps: 'Sharps (#)',
  enharmonicFlats: 'Flats (b)',
  applyToSource: 'Commit transpose to source',
  resetTranspose: 'Reset key',
  editTab: 'Editor',
  previewTab: 'Sheet',
  plainTextBanner: 'Plain-text chords-over-lyrics detected.',
  convertToChordPro: 'Convert to ChordPro',
  showChords: 'Chords',
  lyricsOnly: 'Lyrics only',
  columns: 'Columns',
  titlePlaceholder: 'Song title',
  artistPlaceholder: 'Artist / Composer',
  deleteSongConfirm: 'Delete this song from your local library?',
  delete: 'Delete',
  cancel: 'Cancel',
  close: 'Close',
  save: 'Save',
  saved: 'Saved locally',
  copyLink: 'Copy link',
  linkCopied: 'Link copied!',
  shareDescription:
    'The entire chart is compressed inside the URL hash (#s=...) — zero backend, zero login.',
  shareWarningLength: 'Long URL; for large setlists prefer Export JSON Backup.',
  sharedBannerTitle: 'Shared chart via link',
  saveToLibrary: 'Save to my library',
  dismissShared: 'Return to my library',
  autoScroll: 'Auto-Scroll',
  speed: 'Speed',
  play: 'Start',
  pause: 'Pause',
  tapTempo: 'Tap Tempo',
  timeSignature: 'Time',
  soundOn: 'Audio on',
  visualOnly: 'Visual only',
  pedalShortcuts: 'Pedal & shortcuts',
  pedalModeLabel: 'Pedal action (PageUp / PageDown)',
  pedalModeScroll: 'Scroll viewport',
  pedalModeSong: 'Next / previous song',
  pedalModeAutoScroll: 'Toggle Auto-Scroll',
  prevSong: 'Previous',
  nextSong: 'Next',
  exitStage: 'Exit',
  wakeLockActive: 'Wake lock on',
  addSongToSetlist: 'Add song to setlist',
  emptySetlist: 'No songs in this setlist yet. Add songs from your library below.',
  playSetlistStage: 'Launch Stage Mode',
  printSetlistPdf: 'Setlist PDF',
  shareSetlist: 'Share link',
  keyOverride: 'Setlist key override',
  capoOverride: 'Capo',
  performanceNote: 'Stage / arrangement note',
  defaultFromSong: 'Song default',
  printOptionsTitle: 'Clean Print / PDF',
  printNow: 'Print / Save PDF',
  paperSize: 'Paper',
  fontSize: 'Font size',
  includeToc: 'Include setlist index',
  chordNotesLabel: 'Chord tones',
  playChord: 'Play chord',
  tunerReference: 'Tuning reference (Guitar / A440)',
  offlineReady: '100% offline',
  commandPalettePlaceholder: 'Jump to song, setlist, or command…',
  insertChord: 'Chord',
  insertVerse: 'Verse',
  insertChorus: 'Chorus',
  insertBridge: 'Bridge',
  insertComment: 'Note',
};

export function getTranslations(locale: Locale): Translations {
  return locale === 'en' ? en : ptBR;
}
