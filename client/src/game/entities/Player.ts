import type * as Phaser from 'phaser';
import type { AircraftPose } from '../backdrop/AircraftDisplay';
import { AircraftDisplay } from '../backdrop/AircraftDisplay';
import { FLIGHT } from '../config/flight';
import type { Steering } from '../input/ControlSource';
import type { Attacker } from '../systems/Combat';
import type { View } from '../viewport';
import type { Bounds } from './FlightModel';
import { FlightModel } from './FlightModel';
import type { PlayerHealth } from './PlayerHealth';

const DEPTH = 30;
/** Seconds the aircraft needs to fly into the picture at the start. */
const ARRIVAL = 1.5;
/** Seconds of red light after a hit. */
const HURT = 0.45;

/** Near wing, far wing and nose, and the missile rails, from the middle of the aircraft. */
const GUNS = [{ x: 40, y: 8 }, { x: 34, y: -9 }, { x: 93, y: 0 }] as const;
const RAILS = [{ x: -48, y: 27 }, { x: -14, y: 18 }] as const;

function boundsFor(view: View): Bounds {
  const { left, right, top, bottom } = FLIGHT.margin;
  return { left, right: view.width - right, top, bottom: view.height - bottom };
}

/** The player's aircraft: physics from `FlightModel`, looks from `AircraftDisplay`. */
export class Player implements Attacker {
  /** Where the barrels and rails are in this frame, in world units. */
  readonly guns = GUNS.map(({ x, y }) => ({ x, y }));
  readonly rails = RAILS.map(({ x, y }) => ({ x, y }));
  private readonly model: FlightModel;
  private readonly display: AircraftDisplay;
  private readonly pose: AircraftPose = {
    x: 0, y: 0, width: FLIGHT.aircraftWidth, tilt: 0, bank: 0, throttle: 0, alpha: 1, tint: 0xffffff,
  };
  private view: View;
  private bounds: Bounds;
  private age: number;
  private hurtTime = 0;

  constructor(scene: Phaser.Scene, view: View, skipArrival: boolean) {
    this.view = view;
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

  get x(): number {
    return this.model.state.x;
  }

  get y(): number {
    return this.model.state.y;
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

  /** 1 at the moment of a hit, then falling to 0. */
  get hurt(): number {
    return this.hurtTime / HURT;
  }

  setView(view: View): void {
    this.view = view;
    this.bounds = boundsFor(view);
    this.model.setBounds(this.bounds);
  }

  takeHit(): void {
    this.hurtTime = HURT;
  }

  update(steering: Steering, seconds: number, clock: number, still: boolean): void {
    this.age += seconds;
    this.hurtTime = Math.max(0, this.hurtTime - seconds);
    this.model.advance(steering, seconds);
    this.updatePose(clock, still);
  }

  draw(clock: number, seconds: number, tint: number, still: boolean, health: PlayerHealth): void {
    this.updatePose(clock, still);
    // Blinks for as long as another hit would do nothing.
    const blink = still ? 0.7 : Math.sin(clock * 38) > 0 ? 1 : 0.5;
    this.pose.alpha = health.destroyed ? 0 : health.protected ? blink : 1;
    this.pose.tint = redden(tint, this.hurt);
    this.display.update(this.pose, clock, seconds * 1000);
  }

  private updatePose(clock: number, still: boolean): void {
    const { pose, view, arrival } = this;
    const { x, y, bank, tilt, thrust } = this.model.state;
    const { velocity } = this.model;
    // A gentle float that disappears while steering. It is only visual.
    const calm = still ? 0 : 1 - Math.min(1, Math.hypot(velocity.x, velocity.y) / 200);
    const float = Math.sin(clock * 1.1) * 0.7 + Math.sin(clock * 0.63 + 1) * 0.5;
    pose.x = x - arrival * view.width * 0.6;
    pose.y = y + float * 4 * calm + arrival * 60;
    pose.tilt = tilt + Math.cos(clock * 1.1) * 0.012 * calm - arrival * 0.08;
    pose.bank = bank + Math.cos(clock * 0.63 + 1) * 1.4 * calm;
    pose.throttle = Math.min(1, thrust + arrival);
    this.attach(this.guns, GUNS);
    this.attach(this.rails, RAILS);
  }

  /** Moves the mounting points together with the aircraft. */
  private attach(points: { x: number; y: number }[], mounts: readonly Readonly<Steering>[]): void {
    const { x, y, tilt } = this.pose;
    const [cos, sin] = [Math.cos(tilt), Math.sin(tilt)];
    points.forEach((point, i) => {
      const mount = mounts[i];
      if (!mount) return;
      point.x = x + mount.x * cos - mount.y * sin;
      point.y = y + mount.x * sin + mount.y * cos;
    });
  }
}

/** Takes green and blue out of a colour. `amount` runs from 0 to 1. */
function redden(color: number, amount: number): number {
  if (amount === 0) return color;
  const keep = 1 - amount * 0.75;
  const green = Math.round(((color >> 8) & 0xff) * keep);
  const blue = Math.round((color & 0xff) * keep);
  return (color & 0xff0000) | (green << 8) | blue;
}
