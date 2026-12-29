import { PLAYER } from '../config/combat';

export type HitResult = 'ignored' | 'hurt' | 'destroyed';

export class PlayerHealth {
  private points: number = PLAYER.health;
  private safe = 0;

  /** From 0 to 1. */
  get level(): number {
    return this.points / PLAYER.health;
  }

  get destroyed(): boolean {
    return this.points === 0;
  }

  /** True for a moment after a hit, while nothing can cause more damage. */
  get protected(): boolean {
    return this.safe > 0;
  }

  update(seconds: number): void {
    this.safe = Math.max(0, this.safe - seconds);
  }

  /** Nothing can hurt the player for at least this long. */
  protect(seconds: number): void {
    this.safe = Math.max(this.safe, seconds);
  }

  repair(amount: number): void {
    if (!this.destroyed) this.points = Math.min(PLAYER.health, this.points + amount);
  }

  /** `safeTime` is how long nothing else can hurt the player after it. */
  hit(damage: number, safeTime: number = PLAYER.safeTime): HitResult {
    if (this.destroyed || this.protected) return 'ignored';
    this.points = Math.max(0, this.points - damage);
    if (this.destroyed) return 'destroyed';
    this.safe = safeTime;
    return 'hurt';
  }
}
