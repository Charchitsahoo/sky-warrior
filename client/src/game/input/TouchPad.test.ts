import { describe, expect, it } from 'vitest';
import { FlightLink } from '../FlightLink';
import { FloatingStick, STICK_RADIUS, TouchPad } from './TouchPad';

const IDLE = { x: 0, y: 0, fire: false, missile: false, abilities: [] };

describe('FloatingStick', () => {
  it('starts where the thumb comes down and ignores its trembling', () => {
    const stick = new FloatingStick();
    stick.press(300, 200);
    expect(stick.move(300, 200)).toEqual({ x: 0, y: 0 });
    expect(stick.move(304, 197)).toEqual({ x: 0, y: 0 });
    expect(stick.move(300 + STICK_RADIUS / 2, 200)).toEqual({ x: 0.5, y: 0 });
    expect(stick.move(300, 200 - STICK_RADIUS)).toEqual({ x: 0, y: -1 });
  });

  it('never steers faster than full speed, and follows the thumb', () => {
    const stick = new FloatingStick();
    stick.press(100, 100);
    const { x, y } = stick.move(400, 400);
    expect(Math.hypot(x, y)).toBeCloseTo(1);
    // Moving back by one radius is enough to centre it, however far the thumb went.
    const back = STICK_RADIUS / Math.SQRT2;
    expect(stick.move(400 - back, 400 - back)).toEqual({ x: 0, y: 0 });
    expect(stick.move(400 - 2 * back, 400 - 2 * back).x).toBeCloseTo(-1 / Math.SQRT2);
  });
});

describe('TouchPad', () => {
  it('steers and fires at the same time, for as long as the thumbs stay down', () => {
    const pad = new TouchPad();
    pad.steer({ x: 0.5, y: -0.25 });
    pad.holdTrigger(true);
    for (let i = 0; i < 3; i++) expect(pad.read()).toEqual({ ...IDLE, x: 0.5, y: -0.25, fire: true });
    pad.holdTrigger(false);
    pad.steer({ x: 0, y: 0 });
    expect(pad.read()).toEqual(IDLE);
  });

  it('notices a tap that is shorter than one frame, and launches one missile per tap', () => {
    const pad = new TouchPad();
    pad.holdTrigger(true);
    pad.holdTrigger(false);
    pad.launchMissile();
    expect(pad.read()).toEqual({ ...IDLE, fire: true, missile: true });
    expect(pad.read()).toEqual(IDLE);
  });

  it('lets go of everything when the battle is paused, restarted or over', () => {
    const link = new FlightLink();
    const hold = (): void => {
      link.touch.steer({ x: 1, y: 0 });
      link.touch.holdTrigger(true);
      link.touch.launchMissile();
    };
    hold();
    link.setPaused(true);
    expect(link.touch.read()).toEqual(IDLE);
    hold();
    link.restart();
    expect(link.touch.read()).toEqual(IDLE);
    hold();
    link.finish({ score: 0, kills: 0, wave: 1, bosses: 0 });
    expect(link.touch.read()).toEqual(IDLE);
  });
});
