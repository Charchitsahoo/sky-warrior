/** Balance values for enemies and their weapons. Distances are world units, times are seconds. */

export const ENEMY_KINDS = ['scout', 'interceptor', 'kamikaze', 'bomber', 'elite'] as const;
export type EnemyKind = (typeof ENEMY_KINDS)[number];

/**
 * What enemies shoot: `bolt` is small and fast, `orb` fills the sky in patterns, `heavy`
 * is slow and strong, and a `rocket` follows the player but can be shot down.
 */
export type ShellStyle = 'bolt' | 'orb' | 'heavy' | 'rocket';

export const SHELLS: Readonly<Record<ShellStyle, { damage: number; hitbox: { width: number; height: number } }>> = {
  bolt: { damage: 6, hitbox: { width: 14, height: 9 } },
  orb: { damage: 8, hitbox: { width: 13, height: 13 } },
  heavy: { damage: 12, hitbox: { width: 20, height: 20 } },
  rocket: { damage: 14, hitbox: { width: 40, height: 16 } },
};

export const ENEMY_FIRE = {
  /** Shells that can exist at the same time. More are never created. */
  pool: 220,
  /** Nobody shoots when the player is closer than this, or already behind. */
  closest: 270,
  /** Shells are at least this much faster than the aircraft that fires them. */
  lead: 170,
  rocket: { startSpeed: 260, topSpeed: 430, acceleration: 210, turning: 1.5, life: 5.5 },
  /** What the player's weapons need to hit to stop a rocket. */
  rocketTarget: { width: 56, height: 30 },
} as const;

/** One pull of the trigger. */
export interface Volley {
  style: ShellStyle;
  /** Shells that leave together, spread evenly over `spread` degrees. */
  shots: number;
  spread: number;
  /** At the player, or straight ahead. */
  aimed: boolean;
  speed: number;
  /** How often it repeats, and the time in between. */
  rounds: number;
  gap: number;
}

export interface Gunnery {
  /** Time on screen before the first volley, and between two volleys. */
  first: number;
  interval: number;
  /** The guns glow for this long before they fire. */
  warning: number;
  /** Used in turn. */
  volleys: readonly Volley[];
}

/** What enemies and bosses have in common. */
export interface FoeStats {
  health: number;
  speed: number;
  /** Size of the picture, and of the part that can be hit. */
  width: number;
  hitbox: { width: number; height: number };
  score: number;
  /** Damage to the player in a collision. */
  ram: number;
}

export interface EnemyStats extends FoeStats {
  /** What it costs the wave budget. */
  threat: number;
  /** The first wave it may appear in. */
  firstWave: number;
  /** Null for enemies that are the weapon themselves. */
  gunnery: Gunnery | null;
}

export const ENEMIES: Readonly<Record<EnemyKind, EnemyStats>> = {
  /** Basic: flies straight on and shoots straight ahead. */
  scout: {
    health: 3, speed: 265, width: 122, hitbox: { width: 98, height: 28 },
    score: 100, ram: 20, threat: 1, firstWave: 1,
    gunnery: {
      first: 0.7, interval: 2.4, warning: 0.35,
      volleys: [{ style: 'bolt', shots: 1, spread: 0, aimed: false, speed: 470, rounds: 1, gap: 0 }],
    },
  },
  /** Fast: changes direction all the time and fires short bursts at the player. */
  interceptor: {
    health: 7, speed: 390, width: 168, hitbox: { width: 134, height: 32 },
    score: 250, ram: 25, threat: 2.5, firstWave: 2,
    gunnery: {
      first: 0.45, interval: 1.5, warning: 0.35,
      volleys: [{ style: 'bolt', shots: 1, spread: 0, aimed: true, speed: 560, rounds: 2, gap: 0.13 }],
    },
  },
  /** Kamikaze: no guns. It lines up with the player and dives at them. */
  kamikaze: {
    health: 5, speed: 330, width: 112, hitbox: { width: 88, height: 36 },
    score: 150, ram: 35, threat: 1.75, firstWave: 3, gunnery: null,
  },
  /** Heavy: slow, with a lot of armour and large shells. */
  bomber: {
    health: 34, speed: 115, width: 268, hitbox: { width: 220, height: 62 },
    score: 600, ram: 45, threat: 5, firstWave: 4,
    gunnery: {
      first: 0.8, interval: 2.5, warning: 0.5,
      volleys: [
        { style: 'heavy', shots: 3, spread: 32, aimed: true, speed: 290, rounds: 1, gap: 0 },
        { style: 'heavy', shots: 4, spread: 66, aimed: false, speed: 270, rounds: 1, gap: 0 },
      ],
    },
  },
  /** Elite: stays in front of the player, dodges, and has two weapons. */
  elite: {
    health: 42, speed: 330, width: 186, hitbox: { width: 150, height: 36 },
    score: 1000, ram: 30, threat: 7, firstWave: 6,
    gunnery: {
      first: 0.5, interval: 1.7, warning: 0.4,
      volleys: [
        { style: 'bolt', shots: 1, spread: 0, aimed: true, speed: 600, rounds: 4, gap: 0.11 },
        { style: 'orb', shots: 5, spread: 56, aimed: true, speed: 340, rounds: 2, gap: 0.3 },
      ],
    },
  },
};
