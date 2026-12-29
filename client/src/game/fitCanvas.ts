import * as Phaser from 'phaser';

/**
 * Refits the canvas as soon as `parent` changes size, for any reason.
 *
 * Phaser 3.90 has its own resize handling, but it goes wrong when the window turns
 * from wide to tall, for example when it is snapped to half of the screen. Phaser
 * then rescales with the old size, stores the new one, and so never notices that
 * the canvas is wrong. Measuring the parent before refreshing avoids that.
 */
export function fitCanvas(game: Phaser.Game, parent: HTMLElement): void {
  const observer = new ResizeObserver(() => {
    game.scale.getParentBounds();
    game.scale.refresh();
  });

  // The scale manager has no canvas to work with until the game is ready.
  game.events.once(Phaser.Core.Events.READY, () => observer.observe(parent));
  game.events.once(Phaser.Core.Events.DESTROY, () => observer.disconnect());
}
