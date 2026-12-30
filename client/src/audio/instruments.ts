import type { Instrument } from './songs';
import { drive, Filter, glide, hit, noise, pitch, render, Tone } from './synth';

export interface InstrumentPlan {
  level: number;
  /** The note that was calculated. Others are the same samples, played faster or slower. */
  base: number;
  /** Drums ignore pitch and length. */
  drum: boolean;
  make: (rate: number) => Float32Array<ArrayBuffer>;
}

const drum = (level: number, make: InstrumentPlan['make']): InstrumentPlan => ({ level, base: 60, drum: true, make });

/** Several voices that are slightly out of tune, which sounds wide and warm. */
function choir(rate: number, note: number, spread: number, voices: number): () => number {
  const tones = Array.from({ length: voices }, (_, i) => ({
    tone: new Tone(rate, (i * 0.37) % 1),
    frequency: pitch(note) * (1 + spread * (i / (voices - 1) - 0.5)),
  }));
  return () => tones.reduce((sum, { tone, frequency }) => sum + tone.saw(frequency), 0) / voices;
}

export const INSTRUMENTS: Readonly<Record<Instrument, InstrumentPlan>> = {
  kick: drum(0.8, (rate) => {
    const tone = new Tone(rate);
    const random = noise(2);
    return render(rate, 0.34, 0.95, (t) =>
      drive(tone.sine(glide(t, 175, 44, 0.09)) * hit(t, 0.001, 0.11) * 1.4 + random() * hit(t, 0.0005, 0.004) * 0.3, 1.5));
  }),
  snare: drum(0.52, (rate) => {
    const tone = new Tone(rate);
    const random = noise(4);
    const filter = new Filter(rate);
    return render(rate, 0.3, 0.9, (t) => {
      const rattle = filter.feed(random(), 1500, 0.1);
      return drive(tone.sine(glide(t, 260, 178, 0.05)) * hit(t, 0.001, 0.05) + (rattle.high * 0.7 + rattle.band * 0.8) * hit(t, 0.001, 0.075), 1.5);
    });
  }),
  hat: drum(0.13, (rate) => {
    const random = noise(6);
    const filter = new Filter(rate);
    return render(rate, 0.08, 0.8, (t) => filter.feed(random(), 6800, 0.1).high * hit(t, 0.0005, 0.018));
  }),
  tom: drum(0.55, (rate) => {
    const tone = new Tone(rate);
    return render(rate, 0.42, 0.9, (t) => drive(tone.sine(glide(t, 170, 78, 0.16)) * hit(t, 0.001, 0.13), 1.6));
  }),
  crash: drum(0.26, (rate) => {
    const random = noise(8);
    const filter = new Filter(rate);
    return render(rate, 1.9, 0.8, (t) => {
      const metal = filter.feed(random(), 4300, 0.15);
      return (metal.high + metal.band * 0.5) * hit(t, 0.002, 0.5);
    });
  }),
  bass: {
    level: 0.42, base: 38, drum: false,
    make: (rate) => {
      const [saw, sub] = [new Tone(rate), new Tone(rate)];
      const filter = new Filter(rate);
      const f = pitch(38);
      return render(rate, 1.6, 0.9, (t) => drive(
        filter.feed(saw.saw(f), 260 + 1700 * Math.exp(-t / 0.09), 0.35).low * 1.3 + sub.sine(f) * 0.8, 1.6) * hit(t, 0.003, 0.9));
    },
  },
  pluck: {
    level: 0.15, base: 62, drum: false,
    make: (rate) => {
      const [a, b] = [new Tone(rate), new Tone(rate)];
      const filter = new Filter(rate);
      const f = pitch(62);
      return render(rate, 0.6, 0.85, (t) =>
        filter.feed(a.square(f, 0.3) + b.saw(f * 1.006), 420 + 4200 * Math.exp(-t / 0.055), 0.3).low * hit(t, 0.002, 0.14));
    },
  },
  pad: {
    level: 0.13, base: 57, drum: false,
    make: (rate) => {
      const voices = choir(rate, 57, 0.013, 5);
      const filter = new Filter(rate);
      return render(rate, 4.2, 0.8, (t) => filter.feed(voices(), 780 + 420 * Math.sin(t * 1.3), 0.1).low * Math.min(1, t / 0.35));
    },
  },
  lead: {
    level: 0.25, base: 74, drum: false,
    make: (rate) => {
      const [a, b, sway] = [new Tone(rate), new Tone(rate), new Tone(rate)];
      const filter = new Filter(rate);
      const f = pitch(74);
      return render(rate, 2.6, 0.85, (t) => {
        // The vibrato starts after a moment, as a player would do it.
        const bend = 1 + sway.sine(5.4) * 0.006 * Math.min(1, Math.max(0, (t - 0.18) * 3));
        const raw = a.saw(f * bend) * 0.8 + b.square(f * bend * 0.998, 0.42) * 0.6;
        return filter.feed(raw, 1500 + 1900 * Math.exp(-t / 0.2), 0.2).low * hit(t, 0.012, 2.4);
      });
    },
  },
  brass: {
    level: 0.24, base: 55, drum: false,
    make: (rate) => {
      const voices = choir(rate, 55, 0.009, 4);
      const filter = new Filter(rate);
      return render(rate, 2.6, 0.85, (t) =>
        drive(filter.feed(voices() * 1.6, 320 + 1700 * Math.min(1, t / 0.09) * Math.exp(-t / 0.9), 0.2).low * 1.5, 1.4) * hit(t, 0.03, 1.7));
    },
  },
};
