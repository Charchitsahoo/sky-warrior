// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { FlightControls } from './FlightControls';
import { KeyboardSource } from './KeyboardSource';

let active = true;
let controls: FlightControls;

function send(type: 'keydown' | 'keyup', code: string, init: KeyboardEventInit = {}): KeyboardEvent {
  const event = new KeyboardEvent(type, { code, cancelable: true, bubbles: true, ...init });
  window.dispatchEvent(event);
  return event;
}

beforeEach(() => {
  active = true;
  controls = new FlightControls([new KeyboardSource(() => active)]);
});
afterEach(() => controls.destroy());

describe('KeyboardSource', () => {
  it.each([
    ['KeyW', 'ArrowUp', 0, -1],
    ['KeyS', 'ArrowDown', 0, 1],
    ['KeyA', 'ArrowLeft', -1, 0],
    ['KeyD', 'ArrowRight', 1, 0],
  ])('steers with %s and %s', (letter, arrow, x, y) => {
    for (const code of [letter, arrow]) {
      send('keydown', code);
      expect(controls.read()).toEqual({ x, y });
      send('keyup', code);
      expect(controls.read()).toEqual({ x: 0, y: 0 });
    }
  });

  it('limits diagonals to full speed and lets opposite keys cancel', () => {
    send('keydown', 'KeyW');
    send('keydown', 'KeyD');
    const { x, y } = controls.read();
    expect(Math.hypot(x, y)).toBeCloseTo(1);
    send('keydown', 'KeyA');
    expect(controls.read()).toEqual({ x: 0, y: -1 });
  });

  it('notices a tap that is shorter than one frame, once', () => {
    send('keydown', 'KeyS');
    send('keyup', 'KeyS');
    expect(controls.read()).toEqual({ x: 0, y: 1 });
    expect(controls.read()).toEqual({ x: 0, y: 0 });
  });

  it('does not carry pause menu key presses into the flight', () => {
    active = false;
    send('keydown', 'ArrowDown');
    send('keyup', 'ArrowDown');
    active = true;
    expect(controls.read()).toEqual({ x: 0, y: 0 });
  });

  it('stops the page from scrolling only while flying', () => {
    expect(send('keydown', 'ArrowDown').defaultPrevented).toBe(true);
    expect(send('keydown', 'Space').defaultPrevented).toBe(true);
    expect(send('keydown', 'KeyS', { ctrlKey: true }).defaultPrevented).toBe(false);
    active = false;
    expect(send('keydown', 'ArrowDown').defaultPrevented).toBe(false);
  });

  it('lets go of every key when the window loses focus or the game ends', () => {
    send('keydown', 'KeyW');
    window.dispatchEvent(new Event('blur'));
    expect(controls.read()).toEqual({ x: 0, y: 0 });
    controls.destroy();
    send('keydown', 'KeyW');
    expect(controls.read()).toEqual({ x: 0, y: 0 });
  });
});
