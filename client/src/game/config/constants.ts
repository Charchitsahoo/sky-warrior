/** The size of the engine test picture. Phaser scales it to fit the window. */
export const GAME_WIDTH = 1280;
export const GAME_HEIGHT = 720;

/** How long one asset may take before Phaser gives up on that attempt. */
export const ASSET_TIMEOUT_MS = 20_000;

/** How many more times Phaser tries an asset after the first attempt fails. */
export const ASSET_MAX_RETRIES = 2;

/** Colours used inside the canvas. Keep in step with `styles/tokens.css`. */
export const COLORS = {
  ink: '#0a1a30',
  skyHigh: '#12427f',
  skyLow: '#5ca4dc',
  dawn: '#ff9b4a',
  paper: '#f5f9fd',
} as const;

/** Scene names in one place, so a typo is a compile error. */
export const SceneKey = {
  Boot: 'Boot',
  Preload: 'Preload',
  Standby: 'Standby',
  Sky: 'Sky',
  Flight: 'Flight',
} as const;
