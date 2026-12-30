import type * as Phaser from 'phaser';

export const EffectTexture = {
  Sky: 'fx-sky',
  Glow: 'fx-glow',
  Rays: 'fx-rays',
  Stars: 'fx-stars',
  Plume: 'fx-plume',
  Flame: 'fx-flame',
  Puff: 'fx-puff',
  Streak: 'fx-streak',
} as const;

export const SKY_TEXTURE_HEIGHT = 256;

/** The flame moves: its pictures follow each other in a loop. */
const FLAME = { width: 256, height: 64, frames: 8, perSecond: 26 } as const;
const FLAME_NAMES = Array.from({ length: FLAME.frames }, (_, i) => `flame-${i}`);

/** Which picture of the flame to show. Different `offset`s keep engines out of step. */
export function flameFrame(clock: number, offset = 0): string {
  const frame = Math.floor(Math.abs(clock * FLAME.perSecond + offset)) % FLAME.frames;
  return FLAME_NAMES[frame] ?? 'flame-0';
}

type Paint = (ctx: CanvasRenderingContext2D, width: number, height: number) => void;

/** Paints a texture once. Later calls with the same key do nothing. */
export function makeTexture(
  scene: Phaser.Scene,
  key: string,
  width: number,
  height: number,
  paint: Paint,
): void {
  if (scene.textures.exists(key)) return;
  const texture = scene.textures.createCanvas(key, width, height);
  if (!texture) throw new Error(`Could not create the texture "${key}"`);
  paint(texture.context, width, height);
  texture.refresh();
}

/** Small soft textures that are cheaper to draw in code than to download. */
export function createEffectTextures(scene: Phaser.Scene): void {
  const make = (key: string, width: number, height: number, paint: Paint): void =>
    makeTexture(scene, key, width, height, paint);

  make(EffectTexture.Sky, 2, SKY_TEXTURE_HEIGHT, () => undefined);
  make(EffectTexture.Glow, 256, 256, (ctx, w) => {
    ctx.fillStyle = radial(ctx, w / 2, [
      [0, 'rgba(255,255,255,1)'],
      [0.08, 'rgba(255,255,255,0.86)'],
      [0.22, 'rgba(255,255,255,0.36)'],
      [0.5, 'rgba(255,255,255,0.1)'],
      [1, 'rgba(255,255,255,0)'],
    ]);
    ctx.fillRect(0, 0, w, w);
  });
  make(EffectTexture.Rays, 1024, 1024, paintRays);
  make(EffectTexture.Stars, 1024, 512, (ctx, w, h) => {
    const random = seeded(11);
    for (let i = 0; i < 260; i++) {
      const y = random() ** 1.6 * h;
      ctx.fillStyle = `rgba(255,255,255,${(0.25 + random() * 0.75) * (1 - y / h)})`;
      const size = random() > 0.94 ? 2.4 : 1.3;
      ctx.fillRect(random() * w, y, size, size);
    }
  });
  make(EffectTexture.Plume, 512, 128, paintPlume);
  make(EffectTexture.Flame, FLAME.width, FLAME.height * FLAME.frames, (ctx) => {
    for (let i = 0; i < FLAME.frames; i++) paintFlame(ctx, i);
  });
  const flame = scene.textures.get(EffectTexture.Flame);
  for (let i = 0; i < FLAME.frames; i++) {
    const name = `flame-${i}`;
    if (!flame.has(name)) flame.add(name, 0, 0, i * FLAME.height, FLAME.width, FLAME.height);
  }
  make(EffectTexture.Puff, 128, 128, (ctx, w) => {
    ctx.fillStyle = radial(ctx, w / 2, [
      [0, 'rgba(255,255,255,0.55)'],
      [0.45, 'rgba(255,255,255,0.24)'],
      [1, 'rgba(255,255,255,0)'],
    ]);
    ctx.fillRect(0, 0, w, w);
  });
  make(EffectTexture.Streak, 256, 8, (ctx, w, h) => {
    const along = ctx.createLinearGradient(0, 0, w, 0);
    along.addColorStop(0, 'rgba(255,255,255,0)');
    along.addColorStop(0.85, 'rgba(255,255,255,0.9)');
    along.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = along;
    ctx.fillRect(0, h * 0.3, w, h * 0.4);
  });
}

export function radial(
  ctx: CanvasRenderingContext2D,
  radius: number,
  stops: readonly (readonly [number, string])[],
): CanvasGradient {
  const gradient = ctx.createRadialGradient(radius, radius, 0, radius, radius, radius);
  for (const [at, color] of stops) gradient.addColorStop(at, color);
  return gradient;
}

/** Uneven beams that fade out from the middle. */
function paintRays(ctx: CanvasRenderingContext2D, size: number): void {
  const random = seeded(5);
  const middle = size / 2;
  ctx.translate(middle, middle);
  let angle = 0;
  while (angle < Math.PI * 2) {
    const width = 0.02 + random() * 0.09;
    const strength = 0.12 + random() * 0.5;
    const beam = ctx.createRadialGradient(0, 0, 0, 0, 0, middle);
    beam.addColorStop(0, `rgba(255,255,255,${strength})`);
    beam.addColorStop(0.45, `rgba(255,255,255,${strength * 0.36})`);
    beam.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = beam;
    // Three nested wedges give each beam soft sides.
    for (const spread of [1, 0.66, 0.33]) {
      ctx.globalAlpha = 0.4;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.arc(0, 0, middle, angle - (width * spread) / 2, angle + (width * spread) / 2);
      ctx.fill();
    }
    angle += width + random() * 0.17;
  }
}

/** An afterburner flame. The nozzle is at the right edge and the flame points left. */
function paintPlume(ctx: CanvasRenderingContext2D, w: number, h: number): void {
  const image = ctx.createImageData(w, h);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const along = 1 - x / w; // 0 at the nozzle, 1 at the tip.
      const across = Math.abs(y - h / 2) / (h / 2);
      const radius = 0.62 * (1 - along) ** 0.55 + 0.05;
      const body = Math.max(0, 1 - (across / radius) ** 2);
      const fade = (1 - along) ** 1.7;
      const core = Math.max(0, 1 - across / (radius * 0.45)) * (1 - along) ** 3;
      // Bright knots, as seen in real supersonic exhaust.
      const knots = (0.5 + 0.5 * Math.cos(along * 46)) ** 4 * Math.max(0, 1 - across / 0.24);
      const heat = body * fade;
      const i = (y * w + x) * 4;
      image.data[i] = 255 * Math.min(1, heat * 1.15 + core);
      image.data[i + 1] = 255 * Math.min(1, heat * 0.5 + core * 0.92 + knots * fade * 0.4);
      image.data[i + 2] = 255 * Math.min(1, heat * 0.2 + core * 0.8 + knots * fade * 0.42);
      image.data[i + 3] = 255 * Math.min(1, heat * 0.95 + core + knots * fade * 0.4);
    }
  }
  ctx.putImageData(image, 0, 0);
}

/**
 * The same flame for bright skies. Here the colour stays strong up to the edge and
 * only the opacity fades, so it can be drawn normally instead of as added light.
 */
function paintFlame(ctx: CanvasRenderingContext2D, frame: number): void {
  const { width: w, height: h, frames } = FLAME;
  const phase = (frame / frames) * Math.PI * 2;
  const image = ctx.createImageData(w, h);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const along = 1 - x / w;
      // Waves run from the nozzle to the tip and get wider on the way.
      const sway = 0.13 * along * Math.sin(along * 10 - phase);
      const across = Math.abs((y - h / 2) / (h / 2) - sway);
      const pulse = 1 + 0.13 * along * Math.sin(along * 17 - phase * 2);
      const radius = (0.6 * (1 - along) ** 0.55 + 0.05) * pulse;
      const tongues = 1 - 0.4 * along * (0.5 + 0.5 * Math.sin(along * 27 - phase * 2 + across * 6));
      const heat = Math.max(0, 1 - (across / radius) ** 2) * (1 - along) ** 1.25 * tongues;
      const core = Math.max(0, 1 - across / (radius * 0.6)) * (1 - along) ** 2;
      const knots = (0.5 + 0.5 * Math.cos(along * 40)) ** 5 * Math.max(0, 1 - across / 0.2) * (1 - along) ** 2;
      const i = (y * w + x) * 4;
      image.data[i] = 255;
      image.data[i + 1] = 255 * Math.min(1, 0.42 + heat * 0.3 + core * 0.6 + knots * 0.4);
      image.data[i + 2] = 255 * Math.min(1, 0.1 + heat * 0.14 + core * 0.95 + knots * 0.5);
      // The outermost rows stay empty, so the pictures cannot show through to each other.
      image.data[i + 3] = y === 0 || y === h - 1 ? 0 : 255 * Math.min(1, heat * 1.05);
    }
  }
  ctx.putImageData(image, 0, frame * h);
}

/** Random numbers that are the same on every visit. */
export function seeded(seed: number): () => number {
  let state = seed;
  return () => {
    state = (state * 16807) % 2147483647;
    return state / 2147483647;
  };
}
