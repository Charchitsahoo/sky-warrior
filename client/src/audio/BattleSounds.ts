import type { LoopName, SoundName } from './effects';
import type { SongName } from './songs';

export interface PlayOptions {
  /** From -1 (left) to 1 (right). */
  pan?: number;
  /** From 0 to 1, on top of the mix in `effects.ts`. */
  level?: number;
}

/** What a battle needs from the sound engine. */
export interface BattleSounds {
  play(name: SoundName, options?: PlayOptions): void;
  /** Keeps a sound going at this loudness. 0 makes it silent. */
  loop(name: LoopName, level: number): void;
  /** Ends every sound that was kept going. */
  stopLoops(): void;
  /** Changes the background music, or ends it. */
  music(song: SongName | null): void;
  /** Plays a short piece on top. The background music steps back for that time. */
  jingle(song: SongName): void;
}

/** A battle that nobody listens to. */
export const SILENCE: BattleSounds = {
  play: () => {},
  loop: () => {},
  stopLoops: () => {},
  music: () => {},
  jingle: () => {},
};
