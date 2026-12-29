/** The fixed size of the game world. Phaser scales it to fit the window. */
export const GAME_WIDTH = 1280;
export const GAME_HEIGHT = 720;

/** How long one asset may take before Phaser gives up on that attempt. */
export const ASSET_TIMEOUT_MS = 20_000;

/** How many more times Phaser tries an asset after the first attempt fails. */
export const ASSET_MAX_RETRIES = 2;

/** Colours used inside the canvas. Keep in step with `styles/tokens.css`. */
export const COLORS = {
  ink: '#0d1b2a',
  skyHigh: '#1b4469',
  skyLow: '#6fa3c0',
  dawn: '#f4a968',
  paper: '#f3ede2',
} as const;

/** Scene names in one place, so a typo is a compile error. */
export const SceneKey = {
  Boot: 'Boot',
  Preload: 'Preload',
  Standby: 'Standby',
} as const;
