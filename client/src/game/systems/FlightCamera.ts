import type * as Phaser from 'phaser';
import type { View } from '../viewport';

/** Keeps a small strip of world outside the picture, so the camera has room to move. */
const ZOOM = 1.045;
/** Pulls in a little further at full speed. */
const SPEED_ZOOM = 0.02;
const FOLLOW = 2.6;
/** Pulls in while a boss falls, and lets go slowly afterwards. */
const FOCUS_ZOOM = 0.035;
const FOCUS_FOLLOW = 1.6;

/** The strongest shake, in world units, and how long it takes to end, in seconds. */
const SHAKE = 15;
const SHAKE_TIME = 0.75;
const SHAKE_ZOOM = 0.022;

/** Glides after the aircraft without ever showing the edge of the world. */
export class FlightCamera {
  private readonly camera: Phaser.Cameras.Scene2D.Camera;
  private x = 0;
  private y = 0;
  private push = 0;
  private focus = 0;
  private trauma = 0;
  private clock = 0;

  constructor(camera: Phaser.Cameras.Scene2D.Camera) {
    this.camera = camera;
  }

  /** `strength` runs from 0 to 1. Several shakes add up, but never beyond 1. */
  shake(strength: number): void {
    this.trauma = Math.min(1, this.trauma + strength);
  }

  /**
   * `x` and `y` run from -1 to 1 across the screen. `speed` runs from -1 to 1.
   * `focused` is true during a moment that matters more than the overview.
   */
  update(
    view: View,
    { x, y, speed, focused, still }: { x: number; y: number; speed: number; focused: boolean; still: boolean },
    seconds: number,
  ): void {
    const settle = 1 - Math.exp(-seconds * FOLLOW);
    this.x += ((still ? 0 : x) - this.x) * settle;
    this.y += ((still ? 0 : y) - this.y) * settle;
    this.push += ((still ? 0 : Math.max(0, speed)) - this.push) * settle;
    this.focus += ((focused && !still ? 1 : 0) - this.focus) * (1 - Math.exp(-seconds * FOCUS_FOLLOW));
    this.clock += seconds;
    this.trauma = still ? 0 : Math.max(0, this.trauma - seconds / SHAKE_TIME);

    // Squared, so small hits stay subtle. The extra zoom makes room for the movement.
    const shake = this.trauma ** 2;
    const zoom = ZOOM + SPEED_ZOOM * this.push + FOCUS_ZOOM * this.focus + SHAKE_ZOOM * shake;
    const room = (1 - 1 / zoom) / 2;
    const at = (size: number, follow: number, wave: number): number => {
      const offset = follow * room * size + wave * shake * SHAKE;
      const limit = room * size;
      return size / 2 + Math.min(Math.max(offset, -limit), limit);
    };
    const t = this.clock;
    this.camera.setZoom(view.zoom * zoom);
    this.camera.centerOn(
      at(view.width, this.x, Math.sin(t * 61) * 0.6 + Math.sin(t * 97 + 2) * 0.4),
      at(view.height, this.y, Math.sin(t * 73 + 1) * 0.6 + Math.sin(t * 109) * 0.4),
    );
  }
}
