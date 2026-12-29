import { EMP } from '../config/powerups';
import type { EnemyModel } from '../entities/EnemyModel';
import type { Point } from './projectiles';
import { distanceTo } from './collision';

/** The shock wave of the EMP blast. It grows from the player and hits everyone once. */
export class EmpPulse {
  x = 0;
  y = 0;
  private age = Infinity;
  private readonly reached = new Set<EnemyModel>();

  get active(): boolean {
    return this.age < EMP.growth;
  }

  /** Fast at first, then slower, until it has its full size. */
  get radius(): number {
    const t = Math.min(1, this.age / EMP.growth);
    return EMP.radius * (1 - (1 - t) ** 2);
  }

  start({ x, y }: Point): void {
    this.x = x;
    this.y = y;
    this.age = 0;
    this.reached.clear();
  }

  /** Calls `reach` for every enemy that the wave arrives at in this frame. */
  update(seconds: number, enemies: readonly EnemyModel[], reach: (enemy: EnemyModel) => void): void {
    if (!this.active) return;
    this.age += seconds;
    for (const enemy of enemies) {
      if (enemy.destroyed || this.reached.has(enemy)) continue;
      if (distanceTo(enemy.box, this) > this.radius) continue;
      this.reached.add(enemy);
      reach(enemy);
    }
  }
}
