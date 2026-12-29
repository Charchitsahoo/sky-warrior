/** Balance values for combat. Distances are world units, times are seconds. */

/** Shared by all weapon levels. What makes them different is in `powerups.ts`. */
export const GUN = {
  /** Bullets that can exist at the same time. More are never created. */
  pool: 72,
  speed: 1550,
  /** Heat runs from 0 to 1. The gun stops at 1 and works again at `resumeHeat`. */
  cooling: 0.6,
  resumeHeat: 0.3,
} as const;

export const MISSILE = {
  stock: 8,
  /** Enough for a missile strike and the ordinary missiles at the same time. */
  pool: 10,
  interval: 0.9,
  /** First it falls clear of the wing, then the engine starts. */
  dropTime: 0.16,
  dropSpeed: 150,
  startSpeed: 330,
  topSpeed: 1250,
  acceleration: 2300,
  /** How far it may drift up or down towards a target ahead, in units per second. */
  guidance: 190,
  damage: 14,
  /** Everything within this distance of the explosion is damaged as well. */
  blastRadius: 135,
  blastDamage: 6,
} as const;

export const PLAYER = {
  health: 100,
  /** Time without further damage after a hit. */
  safeTime: 1,
  /** About 60 percent of the picture, so near misses feel generous. */
  hitbox: { width: 142, height: 30 },
  /** Shells must come closer than that, so weaving through them is possible. */
  core: { width: 92, height: 18 },
  /** Shorter than `safeTime`, so one small hit is no protection from the next attack. */
  safeTimeShell: 0.6,
  /** Damage to an enemy that the player flies into. */
  ram: 10,
  /** Health below this share makes the aircraft smoke. */
  critical: 0.35,
  /** Pause between the explosion and the result screen. */
  resultDelay: 1.7,
} as const;

export const WAVES = {
  /**
   * Formations stay between these heights (as shares of the screen), so they are not
   * hidden behind the instruments. Hunting enemies follow the player anywhere.
   */
  lanes: { top: 0.13, bottom: 0.79 },
  /** Quiet time before the first wave, and between waves. */
  firstDelay: 2.6,
  delay: 2.4,
  shortestDelay: 1.1,
  /** Threat points that a wave may spend. */
  budget: 3,
  budgetPerWave: 1.7,
  /** Enemies get faster with every wave, up to a limit. */
  speedPerWave: 0.045,
  topSpeedFactor: 1.65,
  /** Later enemies are tougher, to keep up with better weapons: from this wave on. */
  toughFrom: 4,
  toughnessPerWave: 0.07,
  topToughness: 4,
  /** Enemies shoot more often and their shells get faster, up to a limit. */
  firePerWave: 0.05,
  topFire: 1.9,
  shellSpeedPerWave: 0.012,
  topShellSpeed: 1.25,
  /** The next wave does not wait longer than this for stragglers. A boss does. */
  patience: 9,
  maxEnemies: 16,
} as const;
