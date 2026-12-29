export type MotionPreference = 'system' | 'full' | 'reduced';
export type GraphicsQuality = 'high' | 'performance';

export interface Settings {
  sound: boolean;
  /** From 0 to 1. */
  volume: number;
  motion: MotionPreference;
  graphics: GraphicsQuality;
}

/**
 * Settings live in memory only, like all game data in this project. Reloading the
 * page returns to these values. Sound starts off, because a page that makes noise
 * unasked is unpleasant.
 */
export const DEFAULT_SETTINGS: Settings = {
  sound: false,
  volume: 0.6,
  motion: 'system',
  graphics: 'high',
};
