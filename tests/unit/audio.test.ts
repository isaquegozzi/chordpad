import { describe, expect, it } from 'vitest';
import { GUITAR_TUNING_NOTES, MetronomeEngine, midiToFrequency } from '@/core/audio';

describe('audio core helpers', () => {
  it('computes standard equal-temperament MIDI frequencies accurately', () => {
    expect(midiToFrequency(69)).toBeCloseTo(440, 2); // A4
    expect(midiToFrequency(60)).toBeCloseTo(261.63, 2); // C4
    expect(midiToFrequency(57)).toBeCloseTo(220, 2); // A3
    expect(GUITAR_TUNING_NOTES).toHaveLength(7);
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
    engine.start();
    expect(engine.isRunning()).toBe(true);
    engine.stop();
    expect(engine.isRunning()).toBe(false);
  });
});
