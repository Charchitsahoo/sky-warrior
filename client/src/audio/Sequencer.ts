import type { Instrument, Part, Song } from './songs';

/** One sound of the music, ready to be played. */
export interface Beat {
  instrument: Instrument;
  note: number;
  /** In seconds from the start of the step. */
  length: number;
  /** From 0 to 1. */
  level: number;
}

const STEPS = 16;
const ARP_OCTAVE = 24;
const PAD_OCTAVE = 24;

const strength = (rhythm: string | undefined, step: number): number => {
  const mark = rhythm?.[step % rhythm.length];
  return mark === 'X' ? 1 : mark === 'x' ? 0.72 : 0;
};

/** Reads a song step by step. It knows nothing about the browser or about time. */
export class Sequencer {
  /** Seconds per sixteenth note. */
  readonly step: number;
  private readonly song: Song;
  private part = 0;
  private position = 0;

  constructor(song: Song) {
    this.song = song;
    this.step = 60 / song.tempo / 4;
  }

  /** Everything that starts with the next sixteenth, or null after the end. */
  next(): Beat[] | null {
    const part = this.song.parts[this.part];
    if (!part) return null;
    const beats = this.read(part, this.position);
    this.position += 1;
    if (this.position >= part.chords.length * STEPS) {
      this.position = 0;
      this.part += 1;
      if (this.song.repeat) this.part %= this.song.parts.length;
    }
    return beats;
  }

  private read(part: Part, at: number): Beat[] {
    const beats: Beat[] = [];
    const step = at % STEPS;
    const chord = part.chords[Math.floor(at / STEPS)];
    if (!chord) return beats;
    const add = (instrument: Instrument, note: number, steps: number, level: number): void => {
      beats.push({ instrument, note, length: steps * this.step, level });
    };

    if (part.crash && at === 0) add('crash', 0, STEPS, 1);
    for (const drum of ['kick', 'snare', 'hat', 'tom'] as const) {
      const level = strength(part[drum], step);
      if (level > 0) add(drum, 0, 1, level);
    }
    const bass = part.bass?.[step];
    if (bass && bass !== '.') {
      add('bass', chord.root + (bass === 'c' ? 12 : Number(bass)), 1.7, step % 4 === 0 ? 1 : 0.8);
    }
    const tone = part.arp?.[step];
    if (tone && tone !== '.') {
      const index = Number(tone);
      const note = chord.notes[index % chord.notes.length] ?? 0;
      const octave = Math.floor(index / chord.notes.length) * 12;
      add('pluck', chord.root + ARP_OCTAVE + note + octave, 2, step % 4 === 0 ? 1 : 0.75);
    }
    if (part.pad && step === 0) {
      for (const note of chord.notes) add('pad', chord.root + PAD_OCTAVE + note, STEPS, part.pad);
    }
    for (const instrument of ['lead', 'brass'] as const) {
      for (const [note, start, length] of part[instrument] ?? []) {
        if (start === at) add(instrument, note, length, 1);
      }
    }
    return beats;
  }
}
