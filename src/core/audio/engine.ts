import { chordToMidiNotes, type ChordToken } from '@/core/music';

export interface TuningNote {
  id: string;
  label: string;
  note: string;
  frequency: number;
}

export const GUITAR_TUNING_NOTES: readonly TuningNote[] = [
  { id: 'E2', label: '6ª', note: 'E2', frequency: 82.41 },
  { id: 'A2', label: '5ª', note: 'A2', frequency: 110.0 },
  { id: 'D3', label: '4ª', note: 'D3', frequency: 146.83 },
  { id: 'G3', label: '3ª', note: 'G3', frequency: 196.0 },
  { id: 'B3', label: '2ª', note: 'B3', frequency: 246.94 },
  { id: 'E4', label: '1ª', note: 'E4', frequency: 329.63 },
  { id: 'A4', label: 'Ref', note: 'A440', frequency: 440.0 },
] as const;

let sharedAudioCtx: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const Ctor =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctor) return null;
  if (!sharedAudioCtx) {
    sharedAudioCtx = new Ctor();
  }
  if (sharedAudioCtx.state === 'suspended') {
    void sharedAudioCtx.resume();
  }
  return sharedAudioCtx;
}

export function midiToFrequency(midi: number): number {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

/**
 * Synthesizes a warm guitar/electric-piano arpeggiated chord voicing using Web Audio API.
 */
export function playChordVoicing(chord: ChordToken): void {
  const ctx = getAudioContext();
  if (!ctx) return;

  const midiNotes = chordToMidiNotes(chord, 3);
  if (midiNotes.length === 0) return;

  const now = ctx.currentTime + 0.01;
  const master = ctx.createGain();
  master.gain.setValueAtTime(0.24 / Math.sqrt(midiNotes.length), now);

  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.setValueAtTime(2200, now);
  filter.frequency.exponentialRampToValueAtTime(750, now + 1.25);

  filter.connect(master);
  master.connect(ctx.destination);

  midiNotes.forEach((midi, idx) => {
    const start = now + idx * 0.026;
    const end = start + 1.35;
    const freq = midiToFrequency(midi);

    const osc = ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freq, start);

    const oscSub = ctx.createOscillator();
    oscSub.type = 'sine';
    oscSub.frequency.setValueAtTime(freq, start);

    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, start);
    env.gain.linearRampToValueAtTime(0.85, start + 0.015);
    env.gain.exponentialRampToValueAtTime(0.0001, end);

    osc.connect(env);
    oscSub.connect(env);
    env.connect(filter);

    osc.start(start);
    oscSub.start(start);
    osc.stop(end + 0.02);
    oscSub.stop(end + 0.02);
  });
}

/**
 * Plays a steady, clear reference pitch (for guitar strings or A440).
 */
export function playReferencePitch(frequency: number, durationSec = 1.6): void {
  const ctx = getAudioContext();
  if (!ctx) return;

  const now = ctx.currentTime + 0.01;
  const end = now + durationSec;

  const osc1 = ctx.createOscillator();
  osc1.type = 'sine';
  osc1.frequency.setValueAtTime(frequency, now);

  const osc2 = ctx.createOscillator();
  osc2.type = 'triangle';
  osc2.frequency.setValueAtTime(frequency, now);

  const mix2 = ctx.createGain();
  mix2.gain.setValueAtTime(0.22, now);

  const env = ctx.createGain();
  env.gain.setValueAtTime(0.0001, now);
  env.gain.linearRampToValueAtTime(0.24, now + 0.03);
  env.gain.setValueAtTime(0.22, end - 0.25);
  env.gain.exponentialRampToValueAtTime(0.0001, end);

  osc1.connect(env);
  osc2.connect(mix2);
  mix2.connect(env);
  env.connect(ctx.destination);

  osc1.start(now);
  osc2.start(now);
  osc1.stop(end + 0.02);
  osc2.stop(end + 0.02);
}

export type BeatCallback = (beatIndex: number, beatsPerBar: number) => void;

/**
 * Derives beats per bar from a time signature string (e.g. "3/4" -> 3, "6/8" -> 6, "2/4" -> 2).
 * Defaults to 4 when missing or invalid.
 */
export function parseBeatsPerBar(timeSignature?: string | null): number {
  if (!timeSignature) return 4;
  const match = /^\s*(\d{1,2})(?:\s*\/\s*(\d{1,2}))?\s*$/.exec(timeSignature);
  if (!match) return 4;
  const numerator = Number.parseInt(match[1]!, 10);
  const denominator = match[2] ? Number.parseInt(match[2], 10) : 4;
  if (Number.isNaN(numerator) || numerator < 1 || numerator > 12) return 4;
  if (Number.isNaN(denominator) || denominator < 1) return 4;
  return numerator;
}

/**
 * Precision Web Audio metronome using lookahead scheduling on AudioContext.currentTime.
 * Supports both audible clicks and silent visual-only beat callbacks for live stage use.
 */
export class MetronomeEngine {
  private bpm = 90;
  private beatsPerBar = 4;
  private muted = false;
  private running = false;
  private currentBeat = 0;
  private nextNoteTime = 0;
  private runGeneration = 0;
  private timerId: ReturnType<typeof setInterval> | null = null;
  private listeners = new Set<BeatCallback>();

  private readonly lookaheadMs = 25;
  private readonly scheduleAheadSec = 0.12;

  setBpm(bpm: number): void {
    this.bpm = Math.max(40, Math.min(240, Math.round(bpm)));
  }

  getBpm(): number {
    return this.bpm;
  }

  setBeatsPerBar(beats: number): void {
    this.beatsPerBar = Math.max(1, Math.min(12, Math.round(beats)));
    if (this.currentBeat >= this.beatsPerBar) {
      this.currentBeat = 0;
    }
  }

  getBeatsPerBar(): number {
    return this.beatsPerBar;
  }

  setMuted(muted: boolean): void {
    this.muted = muted;
  }

  isMuted(): boolean {
    return this.muted;
  }

  isRunning(): boolean {
    return this.running;
  }

  subscribe(cb: BeatCallback): () => void {
    this.listeners.add(cb);
    return () => {
      this.listeners.delete(cb);
    };
  }

  start(): void {
    if (this.running) return;
    const ctx = getAudioContext();
    this.running = true;
    this.currentBeat = 0;
    this.nextNoteTime = ctx ? ctx.currentTime + 0.04 : performance.now() / 1000;
    this.scheduler();
    this.timerId = setInterval(() => this.scheduler(), this.lookaheadMs);
  }

  stop(): void {
    this.running = false;
    this.runGeneration += 1;
    if (this.timerId !== null) {
      clearInterval(this.timerId);
      this.timerId = null;
    }
  }

  toggle(): boolean {
    if (this.running) {
      this.stop();
    } else {
      this.start();
    }
    return this.running;
  }

  private scheduler(): void {
    if (!this.running) return;
    const ctx = getAudioContext();
    const now = ctx ? ctx.currentTime : performance.now() / 1000;
    const gen = this.runGeneration;

    while (this.nextNoteTime < now + this.scheduleAheadSec) {
      const beatIndex = this.currentBeat;
      const delayMs = Math.max(0, (this.nextNoteTime - now) * 1000);

      if (ctx && !this.muted) {
        this.scheduleClick(ctx, this.nextNoteTime, beatIndex === 0);
      }

      setTimeout(() => {
        if (!this.running || this.runGeneration !== gen) return;
        const safeBeat = beatIndex % this.beatsPerBar;
        for (const cb of this.listeners) {
          cb(safeBeat, this.beatsPerBar);
        }
      }, delayMs);

      const secondsPerBeat = 60 / this.bpm;
      this.nextNoteTime += secondsPerBeat;
      this.currentBeat = (this.currentBeat + 1) % this.beatsPerBar;
    }
  }

  private scheduleClick(ctx: AudioContext, time: number, isDownbeat: boolean): void {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(isDownbeat ? 1120 : 760, time);

    gain.gain.setValueAtTime(0.0001, time);
    gain.gain.linearRampToValueAtTime(isDownbeat ? 0.32 : 0.18, time + 0.004);
    gain.gain.exponentialRampToValueAtTime(0.0001, time + 0.045);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(time);
    osc.stop(time + 0.055);
  }
}

export const metronome = new MetronomeEngine();
