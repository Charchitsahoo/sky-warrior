import type { Commands, ControlSource, Steering } from './ControlSource';

/** How far the thumb has to move for full speed, in CSS pixels. */
export const STICK_RADIUS = 52;
/** A resting thumb always trembles a little. */
const DEAD_ZONE = 0.12;

const CENTRE: Steering = { x: 0, y: 0 };

/**
 * A stick that appears wherever the thumb comes down. If the thumb wanders further than
 * the radius, the base follows it, so turning back works at once.
 */
export class FloatingStick {
  /** The base, in the same coordinates as the thumb. */
  readonly base = { x: 0, y: 0 };

  press(x: number, y: number): void {
    this.base.x = x;
    this.base.y = y;
  }

  /** Returns the direction from -1 to 1 on each axis. */
  move(x: number, y: number): Steering {
    let dx = (x - this.base.x) / STICK_RADIUS;
    let dy = (y - this.base.y) / STICK_RADIUS;
    const length = Math.hypot(dx, dy);
    if (length < DEAD_ZONE) return CENTRE;
    if (length > 1) {
      dx /= length;
      dy /= length;
      this.base.x = x - dx * STICK_RADIUS;
      this.base.y = y - dy * STICK_RADIUS;
    }
    return { x: dx, y: dy };
  }
}

/** What the thumbs do. The interface writes to it, and the battle reads it once per frame. */
export class TouchPad implements ControlSource {
  private stick: Steering = CENTRE;
  private trigger = false;
  /** Pulled since the last frame, so a very quick tap is never lost. */
  private pulled = false;
  private missile = false;

  steer(direction: Readonly<Steering>): void {
    this.stick = direction;
  }

  holdTrigger(held: boolean): void {
    this.trigger = held;
    if (held) this.pulled = true;
  }

  launchMissile(): void {
    this.missile = true;
  }

  read(): Commands {
    const { stick, missile } = this;
    const fire = this.trigger || this.pulled;
    this.pulled = false;
    this.missile = false;
    return { ...stick, fire, missile, abilities: [] };
  }

  /** Lets go of everything, for example when the battle is paused. */
  release(): void {
    this.stick = CENTRE;
    this.trigger = false;
    this.pulled = false;
    this.missile = false;
  }

  destroy(): void {
    this.release();
  }
}
