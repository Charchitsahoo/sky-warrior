import * as Phaser from 'phaser';
import { SVG_ASSETS } from '../config/assets';
import { SceneKey } from '../config/constants';
import type { GameEventBus } from '../events/GameEventBus';

/** Loads every required asset, reports progress, and stops if anything is missing. */
export class PreloadScene extends Phaser.Scene {
  private readonly bus: GameEventBus;

  constructor(bus: GameEventBus) {
    super(SceneKey.Preload);
    this.bus = bus;
  }

  preload(): void {
    this.load.setBaseURL(import.meta.env.BASE_URL);
    this.load.on(Phaser.Loader.Events.PROGRESS, (value: number) => {
      this.bus.emit('progress', value);
    });

    for (const { key, path } of SVG_ASSETS) {
      this.load.svg(key, path);
    }
  }

  create(): void {
    // Checking the textures catches more than the loader's error event does. Many
    // hosts answer a missing file with a web page, which "loads" but is no image.
    const missing = SVG_ASSETS.filter(({ key }) => !this.textures.exists(key));

    if (missing.length > 0) {
      this.bus.emit('error', {
        kind: 'assets',
        detail: `Could not load: ${missing.map(({ path }) => path).join(', ')}`,
      });
      return;
    }

    this.scene.start(SceneKey.Standby);
  }
}
