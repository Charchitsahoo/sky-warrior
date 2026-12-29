import type * as Phaser from 'phaser';
import { AircraftDisplay } from '../backdrop/AircraftDisplay';
import { FLIGHT } from '../config/flight';
import type { Steering } from '../input/ControlSource';
import type { View } from '../viewport';
import type { Bounds } from './FlightModel';
import { FlightModel } from './FlightModel';

const DEPTH = 30;
/** Seconds the aircraft needs to fly into the picture at the start. */
const ARRIVAL = 1.5;

function boundsFor(view: View): Bounds {
  const { left, right, top, bottom } = FLIGHT.margin;
  return { left, right: view.width - right, top, bottom: view.height - bottom };
}

/** The player's aircraft: physics from `FlightModel`, looks from `AircraftDisplay`. */
export class Player {
  private readonly model: FlightModel;
  private readonly display: AircraftDisplay;
  private bounds: Bounds;
  private age: number;

  constructor(scene: Phaser.Scene, view: View, skipArrival: boolean) {
    this.bounds = boundsFor(view);
    this.model = new FlightModel(this.bounds, {
      x: view.width * FLIGHT.start.x,
      y: view.height * FLIGHT.start.y,
    });
    this.display = new AircraftDisplay(scene, {
      view: 'flight',
      depth: DEPTH,
      enginesInFront: false,
      exhaust: 'strong',
    });
    this.age = skipArrival ? ARRIVAL : 0;
  }

  /** Forward speed from -1 (slowest) to 1 (fastest). */
  get speed(): number {
    return this.model.velocity.x / FLIGHT.maxSpeed;
  }

  /** Position between the screen limits: 0 is left or top, 1 is right or bottom. */
  get place(): { x: number; y: number } {
    const { left, right, top, bottom } = this.bounds;
    const { x, y } = this.model.state;
    return { x: (x - left) / (right - left), y: (y - top) / (bottom - top) };
  }

  /** 1 while flying into the picture, 0 when that is complete. */
  get arrival(): number {
    return (1 - Math.min(1, this.age / ARRIVAL)) ** 3;
  }

  setView(view: View): void {
    this.bounds = boundsFor(view);
    this.model.setBounds(this.bounds);
  }

  update(steering: Steering, seconds: number): void {
    this.age += seconds;
    this.model.advance(steering, seconds);
  }

  draw(view: View, clock: number, seconds: number, tint: number, still: boolean): void {
    const { x, y, bank, tilt, thrust } = this.model.state;
    const { velocity } = this.model;
    // A gentle float that disappears while steering. It is only visual.
    const calm = still ? 0 : 1 - Math.min(1, Math.hypot(velocity.x, velocity.y) / 200);
    const float = Math.sin(clock * 1.1) * 0.7 + Math.sin(clock * 0.63 + 1) * 0.5;
    this.display.update(
      {
        x: x - this.arrival * view.width * 0.6,
        y: y + float * 4 * calm + this.arrival * 60,
        width: FLIGHT.aircraftWidth,
        tilt: tilt + Math.cos(clock * 1.1) * 0.012 * calm - this.arrival * 0.08,
        bank: bank + Math.cos(clock * 0.63 + 1) * 1.4 * calm,
        throttle: Math.min(1, thrust + this.arrival),
        alpha: 1,
        tint,
      },
      clock,
      seconds * 1000,
    );
  }
}
