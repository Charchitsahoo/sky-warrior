import type * as Phaser from 'phaser';
import type { View } from '../viewport';

/** Keeps a small strip of world outside the picture, so the camera has room to move. */
const ZOOM = 1.045;
/** Pulls in a little further at full speed. */
const SPEED_ZOOM = 0.02;
const FOLLOW = 2.6;

/** Glides after the aircraft without ever showing the edge of the world. */
export class FlightCamera {
  private readonly camera: Phaser.Cameras.Scene2D.Camera;
  private x = 0;
  private y = 0;
  private push = 0;

  constructor(camera: Phaser.Cameras.Scene2D.Camera) {
    this.camera = camera;
  }

  /** `x` and `y` run from -1 to 1 across the screen. `speed` runs from -1 to 1. */
  update(view: View, x: number, y: number, speed: number, seconds: number, still: boolean): void {
    const settle = 1 - Math.exp(-seconds * FOLLOW);
    this.x += ((still ? 0 : x) - this.x) * settle;
    this.y += ((still ? 0 : y) - this.y) * settle;
    this.push += ((still ? 0 : Math.max(0, speed)) - this.push) * settle;

    const zoom = ZOOM + SPEED_ZOOM * this.push;
    const room = (1 - 1 / zoom) / 2;
    this.camera.setZoom(view.zoom * zoom);
    this.camera.centerOn(
      view.width * (0.5 + this.x * room),
      view.height * (0.5 + this.y * room),
    );
  }
}
