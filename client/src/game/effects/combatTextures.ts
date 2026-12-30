import type * as Phaser from 'phaser';
import { makeTexture, radial, seeded } from '../backdrop/effectTextures';

export const CombatTexture = {
  Tracer: 'fx-tracer',
  Muzzle: 'fx-muzzle',
  Smoke: 'fx-smoke',
  Fire: 'fx-fire',
  Spark: 'fx-spark',
  Ring: 'fx-ring',
  StrongTracer: 'fx-tracer-strong',
  Halo: 'fx-halo',
  Glint: 'fx-glint',
  Shield: 'fx-shield',
  Beam: 'fx-beam',
  LaserSource: 'fx-laser-source',
  Shock: 'fx-shock',
  Arc: 'fx-arc',
  Bolt: 'fx-bolt',
  Orb: 'fx-orb',
  Heavy: 'fx-heavy',
  Charge: 'fx-charge',
  DangerBeam: 'fx-danger-beam',
  DangerLine: 'fx-danger-line',
  Ember: 'fx-ember',
  Wave: 'fx-wave',
  Casing: 'fx-casing',
  BeamGlow: 'fx-beam-glow',
  Pulse: 'fx-pulse',
} as const;

/** Small textures for weapons and explosions, painted once when a flight starts. */
export function createCombatTextures(scene: Phaser.Scene): void {
  makeTexture(scene, CombatTexture.Tracer, 256, 32, (ctx, w, h) => paintTracer(ctx, w, h, [120, 20]));
  makeTexture(scene, CombatTexture.StrongTracer, 256, 32, (ctx, w, h) =>
    paintTracer(ctx, w, h, [16, 62]),
  );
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
  makeTexture(scene, CombatTexture.Ember, 32, 32, (ctx, w) => {
    ctx.fillStyle = radial(ctx, w / 2, [
      [0, 'rgba(255,255,255,1)'],
      [0.3, 'rgba(255,255,255,0.85)'],
      [0.6, 'rgba(255,255,255,0.25)'],
      [1, 'rgba(255,255,255,0)'],
    ]);
    ctx.fillRect(0, 0, w, w);
  });
  // Bright front, darker air behind it, like the condensation around a real blast.
  makeTexture(scene, CombatTexture.Wave, 384, 384, (ctx, w, h) => {
    paint(ctx, w, h, (x, y) => {
      const distance = Math.hypot(x * 2 - 1, y);
      const front = Math.exp(-(((distance - 0.93) / 0.022) ** 2));
      const haze = distance < 0.93 ? Math.max(0, (distance - 0.45) / 0.48) ** 3 : 0;
      const shadow = Math.exp(-(((distance - 0.86) / 0.03) ** 2));
      const light = 255 * (1 - 0.35 * shadow);
      return [light, light * 0.98, light * 0.94, front + haze * 0.34 + shadow * 0.12];
    });
  });
  makeTexture(scene, CombatTexture.Casing, 16, 16, (ctx) => {
    ctx.fillStyle = '#6d4712';
    ctx.fillRect(1, 5, 14, 6);
    ctx.fillStyle = '#f3c569';
    ctx.fillRect(2, 6, 12, 2);
    ctx.fillStyle = '#c98c2e';
    ctx.fillRect(2, 8, 12, 2);
  });
  makeTexture(scene, CombatTexture.BeamGlow, 16, 96, (ctx, w, h) => {
    paint(ctx, w, h, (_x, y) => [255, 255, 255, Math.max(0, 1 - Math.abs(y)) ** 2.2]);
  });
  makeTexture(scene, CombatTexture.Pulse, 128, 48, (ctx, w, h) => {
    paint(ctx, w, h, (x, y) => {
      const along = x < 0.8 ? x / 0.8 : (1 - x) / 0.2;
      return [255, 255, 255, along ** 1.6 * Math.max(0, 1 - Math.abs(y)) ** 1.5];
    });
  });
  createPowerTextures(scene);
  createEnemyTextures(scene);
}

/** Shots of enemies: a white core, pink light, and a dark edge that shows in front of clouds. */
function createEnemyTextures(scene: Phaser.Scene): void {
  makeTexture(scene, CombatTexture.Bolt, 92, 34, (ctx, w, h) => {
    // A capsule: the distance to a line in its middle.
    paint(ctx, w, h, (x, y) => dangerous(Math.hypot(Math.max(0, Math.abs(x * 2 - 1) * 2.7 - 1.7), y)));
  });
  makeTexture(scene, CombatTexture.Orb, 54, 54, (ctx, w, h) => {
    paint(ctx, w, h, (x, y) => dangerous(Math.hypot(x * 2 - 1, y)));
  });
  makeTexture(scene, CombatTexture.Heavy, 84, 84, (ctx, w, h) => {
    paint(ctx, w, h, (x, y) => {
      const distance = Math.hypot(x * 2 - 1, y);
      const ring = Math.exp(-(((distance - 0.56) / 0.07) ** 2));
      const [r, g, b, alpha] = dangerous(distance);
      return [r * (1 - 0.55 * ring), g * (1 - ring), b * (1 - 0.55 * ring), alpha];
    });
  });
  makeTexture(scene, CombatTexture.Charge, 128, 128, (ctx, w, h) => {
    paint(ctx, w, h, (x, y) => {
      const [dx, dy] = [x * 2 - 1, y];
      const distance = Math.hypot(dx, dy);
      const rays = 0.5 + 0.5 * Math.cos(Math.atan2(dy, dx) * 5);
      const core = Math.exp(-((distance / 0.24) ** 2));
      const glow = Math.max(0, 1 - distance / (0.55 + 0.45 * rays)) ** 1.3;
      return [255, 45 + 210 * core, 150 + 105 * core, core + glow * 0.9];
    });
  });
  makeTexture(scene, CombatTexture.DangerBeam, 16, 64, (ctx, w, h) => {
    paint(ctx, w, h, (_x, y) => {
      const core = Math.exp(-((y / 0.3) ** 4));
      const glow = Math.max(0, 1 - Math.abs(y)) ** 0.8;
      return [255, 45 + 210 * core, 150 + 105 * core, core + glow];
    });
  });
  makeTexture(scene, CombatTexture.DangerLine, 16, 64, (ctx, w, h) => {
    paint(ctx, w, h, (_x, y) => {
      const edge = Math.exp(-(((Math.abs(y) - 0.93) / 0.05) ** 2));
      const middle = Math.exp(-((y / 0.05) ** 2));
      return [255, 61 + 120 * middle, 154 + 60 * middle, edge * 0.95 + middle * 0.6 + 0.2];
    });
  });
}

/** Colour at a distance of 0 (middle) to 1 (edge) from the core of a shell. */
function dangerous(distance: number): readonly [number, number, number, number] {
  const core = Math.min(1, Math.max(0, (0.46 - distance) / 0.16));
  const dark = Math.min(1, Math.max(0, (distance - 0.66) / 0.1));
  const light = 1 - dark;
  return [
    255 * light + 74 * dark,
    (44 + 211 * core) * light + 4 * dark,
    (146 + 109 * core) * light + 52 * dark,
    Math.min(1, Math.max(0, (0.98 - distance) / 0.12)),
  ];
}

/** Textures for power-ups, the laser and the special abilities. */
function createPowerTextures(scene: Phaser.Scene): void {
  makeTexture(scene, CombatTexture.Halo, 192, 192, paintHalo);
  makeTexture(scene, CombatTexture.Glint, 48, 48, (ctx, w, h) => {
    paint(ctx, w, h, (x, y) => {
      const [dx, dy] = [Math.abs(x * 2 - 1), Math.abs(y)];
      const cross = Math.max(0, 1 - dx - dy * 7) + Math.max(0, 1 - dy - dx * 7);
      return [255, 255, 255, cross * 1.3 + Math.exp(-((Math.hypot(dx, dy) / 0.22) ** 2))];
    });
  });
  makeTexture(scene, CombatTexture.Shield, 320, 320, paintShield);
  makeTexture(scene, CombatTexture.Beam, 16, 64, (ctx, w, h) => {
    paint(ctx, w, h, (_x, y) => {
      const core = Math.exp(-((y / 0.2) ** 2));
      const glow = Math.exp(-((y / 0.5) ** 2)) * (1 - Math.abs(y));
      return [150 + 105 * core, 40 + 215 * core, 255, core + glow * 0.95];
    });
  });
  makeTexture(scene, CombatTexture.LaserSource, 128, 128, (ctx, w, h) => {
    paint(ctx, w, h, (x, y) => {
      const [dx, dy] = [x * 2 - 1, y];
      const distance = Math.hypot(dx, dy);
      const rays = 0.5 + 0.5 * Math.cos(Math.atan2(dy, dx) * 6);
      const core = Math.exp(-((distance / 0.26) ** 2));
      const glow = Math.max(0, 1 - distance / (0.5 + 0.5 * rays)) ** 1.4;
      return [150 + 105 * core, 50 + 205 * core, 255, core + glow * 0.9];
    });
  });
  makeTexture(scene, CombatTexture.Shock, 448, 448, paintShock);
  makeTexture(scene, CombatTexture.Arc, 160, 160, paintArcs);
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
function paintTracer(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  [green, blue]: readonly [green: number, blue: number],
): void {
  paint(ctx, w, h, (x, y) => {
    const head = Math.min(1, (1 - x) / 0.07);
    const trail = x ** 1.9 * Math.sqrt(Math.max(0, head));
    const width = 0.16 + 0.42 * x;
    const core = Math.exp(-((y / (width * 0.42)) ** 2)) * trail;
    const glow = Math.exp(-((y / width) ** 2)) * trail;
    const light = 60 * glow + (195 - green) * core;
    return [255, green + light, blue + (255 - blue) * core ** 1.5, glow * 0.85 + core];
  });
}

/** Soft light with rays behind a power-up. White, so it can be tinted. */
function paintHalo(ctx: CanvasRenderingContext2D, w: number, h: number): void {
  paint(ctx, w, h, (x, y) => {
    const [dx, dy] = [x * 2 - 1, y];
    const distance = Math.hypot(dx, dy);
    const edge = Math.max(0, 1 - distance);
    const rays = 0.5 + 0.5 * Math.cos(Math.atan2(dy, dx) * 8);
    const ring = Math.exp(-(((distance - 0.62) / 0.03) ** 2));
    const light = edge ** 1.1 * (0.75 + 0.6 * rays * Math.min(1, distance * 2)) + ring * 0.5;
    return [255, 255, 255, light * Math.min(1, edge * 6)];
  });
}

/** A bubble: clear in the middle, a honeycomb towards the edge, and a bright rim. */
function paintShield(ctx: CanvasRenderingContext2D, w: number, h: number): void {
  const cell = 0.17;
  paint(ctx, w, h, (x, y) => {
    const [dx, dy] = [x * 2 - 1, y];
    const distance = Math.hypot(dx, dy);
    if (distance >= 1) return [0, 0, 0, 0];
    // The honeycomb gets narrower towards the edge, as on a ball.
    const round = distance > 0 ? Math.asin(distance) / distance : 1;
    const comb = honeycomb((dx * round) / cell, (dy * round) / cell);
    const edge = distance ** 5;
    const rim = Math.exp(-(((distance - 0.955) / 0.026) ** 2));
    const outline = Math.exp(-(((distance - 0.985) / 0.018) ** 2));
    const shine = Math.max(0, -dy - 0.45) * Math.exp(-(((distance - 0.86) / 0.07) ** 2));
    const light = Math.min(1, rim + comb * 0.45 + shine);
    const alpha = 0.07 + edge * 0.34 + comb * (0.1 + 0.4 * distance ** 3) + rim * 0.9 + outline * 0.7;
    return [36 + 210 * light, 132 + 118 * light, 255, alpha * Math.min(1, (1 - distance) * 60)];
  });
}

/** 1 on the walls between six-sided cells, 0 inside them. */
function honeycomb(x: number, y: number): number {
  const height = Math.sqrt(3);
  const wrap = (value: number, size: number): number => value - size * Math.round(value / size);
  const [ax, ay] = [wrap(x, 1), wrap(y, height)];
  const [bx, by] = [wrap(x - 0.5, 1), wrap(y - height / 2, height)];
  const [cx, cy] = ax * ax + ay * ay < bx * bx + by * by ? [ax, ay] : [bx, by];
  const wall = 0.5 - Math.max(Math.abs(cx), Math.abs(cx) * 0.5 + Math.abs(cy) * (height / 2));
  return Math.exp(-((wall / 0.055) ** 2));
}

/** An electric ring: several crooked lines around a glowing edge. */
function paintShock(ctx: CanvasRenderingContext2D, w: number, h: number): void {
  paint(ctx, w, h, (x, y) => {
    const [dx, dy] = [x * 2 - 1, y];
    const distance = Math.hypot(dx, dy);
    if (distance >= 1) return [0, 0, 0, 0];
    const angle = Math.atan2(dy, dx);
    const line = (middle: number, swing: number, seed: number): number => {
      const crooked =
        Math.sin(angle * 7 + seed) + Math.sin(angle * 17 - seed * 2) * 0.7 +
        Math.asin(Math.sin(angle * 41 + seed * 3)) * 0.35;
      return Math.exp(-(((distance - middle - swing * crooked) / 0.009) ** 2));
    };
    const bolts = Math.min(1, line(0.9, 0.016, 1) + line(0.87, 0.026, 2.4) * 0.8 + line(0.8, 0.036, 4) * 0.5);
    const edge = Math.exp(-(((distance - 0.9) / 0.055) ** 2));
    const inside = distance ** 6 * 0.22;
    const alpha = (bolts + edge * 0.6 + inside) * Math.min(1, (1 - distance) * 40);
    return [70 + 185 * bolts, 84 + 171 * bolts, 255, alpha];
  });
}

/** Lightning that jumps over an aircraft without power. */
function paintArcs(ctx: CanvasRenderingContext2D, w: number): void {
  const random = seeded(91);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  for (let i = 0; i < 5; i++) {
    const start = random() * Math.PI * 2;
    const path = new Path2D();
    for (let step = 0; step <= 7; step++) {
      const angle = start + step * 0.24;
      const distance = w * (0.2 + 0.24 * random());
      const [x, y] = [w / 2 + Math.cos(angle) * distance, w / 2 + Math.sin(angle) * distance];
      if (step) path.lineTo(x, y);
      else path.moveTo(x, y);
    }
    for (const [color, width] of [['rgba(64,72,255,0.5)', 8], ['rgba(120,150,255,0.9)', 4], ['#fff', 1.8]] as const) {
      ctx.strokeStyle = color;
      ctx.lineWidth = width;
      ctx.stroke(path);
    }
  }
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
