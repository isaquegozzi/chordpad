# Contributing to ChordPad

Thank you for your interest in contributing to **ChordPad**!

## Local Development

```bash
npm install
npm run dev
```

## Quality Checks

Before opening a pull request, make sure every check passes:

```bash
npm run typecheck
npm run lint
npm test
npm run build
npm run test:e2e
```

## Music Engine Guidelines (`src/core/music/`)

- Keep `src/core/music/` pure TypeScript with **zero DOM or React dependencies**.
- Every chord-grammar, plain-text heuristic, transposition, or capo change should include focused unit tests in `tests/unit/`.
- Be mindful of natural-language false positives when touching plain-text chord detection (e.g., `"A"`, `"E"`, `"Em"`, `"Am"` in Portuguese and English lyrics).
