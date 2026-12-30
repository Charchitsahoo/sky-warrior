import type { Mood } from './moods';
import { mixColor, mixMood, moodFor } from './moods';

const DAY = moodFor('flight', 0);
const GOLDEN = moodFor('campaign', 0);
const SUNSET: Mood = { ...moodFor('endless', 0), sunX: 0.72, sunY: 0.66, stars: 0.12 };

/** The sun has set. Its light is out, so the moon can take its place unseen. */
const AFTERGLOW: Mood = {
  ...SUNSET,
  sky: [0x050d22, 0x0e2349, 0x274674, 0x8a6284, 0xd98a62],
  sunX: 0.74,
  sunY: 0.95,
  sunGlow: 0,
  rays: 0,
  stars: 0.5,
  farMountains: 0x56608a,
  nearMountains: 0x434f76,
  farClouds: 0x9a7f98,
  nearClouds: 0x5f6489,
  clouds: 0x8d7c9c,
  floor: 0x474f77,
  aircraft: 0xdccfd8,
};

const NIGHT: Mood = {
  sky: [0x030817, 0x07142f, 0x102a54, 0x23487f, 0x4a76ab],
  sunColor: 0xbcd4ff,
  sunX: 0.78,
  sunY: 0.22,
  sunGlow: 0.5,
  rays: 0.05,
  stars: 1,
  moon: 1,
  farMountains: 0x4a6a99,
  nearMountains: 0x3a567f,
  farClouds: 0x6384b3,
  nearClouds: 0x44648f,
  clouds: 0x6a8aba,
  floor: 0x35527d,
  aircraft: 0xc4d4ee,
};

/** The same evening sky. Only the light that nobody sees now is in another place. */
const MOONRISE: Mood = { ...AFTERGLOW, sunColor: NIGHT.sunColor, sunX: NIGHT.sunX, sunY: 0.34 };
const MOONSET: Mood = { ...NIGHT, sunX: 0.66, sunY: 0.12, sunGlow: 0, rays: 0, moon: 0, stars: 0.6 };
const FIRST_LIGHT: Mood = { ...GOLDEN, sunY: 0.72, sunGlow: 0, rays: 0, stars: 0.2 };

/** One day in the game. `at` is in seconds. */
const DAY_PLAN: readonly { at: number; mood: Mood }[] = [
  { at: 0, mood: DAY },
  { at: 28, mood: DAY },
  { at: 62, mood: GOLDEN },
  { at: 88, mood: SUNSET },
  { at: 108, mood: AFTERGLOW },
  { at: 110, mood: MOONRISE },
  { at: 126, mood: NIGHT },
  { at: 164, mood: NIGHT },
  { at: 178, mood: MOONSET },
  { at: 192, mood: FIRST_LIGHT },
  { at: 208, mood: GOLDEN },
  { at: 236, mood: DAY },
];
export const DAY_LENGTH = 236;

/** The light at a moment of the flight. It never jumps, and after one day it starts again. */
export function dayMood(seconds: number): Mood {
  const time = seconds % DAY_LENGTH;
  const next = DAY_PLAN.findIndex(({ at }) => at > time);
  const to = DAY_PLAN[next];
  const from = DAY_PLAN[next - 1];
  if (!from || !to) return DAY;
  const t = (time - from.at) / (to.at - from.at);
  return mixMood(from.mood, to.mood, t * t * (3 - 2 * t));
}

/** Takes a part of the colour and of the light away. */
function dim(color: number, shade: number, amount: number): number {
  const [r, g, b] = [(color >> 16) & 0xff, (color >> 8) & 0xff, color & 0xff];
  const grey = r * 0.3 + g * 0.55 + b * 0.15;
  const channel = (value: number, shift: number): number =>
    Math.round((value + (grey - value) * 0.6) * (((shade >> shift) & 0xff) / 255)) << shift;
  return mixColor(color, channel(r, 16) | channel(g, 8) | channel(b, 0), amount);
}

/** The same sky with clouds in front of the sun. `amount` runs from 0 to 1. */
export function overcastMood(mood: Mood, amount: number): Mood {
  if (amount < 0.005) return mood;
  const sky = (color: number): number => dim(color, 0x8d9bb0, amount);
  const cloud = (color: number): number => dim(color, 0x8792a4, amount);
  return {
    ...mood,
    sky: [sky(mood.sky[0]), sky(mood.sky[1]), sky(mood.sky[2]), sky(mood.sky[3]), sky(mood.sky[4])],
    sunGlow: mood.sunGlow * (1 - 0.8 * amount),
    rays: mood.rays * (1 - 0.95 * amount),
    stars: mood.stars * (1 - 0.9 * amount),
    moon: mood.moon * (1 - 0.7 * amount),
    farMountains: cloud(mood.farMountains),
    nearMountains: cloud(mood.nearMountains),
    farClouds: cloud(mood.farClouds),
    nearClouds: cloud(mood.nearClouds),
    clouds: cloud(mood.clouds),
    floor: cloud(mood.floor),
    // Aircraft lose less light, because they have to stay visible.
    aircraft: dim(mood.aircraft, 0xc3cede, amount),
  };
}

/** Embers on the horizon behind the flying fortress. */
export const IRONCLAD_SKY: Mood = {
  ...SUNSET,
  sky: [0x0d1322, 0x232a3d, 0x4c4a5c, 0xa85f42, 0xe38b4c],
  sunColor: 0xff7a3a,
  sunGlow: 0.6,
  rays: 0.1,
  stars: 0,
  farMountains: 0x7c6a78,
  nearMountains: 0x5e5a70,
  farClouds: 0xc99a86,
  nearClouds: 0x8b8393,
  clouds: 0xb09aa0,
  floor: 0x6d6779,
  aircraft: 0xf2ded2,
};

/** A cold violet night that belongs to Obsidian. */
export const OBSIDIAN_SKY: Mood = {
  ...NIGHT,
  sky: [0x07051c, 0x140f3d, 0x2e2272, 0x6a3a9c, 0xb765b4],
  sunColor: 0xd9a8ff,
  sunGlow: 0.55,
  rays: 0.12,
  farMountains: 0x5f5a9c,
  nearMountains: 0x474680,
  farClouds: 0x8a78c0,
  nearClouds: 0x5c5596,
  clouds: 0x8576c0,
  floor: 0x474380,
  aircraft: 0xd6d2f4,
};
