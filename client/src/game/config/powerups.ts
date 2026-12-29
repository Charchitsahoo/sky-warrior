/** Balance values for power-ups, weapon levels and abilities. Times are seconds. */

export const POWER_UP_KINDS = ['health', 'shield', 'rapid', 'double', 'weapon', 'score'] as const;
export type PowerUpKind = (typeof POWER_UP_KINDS)[number];

/** Used by the glow in the sky and by the instruments. */
export const POWER_UP_COLORS: Readonly<Record<PowerUpKind, number>> = {
  health: 0x35e486,
  shield: 0x57b0ff,
  rapid: 0xff9b45,
  double: 0xff5a6c,
  weapon: 0xb07bff,
  score: 0xffc941,
};

/** Effects that last for a while. */
export const BUFF_KINDS = ['shield', 'rapid', 'double'] as const;
export type BuffKind = (typeof BUFF_KINDS)[number];

export const POWER_UPS = {
  /** Power-ups that can fall at the same time, with the rewards of a boss. */
  pool: 4,
  firstDelay: 6,
  /** Time between two power-ups: the shortest, and how much longer it may be. */
  delay: 12,
  delayRange: 7,
  fallSpeed: 88,
  /** They swing from side to side on their way down. */
  sway: 34,
  /** Larger than the picture, so catching one feels easy. */
  hitbox: { width: 74, height: 74 },
  /** Part of the screen's width in which they appear, always within reach. */
  area: { from: 0.18, to: 0.7 },

  repair: 30,
  bonus: 500,
  /** Points for a repair or an upgrade that is not needed any more. */
  consolation: 150,
  duration: { shield: 6, rapid: 8, double: 8 } satisfies Record<BuffKind, number>,
  /** Rapid fire multiplies the rate of fire, double damage the damage. */
  rapid: 1.7,
  double: 2,
  /** How often each kind appears, compared with the others. */
  weights: { health: 27, shield: 14, rapid: 18, double: 18, weapon: 20, score: 14 } satisfies Record<
    PowerUpKind,
    number
  >,
  /** At the latest, every how many-th power-up is a weapon upgrade. */
  upgradeEvery: 4,
} as const;

/** Barrels on the aircraft, as in `Attacker.guns`: near wing, far wing, nose. */
export type Barrel = 0 | 1 | 2;

interface Shot {
  barrel: Barrel;
  /** Degrees. Negative is up. */
  angle: number;
  damage: number;
}

export interface Weapon {
  name: string;
  /** Time between two volleys, or between two pulses of a beam. */
  interval: number;
  /** Heat that one second of firing adds. The gun stops at 1. */
  heating: number;
  /** Fired one after the other, then again from the start. */
  volleys: readonly (readonly Shot[])[];
  /** Hits everything in a line at once. `damage` is per pulse. */
  beam?: { damage: number; height: number };
}

export type WeaponLevel = 1 | 2 | 3 | 4;
export const TOP_LEVEL: WeaponLevel = 4;

export const WEAPONS: Readonly<Record<WeaponLevel, Weapon>> = {
  1: {
    name: 'Cannon',
    interval: 0.085,
    heating: 0.165,
    volleys: [[{ barrel: 0, angle: 0, damage: 1 }], [{ barrel: 1, angle: 0, damage: 1 }]],
  },
  2: {
    name: 'Twin cannon',
    interval: 0.1,
    heating: 0.17,
    volleys: [[{ barrel: 0, angle: 0, damage: 1 }, { barrel: 1, angle: 0, damage: 1 }]],
  },
  3: {
    name: 'Triple spread',
    interval: 0.11,
    heating: 0.18,
    volleys: [
      [
        { barrel: 1, angle: -4.5, damage: 1 },
        { barrel: 2, angle: 0, damage: 2 },
        { barrel: 0, angle: 4.5, damage: 1 },
      ],
    ],
  },
  4: {
    name: 'Laser',
    interval: 0.05,
    heating: 0.24,
    volleys: [[]],
    beam: { damage: 2, height: 18 },
  },
};

export const ABILITY_KINDS = ['strike', 'emp', 'shield'] as const;
export type AbilityKind = (typeof ABILITY_KINDS)[number];

export interface AbilityStats {
  name: string;
  /** Uses at the start of a flight, and the most that can be stored. */
  stock: number;
  most: number;
  /** Waiting time before it can be used again. */
  interval: number;
}

export const ABILITIES: Readonly<Record<AbilityKind, AbilityStats>> = {
  strike: { name: 'Missile strike', stock: 2, most: 3, interval: 14 },
  emp: { name: 'EMP blast', stock: 2, most: 3, interval: 16 },
  shield: { name: 'Shield', stock: 2, most: 3, interval: 20 },
};

/** After every so many waves, each ability gets one use back, and some missiles return. */
export const RESUPPLY = { waves: 3, missiles: 3 } as const;

export const STRIKE = {
  missiles: 6,
  /** Time between two launches of the same strike. */
  interval: 0.09,
  topSpeed: 1050,
  /** How sharply they turn towards their targets, in radians per second. */
  turning: 5,
  damage: 12,
  blastRadius: 90,
  blastDamage: 4,
} as const;

export const EMP = {
  radius: 380,
  /** Time until the shock wave has reached its full size. */
  growth: 0.38,
  damage: 4,
  /** How long an enemy that survives is out of control. */
  disable: 2.8,
} as const;

export const SHIELD = {
  /** Protection from the ability. The power-up lasts a little longer. */
  duration: 4.5,
  hitbox: { width: 216, height: 92 },
  /** What it does to everything it touches, and how often. */
  damage: 5,
  interval: 0.35,
  /** Safety after it ends, so nobody is hurt in the same moment. */
  afterglow: 0.6,
} as const;
