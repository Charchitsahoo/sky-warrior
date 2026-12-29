import * as Phaser from 'phaser';
import type { Asset } from '../config/assets';
import { SceneKey } from '../config/constants';
import type { GameEventBus } from '../events/GameEventBus';

export function queueAssets(scene: Phaser.Scene, assets: readonly Asset[]): void {
  scene.load.setBaseURL(import.meta.env.BASE_URL);
  for (const { type, key, path } of assets) {
    if (type === 'svg') scene.load.svg(key, path);
    else if (type === 'json') scene.load.json(key, path);
    else scene.load.image(key, path);
  }
}

/** Loads the required assets, reports progress, and stops if anything is missing. */
export class PreloadScene extends Phaser.Scene {
  private readonly bus: GameEventBus;
  private readonly assets: readonly Asset[];
  private readonly nextScene: string;

  constructor(bus: GameEventBus, assets: readonly Asset[], nextScene: string) {
    super(SceneKey.Preload);
    this.bus = bus;
    this.assets = assets;
    this.nextScene = nextScene;
  }

  preload(): void {
    this.load.on(Phaser.Loader.Events.PROGRESS, (value: number) => {
      this.bus.emit('progress', value);
    });
    queueAssets(this, this.assets);
  }

  create(): void {
    // Checking the results catches more than the loader's error event does. Many
    // hosts answer a missing file with a web page, which "loads" but is no image.
    const missing = this.assets.filter(
      ({ type, key }) => !(type === 'json' ? this.cache.json : this.textures).exists(key),
    );

    if (missing.length > 0) {
      this.bus.emit('error', {
        kind: 'assets',
        detail: `Could not load: ${missing.map(({ path }) => path).join(', ')}`,
      });
      return;
    }

    this.scene.start(this.nextScene);
  }
}
