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
    this.events.once(Phaser.Core.Events.DESTROY, () => this.releaseGraphics());
  }

  /**
   * Phaser listens for tab changes here and never stops, not even after the game is
   * gone. This notes down that one listener, so it can be removed with the game.
   */
  protected override start(): void {
    const add = document.addEventListener.bind(document);
    document.addEventListener = (type: string, listener: EventListener, options?: boolean) => {
      add(type, listener, options);
      if (type !== 'visibilitychange') return;
      this.events.once(Phaser.Core.Events.DESTROY, () => {
        document.removeEventListener(type, listener, options);
      });
    };
    try {
      super.start();
    } finally {
      // Uncovers the browser's own method again.
      Reflect.deleteProperty(document, 'addEventListener');
    }
  }

  /**
   * Browsers allow only a few canvases with WebGL at a time and are slow to clean up
   * old ones. Changing between the menu and the game would otherwise use them up.
   */
  private releaseGraphics(): void {
    if (!(this.renderer instanceof Phaser.Renderer.WebGL.WebGLRenderer)) return;
    const release = this.renderer.gl.getExtension('WEBGL_lose_context');
    // After Phaser has finished its own cleaning up.
    queueMicrotask(() => release?.loseContext());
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
