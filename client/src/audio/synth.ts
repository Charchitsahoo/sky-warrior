/**
 * Building blocks for sounds that are calculated instead of recorded. Everything here is
 * plain arithmetic on arrays, so it also runs in tests without a browser.
 */

/** One sample per call, from -1 to 1. */
export type Wave = (time: number) => number;

const TAU = Math.PI * 2;

/** Random numbers that are the same on every visit, so a sound never changes. */
export function noise(seed = 1): () => number {
  let state = seed * 7919 + 1;
  return () => {
    state = (state * 48271) % 2147483647;
    return (state / 2147483647) * 2 - 1;
  };
}

/** Fast start, then an exponential fall. `fall` is the time to lose about 63 percent. */
export function hit(time: number, rise: number, fall: number): number {
  if (time < 0) return 0;
  return time < rise ? time / rise : Math.exp(-(time - rise) / fall);
}

/** Moves from one value to another along a curve that sounds even to the ear. */
export function glide(time: number, from: number, to: number, length: number): number {
  return from * (to / from) ** Math.min(1, Math.max(0, time / length));
}

/** A tone whose pitch may change. It keeps its phase, so changes never click. */
export class Tone {
  private phase: number;
  private readonly rate: number;

  constructor(rate: number, phase = 0) {
    this.rate = rate;
    this.phase = phase;
  }

  private advance(frequency: number): number {
    this.phase = (this.phase + frequency / this.rate) % 1;
    return this.phase;
  }

  sine(frequency: number): number {
    return Math.sin(this.advance(frequency) * TAU);
  }

  /** The edges are rounded, because sharp ones produce false tones. */
  saw(frequency: number): number {
    const phase = this.advance(frequency);
    return 2 * phase - 1 - blep(phase, frequency / this.rate);
  }

  square(frequency: number, width = 0.5): number {
    const step = frequency / this.rate;
    const phase = this.advance(frequency);
    const other = (phase + 1 - width) % 1;
    return (phase < width ? 1 : -1) + blep(phase, step) - blep(other, step);
  }
}

function blep(phase: number, step: number): number {
  if (phase < step) {
    const t = phase / step;
    return t + t - t * t - 1;
  }
  if (phase > 1 - step) {
    const t = (phase - 1) / step;
    return t * t + t + t + 1;
  }
  return 0;
}

/** A filter with low, band and high output. The cutoff may change with every sample. */
export class Filter {
  low = 0;
  band = 0;
  high = 0;
  private readonly rate: number;

  constructor(rate: number) {
    this.rate = rate;
  }

  /** `resonance` runs from 0 (soft) to 1 (whistling). */
  feed(input: number, cutoff: number, resonance = 0): this {
    const f = 2 * Math.sin(Math.PI * Math.min(0.13, cutoff / (this.rate * 2)));
    const damping = 2 - 1.9 * resonance;
    // Twice per sample keeps it stable at high frequencies.
    for (let i = 0; i < 2; i++) {
      this.low += f * this.band;
      this.high = input - this.low - damping * this.band;
      this.band += f * this.high;
    }
    return this;
  }
}

/** Overdrive: louder and rougher, but never above 1. */
export function drive(value: number, amount: number): number {
  return Math.tanh(value * amount);
}

/** Calculates a whole sound. The end is faded, and the loudest point becomes `peak`. */
export function render(rate: number, seconds: number, peak: number, wave: Wave): Float32Array<ArrayBuffer> {
  const length = Math.max(1, Math.round(rate * seconds));
  const samples = new Float32Array(length);
  let loudest = 0;
  for (let i = 0; i < length; i++) {
    const value = wave(i / rate);
    samples[i] = value;
    loudest = Math.max(loudest, Math.abs(value));
  }
  const gain = loudest > 0 ? peak / loudest : 0;
  const fade = Math.min(length, Math.round(rate * 0.012));
  for (let i = 0; i < length; i++) {
    const end = Math.min(1, (length - 1 - i) / fade);
    samples[i] = (samples[i] ?? 0) * gain * end;
  }
  return samples;
}

/** Blends the end into the start, so that the sound can repeat without a click. */
export function seamless(samples: Float32Array<ArrayBuffer>, overlap: number): Float32Array<ArrayBuffer> {
  const length = samples.length - overlap;
  const loop = samples.slice(0, length);
  for (let i = 0; i < overlap; i++) {
    const t = i / overlap;
    loop[i] = (samples[i] ?? 0) * Math.sqrt(t) + (samples[length + i] ?? 0) * Math.sqrt(1 - t);
  }
  return loop;
}

/** Frequency of a MIDI note number, where 69 is the A at 440 Hz. */
export const pitch = (note: number): number => 440 * 2 ** ((note - 69) / 12);
