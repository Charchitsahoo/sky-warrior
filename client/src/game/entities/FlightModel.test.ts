import { describe, expect, it } from 'vitest';
import { FLIGHT } from '../config/flight';
import { combineSteering } from '../input/FlightControls';
import { FlightModel } from './FlightModel';

const BOUNDS = { left: 100, right: 1100, top: 90, bottom: 640 };
const START = { x: 400, y: 360 };
const IDLE = { x: 0, y: 0 };

function fly(model: FlightModel, x: number, y: number, seconds: number, fps = 60): void {
  for (let i = 0; i < Math.round(seconds * fps); i++) model.advance({ x, y }, 1 / fps);
}
const speed = ({ velocity }: FlightModel): number => Math.hypot(velocity.x, velocity.y);

describe('FlightModel', () => {
  it.each([
    ['up', 0, -1],
    ['down', 0, 1],
    ['back', -1, 0],
    ['forward', 1, 0],
  ])('moves %s', (_, x, y) => {
    const model = new FlightModel(BOUNDS, START);
    fly(model, x, y, 0.3);
    expect(Math.sign(Math.round(model.state.x - START.x))).toBe(x);
    expect(Math.sign(Math.round(model.state.y - START.y))).toBe(y);
  });

  it('speeds up gradually, reaches the maximum, and glides to a stop', () => {
    const model = new FlightModel({ ...BOUNDS, right: 5000 }, START);
    fly(model, 1, 0, 0.1);
    expect(speed(model)).toBeGreaterThan(80);
    expect(speed(model)).toBeLessThan(FLIGHT.maxSpeed * 0.6);

    fly(model, 1, 0, 1.2);
    expect(speed(model)).toBeGreaterThan(FLIGHT.maxSpeed * 0.98);
    expect(speed(model)).toBeLessThanOrEqual(FLIGHT.maxSpeed);

    const released = model.state.x;
    fly(model, 0, 0, 0.1);
    expect(speed(model)).toBeGreaterThan(100);
    fly(model, 0, 0, 1.5);
    expect(speed(model)).toBeLessThan(1);
    expect(model.state.x).toBeGreaterThan(released + 40);
  });

  it('is not faster on a diagonal', () => {
    const model = new FlightModel({ left: 0, right: 9000, top: 0, bottom: 9000 }, START);
    const steering = combineSteering([{ x: 1, y: 1 }]);
    fly(model, steering.x, steering.y, 2);
    expect(speed(model)).toBeLessThanOrEqual(FLIGHT.maxSpeed);
    expect(model.velocity.x).toBeCloseTo(model.velocity.y);
  });

  it.each([30, 60, 144, 240])('flies the same path at %i frames per second', (fps) => {
    const path = (rate: number): { x: number; y: number } => {
      const model = new FlightModel(BOUNDS, START);
      fly(model, 1, 0, 0.5, rate);
      fly(model, 0, -1, 0.5, rate);
      fly(model, 0, 0, 0.5, rate);
      return model.state;
    };
    const [a, b] = [path(fps), path(120)];
    // 144 and 240 do not divide evenly into half a second of physics steps.
    expect(Math.abs(a.x - b.x)).toBeLessThan(4);
    expect(Math.abs(a.y - b.y)).toBeLessThan(4);
  });

  it('never leaves the screen and slows down before the edge', () => {
    for (const [x, y] of [[1, 0], [-1, 0], [0, 1], [0, -1], [0.7, 0.7], [-0.7, -0.7]] as const) {
      const model = new FlightModel(BOUNDS, START);
      let hardest = 0;
      for (let i = 0; i < 240; i++) {
        const before = speed(model);
        model.advance({ x, y }, 1 / 60);
        hardest = Math.max(hardest, before - speed(model));
        expect(model.state.x).toBeGreaterThanOrEqual(BOUNDS.left);
        expect(model.state.x).toBeLessThanOrEqual(BOUNDS.right);
        expect(model.state.y).toBeGreaterThanOrEqual(BOUNDS.top);
        expect(model.state.y).toBeLessThanOrEqual(BOUNDS.bottom);
      }
      expect(hardest).toBeLessThan(80);
    }
  });

  it('leans while climbing and diving, stays within the artwork, and levels out', () => {
    const model = new FlightModel(BOUNDS, START);
    fly(model, 0, -1, 0.4);
    expect(model.state.bank).toBeLessThan(-12);
    expect(model.state.tilt).toBeLessThan(-0.05);
    let largest = 0;
    for (let i = 0; i < 20; i++) {
      fly(model, 0, i % 2 ? -1 : 1, 0.35);
      largest = Math.max(largest, Math.abs(model.state.bank));
    }
    expect(largest).toBeLessThanOrEqual(30);
    fly(model, 0, 0, 2);
    expect(Math.abs(model.state.bank)).toBeLessThan(0.2);
  });

  it('levels out when it is held against an edge', () => {
    const model = new FlightModel(BOUNDS, START);
    fly(model, 0, -1, 4);
    expect(model.state.y).toBeCloseTo(BOUNDS.top, 0);
    expect(Math.abs(model.state.bank)).toBeLessThan(2);
  });

  it('does not jump after a long freeze', () => {
    const model = new FlightModel(BOUNDS, START);
    model.advance({ x: 1, y: 0 }, 30);
    expect(model.state.x - START.x).toBeLessThan(60);
  });

  it('keeps its place on the screen when the window changes shape', () => {
    const model = new FlightModel(BOUNDS, { x: 600, y: 365 });
    model.setBounds({ left: 50, right: 250, top: 50, bottom: 2050 });
    expect(model.state).toMatchObject({ x: 150, y: 1050 });
    model.advance(IDLE, 1 / 60);
    expect(model.state).toMatchObject({ x: 150, y: 1050 });
  });
});
