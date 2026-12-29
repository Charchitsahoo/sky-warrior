import type * as Phaser from 'phaser';
import type { Combat } from '../systems/Combat';
import { CombatDepth } from './CombatEffects';
import { CombatTexture } from './combatTextures';

const HEIGHT = 46;
/** Seconds in which the beam grows to its full width and disappears again. */
const FADE = 0.07;
const VIOLET = 0xffffff;
const RED = 0xff8a9a;

/** The beam of weapon level 4, from the nose to the edge of the screen. */
export class LaserDisplay {
  private readonly beam: Phaser.GameObjects.Image;
  private readonly source: Phaser.GameObjects.Image;
  private power = 0;

  constructor(scene: Phaser.Scene) {
    this.beam = scene.add
      .image(0, 0, CombatTexture.Beam)
      .setOrigin(0, 0.5)
      .setDepth(CombatDepth.NearGun)
      .setVisible(false);
    this.source = scene.add
      .image(0, 0, CombatTexture.LaserSource)
      .setDepth(CombatDepth.NearGun + 0.1)
      .setVisible(false);
  }

  update(
    combat: Combat,
    nose: { readonly x: number; readonly y: number } | undefined,
    width: number,
    seconds: number,
    { clock, still }: { clock: number; still: boolean },
  ): void {
    const on = combat.beaming && !combat.health.destroyed;
    this.power = Math.min(1, Math.max(0, this.power + (on ? seconds : -seconds) / FADE));
    const visible = this.power > 0 && nose !== undefined;
    this.beam.setVisible(visible);
    this.source.setVisible(visible);
    if (!visible) return;

    const strong = combat.buffs.active('double');
    const rapid = combat.buffs.active('rapid') ? 1.6 : 1;
    const wobble = still ? 1 : 1 + 0.13 * Math.sin(clock * 61 * rapid) + 0.07 * Math.sin(clock * 103);
    const height = HEIGHT * this.power * wobble * (strong ? 1.35 : 1);
    const tint = strong ? RED : VIOLET;
    // A little beyond the edge, because the camera moves when it shakes.
    this.beam
      .setPosition(nose.x, nose.y)
      .setDisplaySize(Math.max(1, width + 80 - nose.x), height)
      .setTint(tint);
    this.source
      .setPosition(nose.x, nose.y)
      .setDisplaySize(height * 1.9, height * 1.9)
      .setRotation(still ? 0 : clock * 9)
      .setTint(tint);
  }
}
