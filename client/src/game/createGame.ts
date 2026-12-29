import * as Phaser from 'phaser';
import { BACKDROP_ASSETS, ENGINE_TEST_ASSETS, FLIGHT_ASSETS } from './config/assets';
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
import { FlightScene } from './scenes/FlightScene';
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
      ...(profile.kind === 'engine-test' ? frameConfig() : windowConfig(parent)),
      scene: scenesFor(bus, profile),
    },
    (cause) => bus.emit('error', toGameError('crash', cause)),
  );
  if (profile.kind === 'engine-test') fitCanvas(game, parent);
  else fillCanvas(game, parent, profile.kind === 'flight' ? profile.link : profile.controls);
  return game;
}

function scenesFor(bus: GameEventBus, profile: GameProfile): Phaser.Scene[] {
  switch (profile.kind) {
    case 'backdrop':
      return [
        new BootScene(),
        new PreloadScene(bus, BACKDROP_ASSETS, SceneKey.Sky),
        new SkyScene(bus, profile.controls),
      ];
    case 'flight':
      return [
        new BootScene(),
        new PreloadScene(bus, FLIGHT_ASSETS, SceneKey.Flight),
        new FlightScene(bus, profile.link),
      ];
    case 'engine-test':
      return [
        new BootScene(),
        new PreloadScene(bus, ENGINE_TEST_ASSETS, SceneKey.Standby),
        new StandbyScene(bus),
      ];
  }
}

/** A fixed 16:9 frame, scaled to fit the window. */
function frameConfig(): Phaser.Types.Core.GameConfig {
  return {
    scale: {
      mode: Phaser.Scale.FIT,
      autoCenter: Phaser.Scale.CENTER_BOTH,
      width: GAME_WIDTH,
      height: GAME_HEIGHT,
    },
  };
}

/**
 * Covers the whole window. Phaser's own input and sound are off: the interface lies
 * on top of the canvas, and `game/input` and `audio` take care of the rest.
 */
function windowConfig(parent: HTMLElement): Phaser.Types.Core.GameConfig {
  const { width, height } = parent.getBoundingClientRect();
  return {
    scale: {
      mode: Phaser.Scale.NONE,
      width: Math.max(1, Math.round(width)),
      height: Math.max(1, Math.round(height)),
    },
    input: { keyboard: false, mouse: false, touch: false, gamepad: false },
    audio: { noAudio: true },
  };
}
