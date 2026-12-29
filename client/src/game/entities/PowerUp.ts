import type { PowerUpKind } from '../config/powerups';
import { POWER_UPS } from '../config/powerups';
import type { Box } from '../systems/collision';

const { hitbox, fallSpeed, sway } = POWER_UPS;

/** A power-up that sinks through the sky. The battle uses the same few again and again. */
export class PowerUp {
  active = false;
  kind: PowerUpKind = 'score';
  age = 0;
  readonly box: Box = { x: 0, y: 0, ...hitbox };
  private middle = 0;

  get x(): number {
    return this.box.x;
  }

  get y(): number {
    return this.box.y;
  }

  /** Starts just above the screen. */
  drop(kind: PowerUpKind, x: number): void {
    this.active = true;
    this.kind = kind;
    this.age = 0;
    this.middle = x;
    this.box.x = x;
    this.box.y = -hitbox.height / 2;
  }

  /** Disappears below `bottom`. */
  update(seconds: number, bottom: number): void {
    if (!this.active) return;
    this.age += seconds;
    this.box.y += fallSpeed * seconds;
    this.box.x = this.middle + Math.sin(this.age * 1.5) * sway;
    if (this.box.y > bottom + hitbox.height / 2) this.active = false;
  }
}
