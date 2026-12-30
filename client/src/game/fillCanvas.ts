import * as Phaser from 'phaser';
import type { BackdropQuality } from './backdrop/BackdropControls';

/** Game event that asks for a new canvas size, for example after a quality change. */
export const REFIT_CANVAS = 'refit-canvas';

/** The most pixels drawn per frame. Larger screens are scaled up from this. */
const MAX_PIXELS = { high: 2_300_000, performance: 920_000 } as const;
const MAX_PIXEL_RATIO = 1.5;

/**
 * Makes the canvas cover all of `parent` and draws it as sharp as the budget allows.
 *
 * `preferences` is read again on every change, so its quality may change at any time.
 */
export function fillCanvas(
  game: Phaser.Game,
  parent: HTMLElement,
  preferences: { readonly quality: BackdropQuality; readonly overloaded?: boolean },
): void {
  const fill = (): void => {
    const { width, height } = parent.getBoundingClientRect();
    if (width < 1 || height < 1) return;
    const budget = Math.sqrt(MAX_PIXELS[preferences.overloaded ? 'performance' : preferences.quality] / (width * height));
    const ratio = Math.min(window.devicePixelRatio, MAX_PIXEL_RATIO, budget);
    game.scale.resize(Math.round(width * ratio), Math.round(height * ratio));
    game.canvas.style.width = '100%';
    game.canvas.style.height = '100%';
  };
  const observer = new ResizeObserver(fill);

  game.events.once(Phaser.Core.Events.READY, () => observer.observe(parent));
  game.events.on(REFIT_CANVAS, fill);
  game.events.once(Phaser.Core.Events.DESTROY, () => observer.disconnect());
}
