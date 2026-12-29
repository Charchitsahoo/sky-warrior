import * as Phaser from 'phaser';
import { EffectTexture } from '../backdrop/effectTextures';
import { SheetKey } from '../config/assets';
import { MISSILE } from '../config/combat';
import type { Projectile } from '../systems/Combat';
import type { CombatEffects } from './CombatEffects';
import { CombatDepth } from './CombatEffects';
import type { Sheet } from './sheets';
import { openSheet } from './sheets';

const LENGTH = 62;
/** Distance between two puffs of the smoke trail. */
const SPACING = 13;

/** Draws one missile with its engine flame, glow and smoke trail. */
export class MissileDisplay {
  private readonly body: Phaser.GameObjects.Image;
  private readonly flame: Phaser.GameObjects.Image;
  private readonly glow: Phaser.GameObjects.Image;
  private readonly sheet: Sheet;
  private readonly effects: CombatEffects;
  private smokeX = 0;

  constructor(scene: Phaser.Scene, effects: CombatEffects) {
    this.effects = effects;
    this.sheet = openSheet(scene, SheetKey.Missile);
    this.flame = scene.add
      .image(0, 0, EffectTexture.Flame)
      .setOrigin(0.985, 0.5)
      .setDepth(CombatDepth.Missiles - 0.1);
    this.body = scene.add.image(0, 0, SheetKey.Missile, 0).setDepth(CombatDepth.Missiles);
    this.glow = scene.add
      .image(0, 0, EffectTexture.Glow)
      .setBlendMode(Phaser.BlendModes.ADD)
      .setTint(0xff9a48)
      .setDepth(CombatDepth.Missiles + 0.1);
    this.hide();
  }

  /** The engine starts: a flash and a burst of smoke behind the missile. */
  ignite(missile: Readonly<Projectile>): void {
    const x = missile.x - LENGTH / 2;
    this.smokeX = x;
    for (let i = 0; i < 4; i++) {
      this.effects.puff(x - i * 9, missile.y, 'trail', {
        from: 18, to: 66, life: 0.7, alpha: 0.9, vx: -330 + i * 40,
      });
    }
  }

  update(missile: Readonly<Projectile>, clock: number, tint: number): void {
    if (!missile.active) {
      this.hide();
      return;
    }
    const burning = missile.age >= MISSILE.dropTime;
    const height = (LENGTH * this.sheet.height) / this.sheet.width;
    // While it falls, the nose drops a little. Under power it follows its path.
    const rotation = burning ? Math.atan2(missile.vy, missile.vx) : missile.age * 0.6;
    this.body
      .setFrame(Math.floor(missile.age * 16) % this.sheet.count)
      .setPosition(missile.x, missile.y)
      .setDisplaySize(LENGTH, height)
      .setRotation(rotation)
      .setTint(tint)
      .setVisible(true);
    this.flame.setVisible(burning);
    this.glow.setVisible(burning);
    if (!burning) return;

    const x = missile.x - Math.cos(rotation) * LENGTH * 0.47;
    const y = missile.y - Math.sin(rotation) * LENGTH * 0.47;
    const power = Math.min(1, (missile.age - MISSILE.dropTime) * 6);
    const flicker = 0.9 + 0.1 * Math.sin(clock * 71);
    this.flame
      .setPosition(x, y)
      .setRotation(rotation)
      .setDisplaySize((30 + 62 * power) * flicker, 19 + 3 * flicker);
    this.glow.setPosition(x, y).setDisplaySize(74 * flicker, 74 * flicker).setAlpha(0.75);

    const spacing = this.effects.rich ? SPACING : SPACING * 2;
    while (this.smokeX < x - 26) {
      this.smokeX += spacing;
      this.effects.puff(this.smokeX, y, 'trail', { from: 17, to: 52, life: 1.05, alpha: 0.95, vx: -70 });
    }
  }

  private hide(): void {
    for (const part of [this.body, this.flame, this.glow]) part.setVisible(false);
  }
}
