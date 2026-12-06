import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  GUITAR_TUNING_NOTES,
  MetronomeEngine,
  midiToFrequency,
  parseBeatsPerBar,
} from '@/core/audio';

describe('audio core helpers', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it('computes standard equal-temperament MIDI frequencies accurately', () => {
    expect(midiToFrequency(69)).toBeCloseTo(440, 2); // A4
    expect(midiToFrequency(60)).toBeCloseTo(261.63, 2); // C4
    expect(midiToFrequency(57)).toBeCloseTo(220, 2); // A3
    expect(GUITAR_TUNING_NOTES).toHaveLength(7);
  });

  it('parses dynamic beatsPerBar from time signatures with safe defaults', () => {
    expect(parseBeatsPerBar('2/4')).toBe(2);
    expect(parseBeatsPerBar('3/4')).toBe(3);
    expect(parseBeatsPerBar('4/4')).toBe(4);
    expect(parseBeatsPerBar('5/4')).toBe(5);
    expect(parseBeatsPerBar('6/8')).toBe(6);
    expect(parseBeatsPerBar('7/8')).toBe(7);
    expect(parseBeatsPerBar('12/8')).toBe(12);
    expect(parseBeatsPerBar(' 3 / 4 ')).toBe(3);
    expect(parseBeatsPerBar(undefined)).toBe(4);
    expect(parseBeatsPerBar('')).toBe(4);
    expect(parseBeatsPerBar('invalid')).toBe(4);
    expect(parseBeatsPerBar('0/4')).toBe(4);
    expect(parseBeatsPerBar('3/0')).toBe(4);
  });

  it('clamps BPM and manages running state safely in headless environments', () => {
    const engine = new MetronomeEngine();
    engine.setBpm(10);
    expect(engine.getBpm()).toBe(40);
    engine.setBpm(999);
    expect(engine.getBpm()).toBe(240);
    engine.setBpm(120);
    expect(engine.getBpm()).toBe(120);

    expect(engine.isRunning()).toBe(false);
    engine.setMuted(true);
    expect(engine.isMuted()).toBe(true);
    engine.start();
    expect(engine.isRunning()).toBe(true);
    engine.stop();
    expect(engine.isRunning()).toBe(false);
  });

  it('applies live BPM, beatsPerBar, and mute updates without stopping the running metronome', () => {
    vi.useFakeTimers();
    const engine = new MetronomeEngine();
    const received: Array<{ beat: number; total: number }> = [];

    engine.setBpm(120);
    engine.setBeatsPerBar(4);
    engine.setMuted(false);
    const unsub = engine.subscribe((beat, total) => received.push({ beat, total }));

    engine.start();
    expect(engine.isRunning()).toBe(true);

    // Mutate BPM, time signature, and mute while running
    engine.setBpm(180);
    expect(engine.isRunning()).toBe(true);
    expect(engine.getBpm()).toBe(180);

    engine.setBeatsPerBar(3);
    expect(engine.isRunning()).toBe(true);
    expect(engine.getBeatsPerBar()).toBe(3);

    engine.setMuted(true);
    expect(engine.isRunning()).toBe(true);
    expect(engine.isMuted()).toBe(true);

    engine.setMuted(false);
    expect(engine.isRunning()).toBe(true);
    expect(engine.isMuted()).toBe(false);

    // Advance enough time for >1 bar at 180 BPM (~333ms/beat)
    vi.advanceTimersByTime(1400);
    expect(engine.isRunning()).toBe(true);
    expect(received.length).toBeGreaterThanOrEqual(4);
    // Every beat emitted under 3/4 must be within 0..2
    expect(received.every((e) => e.beat >= 0 && e.beat < 3 && e.total === 3)).toBe(true);

    // Switch live to 6/8 without stopping
    received.length = 0;
    engine.setBeatsPerBar(6);
    expect(engine.isRunning()).toBe(true);
    vi.advanceTimersByTime(2100);
    expect(received.some((e) => e.beat === 5 && e.total === 6)).toBe(true);

    // Stopping prevents any further queued beat callbacks
    engine.stop();
    expect(engine.isRunning()).toBe(false);
    const countAfterStop = received.length;
    vi.advanceTimersByTime(1000);
    expect(received.length).toBe(countAfterStop);
    unsub();
  });
});
