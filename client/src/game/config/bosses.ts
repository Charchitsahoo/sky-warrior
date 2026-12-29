import type { FoeStats } from './enemies';

/** Balance values for the bosses. Distances are world units, times are seconds. */

export const BOSS_KINDS = ['ironclad', 'obsidian'] as const;
export type BossKind = (typeof BOSS_KINDS)[number];

/** What each attack does is in `systems/bossAttacks.ts`. */
export type AttackName =
  | 'broadside' | 'barrage' | 'hose' | 'rockets' | 'drones'
  | 'needles' | 'spiral' | 'rings' | 'lance' | 'dash' | 'curtain';

export interface BossPhase {
  /** It begins when the health falls below this share. */
  below: number;
  /** Used one after the other, then again from the start, so they can be learned. */
  attacks: readonly AttackName[];
  /** Pause between two attacks. */
  rest: number;
  /** Multiplies the speed of all attacks. */
  pace: number;
}

export interface BossStats extends FoeStats {
  name: string;
  title: string;
  /** From the middle of the picture to the middle of the part that can be hit. */
  offset: { x: number; y: number };
  /** Where shots begin, seen from the middle of the picture. */
  guns: Readonly<Record<string, { x: number; y: number }>>;
  /** Places it moves to, as shares of the screen's width and of the lanes. */
  stations: readonly { x: number; y: number }[];
  phases: readonly BossPhase[];
}

export const BOSSES: Readonly<Record<BossKind, BossStats>> = {
  ironclad: {
    name: 'Ironclad', title: 'Flying fortress',
    health: 520, speed: 230, width: 560,
    hitbox: { width: 450, height: 124 }, offset: { x: -20, y: 20 },
    score: 5000, ram: 40,
    guns: {
      nose: { x: -262, y: 33 }, top: { x: -196, y: -23 }, bridge: { x: -94, y: -41 },
      chin: { x: -220, y: 79 }, tail: { x: 59, y: 64 }, rockets: { x: -128, y: 39 },
      bay: { x: -7, y: 84 },
    },
    stations: [{ x: 0.83, y: 0.22 }, { x: 0.8, y: 0.62 }, { x: 0.83, y: 0.42 }],
    phases: [
      { below: 1, attacks: ['broadside', 'barrage'], rest: 1.1, pace: 1 },
      { below: 0.66, attacks: ['rockets', 'hose', 'broadside', 'barrage'], rest: 0.95, pace: 1.1 },
      { below: 0.33, attacks: ['drones', 'barrage', 'hose', 'rockets', 'broadside'], rest: 0.75, pace: 1.25 },
    ],
  },
  obsidian: {
    name: 'Obsidian', title: 'Prototype hunter',
    health: 780, speed: 620, width: 430,
    hitbox: { width: 330, height: 74 }, offset: { x: -10, y: -8 },
    score: 10_000, ram: 40,
    guns: {
      nose: { x: -207, y: 0 }, core: { x: -36, y: -22 },
      far: { x: -109, y: -97 }, near: { x: -92, y: 84 },
    },
    stations: [
      { x: 0.8, y: 0.3 }, { x: 0.7, y: 0.68 }, { x: 0.84, y: 0.5 }, { x: 0.72, y: 0.18 }, { x: 0.79, y: 0.78 },
    ],
    phases: [
      { below: 1, attacks: ['needles', 'spiral', 'rings'], rest: 0.8, pace: 1 },
      { below: 0.68, attacks: ['lance', 'needles', 'dash', 'rings', 'spiral'], rest: 0.65, pace: 1.1 },
      { below: 0.36, attacks: ['curtain', 'dash', 'lance', 'spiral', 'needles', 'dash'], rest: 0.5, pace: 1.25 },
    ],
  },
};

export const BOSS_BATTLE = {
  /** Every so many waves is a boss battle. The bosses take turns. */
  every: 5,
  /** Announcement before it appears. */
  warning: 3.4,
  /** Quiet time after the victory, for the explosion and the rewards. */
  rest: 5,
  /** After it lost a part of its armour, it needs a moment to recover. */
  stagger: 1.5,
  /** Each time the same boss returns, it has more health and attacks faster. */
  healthPerReturn: 0.7,
  pacePerReturn: 0.16,
  topPace: 1.7,
  /** An EMP blast only stops it for this share of the usual time. */
  emp: 0.4,
} as const;

/** The beam of the second boss. A thin line shows where it will burn. */
export const LANCE = { warning: 1, lock: 0.42, burn: 0.55, height: 42, damage: 18 } as const;

/** It aims, flies through the whole screen, and comes back from the right. */
export const DASH = { warning: 1.05, lock: 0.45, speed: 1750 } as const;
