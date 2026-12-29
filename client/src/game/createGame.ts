import * as Phaser from 'phaser';
import {
  ASSET_MAX_RETRIES,
  ASSET_TIMEOUT_MS,
  COLORS,
  GAME_HEIGHT,
  GAME_WIDTH,
} from './config/constants';
import type { GameEventBus } from './events/GameEventBus';
import { toGameError } from './events/gameError';
import { fitCanvas } from './fitCanvas';
import { BootScene } from './scenes/BootScene';
import { PreloadScene } from './scenes/PreloadScene';
import { StandbyScene } from './scenes/StandbyScene';
import { SkyWarriorsGame } from './SkyWarriorsGame';

/** Builds the Phaser game inside `parent`. Import this file only through `mountGame`. */
export function createGame(parent: HTMLElement, bus: GameEventBus): Phaser.Game {
  const game = new SkyWarriorsGame(
    {
      // Uses WebGL, and falls back to a 2D canvas if WebGL is not available.
      type: Phaser.AUTO,
      parent,
      title: 'Sky Warriors',
      backgroundColor: COLORS.ink,
      scale: {
        mode: Phaser.Scale.FIT,
        autoCenter: Phaser.Scale.CENTER_BOTH,
        width: GAME_WIDTH,
        height: GAME_HEIGHT,
      },
      loader: {
        timeout: ASSET_TIMEOUT_MS,
        maxRetries: ASSET_MAX_RETRIES,
      },
      banner: false,
      scene: [new BootScene(), new PreloadScene(bus), new StandbyScene(bus)],
    },
    (cause) => bus.emit('error', toGameError('crash', cause)),
  );
  fitCanvas(game, parent);
  return game;
}
