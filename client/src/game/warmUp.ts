import * as Phaser from 'phaser';

/** Frames that are drawn before the loading screen opens. */
const FRAMES = 3;

/**
 * Draws every picture once while the loading screen still covers the game, then calls `done`.
 *
 * Graphics drivers prepare a picture when it is drawn for the first time, not when it is
 * loaded. Without this, the first explosion or the first boss would stop the battle for a
 * moment.
 */
export function warmUp(scene: Phaser.Scene, done: () => void): void {
  const { events } = scene.game;
  const pictures = scene.textures.getTextureKeys().map((key) =>
    // Not fully transparent, because Phaser would leave them out.
    scene.add.image(0, 0, key).setDisplaySize(2, 2).setScrollFactor(0).setAlpha(0.01).setDepth(1e6),
  );
  let frames = 0;
  const onDrawn = (): void => {
    frames += 1;
    if (frames < FRAMES) return;
    stop();
    for (const picture of pictures) picture.destroy();
    done();
  };
  const stop = (): void => {
    events.off(Phaser.Core.Events.POST_RENDER, onDrawn);
    scene.events.off(Phaser.Scenes.Events.SHUTDOWN, stop);
    scene.events.off(Phaser.Scenes.Events.DESTROY, stop);
  };
  events.on(Phaser.Core.Events.POST_RENDER, onDrawn);
  scene.events.once(Phaser.Scenes.Events.SHUTDOWN, stop);
  scene.events.once(Phaser.Scenes.Events.DESTROY, stop);
}
