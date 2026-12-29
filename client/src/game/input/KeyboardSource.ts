import type { ControlSource, Steering } from './ControlSource';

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

  read(): Steering {
    let x = 0;
    let y = 0;
    for (const code of new Set([...this.held, ...this.tapped])) {
      x += DIRECTIONS[code]?.x ?? 0;
      y += DIRECTIONS[code]?.y ?? 0;
    }
    this.tapped.clear();
    // W and Arrow Up together are still one direction. W and S cancel each other.
    return { x: Math.sign(x), y: Math.sign(y) };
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
    if (DIRECTIONS[event.code]) {
      this.held.add(event.code);
      if (this.isActive()) this.tapped.add(event.code);
    }
    const pressesButton = event.code === 'Space' && event.target instanceof HTMLButtonElement;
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
