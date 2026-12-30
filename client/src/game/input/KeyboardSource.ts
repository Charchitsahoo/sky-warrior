import type { AbilityKind } from '../config/powerups';
import type { Commands, ControlSource, Steering } from './ControlSource';

/** Uses key positions, not letters, so WASD also works on a French keyboard. */
const DIRECTIONS: Partial<Record<string, Readonly<Steering>>> = {
  KeyW: { x: 0, y: -1 },
  ArrowUp: { x: 0, y: -1 },
  KeyS: { x: 0, y: 1 },
  ArrowDown: { x: 0, y: 1 },
  KeyA: { x: -1, y: 0 },
  ArrowLeft: { x: -1, y: 0 },
  KeyD: { x: 1, y: 0 },
  ArrowRight: { x: 1, y: 0 },
};

const FIRE_KEY = 'Space';
/** `E` as well, because Windows offers its Sticky Keys after five presses of Shift. */
const MISSILE_KEYS = ['ShiftLeft', 'ShiftRight', 'KeyE'];
/** Letters for the hand on WASD, numbers for everyone who prefers the arrow keys. */
const ABILITY_KEYS: Readonly<Record<string, AbilityKind>> = {
  KeyQ: 'strike',
  Digit1: 'strike',
  KeyR: 'emp',
  Digit2: 'emp',
  KeyF: 'shield',
  Digit3: 'shield',
};
const GAME_KEYS = new Set([
  ...Object.keys(DIRECTIONS),
  ...Object.keys(ABILITY_KEYS),
  FIRE_KEY,
  ...MISSILE_KEYS,
]);

export const isGameKey = (code: string): boolean => GAME_KEYS.has(code);

/** Keys that would scroll the page. */
const SCROLL_KEYS = new Set(['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space']);

export class KeyboardSource implements ControlSource {
  private readonly held = new Set<string>();
  /** Pressed since the last frame, so a very quick tap is never lost. */
  private readonly tapped = new Set<string>();
  private readonly isActive: () => boolean;

  /** While `isActive` returns false, keys keep their normal meaning for the menus. */
  constructor(isActive: () => boolean) {
    this.isActive = isActive;
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('blur', this.releaseAll);
    document.addEventListener('visibilitychange', this.releaseAll);
  }

  read(): Commands {
    let x = 0;
    let y = 0;
    const pressed = new Set([...this.held, ...this.tapped]);
    // A held key launches one missile, not a whole series.
    const missile = MISSILE_KEYS.some((code) => this.tapped.has(code));
    for (const code of pressed) {
      x += DIRECTIONS[code]?.x ?? 0;
      y += DIRECTIONS[code]?.y ?? 0;
    }
    const abilities = [...this.tapped].flatMap((code) => ABILITY_KEYS[code] ?? []);
    this.tapped.clear();
    // W and Arrow Up together are still one direction. W and S cancel each other.
    return { x: Math.sign(x), y: Math.sign(y), fire: pressed.has(FIRE_KEY), missile, abilities };
  }

  destroy(): void {
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    window.removeEventListener('blur', this.releaseAll);
    document.removeEventListener('visibilitychange', this.releaseAll);
    this.releaseAll();
  }

  private readonly onKeyDown = (event: KeyboardEvent): void => {
    // Leave shortcuts such as Ctrl+S to the browser.
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    // Held keys are also tracked while paused, so resuming continues at once.
    const pressesButton = event.code === 'Space' && event.target instanceof HTMLButtonElement;
    if (GAME_KEYS.has(event.code) && !pressesButton) {
      this.held.add(event.code);
      if (this.isActive() && !event.repeat) this.tapped.add(event.code);
    }
    if (this.isActive() && SCROLL_KEYS.has(event.code) && !pressesButton) event.preventDefault();
  };

  private readonly onKeyUp = (event: KeyboardEvent): void => {
    this.held.delete(event.code);
    // macOS does not report other keys that are released while Command is held.
    if (event.key === 'Meta') this.held.clear();
  };

  /** The browser never reports keys released in another window. */
  private readonly releaseAll = (): void => {
    this.held.clear();
    this.tapped.clear();
  };
}
