// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { FlightLink } from '../FlightLink';
import { ButtonSource } from './ButtonSource';
import { FlightControls } from './FlightControls';
import { KeyboardSource } from './KeyboardSource';

let active = true;
let controls: FlightControls;
const IDLE = { x: 0, y: 0, fire: false, missile: false, abilities: [] };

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
      expect(controls.read()).toMatchObject({ x, y });
      send('keyup', code);
      expect(controls.read()).toEqual(IDLE);
    }
  });

  it('limits diagonals to full speed and lets opposite keys cancel', () => {
    send('keydown', 'KeyW');
    send('keydown', 'KeyD');
    const { x, y } = controls.read();
    expect(Math.hypot(x, y)).toBeCloseTo(1);
    send('keydown', 'KeyA');
    expect(controls.read()).toMatchObject({ x: 0, y: -1 });
  });

  it('notices a tap that is shorter than one frame, once', () => {
    send('keydown', 'KeyS');
    send('keyup', 'KeyS');
    expect(controls.read()).toMatchObject({ x: 0, y: 1 });
    expect(controls.read()).toEqual(IDLE);
  });

  it('does not carry pause menu key presses into the flight', () => {
    active = false;
    send('keydown', 'ArrowDown');
    send('keyup', 'ArrowDown');
    active = true;
    expect(controls.read()).toEqual(IDLE);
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
    expect(controls.read()).toEqual(IDLE);
    controls.destroy();
    send('keydown', 'KeyW');
    expect(controls.read()).toEqual(IDLE);
  });

  it('fires for as long as Space is held', () => {
    send('keydown', 'Space');
    expect(controls.read().fire).toBe(true);
    send('keydown', 'Space', { repeat: true });
    expect(controls.read().fire).toBe(true);
    send('keyup', 'Space');
    expect(controls.read().fire).toBe(false);
  });

  it.each(['ShiftLeft', 'ShiftRight', 'KeyE'])('launches one missile per press of %s', (code) => {
    send('keydown', code);
    expect(controls.read().missile).toBe(true);
    send('keydown', code, { repeat: true });
    expect(controls.read().missile).toBe(false);
    send('keyup', code);
    send('keydown', code);
    expect(controls.read().missile).toBe(true);
  });

  it('steers and fires at the same time, also with Shift held', () => {
    send('keydown', 'KeyW');
    send('keydown', 'Space');
    send('keydown', 'ShiftLeft', { shiftKey: true });
    expect(controls.read()).toEqual({ x: 0, y: -1, fire: true, missile: true, abilities: [] });
  });

  it.each([
    ['KeyQ', 'strike'], ['Digit1', 'strike'], ['KeyR', 'emp'], ['Digit2', 'emp'],
    ['KeyF', 'shield'], ['Digit3', 'shield'],
  ])('uses an ability once per press of %s', (code, ability) => {
    send('keydown', 'KeyW');
    send('keydown', code);
    expect(controls.read()).toEqual({ ...IDLE, y: -1, abilities: [ability] });
    send('keydown', code, { repeat: true });
    expect(controls.read().abilities).toEqual([]);
    send('keyup', code);
    send('keydown', code);
    expect(controls.read().abilities).toEqual([ability]);
  });

  it('takes the ability buttons of the interface together with the keys', () => {
    const link = new FlightLink();
    const both = new FlightControls([new KeyboardSource(() => true), new ButtonSource(link)]);
    link.requestAbility('emp');
    send('keydown', 'KeyQ');
    send('keydown', 'KeyD');
    expect(both.read()).toEqual({ ...IDLE, x: 1, abilities: ['strike', 'emp'] });
    expect(both.read().abilities).toEqual([]);
    // Nothing that was pressed before a restart is used afterwards.
    link.requestAbility('emp');
    link.restart();
    expect(both.read().abilities).toEqual([]);
    both.destroy();
  });

  it('does not fire when Space presses a button', () => {
    const button = document.body.appendChild(document.createElement('button'));
    button.dispatchEvent(new KeyboardEvent('keydown', { code: 'Space', bubbles: true }));
    expect(controls.read().fire).toBe(false);
    button.remove();
  });
});
