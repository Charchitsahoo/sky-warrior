export type MotionPreference = 'system' | 'full' | 'reduced';
export type GraphicsQuality = 'high' | 'performance';

export interface Settings {
  sound: boolean;
  /** From 0 to 1. `volume` is for everything together. */
  volume: number;
  music: number;
  effects: number;
  motion: MotionPreference;
  graphics: GraphicsQuality;
}

/**
 * Settings live in memory only, like all game data in this project. Reloading the
 * page returns to these values. Sound is on, but browsers keep a page silent until the
 * first click or key press, and so do we.
 */
export const DEFAULT_SETTINGS: Settings = {
  sound: true,
  volume: 0.7,
  music: 0.6,
  effects: 0.8,
  motion: 'system',
  graphics: 'high',
};
