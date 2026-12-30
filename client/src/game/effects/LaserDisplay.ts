import * as Phaser from 'phaser';
import type { Combat } from '../systems/Combat';
import { CombatDepth } from './CombatEffects';
import { CombatTexture } from './combatTextures';

const HEIGHT = 46;
/** Seconds in which the beam grows to its full width and disappears again. */
const FADE = 0.07;
const VIOLET = 0xffffff;
const RED = 0xff8a9a;
const PULSES = 4;

/** The beam of weapon level 4, from the nose to the edge of the screen. */
export class LaserDisplay {
  private readonly beam: Phaser.GameObjects.Image;
  private readonly source: Phaser.GameObjects.Image;
  /** Violet light around the beam, and pulses of energy that race along it. */
  private readonly glow: Phaser.GameObjects.Image;
  private readonly pulses: Phaser.GameObjects.Image[];
  private power = 0;

  constructor(scene: Phaser.Scene) {
    this.beam = scene.add
      .image(0, 0, CombatTexture.Beam)
      .setOrigin(0, 0.5)
      .setDepth(CombatDepth.NearGun)
      .setVisible(false);
    this.glow = scene.add
      .image(0, 0, CombatTexture.BeamGlow)
      .setOrigin(0, 0.5)
      .setBlendMode(Phaser.BlendModes.ADD)
      .setDepth(CombatDepth.NearGun - 0.1)
      .setVisible(false);
    this.pulses = Array.from({ length: PULSES }, () =>
      scene.add
        .image(0, 0, CombatTexture.Pulse)
        .setOrigin(1, 0.5)
        .setBlendMode(Phaser.BlendModes.ADD)
        .setDepth(CombatDepth.NearGun + 0.05)
        .setVisible(false),
    );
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
    this.glow.setVisible(visible);
    for (const pulse of this.pulses) pulse.setVisible(visible && !still);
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
    const length = Math.max(1, width + 80 - nose.x);
    const light = strong ? 0xff5a72 : 0x9a6bff;
    this.glow
      .setPosition(nose.x, nose.y)
      .setDisplaySize(length, height * 3.6)
      .setTint(light)
      .setAlpha(0.55 * this.power);
    this.pulses.forEach((pulse, i) => {
      const along = (clock * 2.6 * rapid + i / PULSES) % 1;
      pulse
        .setPosition(nose.x + along * length, nose.y)
        .setDisplaySize(Math.min(210, along * length), height * 0.95)
        .setTint(light)
        .setAlpha(0.8 * this.power);
    });
    this.source
      .setPosition(nose.x, nose.y)
      .setDisplaySize(height * 1.9, height * 1.9)
      .setRotation(still ? 0 : clock * 9)
      .setTint(tint);
  }
}
