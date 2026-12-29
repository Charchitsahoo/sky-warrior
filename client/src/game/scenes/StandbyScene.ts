import * as Phaser from 'phaser';
import { TextureKey } from '../config/assets';
import { COLORS, GAME_HEIGHT, GAME_WIDTH, SceneKey } from '../config/constants';
import type { GameEventBus } from '../events/GameEventBus';

const SKY_TEXTURE = 'standby-sky';
const READOUT_INTERVAL_MS = 500;

/**
 * Phase 1 test picture. It proves that textures, text, tweens and the update loop
 * work. Phase 3 replaces it with the gameplay scene.
 */
export class StandbyScene extends Phaser.Scene {
  private readonly bus: GameEventBus;

  constructor(bus: GameEventBus) {
    super(SceneKey.Standby);
    this.bus = bus;
  }

  create(): void {
    const centerX = GAME_WIDTH / 2;

    this.createSkyTexture();
    this.add.image(0, 0, SKY_TEXTURE).setOrigin(0).setDisplaySize(GAME_WIDTH, GAME_HEIGHT);

    const emblem = this.add.image(centerX, 270, TextureKey.Emblem);
    this.tweens.add({
      targets: emblem,
      y: emblem.y - 10,
      duration: 1800,
      ease: 'Sine.easeInOut',
      yoyo: true,
      repeat: -1,
    });

    this.add
      .text(centerX, 492, 'SKY WARRIORS', {
        fontFamily: 'Bahnschrift, "DIN Alternate", "Segoe UI", sans-serif',
        fontSize: '68px',
        fontStyle: 'bold',
        color: COLORS.paper,
      })
      .setOrigin(0.5);

    const readout = this.add
      .text(centerX, 556, '', {
        fontFamily: '"Segoe UI", system-ui, sans-serif',
        fontSize: '22px',
        color: COLORS.ink,
      })
      .setOrigin(0.5);

    const renderer = this.game.renderer.type === Phaser.WEBGL ? 'WebGL' : 'Canvas';
    const refreshReadout = (): void => {
      const fps = Math.round(this.game.loop.actualFps);
      readout.setText(`Engine running: Phaser ${Phaser.VERSION}, ${renderer}, ${fps} FPS`);
    };
    refreshReadout();
    this.time.addEvent({ delay: READOUT_INTERVAL_MS, loop: true, callback: refreshReadout });

    this.bus.emit('ready');
  }

  /** A canvas gradient, because Phaser's own gradient fill only works in WebGL. */
  private createSkyTexture(): void {
    if (this.textures.exists(SKY_TEXTURE)) return;

    const texture = this.textures.createCanvas(SKY_TEXTURE, 2, GAME_HEIGHT);
    if (!texture) throw new Error('Could not create the sky texture');

    const gradient = texture.context.createLinearGradient(0, 0, 0, GAME_HEIGHT);
    gradient.addColorStop(0, COLORS.skyHigh);
    gradient.addColorStop(0.65, COLORS.skyLow);
    gradient.addColorStop(1, COLORS.dawn);
    texture.context.fillStyle = gradient;
    texture.context.fillRect(0, 0, 2, GAME_HEIGHT);
    texture.refresh();
  }
}
