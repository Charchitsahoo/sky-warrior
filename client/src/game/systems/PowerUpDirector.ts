import type { PowerUpKind, WeaponLevel } from '../config/powerups';
import { POWER_UP_KINDS, POWER_UPS, TOP_LEVEL } from '../config/powerups';

/** What the choice of the next power-up depends on. */
interface Needs {
  /** Hull from 0 to 1. */
  hull: number;
  level: WeaponLevel;
}

/** Decides when a power-up falls, which one, and where. */
export class PowerUpDirector {
  private readonly random: () => number;
  private wait: number = POWER_UPS.firstDelay;
  private last: PowerUpKind | null = null;
  private sinceUpgrade: number = POWER_UPS.upgradeEvery;

  constructor(random: () => number = Math.random) {
    this.random = random;
  }

  /** `x` is a share of the screen's width. Returns null when nothing appears now. */
  update(seconds: number, needs: Readonly<Needs>): { kind: PowerUpKind; x: number } | null {
    this.wait -= seconds;
    if (this.wait > 0) return null;
    this.wait = POWER_UPS.delay + this.random() * POWER_UPS.delayRange;
    const kind = this.choose(needs);
    this.last = kind;
    this.sinceUpgrade = kind === 'weapon' ? 1 : this.sinceUpgrade + 1;
    const { from, to } = POWER_UPS.area;
    return { kind, x: from + this.random() * (to - from) };
  }

  private choose({ hull, level }: Readonly<Needs>): PowerUpKind {
    const canUpgrade = level < TOP_LEVEL;
    if (canUpgrade && this.sinceUpgrade >= POWER_UPS.upgradeEvery) return 'weapon';
    const weight = (kind: PowerUpKind): number => {
      // The same one twice in a row would feel like a mistake.
      if (kind === this.last) return 0;
      if (kind === 'weapon' && !canUpgrade) return 0;
      if (kind === 'health') return hull === 1 ? 0 : POWER_UPS.weights.health * (hull < 0.4 ? 2.5 : 1);
      return POWER_UPS.weights[kind];
    };
    let rest = this.random() * POWER_UP_KINDS.reduce((sum, kind) => sum + weight(kind), 0);
    return POWER_UP_KINDS.find((kind) => (rest -= weight(kind)) < 0) ?? 'score';
  }
}
