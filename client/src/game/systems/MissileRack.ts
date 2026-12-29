import { MISSILE } from '../config/combat';

export type LaunchResult = 'launched' | 'reloading' | 'empty';

/** Counts missiles and the time between launches. */
export class MissileRack {
  private wait = 0;
  private stock: number = MISSILE.stock;

  get left(): number {
    return this.stock;
  }

  /** From 0 (just launched) to 1 (ready). */
  get readiness(): number {
    return this.stock === 0 ? 0 : 1 - this.wait / MISSILE.interval;
  }

  update(seconds: number): void {
    this.wait = Math.max(0, this.wait - seconds);
  }

  launch(): LaunchResult {
    if (this.stock === 0) return 'empty';
    if (this.wait > 0) return 'reloading';
    this.stock -= 1;
    this.wait = MISSILE.interval;
    return 'launched';
  }
}
