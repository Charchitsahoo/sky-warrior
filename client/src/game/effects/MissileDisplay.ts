import * as Phaser from 'phaser';
import { EffectTexture, flameFrame } from '../backdrop/effectTextures';
import { SheetKey } from '../config/assets';
import { MISSILE } from '../config/combat';
import type { Missile } from '../systems/projectiles';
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
  private burning = false;
  private lastPuff = { x: 0, y: 0 };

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

  /** The engine starts: a burst of smoke behind the missile. */
  private ignite(missile: Readonly<Missile>, x: number, y: number): void {
    this.burning = true;
    this.lastPuff = { x, y };
    if (missile.strike) {
      this.effects.puff(x, y, 'trail', { from: 16, to: 54, life: 0.5, alpha: 0.8, vx: -300 });
      return;
    }
    for (let i = 0; i < 4; i++) {
      this.effects.puff(x - i * 9, y, 'trail', {
        from: 18, to: 66, life: 0.7, alpha: 0.9, vx: -330 + i * 40,
      });
    }
  }

  update(missile: Readonly<Missile>, clock: number, tint: number): void {
    if (!missile.active) {
      this.hide();
      return;
    }
    const burning = missile.strike || missile.age >= MISSILE.dropTime;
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
    if (!this.burning) this.ignite(missile, x, y);
    const power = Math.min(1, (missile.age - (missile.strike ? 0 : MISSILE.dropTime)) * 6);
    const flicker = 0.9 + 0.1 * Math.sin(clock * 71);
    this.flame
      .setFrame(flameFrame(clock, missile.y))
      .setPosition(x, y)
      .setRotation(rotation)
      .setDisplaySize((30 + 62 * power) * flicker, 19 + 3 * flicker);
    this.glow.setPosition(x, y).setDisplaySize(74 * flicker, 74 * flicker).setAlpha(0.75);

    this.leaveTrail(missile.strike, x, y);
  }

  /** Puffs at equal distances along the path, also when it is curved. */
  private leaveTrail(strike: boolean, x: number, y: number): void {
    const spacing = SPACING * (strike ? 1.55 : 1) * (this.effects.rich ? 1 : 2);
    const look = strike
      ? { from: 25, to: 58, life: 0.85, alpha: 1, vx: -70 }
      : { from: 17, to: 52, life: 1.05, alpha: 0.95, vx: -70 };
    const [dx, dy] = [x - this.lastPuff.x, y - this.lastPuff.y];
    const distance = Math.hypot(dx, dy);
    // The last bit stays free, so the smoke does not cover the flame.
    const count = Math.floor((distance - 26) / spacing);
    for (let i = 0; i < count; i++) {
      this.lastPuff.x += (dx / distance) * spacing;
      this.lastPuff.y += (dy / distance) * spacing;
      this.effects.puff(this.lastPuff.x, this.lastPuff.y, 'trail', look);
    }
  }

  private hide(): void {
    this.burning = false;
    for (const part of [this.body, this.flame, this.glow]) part.setVisible(false);
  }
}
