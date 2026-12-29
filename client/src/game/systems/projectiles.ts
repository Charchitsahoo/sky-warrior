import type { EnemyModel } from '../entities/EnemyModel';
import type { View } from '../viewport';
import { pathHits } from './collision';

export interface Point {
  readonly x: number;
  readonly y: number;
}

export interface Projectile {
  active: boolean;
  x: number;
  y: number;
  lastX: number;
  lastY: number;
  /** Where it was fired. */
  startX: number;
  startY: number;
  vx: number;
  vy: number;
  age: number;
}

export interface Bullet extends Projectile {
  damage: number;
  /** Fired with double damage. */
  strong: boolean;
}

export interface Missile extends Projectile {
  /** Part of a missile strike: it turns towards its target from any side. */
  strike: boolean;
  target: EnemyModel | null;
}

export interface Hit extends Point {
  readonly enemy: EnemyModel;
}

/** Projectiles live a little beyond the edges of the screen. */
export const OUTSIDE = 60;

const blank = (): Projectile => ({
  active: false, x: 0, y: 0, lastX: 0, lastY: 0, startX: 0, startY: 0, vx: 0, vy: 0, age: 0,
});

export const createBullets = (count: number): Bullet[] =>
  Array.from({ length: count }, () => ({ ...blank(), damage: 1, strong: false }));

export const createMissiles = (count: number): Missile[] =>
  Array.from({ length: count }, () => ({ ...blank(), strike: false, target: null }));

export function launch(shot: Projectile, from: Point, vx: number, vy: number): void {
  shot.active = true;
  shot.x = shot.lastX = shot.startX = from.x;
  shot.y = shot.lastY = shot.startY = from.y;
  shot.vx = vx;
  shot.vy = vy;
  shot.age = 0;
}

export function move(shot: Projectile, view: View, seconds: number): void {
  shot.lastX = shot.x;
  shot.lastY = shot.y;
  shot.x += shot.vx * seconds;
  shot.y += shot.vy * seconds;
  shot.age += seconds;
  const left = shot.x > view.width + OUTSIDE || shot.x < -OUTSIDE;
  if (left || shot.y < -OUTSIDE * 3 || shot.y > view.height + OUTSIDE * 3) shot.active = false;
}

/** The first enemy on the path of a projectile, and where it is hit. */
export function firstHit(shot: Readonly<Projectile>, enemies: readonly EnemyModel[]): Hit | null {
  let found: EnemyModel | null = null;
  let first = Infinity;
  for (const enemy of enemies) {
    if (enemy.destroyed) continue;
    // Seen from the enemy, so its own movement in this frame counts as well.
    const at = pathHits(
      shot.lastX + enemy.x - enemy.lastX,
      shot.lastY + enemy.y - enemy.lastY,
      shot.x,
      shot.y,
      enemy.box,
    );
    if (at === null || at >= first) continue;
    first = at;
    found = enemy;
  }
  if (!found) return null;
  return {
    enemy: found,
    x: shot.lastX + (shot.x - shot.lastX) * first,
    y: shot.lastY + (shot.y - shot.lastY) * first,
  };
}
