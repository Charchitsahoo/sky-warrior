import * as Phaser from 'phaser';

/**
 * Phaser.Game with crash reporting.
 *
 * Without this, an error thrown inside a scene stops the game loop and leaves the
 * player looking at a frozen picture with no explanation.
 */
export class SkyWarriorsGame extends Phaser.Game {
  /** Set by `destroy()`. It exists in Phaser 3.90 but is missing from its type file. */
  declare readonly pendingDestroy: boolean;

  private readonly onCrash: (cause: unknown) => void;
  private crashed = false;

  constructor(config: Phaser.Types.Core.GameConfig, onCrash: (cause: unknown) => void) {
    super(config);
    this.onCrash = onCrash;
  }

  override step(time: number, delta: number): void {
    // After a crash the only work left is cleaning up, which Phaser does here.
    if (this.crashed && !this.pendingDestroy) return;

    try {
      super.step(time, delta);
    } catch (cause) {
      if (this.crashed) return;
      this.crashed = true;
      console.error('[game] Stopped after an unexpected error', cause);
      this.onCrash(cause);
    }
  }
}
