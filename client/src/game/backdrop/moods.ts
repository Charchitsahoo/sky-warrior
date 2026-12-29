import type { BackdropView } from './BackdropControls';

/** All colours and light settings of one sky. Colours are 0xRRGGBB numbers. */
export interface Mood {
  /** Gradient from the top of the screen to the bottom, see `SKY_STOPS`. */
  sky: readonly [number, number, number, number, number];
  sunColor: number;
  /** Position as a fraction of the screen. */
  sunX: number;
  sunY: number;
  sunGlow: number;
  rays: number;
  stars: number;
  farMountains: number;
  nearMountains: number;
  farClouds: number;
  nearClouds: number;
  clouds: number;
  /** Fills the space below the nearest cloud layer. */
  floor: number;
  aircraft: number;
}

export const SKY_STOPS = [0, 0.3, 0.55, 0.78, 1] as const;

const DAY: Mood = {
  sky: [0x0a3673, 0x1c60ab, 0x4b95d5, 0x9fcdee, 0xdcedf9],
  sunColor: 0xfff0d2,
  sunX: 0.85,
  sunY: 0.43,
  sunGlow: 0.85,
  rays: 0.34,
  stars: 0,
  farMountains: 0xd3e4f6,
  nearMountains: 0xf4f8ff,
  farClouds: 0xffffff,
  nearClouds: 0xffffff,
  clouds: 0xffffff,
  floor: 0xc9def2,
  aircraft: 0xffffff,
};

/** The landing page sinks into this one while the visitor scrolls down. */
const DUSK: Mood = {
  sky: [0x040b1b, 0x081a38, 0x12305c, 0x2a5388, 0xc98253],
  sunColor: 0xffa75c,
  sunX: 0.8,
  sunY: 0.62,
  sunGlow: 0.5,
  rays: 0.1,
  stars: 0.6,
  farMountains: 0x37577f,
  nearMountains: 0x2b4569,
  farClouds: 0x456893,
  nearClouds: 0x1f3a60,
  clouds: 0x466892,
  floor: 0x14294a,
  aircraft: 0xb9cbe6,
};

const MENU: Record<Exclude<BackdropView, 'landing'>, Mood> = {
  // A quick battle looks the same in the menu and in the game.
  flight: { ...DAY, sunX: 0.8, sunY: 0.34 },
  // First light over the mountains.
  campaign: {
    ...DAY,
    sky: [0x0b2c5e, 0x265f9f, 0x689fce, 0xefc394, 0xfbe3c6],
    sunColor: 0xffd49a,
    sunX: 0.7,
    sunY: 0.57,
    sunGlow: 0.95,
    rays: 0.32,
    farMountains: 0xd8d3dc,
    nearMountains: 0xe6dcda,
    farClouds: 0xffeedb,
    nearClouds: 0xf6e6da,
    clouds: 0xffeedd,
    floor: 0xdcc9bf,
    aircraft: 0xfff6ec,
  },
  // The sun is going down and the fight is not over.
  endless: {
    ...DAY,
    sky: [0x07152f, 0x173664, 0x46648f, 0xdc8a4f, 0xf3b57c],
    sunColor: 0xff9a4d,
    sunX: 0.62,
    sunY: 0.64,
    sunGlow: 1,
    rays: 0.26,
    stars: 0.25,
    farMountains: 0x8a7c92,
    nearMountains: 0x6d6a86,
    farClouds: 0xe2ad8e,
    nearClouds: 0xa98f9c,
    clouds: 0xd9ab95,
    floor: 0x7d7088,
    aircraft: 0xffe3cc,
  },
  // Clear air and flat light, so the aircraft is easy to inspect.
  hangar: {
    ...DAY,
    sky: [0x062b65, 0x135aa9, 0x3c93db, 0x9bd0f2, 0xe2f2fc],
    sunX: 0.88,
    sunY: 0.16,
    rays: 0.2,
  },
  // High and cold, with a wingman.
  multiplayer: {
    ...DUSK,
    sky: [0x030916, 0x061632, 0x0f2d5c, 0x27589a, 0x78abd9],
    sunColor: 0xbfdcff,
    sunX: 0.86,
    sunY: 0.2,
    sunGlow: 0.45,
    rays: 0.14,
    stars: 1,
    farMountains: 0x5a80b0,
    nearMountains: 0x45689a,
    farClouds: 0x7fa5d2,
    nearClouds: 0x5179ad,
    clouds: 0x7ea3d0,
    floor: 0x3c6194,
    aircraft: 0xcfdef4,
  },
  settings: {
    ...DAY,
    sky: [0x0a2850, 0x1c4a80, 0x477bb0, 0x8ab1d4, 0xc5dbed],
    sunGlow: 0.5,
    rays: 0.12,
    farClouds: 0xe6eef8,
    nearClouds: 0xd9e5f3,
    clouds: 0xe6eef8,
    floor: 0xb4cae1,
    aircraft: 0xeaf1fa,
  },
};

export function mixColor(a: number, b: number, t: number): number {
  const channel = (shift: number): number => {
    const from = (a >> shift) & 0xff;
    const to = (b >> shift) & 0xff;
    return Math.round(from + (to - from) * t) << shift;
  };
  return channel(16) | channel(8) | channel(0);
}

export function mixMood(a: Mood, b: Mood, t: number): Mood {
  const color = (from: number, to: number): number => mixColor(from, to, t);
  const amount = (from: number, to: number): number => from + (to - from) * t;
  return {
    sky: [
      color(a.sky[0], b.sky[0]),
      color(a.sky[1], b.sky[1]),
      color(a.sky[2], b.sky[2]),
      color(a.sky[3], b.sky[3]),
      color(a.sky[4], b.sky[4]),
    ],
    sunColor: color(a.sunColor, b.sunColor),
    sunX: amount(a.sunX, b.sunX),
    sunY: amount(a.sunY, b.sunY),
    sunGlow: amount(a.sunGlow, b.sunGlow),
    rays: amount(a.rays, b.rays),
    stars: amount(a.stars, b.stars),
    farMountains: color(a.farMountains, b.farMountains),
    nearMountains: color(a.nearMountains, b.nearMountains),
    farClouds: color(a.farClouds, b.farClouds),
    nearClouds: color(a.nearClouds, b.nearClouds),
    clouds: color(a.clouds, b.clouds),
    floor: color(a.floor, b.floor),
    aircraft: color(a.aircraft, b.aircraft),
  };
}

/** The sky a view should have. `scroll` only matters on the landing page. */
export function moodFor(view: BackdropView, scroll: number): Mood {
  if (view !== 'landing') return MENU[view];
  const t = Math.min(1, scroll / 0.45);
  return mixMood(DAY, DUSK, t * t * (3 - 2 * t));
}

/** Seconds from clear day to warm light and back. */
const LIGHT_CYCLE = 220;

/** The light during a flight. It changes so slowly that no change is ever visible. */
export function flightMood(seconds: number): Mood {
  const warmth = 0.5 - 0.5 * Math.cos((seconds / LIGHT_CYCLE) * Math.PI * 2);
  return mixMood(MENU.flight, MENU.campaign, warmth * 0.9);
}
