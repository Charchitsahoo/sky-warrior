import type * as Phaser from 'phaser';
import { makeTexture, seeded } from './effectTextures';

export const MOON_TEXTURE = 'fx-moon';

/** Painted once. The random numbers are fixed, so every visit looks the same. */
export function createMoonTexture(scene: Phaser.Scene): void {
  makeTexture(scene, MOON_TEXTURE, 160, 160, (ctx, size) => {
    const middle = size / 2;
    const disc = ctx.createRadialGradient(middle * 0.8, middle * 0.75, 0, middle, middle, middle - 4);
    disc.addColorStop(0, '#ffffff');
    disc.addColorStop(0.75, '#dfe8fa');
    disc.addColorStop(1, '#a9bbdc');
    ctx.fillStyle = disc;
    ctx.beginPath();
    ctx.arc(middle, middle, middle - 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.clip();
    const random = seeded(23);
    for (let i = 0; i < 22; i++) {
      const [x, y, r] = [random() * size, random() * size, 3 + random() ** 2 * 20];
      ctx.fillStyle = `rgba(120,142,184,${0.12 + random() * 0.2})`;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }
  });
}
