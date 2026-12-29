import * as Phaser from 'phaser';
import { SceneKey } from '../config/constants';

/** First scene. Global one-time settings go here before anything is loaded. */
export class BootScene extends Phaser.Scene {
  constructor() {
    super(SceneKey.Boot);
  }

  create(): void {
    this.scene.start(SceneKey.Preload);
  }
}
