import type { ShellStyle } from '../config/enemies';
import type { BossModel } from '../entities/BossModel';
import { EnemyModel } from '../entities/EnemyModel';
import type { Airspace } from '../entities/Foe';
import type { BossOrders } from './bossAttacks';
import type { EnemyFire } from './EnemyFire';
import { aimAt } from './EnemyFire';
import type { Point } from './projectiles';

/** Seconds in which a pattern that unfolds reaches its full height. */
const UNFOLD_TIME = 0.75;
/** Shells get this much faster each time the same boss returns. */
const FASTER_PER_RETURN = 0.07;

/** Turns what a boss wants to do into shells and flying bombs. */
export function ordersFor(
  boss: BossModel,
  fire: EnemyFire,
  target: Point,
  space: Airspace,
  report: {
    fired: (at: Point, style: ShellStyle) => void;
    launched: (drone: EnemyModel) => void;
  },
): BossOrders {
  const faster = 1 + FASTER_PER_RETURN * boss.tier;
  return {
    space,
    tier: boss.tier,
    aim: (gun) => (aimAt(boss.gun(gun), target) * 180) / Math.PI,
    shoot: (gun, degrees, speed, style) => {
      const at = boss.gun(gun);
      fire.shoot(at, (degrees * Math.PI) / 180, speed * faster, style);
      report.fired(at, style);
    },
    unfold: (gun, height, speed, style) => {
      const at = boss.gun(gun);
      fire.launch(at, -speed * faster, (height - at.y) / UNFOLD_TIME, style, UNFOLD_TIME);
      report.fired(at, style);
    },
    drone: (number) => {
      const { x, y } = boss.gun('bay');
      report.launched(
        new EnemyModel({ kind: 'kamikaze', pattern: 'hunt', x, y, goal: y, pace: 1, toughness: 1, phase: number }),
      );
    },
  };
}
