import type { SampleKey } from './recipes';
import { RATE, RECIPES } from './recipes';

export interface Sample {
  key: SampleKey;
  samples: Float32Array<ArrayBuffer>;
}

// Runs in a thread of its own, so the game never waits for a sound to be calculated.
for (const { key, make } of RECIPES) {
  const samples = make(RATE);
  const message: Sample = { key, samples };
  // Hands the memory over instead of copying it.
  self.postMessage(message, { transfer: [samples.buffer] });
}
self.postMessage(null);
