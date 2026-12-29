import type * as Phaser from 'phaser';
import { makeTexture, radial, seeded } from '../backdrop/effectTextures';

export const CombatTexture = {
  Tracer: 'fx-tracer',
  Muzzle: 'fx-muzzle',
  Smoke: 'fx-smoke',
  Fire: 'fx-fire',
  Spark: 'fx-spark',
  Ring: 'fx-ring',
} as const;

/** Small textures for weapons and explosions, painted once when a flight starts. */
export function createCombatTextures(scene: Phaser.Scene): void {
  makeTexture(scene, CombatTexture.Tracer, 256, 32, paintTracer);
  makeTexture(scene, CombatTexture.Muzzle, 128, 96, paintMuzzle);
  makeTexture(scene, CombatTexture.Smoke, 128, 128, paintSmoke);
  makeTexture(scene, CombatTexture.Fire, 96, 96, (ctx, w) => {
    ctx.fillStyle = radial(ctx, w / 2, [
      [0, 'rgba(255,246,214,1)'],
      [0.25, 'rgba(255,205,96,0.95)'],
      [0.55, 'rgba(255,128,32,0.62)'],
      [0.8, 'rgba(214,52,12,0.2)'],
      [1, 'rgba(160,30,10,0)'],
    ]);
    ctx.fillRect(0, 0, w, w);
  });
  makeTexture(scene, CombatTexture.Spark, 64, 12, (ctx, w, h) => {
    paint(ctx, w, h, (x, y) => {
      const body = Math.max(0, 1 - y * y) * Math.sin(Math.PI * Math.min(1, x * 1.02)) ** 0.8;
      return [255, 190 + 65 * body, 90 + 160 * body ** 2, body];
    });
  });
  makeTexture(scene, CombatTexture.Ring, 256, 256, (ctx, w) => {
    ctx.fillStyle = radial(ctx, w / 2, [
      [0, 'rgba(255,255,255,0)'],
      [0.62, 'rgba(255,255,255,0)'],
      [0.86, 'rgba(255,240,214,0.5)'],
      [0.93, 'rgba(255,255,255,0.95)'],
      [1, 'rgba(255,255,255,0)'],
    ]);
    ctx.fillRect(0, 0, w, w);
  });
}

/** Colours every pixel. `x` runs from 0 to 1, `y` from -1 to 1, and alpha from 0 to 1. */
function paint(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  color: (x: number, y: number) => readonly [r: number, g: number, b: number, alpha: number],
): void {
  const image = ctx.createImageData(w, h);
  for (let row = 0; row < h; row++) {
    for (let column = 0; column < w; column++) {
      const [r, g, b, alpha] = color((column + 0.5) / w, ((row + 0.5) / h) * 2 - 1);
      image.data.set([r, g, b, 255 * Math.min(1, Math.max(0, alpha))], (row * w + column) * 4);
    }
  }
  ctx.putImageData(image, 0, 0);
}

/**
 * A bullet with its trail. The head is at the right. The orange edge keeps it visible
 * in front of a bright sky, where a white light alone would disappear.
 */
function paintTracer(ctx: CanvasRenderingContext2D, w: number, h: number): void {
  paint(ctx, w, h, (x, y) => {
    const head = Math.min(1, (1 - x) / 0.07);
    const trail = x ** 1.9 * Math.sqrt(Math.max(0, head));
    const width = 0.16 + 0.42 * x;
    const core = Math.exp(-((y / (width * 0.42)) ** 2)) * trail;
    const glow = Math.exp(-((y / width) ** 2)) * trail;
    return [255, 120 + 60 * glow + 110 * core, 20 + 235 * core ** 1.5, glow * 0.85 + core];
  });
}

/** A star-shaped flash. The barrel is at the left. */
function paintMuzzle(ctx: CanvasRenderingContext2D, w: number, h: number): void {
  paint(ctx, w, h, (x, y) => {
    const tongue = Math.max(0, 1 - x) * Math.exp(-((y / (0.1 + 0.34 * Math.sin(Math.PI * x))) ** 2));
    const [dx, dy] = [(x - 0.2) * 2.6, y];
    const distance = Math.hypot(dx, dy);
    const points = 0.55 + 0.45 * Math.cos(Math.atan2(dy, dx) * 5);
    const star = Math.max(0, 1 - distance / (0.28 + 0.6 * points)) ** 1.3;
    const ball = Math.exp(-((distance / 0.26) ** 2));
    const heat = Math.min(1, tongue * Math.min(1, x * 9) + star * 0.8 + ball);
    return [255, 130 + 125 * heat, 30 + 215 * heat ** 2.2, heat * 1.25];
  });
}

/** An uneven puff, built from many smaller ones. White, so it can be tinted. */
function paintSmoke(ctx: CanvasRenderingContext2D, w: number): void {
  const random = seeded(23);
  for (let i = 0; i < 46; i++) {
    const angle = random() * Math.PI * 2;
    const distance = Math.sqrt(random()) * w * 0.27;
    const size = w * (0.09 + random() * 0.14);
    const light = Math.round(196 + 59 * random() - (Math.sin(angle) * distance * 80) / w);
    ctx.save();
    ctx.translate(w / 2 + Math.cos(angle) * distance - size, w / 2 + Math.sin(angle) * distance - size);
    ctx.fillStyle = radial(ctx, size, [
      [0, `rgba(${light},${light},${light},0.42)`],
      [0.6, `rgba(${light},${light},${light},0.18)`],
      [1, `rgba(${light},${light},${light},0)`],
    ]);
    ctx.fillRect(0, 0, size * 2, size * 2);
    ctx.restore();
  }
}
