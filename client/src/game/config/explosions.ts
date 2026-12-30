import type { EnemyKind } from './enemies';

export type ExplosionKind = EnemyKind | 'rocket' | 'strike' | 'missile' | 'stagger' | 'player' | 'boss';

/** All layers of one explosion. Sizes are world units. */
export interface ExplosionPlan {
  /** Width of the main fireball. */
  size: number;
  /** Smaller fireballs around it, one after the other. */
  bursts: number;
  sparks: number;
  /** Glowing bits that float down slowly. */
  embers: number;
  /** Pieces of metal that fly off. */
  debris: number;
  /** Large pieces that burn and draw an arc of smoke. */
  wreckage: number;
  smoke: number;
  /** Width of the shockwave, or 0 for none. */
  wave: number;
  /** From 0 to 1. */
  shake: number;
}

/** The more dangerous the target, the larger the explosion. */
export const EXPLOSIONS: Readonly<Record<ExplosionKind, ExplosionPlan>> = {
  rocket: { size: 104, bursts: 0, sparks: 6, embers: 3, debris: 2, wreckage: 0, smoke: 1, wave: 0, shake: 0.12 },
  scout: { size: 140, bursts: 1, sparks: 12, embers: 6, debris: 5, wreckage: 1, smoke: 3, wave: 210, shake: 0.2 },
  strike: { size: 150, bursts: 0, sparks: 10, embers: 5, debris: 0, wreckage: 0, smoke: 2, wave: 240, shake: 0.32 },
  kamikaze: { size: 185, bursts: 2, sparks: 18, embers: 10, debris: 4, wreckage: 1, smoke: 4, wave: 300, shake: 0.34 },
  interceptor: { size: 180, bursts: 2, sparks: 16, embers: 10, debris: 7, wreckage: 1, smoke: 4, wave: 270, shake: 0.28 },
  missile: { size: 225, bursts: 2, sparks: 22, embers: 12, debris: 0, wreckage: 0, smoke: 7, wave: 390, shake: 0.55 },
  elite: { size: 250, bursts: 4, sparks: 24, embers: 18, debris: 9, wreckage: 2, smoke: 7, wave: 470, shake: 0.55 },
  bomber: { size: 300, bursts: 6, sparks: 26, embers: 22, debris: 12, wreckage: 3, smoke: 9, wave: 560, shake: 0.75 },
  stagger: { size: 230, bursts: 5, sparks: 26, embers: 16, debris: 8, wreckage: 2, smoke: 6, wave: 640, shake: 0.85 },
  player: { size: 270, bursts: 6, sparks: 28, embers: 22, debris: 10, wreckage: 3, smoke: 9, wave: 620, shake: 1 },
  boss: { size: 540, bursts: 14, sparks: 44, embers: 60, debris: 20, wreckage: 8, smoke: 18, wave: 1500, shake: 1 },
};
