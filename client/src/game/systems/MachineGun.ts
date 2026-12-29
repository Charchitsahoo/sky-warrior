import { GUN } from '../config/combat';
import type { Weapon } from '../config/powerups';

export type GunStatus = 'ready' | 'firing' | 'overheated';

/** Decides when the gun fires. It does not know about bullets or pictures. */
export class MachineGun {
  private wait = 0;
  private firing = false;
  private overheated = false;
  private currentHeat = 0;

  /** From 0 (cold) to 1 (too hot to fire). */
  get heat(): number {
    return this.currentHeat;
  }

  get status(): GunStatus {
    if (this.overheated) return 'overheated';
    return this.firing ? 'firing' : 'ready';
  }

  /**
   * Calls `shoot` for every shot of this frame. `late` is how long ago the shot should
   * have left the barrel, so the rate of fire is the same at any frame rate.
   *
   * `haste` multiplies the rate of fire. It does not make the gun hotter.
   */
  update(
    trigger: boolean,
    seconds: number,
    weapon: Readonly<Pick<Weapon, 'interval' | 'heating'>>,
    haste: number,
    shoot: (late: number) => void,
  ): void {
    if (this.overheated && this.currentHeat <= GUN.resumeHeat) this.overheated = false;
    const wasFiring = this.firing;
    this.firing = trigger && !this.overheated;

    this.wait -= seconds;
    // Without this, time spent not firing would be saved up as extra shots.
    if (!this.firing || !wasFiring) this.wait = Math.max(0, this.wait);

    if (!this.firing) {
      this.currentHeat = Math.max(0, this.currentHeat - GUN.cooling * seconds);
      return;
    }
    const interval = weapon.interval / haste;
    while (this.wait <= 0 && !this.overheated) {
      shoot(-this.wait);
      this.wait += interval;
      this.currentHeat = Math.min(1, this.currentHeat + weapon.heating * interval);
      this.overheated = this.currentHeat >= 1;
    }
  }
}
