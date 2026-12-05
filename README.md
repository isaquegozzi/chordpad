# ChordPad

[![CI](https://github.com/isaquegozzi/chordpad/actions/workflows/ci.yml/badge.svg)](https://github.com/isaquegozzi/chordpad/actions/workflows/ci.yml)
[![Deploy Pages](https://github.com/isaquegozzi/chordpad/actions/workflows/deploy.yml/badge.svg)](https://isaquegozzi.github.io/chordpad/)
[![License: MIT](https://img.shields.io/badge/License-MIT-amber.svg)](./LICENSE)

**A 100% offline-first, open-source ChordPro editor, setlist manager, and stage performance web app.**  
No ads. No mandatory login. No backend. Runs right in your browser and installs as a PWA on desktop, tablet, or phone.

👉 **[Try the Live Demo](https://isaquegozzi.github.io/chordpad/)**

---

## Why ChordPad?

Musicians, teachers, and bands often need to edit chord charts in **ChordPro** (or paste plain-text chords-over-lyrics), transpose keys with real musical accuracy, print clean rehearsal PDFs, and read charts offline on stage — without fighting ad-heavy chord portals or locked subscriptions.

---

## Key Features

- **Custom Music Parser & Theory Engine (`src/core/music/`)**
  - Full **ChordPro** syntax (`{title}`, `{artist}`, `{key}`, `{capo}`, `{tempo}`, `{time}`, `{soc}`/`{eoc}`, `{sov}`/`{eov}`, `{sob}`/`{eob}`, `{sot}`/`{eot}`, `{sog}`/`{eog}`, `{c}`, `{ci}`, `{cb}`).
  - **Auto-detecting plain-text chord-over-lyrics parser** with natural-language false-positive guards (Portuguese & English traps like `"A"`, `"E"`, `"Em"`, `"Am"`) and 1-click conversion to ChordPro.
  - **Enharmonically accurate transposition**: key-aware 12-pitch-class spelling tables, raised leading tones in minor keys, slash-chord 3rd/5th interval spelling (`D/F#` in `Gm`, `A/C#` in `Dm`, `Cm/Eb` in `G`), and complete suffix preservation (`C7M(9)/E`, `Bm7(b5)`, `G7(b9/13)`, `N.C.`).
  - **Bidirectional Capo Calculator**: keeps sounding key intact while transposing played shapes, with guitarist-friendly open-chord recommendations (`G`, `C`, `D`, `A`, `E`, `Em`, `Am`, `Dm`).
- **Real-Time Split-View Editor & Library**
  - Live syllable-aligned chord sheet preview, quick-insert ChordPro snippets, `Ctrl/Cmd + K` command palette, light/dark themes, and PT-BR / EN toggle.
  - **Click any chord** in the preview to inspect its chord tones and hear its synthesized voicing via the **Web Audio API**.
- **Stage Mode (Performance Ready)**
  - Fullscreen + **Screen Wake Lock API** (prevents sleep on tablets/phones), high-contrast palettes (**OLED Black**, **Warm Sepia**, **Daylight**), 1 or 2 columns, font scaling, smooth sub-pixel `requestAnimationFrame` **Auto-Scroll**, and visual/audible beat metronome.
  - **Bluetooth Pedal & Keyboard support** (AirTurn, PageFlip, Donner, iRig BlueTurn).
- **Setlists & Per-Gig Overrides**
  - Reorderable setlists (drag-and-drop + accessible buttons) with per-song **Key override**, **Capo override**, and stage arrangement notes — without modifying the master chart in your library.
- **Clean Vector PDF Export & Zero-Backend Sharing**
  - Native `@media print` vector PDF export for single songs or full setlist rehearsal books (with optional table of contents and `break-inside: avoid` stanza protection).
  - Instant sharing via **LZ-string compressed URL hash (`#s=...`)** — open any shared chart immediately in Stage Mode or save it to your local IndexedDB library.
- **Built-In Web Audio Tools (Zero Audio Assets)**
  - Lookahead-scheduled **Metronome** (`AudioContext.currentTime`) with **Tap Tempo**, time signatures (`2/4`, `3/4`, `4/4`, `6/8`), and visual-only stage mode.
  - Quick **Tuning Reference** (standard guitar strings `E2 A2 D3 G3 B3 E4` + `A440`).
- **100% Local-First & Installable PWA**
  - IndexedDB storage (`idb`), `.cho` / `.txt` / `.json` import & full backup export, and Workbox offline precaching.

---

## Stage Mode Keyboard & Pedal Shortcuts

| Key / Bluetooth Pedal | Action |
| :--- | :--- |
| `Space` | Start / Pause Auto-Scroll |
| `PageDown` / `ArrowDown` | Scroll down (or configurable pedal mode: Next Song / Auto-Scroll) |
| `PageUp` / `ArrowUp` | Scroll up (or Previous Song / Auto-Scroll) |
| `ArrowRight` / `N` | Next song in Setlist |
| `ArrowLeft` / `P` | Previous song in Setlist |
| `+` / `-` | Increase / Decrease stage font size |
| `M` | Toggle Stage Metronome |
| `Esc` | Exit Stage Mode |

---

## Architecture

```text
src/
├── core/
│   ├── music/      # Pure TypeScript ChordPro/plain-text parser, chord grammar,
│   │               # enharmonic transposer, key detector, and capo calculator
│   ├── audio/      # Web Audio lookahead metronome, chord synthesizer, reference tuner
│   ├── storage/    # IndexedDB (idb) local-first store, seeds, .cho/.json import-export
│   └── share/      # LZ-string URL hash (#s=...) encoder/decoder with schema validation
├── store/          # Zustand state synced with IndexedDB
├── features/       # editor, library, setlists, stage, print, share
└── components/     # Accessible native <dialog> & SheetRenderer
```

---

## Development & Testing

```bash
# Install dependencies
npm install

# Run dev server
npm run dev

# Run unit tests (Vitest)
npm test

# Run E2E tests (Playwright)
npm run build && npm run test:e2e

# Typecheck & Lint
npm run typecheck && npm run lint
```

---

## License

MIT © [Isaque Gozzi](https://github.com/isaquegozzi)
