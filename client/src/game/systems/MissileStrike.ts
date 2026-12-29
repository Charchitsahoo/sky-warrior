import { MISSILE } from '../config/combat';
import { STRIKE } from '../config/powerups';
import type { Foe } from '../entities/Foe';
import type { Missile, Point } from './projectiles';
import { launch } from './projectiles';

/** Directions of the missiles after launch, so the salvo opens like a fan. Degrees. */
const FAN = [-52, 48, -30, 28, -12, 10];
const START_SPEED = 430;

/** The missile strike: launches a salvo and leads every missile to an enemy of its own. */
export class MissileStrike {
  private remaining = 0;
  private wait = 0;

  start(): void {
    this.remaining = STRIKE.missiles;
    this.wait = 0;
  }

  /** Calls `launched` for each missile that leaves its rail in this frame. */
  update(
    seconds: number,
    rails: readonly Point[],
    missiles: readonly Missile[],
    launched: (missile: Missile) => void,
  ): void {
    if (this.remaining === 0) return;
    this.wait -= seconds;
    while (this.wait <= 0 && this.remaining > 0) {
      const number = STRIKE.missiles - this.remaining;
      const rail = rails[number % rails.length];
      const missile = missiles.find(({ active }) => !active);
      if (!rail || !missile) return;
      const angle = ((FAN[number % FAN.length] ?? 0) * Math.PI) / 180;
      launch(missile, rail, Math.cos(angle) * START_SPEED, Math.sin(angle) * START_SPEED);
      missile.strike = true;
      missile.target = null;
      this.remaining -= 1;
      this.wait += STRIKE.interval;
      launched(missile);
    }
  }
}

/** Moves a missile on: it falls clear of the wing, ignites, and then flies on its own. */
export function guide(
  missile: Missile,
  enemies: readonly Foe[],
  missiles: readonly Missile[],
  width: number,
  seconds: number,
  ignited: () => void,
): void {
  if (missile.strike) return steer(missile, enemies, missiles, width, seconds);
  if (missile.age >= MISSILE.dropTime) {
    missile.vx = Math.min(MISSILE.topSpeed, missile.vx + MISSILE.acceleration * seconds);
    missile.vy += (driftOf(missile, enemies) - missile.vy) * (1 - Math.exp(-7 * seconds));
  } else if (missile.age + seconds >= MISSILE.dropTime) {
    missile.vx = MISSILE.startSpeed;
    ignited();
  }
}

/** An ordinary missile flies forward and only drifts towards what is already ahead of it. */
function driftOf(missile: Readonly<Missile>, enemies: readonly Foe[]): number {
  let nearest = Infinity;
  let climb = 0;
  for (const { box } of enemies) {
    const ahead = box.x - missile.x;
    // Large targets do not need to be hit in the middle.
    const away = box.y - missile.y;
    const side = Math.sign(away) * Math.max(0, Math.abs(away) - box.height * 0.3);
    if (ahead <= 0 || Math.abs(side) > 150 || ahead >= nearest) continue;
    nearest = ahead;
    climb = Math.min(Math.max(side * 6, -MISSILE.guidance), MISSILE.guidance);
  }
  return climb;
}

/** Turns a missile towards its target. It finds a new one when that is gone. */
function steer(
  missile: Missile,
  enemies: readonly Foe[],
  missiles: readonly Missile[],
  width: number,
  seconds: number,
): void {
  const { target } = missile;
  if (!target || target.destroyed || !enemies.includes(target)) {
    missile.target = null;
    missile.target = chooseTarget(missile, enemies, missiles, width);
  }
  const speed = Math.min(
    STRIKE.topSpeed,
    Math.hypot(missile.vx, missile.vy) + MISSILE.acceleration * 0.6 * seconds,
  );
  const heading = Math.atan2(missile.vy, missile.vx);
  const wanted = missile.target
    ? Math.atan2(missile.target.box.y - missile.y, missile.target.box.x - missile.x)
    : 0;
  const difference = Math.atan2(Math.sin(wanted - heading), Math.cos(wanted - heading));
  // Turns harder with time, so it can never circle around an enemy for ever.
  const most = STRIKE.turning * (0.5 + 3 * missile.age) * seconds;
  const angle = heading + Math.min(Math.max(difference, -most), most);
  missile.vx = Math.cos(angle) * speed;
  missile.vy = Math.sin(angle) * speed;
}

/** The nearest enemy that the other missiles will not destroy already. */
function chooseTarget(
  missile: Readonly<Missile>,
  enemies: readonly Foe[],
  missiles: readonly Missile[],
  width: number,
): Foe | null {
  let best: Foe | null = null;
  let lowest = Infinity;
  for (const enemy of enemies) {
    if (enemy.destroyed || enemy.x > width + 100) continue;
    const aimed = missiles.filter(({ active, target }) => active && target === enemy).length;
    const covered = aimed * STRIKE.damage >= enemy.strength;
    const distance = Math.hypot(enemy.x - missile.x, enemy.y - missile.y) + (covered ? 5000 : 0);
    if (distance >= lowest) continue;
    lowest = distance;
    best = enemy;
  }
  return best;
}
