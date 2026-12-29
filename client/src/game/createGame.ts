import * as Phaser from 'phaser';
import { BACKDROP_ASSETS, ENGINE_TEST_ASSETS } from './config/assets';
import {
  ASSET_MAX_RETRIES,
  ASSET_TIMEOUT_MS,
  COLORS,
  GAME_HEIGHT,
  GAME_WIDTH,
  SceneKey,
} from './config/constants';
import type { GameEventBus } from './events/GameEventBus';
import { toGameError } from './events/gameError';
import { fillCanvas } from './fillCanvas';
import { fitCanvas } from './fitCanvas';
import type { GameProfile } from './gameProfile';
import { BootScene } from './scenes/BootScene';
import { PreloadScene } from './scenes/PreloadScene';
import { SkyScene } from './scenes/SkyScene';
import { StandbyScene } from './scenes/StandbyScene';
import { SkyWarriorsGame } from './SkyWarriorsGame';

/** Builds the Phaser game inside `parent`. Import this file only through `mountGame`. */
export function createGame(
  parent: HTMLElement,
  bus: GameEventBus,
  profile: GameProfile,
): Phaser.Game {
  const game = new SkyWarriorsGame(
    {
      // Uses WebGL, and falls back to a 2D canvas if WebGL is not available.
      type: Phaser.AUTO,
      parent,
      title: 'Sky Warriors',
      backgroundColor: COLORS.ink,
      loader: {
        timeout: ASSET_TIMEOUT_MS,
        maxRetries: ASSET_MAX_RETRIES,
      },
      banner: false,
      ...(profile.kind === 'backdrop' ? backdropConfig(parent, bus, profile) : playConfig(bus)),
    },
    (cause) => bus.emit('error', toGameError('crash', cause)),
  );
  if (profile.kind === 'backdrop') fillCanvas(game, parent, profile.controls);
  else fitCanvas(game, parent);
  return game;
}

/** The fixed 16:9 world, scaled to fit the window. */
function playConfig(bus: GameEventBus): Phaser.Types.Core.GameConfig {
  return {
    scale: {
      mode: Phaser.Scale.FIT,
      autoCenter: Phaser.Scale.CENTER_BOTH,
      width: GAME_WIDTH,
      height: GAME_HEIGHT,
    },
    scene: [
      new BootScene(),
      new PreloadScene(bus, ENGINE_TEST_ASSETS, SceneKey.Standby),
      new StandbyScene(bus),
    ],
  };
}

/** A picture behind the interface, so it covers the window and ignores all input. */
function backdropConfig(
  parent: HTMLElement,
  bus: GameEventBus,
  profile: Extract<GameProfile, { kind: 'backdrop' }>,
): Phaser.Types.Core.GameConfig {
  const { width, height } = parent.getBoundingClientRect();
  return {
    scale: {
      mode: Phaser.Scale.NONE,
      width: Math.max(1, Math.round(width)),
      height: Math.max(1, Math.round(height)),
    },
    input: { keyboard: false, mouse: false, touch: false, gamepad: false },
    audio: { noAudio: true },
    scene: [
      new BootScene(),
      new PreloadScene(bus, BACKDROP_ASSETS, SceneKey.Sky),
      new SkyScene(bus, profile.controls),
    ],
  };
}
