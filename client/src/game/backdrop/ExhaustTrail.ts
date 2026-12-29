import type * as Phaser from 'phaser';
import { EffectTexture } from './effectTextures';

interface Puff {
  image: Phaser.GameObjects.Image;
  velocityX: number;
  velocityY: number;
  age: number;
  life: number;
  size: number;
}

/** Soft exhaust behind an engine. The puffs are created once and then reused. */
export class ExhaustTrail {
  private readonly puffs: Puff[];
  private readonly opacity: number;
  private next = 0;

  constructor(
    scene: Phaser.Scene,
    depth: number,
    { pool, opacity }: { pool: number; opacity: number },
  ) {
    this.opacity = opacity;
    this.puffs = Array.from({ length: pool }, () => ({
      image: scene.add.image(0, 0, EffectTexture.Puff).setDepth(depth).setVisible(false),
      velocityX: 0,
      velocityY: 0,
      age: 1,
      life: 0,
      size: 0,
    }));
  }

  emit(x: number, y: number, velocityX: number, velocityY: number, size: number, tint: number): void {
    const puff = this.puffs[this.next];
    if (!puff) return;
    this.next = (this.next + 1) % this.puffs.length;
    const vary = 0.85 + Math.random() * 0.3;
    puff.velocityX = velocityX * vary;
    puff.velocityY = velocityY * vary;
    puff.age = 0;
    puff.life = 0.8 + Math.random() * 0.6;
    puff.size = size * (0.8 + Math.random() * 0.5);
    puff.image.setPosition(x, y).setTint(tint).setVisible(true);
  }

  /** `alpha` fades the whole trail together with its aircraft. */
  update(seconds: number, alpha: number): void {
    for (const puff of this.puffs) {
      if (!puff.image.visible) continue;
      puff.age += seconds;
      const t = puff.age / puff.life;
      if (t >= 1 || alpha <= 0.01) {
        puff.image.setVisible(false);
        continue;
      }
      const drag = 1 - t * 0.45;
      puff.image.x += puff.velocityX * drag * seconds;
      puff.image.y += puff.velocityY * drag * seconds;
      const size = puff.size * (1 + t * 3.2);
      const fade = (1 - t) ** 1.4 * Math.min(1, t * 9);
      puff.image.setDisplaySize(size, size).setAlpha(alpha * this.opacity * fade);
    }
  }
}
