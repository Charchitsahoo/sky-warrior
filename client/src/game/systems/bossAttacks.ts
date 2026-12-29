import type { AttackName } from '../config/bosses';
import type { ShellStyle } from '../config/enemies';
import type { Airspace } from '../entities/Foe';

/**
 * What a boss can do in a beat of an attack. Directions are degrees: 0 is straight ahead
 * (left), positive is down.
 */
export interface BossOrders {
  shoot(gun: string, degrees: number, speed: number, style: ShellStyle): void;
  /** A shell that moves up or down by `rise` and then flies straight on. */
  unfold(gun: string, rise: number, speed: number, style: ShellStyle): void;
  /** The direction from a gun to the player. */
  aim(gun: string): number;
  /** Launches a flying bomb from the bay. */
  drone(number: number): void;
  readonly space: Readonly<Airspace>;
  /** 0 in the first battle with this boss, 1 when it returns, and so on. */
  readonly tier: number;
}

/** An attack made of equal beats, like a drum pattern. */
export interface Salvo {
  /** The guns glow for this long before the first beat. */
  warning: number;
  beats: (tier: number) => number;
  /** Time between two beats. */
  every: number;
  /** What happens in beat number `n`, starting at 0. */
  beat: (n: number, orders: BossOrders) => void;
}

/** Shots at equal angles, with the middle one at `middle` degrees. */
function fan(count: number, spread: number, middle: number, shoot: (degrees: number) => void): void {
  for (let i = 0; i < count; i++) shoot(middle + (i / (count - 1) - 0.5) * spread);
}

/** Where the gap of each wall is, as a share of the screen. Always close enough to reach. */
const GAPS = [0.34, 0.56, 0.4, 0.68, 0.46, 0.26] as const;
const GAP = { size: 158, spacing: 45 } as const;

/** `lance` and `dash` move the boss as well, so `BossModel` has those. */
export const SALVOS: Readonly<Record<Exclude<AttackName, 'lance' | 'dash'>, Salvo>> = {
  /** The turrets fire at the player in turn. */
  broadside: {
    warning: 0.55, every: 0.46, beats: (tier) => 6 + tier,
    beat: (n, { shoot, aim, tier }) => {
      const gun = ['top', 'chin', 'bridge', 'tail'][n % 4] ?? 'top';
      fan(3 + Math.min(tier, 2), 22 + 8 * tier, aim(gun), (angle) => shoot(gun, angle, 430, 'bolt'));
    },
  },
  /** Wide fans. Every second one is aimed at the gaps of the one before. */
  barrage: {
    warning: 0.6, every: 0.85, beats: (tier) => 4 + tier,
    beat: (n, { shoot }) => {
      fan(9, 104, n % 2 ? 6.5 : 0, (angle) => shoot('nose', angle, 285, 'orb'));
    },
  },
  /** One gun sweeps over the sky, first down and then up again. */
  hose: {
    warning: 0.5, every: 0.12, beats: (tier) => 26 + 6 * tier,
    beat: (n, { shoot }) => {
      const angle = 42 * Math.cos((n / 13) * Math.PI);
      shoot('chin', -angle, 400, 'bolt');
      if (n % 3 === 0) shoot('bridge', angle * 0.8, 330, 'orb');
    },
  },
  rockets: {
    warning: 0.7, every: 0.55, beats: (tier) => 3 + tier,
    beat: (n, { shoot }) => shoot('rockets', n % 2 ? -48 : 48, 260, 'rocket'),
  },
  drones: {
    warning: 0.7, every: 0.7, beats: (tier) => 2 + Math.min(tier, 2),
    beat: (n, { drone }) => drone(n),
  },
  /** Quick bursts of three from the tips of the blades. */
  needles: {
    warning: 0.45, every: 0.11, beats: (tier) => 18 + 6 * tier,
    beat: (n, { shoot, aim }) => {
      if (n % 6 > 2) return;
      const gun = Math.floor(n / 6) % 2 ? 'near' : 'far';
      fan(2, 9, aim(gun), (angle) => shoot(gun, angle, 610, 'bolt'));
    },
  },
  /** Arms that turn around the reactor. */
  spiral: {
    warning: 0.6, every: 0.1, beats: () => 32,
    beat: (n, { shoot, tier }) => {
      const arms = 3 + Math.min(tier, 2);
      for (let arm = 0; arm < arms; arm++) {
        const angle = (((n * 9.5 + (arm * 360) / arms) % 360) + 360) % 360;
        // Shots to the right would leave the screen at once.
        if (angle < 105 || angle > 255) shoot('core', angle, 255, 'orb');
      }
    },
  },
  /** Rings that grow through each other. */
  rings: {
    warning: 0.6, every: 0.8, beats: (tier) => 4 + tier,
    beat: (n, { shoot }) => {
      const step = 12.5;
      for (let i = -8; i <= 8; i++) shoot('core', (i + (n % 2) / 2) * step, 235 + 25 * (n % 2), 'orb');
    },
  },
  /** Walls with one gap. The gap moves from wall to wall. */
  curtain: {
    warning: 0.8, every: 1.25, beats: (tier) => 4 + tier,
    beat: (n, { unfold, space }) => {
      const height = space.bottom - space.top;
      const gap = space.top + height * ((GAPS[n % GAPS.length] ?? 0.5) * 1.1 - 0.05);
      for (let y = space.top - 70; y < space.bottom + 140; y += GAP.spacing) {
        if (Math.abs(y - gap) > GAP.size / 2) unfold('core', y, 290, 'orb');
      }
    },
  },
};
