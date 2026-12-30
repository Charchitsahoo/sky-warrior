import type { BossKind } from '../config/bosses';

export type WeatherKind = 'clear' | 'cloudy' | 'rain' | 'storm' | 'electric';

interface Front {
  /** From 0 to 1. */
  overcast: number;
  rain: number;
  /** Speed of the clouds, where 1 is a calm day. */
  wind: number;
  lightning: boolean;
}

const FRONTS: Readonly<Record<WeatherKind, Front>> = {
  clear: { overcast: 0, rain: 0, wind: 1, lightning: false },
  cloudy: { overcast: 0.5, rain: 0, wind: 1.12, lightning: false },
  rain: { overcast: 0.78, rain: 0.65, wind: 1.3, lightning: false },
  storm: { overcast: 1, rain: 1, wind: 1.5, lightning: true },
  // The sky around Obsidian: dry, but charged.
  electric: { overcast: 0.25, rain: 0, wind: 1.4, lightning: true },
};

/** Weather never jumps: a storm grows out of rain, and rain out of clouds. */
const NEXT: Readonly<Record<WeatherKind, readonly WeatherKind[]>> = {
  clear: ['cloudy'],
  cloudy: ['rain', 'rain', 'clear'],
  rain: ['storm', 'storm', 'cloudy'],
  storm: ['rain'],
  electric: ['cloudy'],
};

/** Shortest and longest time in seconds. */
const LASTS: Readonly<Record<WeatherKind, readonly [number, number]>> = {
  clear: [32, 46],
  cloudy: [12, 20],
  rain: [18, 28],
  storm: [26, 38],
  electric: [8, 8],
};

const BOSS_WEATHER: Readonly<Record<BossKind, WeatherKind>> = { ironclad: 'storm', obsidian: 'electric' };

/** Seconds between two strikes. Far apart on purpose: fast flashes can cause seizures. */
const STRIKE_EVERY = [3.6, 9] as const;
const STRIKE_LIFE = 0.55;

export interface Strike {
  /** Counts all strikes, so that each thunder is heard once. */
  number: number;
  /** Where on the screen, from 0 to 1. */
  x: number;
  /** Chooses one of the pictures, from 0 to 1. */
  shape: number;
  /** From 0 (far away) to 1 (close). */
  strength: number;
  age: number;
}

/** Clouds, rain, wind and lightning. It draws nothing, so it can be tested. */
export class Weather {
  kind: WeatherKind = 'clear';
  overcast = 0;
  rain = 0;
  wind = 1;
  readonly strike: Strike = { number: 0, x: 0, shape: 0, strength: 0, age: STRIKE_LIFE };
  private readonly random: () => number;
  private left: number;
  private strikeIn: number = STRIKE_EVERY[0];
  private boss: BossKind | null = null;

  constructor(random: () => number = Math.random) {
    this.random = random;
    this.left = this.between(LASTS.clear);
  }

  /** Brightness of the lightning from 0 to 1. It flickers twice and then fades. */
  get flash(): number {
    const { age, strength } = this.strike;
    if (age >= STRIKE_LIFE) return 0;
    const first = Math.exp(-((age / 0.05) ** 2));
    const second = Math.exp(-(((age - 0.16) / 0.07) ** 2)) * 0.8;
    const glow = Math.max(0, 1 - age / STRIKE_LIFE) * 0.25;
    return Math.min(1, first + second + glow) * (0.5 + 0.5 * strength);
  }

  update(seconds: number, boss: BossKind | null): void {
    this.follow(boss, seconds);
    const front = FRONTS[this.kind];
    const settle = 1 - Math.exp(-seconds * 0.55);
    this.overcast += (front.overcast - this.overcast) * settle;
    this.rain += (front.rain - this.rain) * settle;
    this.wind += (front.wind - this.wind) * settle;

    const { strike } = this;
    strike.age = Math.min(STRIKE_LIFE, strike.age + seconds);
    // The first strike waits until the clouds have arrived.
    if (!front.lightning || (this.kind === 'storm' && this.overcast < 0.7)) return;
    this.strikeIn -= seconds;
    if (this.strikeIn > 0) return;
    this.strikeIn = this.between(STRIKE_EVERY);
    strike.number += 1;
    strike.x = 0.08 + this.random() * 0.84;
    strike.shape = this.random();
    strike.strength = 0.35 + this.random() * 0.65;
    strike.age = 0;
  }

  /** A boss brings its own weather. Without one, the weather changes by itself. */
  private follow(boss: BossKind | null, seconds: number): void {
    if (boss) {
      if (this.boss !== boss) this.change(BOSS_WEATHER[boss]);
      this.boss = boss;
      return;
    }
    if (this.boss) {
      this.boss = null;
      this.left = 5;
    }
    this.left -= seconds;
    if (this.left > 0) return;
    const options = NEXT[this.kind];
    this.change(options[Math.floor(this.random() * options.length)] ?? 'clear');
  }

  private change(kind: WeatherKind): void {
    this.kind = kind;
    this.left = this.between(LASTS[kind]);
  }

  private between([from, to]: readonly [number, number]): number {
    return from + this.random() * (to - from);
  }
}
