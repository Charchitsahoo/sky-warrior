import type { LoopName, SoundName } from './effects';
import { LOOPS, SOUNDS } from './effects';
import { INSTRUMENTS } from './instruments';
import type { Instrument } from './songs';

/** Enough for everything up to 16 kHz, and a third less work than the usual rate. */
export const RATE = 32_000;

export type SampleKey = `sound ${SoundName}` | `loop ${LoopName}` | `instrument ${Instrument}`;

export interface Recipe {
  key: SampleKey;
  make: (rate: number) => Float32Array<ArrayBuffer>;
}

const namesOf = <T extends string>(record: Readonly<Record<T, unknown>>): T[] => Object.keys(record) as T[];

/** Everything that has to be calculated, the music first. */
export const RECIPES: readonly Recipe[] = [
  ...namesOf(INSTRUMENTS).map((name): Recipe => ({ key: `instrument ${name}`, make: INSTRUMENTS[name].make })),
  ...namesOf(SOUNDS).map((name): Recipe => ({ key: `sound ${name}`, make: SOUNDS[name].make })),
  ...namesOf(LOOPS).map((name): Recipe => ({ key: `loop ${name}`, make: LOOPS[name].make })),
];
