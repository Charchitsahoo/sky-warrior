import { describe, expect, it } from 'vitest';
import { INSTRUMENTS } from './instruments';
import { RATE, RECIPES } from './recipes';
import { Sequencer } from './Sequencer';
import type { SongName } from './songs';
import { SONGS } from './songs';
import { Filter, hit, pitch, render, seamless, Tone } from './synth';

const names = Object.keys(SONGS) as SongName[];

describe('synthesizer', () => {
  it('knows the notes', () => {
    expect(pitch(69)).toBe(440);
    expect(pitch(57)).toBeCloseTo(220);
  });

  it('keeps the frequency of a tone', () => {
    const tone = new Tone(RATE);
    const samples = render(RATE, 1, 1, () => tone.sine(100));
    const rises = samples.filter((value, i) => value >= 0 && (samples[i - 1] ?? 0) < 0).length;
    expect(rises).toBeGreaterThanOrEqual(99);
    expect(rises).toBeLessThanOrEqual(101);
  });

  it('lets low tones pass through the low output and holds high ones back', () => {
    const loudness = (frequency: number): number => {
      const [tone, filter] = [new Tone(RATE), new Filter(RATE)];
      let sum = 0;
      for (let i = 0; i < 8000; i++) sum += filter.feed(tone.sine(frequency), 500).low ** 2;
      return Math.sqrt(sum / 8000);
    };
    expect(loudness(80)).toBeGreaterThan(0.55);
    expect(loudness(6000)).toBeLessThan(0.02);
  });

  it('starts at once, fades out, and ends in silence', () => {
    expect([hit(-1, 0.1, 1), hit(0.05, 0.1, 1), hit(0.1, 0.1, 1)]).toEqual([0, 0.5, 1]);
    const samples = render(RATE, 0.2, 0.8, () => 5);
    expect(Math.max(...samples)).toBeCloseTo(0.8);
    expect(samples.at(-1)).toBe(0);
  });

  it('closes a loop without a jump', () => {
    const ramp = new Float32Array(1000).map((_, i) => i / 1000);
    const loop = seamless(ramp, 100);
    expect(loop).toHaveLength(900);
    expect(Math.abs((loop[0] ?? 0) - (loop.at(-1) ?? 0))).toBeLessThan(0.01);
  });
});

describe('sounds', () => {
  it.each(RECIPES.map(({ key, make }) => [key, make] as const))('calculates "%s"', (key, make) => {
    const samples = make(RATE);
    let [peak, step] = [0, 0];
    samples.forEach((value, i) => {
      peak = Math.max(peak, Math.abs(value));
      if (i > 0) step = Math.max(step, Math.abs(value - (samples[i - 1] ?? 0)));
    });
    // A value that is not a number would make the peak one as well.
    expect(peak).toBeGreaterThan(0.5);
    expect(peak).toBeLessThan(1.3);
    expect(samples.length / RATE).toBeLessThan(5);
    // Loops continue from the end to the start, all others end in silence.
    const [first, last] = [samples[0] ?? 0, samples.at(-1) ?? 0];
    if (key.startsWith('loop')) expect(Math.abs(first - last)).toBeLessThanOrEqual(step);
    else expect(last).toBeCloseTo(0);
  });
});

describe('music', () => {
  it.each(names)('has a score without mistakes: %s', (name) => {
    for (const part of SONGS[name].parts) {
      for (const key of ['kick', 'snare', 'hat', 'tom', 'bass', 'arp'] as const) {
        expect(part[key]?.length ?? 16).toBe(16);
      }
      for (const [, start, length] of [...(part.lead ?? []), ...(part.brass ?? [])]) {
        expect(start + length).toBeLessThanOrEqual(part.chords.length * 16);
      }
    }
  });

  it.each(names)('stays inside the range of its instruments: %s', (name) => {
    const sequencer = new Sequencer(SONGS[name]);
    for (let i = 0; i < 1000; i++) {
      for (const { instrument, note, length, level } of sequencer.next() ?? []) {
        expect(level).toBeGreaterThan(0);
        expect(length).toBeGreaterThan(0);
        const { base, drum } = INSTRUMENTS[instrument];
        // More than two octaves away from the calculated note sounds wrong.
        if (!drum) expect(Math.abs(note - base)).toBeLessThanOrEqual(29);
      }
    }
  });

  it('repeats the background, but plays short pieces once', () => {
    const steps = (name: SongName): number => {
      const sequencer = new Sequencer(SONGS[name]);
      let count = 0;
      while (count < 5000 && sequencer.next()) count++;
      return count;
    };
    expect(names.map(steps)).toEqual([5000, 5000, 5000, 32, 64]);
  });

  it('starts a chord with bass, drums and cymbal together', () => {
    const [first] = [new Sequencer(SONGS.battle).next()];
    expect(first?.map(({ instrument }) => instrument)).toEqual(['crash', 'kick', 'hat', 'bass', 'pluck']);
  });
});
