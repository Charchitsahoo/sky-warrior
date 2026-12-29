import { FLIGHT } from '../config/flight';
import type { Steering } from '../input/ControlSource';

export interface Bounds {
  left: number;
  right: number;
  top: number;
  bottom: number;
}

interface State {
  x: number;
  y: number;
  /** Lean in degrees. Negative while climbing, positive while diving. */
  bank: number;
  /** Rotation in radians. Negative is nose up. */
  tilt: number;
  /** Engine power from 0 to 1. */
  thrust: number;
}

/** Physics always advance in steps of this length, whatever the frame rate. */
const STEP = 1 / 120;
/** A longer pause, such as a slow frame, does not make the aircraft jump. */
const LONGEST_FRAME = 0.1;

/**
 * Arcade flight physics. No Phaser and no drawing, so it can be tested on its own
 * and later run on the multiplayer server.
 */
export class FlightModel {
  private bounds: Bounds;
  private current: State;
  private previous: State;
  private vx = 0;
  private vy = 0;
  private bankRate = 0;
  private tiltRate = 0;
  private waiting = 0;

  constructor(bounds: Bounds, start: { x: number; y: number }) {
    this.bounds = bounds;
    this.current = {
      x: clamp(start.x, bounds.left, bounds.right),
      y: clamp(start.y, bounds.top, bounds.bottom),
      bank: 0,
      tilt: 0,
      thrust: 0.5,
    };
    this.previous = this.current;
  }

  get velocity(): Readonly<{ x: number; y: number }> {
    return { x: this.vx, y: this.vy };
  }

  /** Position and attitude for this exact moment, between the last two steps. */
  get state(): Readonly<State> {
    const t = this.waiting / STEP;
    const { previous: a, current: b } = this;
    const mix = (from: number, to: number): number => from + (to - from) * t;
    return {
      x: mix(a.x, b.x),
      y: mix(a.y, b.y),
      bank: mix(a.bank, b.bank),
      tilt: mix(a.tilt, b.tilt),
      thrust: mix(a.thrust, b.thrust),
    };
  }

  /** Call when the screen changes size. The aircraft keeps its place on the screen. */
  setBounds(bounds: Bounds): void {
    const { left, right, top, bottom } = this.bounds;
    const across = (this.current.x - left) / (right - left);
    const down = (this.current.y - top) / (bottom - top);
    this.bounds = bounds;
    this.current = {
      ...this.current,
      x: bounds.left + across * (bounds.right - bounds.left),
      y: bounds.top + down * (bounds.bottom - bounds.top),
    };
    this.previous = this.current;
  }

  advance(steering: Readonly<Steering>, seconds: number): void {
    this.waiting += Math.min(seconds, LONGEST_FRAME);
    while (this.waiting >= STEP) {
      this.waiting -= STEP;
      this.previous = this.current;
      this.current = this.step(steering);
    }
  }

  private step(steering: Readonly<Steering>): State {
    const { maxSpeed, acceleration, turning, braking, response, maxBank, maxTilt } = FLIGHT;
    const { bounds } = this;
    const { x, y, bank, tilt, thrust } = this.current;

    // Move the velocity towards the wanted one along a straight line. Turning is
    // therefore a smooth curve, and a diagonal is never faster than a straight.
    const dx = steering.x * maxSpeed - this.vx;
    const dy = steering.y * maxSpeed - this.vy;
    const difference = Math.hypot(dx, dy);
    if (difference > 0) {
      const steers = steering.x !== 0 || steering.y !== 0;
      const reverses = steering.x * this.vx + steering.y * this.vy < 0;
      const rate = !steers ? braking : reverses ? turning : acceleration;
      const change = Math.min(rate * STEP, difference * (1 - Math.exp(-response * STEP)));
      this.vx += (dx / difference) * change;
      this.vy += (dy / difference) * change;
    }

    // Slow down before an edge instead of hitting it.
    this.vx = clamp(this.vx, -stopSpeed(x - bounds.left), stopSpeed(bounds.right - x));
    this.vy = clamp(this.vy, -stopSpeed(y - bounds.top), stopSpeed(bounds.bottom - y));

    // The aircraft leans into the input a little before it follows, then settles
    // like a spring. That is what makes the controls feel alive.
    const climb = (0.7 * this.vy) / maxSpeed + 0.3 * steering.y * edgeFactor(this.vy, steering.y);
    this.bankRate += ((climb * maxBank - bank) * 95 - this.bankRate * 15) * STEP;
    this.tiltRate += (((this.vy / maxSpeed) * maxTilt - tilt) * 120 - this.tiltRate * 18) * STEP;

    const power = 0.5 + 0.5 * Math.max(0, steering.x) + 0.35 * Math.min(0, steering.x);
    return {
      x: clamp(x + this.vx * STEP, bounds.left, bounds.right),
      y: clamp(y + this.vy * STEP, bounds.top, bounds.bottom),
      bank: bank + this.bankRate * STEP,
      tilt: tilt + this.tiltRate * STEP,
      thrust: thrust + (power - thrust) * (1 - Math.exp(-5 * STEP)),
    };
  }
}

/** The highest speed from which the aircraft can still stop within `room`. */
function stopSpeed(room: number): number {
  return Math.sqrt(2 * FLIGHT.braking * Math.max(0, room));
}

/** Zero while an edge holds the aircraft, so it levels out there. */
function edgeFactor(velocity: number, steering: number): number {
  return Math.min(1, Math.max(0, velocity * Math.sign(steering)) / 120);
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), Math.max(min, max));
}
