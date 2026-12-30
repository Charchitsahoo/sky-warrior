import * as Phaser from 'phaser';
import { EffectTexture, flameFrame } from '../backdrop/effectTextures';
import { SheetKey } from '../config/assets';
import type { EnemyKind } from '../config/enemies';
import type { EnemyModel } from '../entities/EnemyModel';
import { CombatTexture } from './combatTextures';
import type { CombatEffects } from './CombatEffects';
import type { Explosions } from './Explosions';
import { CombatDepth } from './CombatEffects';
import type { Sheet } from './sheets';
import { openSheet } from './sheets';

interface Look {
  sheet: SheetKey;
  /** Length of the engine flame, as a share of the aircraft's length. */
  flame: number;
  /** Seconds it burns and falls after it was shot down. */
  fall: number;
}

const LOOKS: Readonly<Record<EnemyKind, Look>> = {
  scout: { sheet: SheetKey.Scout, flame: 0.3, fall: 0.5 },
  interceptor: { sheet: SheetKey.Interceptor, flame: 0.34, fall: 0.75 },
  // Its engines are hidden behind the wing.
  bomber: { sheet: SheetKey.Bomber, flame: 0, fall: 1.7 },
  kamikaze: { sheet: SheetKey.Kamikaze, flame: 0.5, fall: 0.3 },
  elite: { sheet: SheetKey.Elite, flame: 0.36, fall: 1.1 },
};

const MAX_BANK = 24;
/** Colour of an aircraft without power. */
const DARK = 0x7f8bb8;
const FLASH = 0.05;
const BAR_TIME = 2.4;
const BAR_HEIGHT = 5;

/**
 * Draws one enemy: aircraft, engine flame, health bar and, when it is shot down, the
 * burning wreck. The scene creates a fixed number of these and hands them out again.
 */
export class EnemyDisplay {
  private readonly body: Phaser.GameObjects.Image;
  private readonly flame: Phaser.GameObjects.Image;
  private readonly glow: Phaser.GameObjects.Image;
  /** Condensation behind the engine. */
  private readonly contrail: Phaser.GameObjects.Image;
  /** Lightning while its systems are knocked out. */
  private readonly arcs: Phaser.GameObjects.Image;
  /** Grows at the muzzle before it shoots, or on the nose of a flying bomb. */
  private readonly charge: Phaser.GameObjects.Image;
  private readonly bar: Phaser.GameObjects.Rectangle;
  private readonly level: Phaser.GameObjects.Rectangle;
  private readonly sheets: Readonly<Record<EnemyKind, Sheet>>;
  private readonly effects: CombatEffects;
  private readonly explosions: Explosions;
  private model: EnemyModel | null = null;
  private falling = false;
  private rotation = 0;
  private spin = 0;
  private timer = 0;
  private flash = 0;
  private barTime = 0;
  private smokeTime = 0;
  private arcTime = 0;

  constructor(scene: Phaser.Scene, effects: CombatEffects, explosions: Explosions) {
    this.effects = effects;
    this.explosions = explosions;
    this.sheets = {
      scout: openSheet(scene, SheetKey.Scout),
      interceptor: openSheet(scene, SheetKey.Interceptor),
      bomber: openSheet(scene, SheetKey.Bomber),
      kamikaze: openSheet(scene, SheetKey.Kamikaze),
      elite: openSheet(scene, SheetKey.Elite),
    };
    this.flame = scene.add
      .image(0, 0, EffectTexture.Flame)
      .setOrigin(0.985, 0.5)
      .setDepth(CombatDepth.Enemies - 0.1);
    this.contrail = scene.add
      .image(0, 0, EffectTexture.Streak)
      .setOrigin(1, 0.5)
      .setDepth(CombatDepth.Enemies - 0.2);
    this.glow = scene.add
      .image(0, 0, EffectTexture.Glow)
      .setBlendMode(Phaser.BlendModes.ADD)
      .setTint(0xff8a4a)
      .setDepth(CombatDepth.Enemies + 0.05);
    this.body = scene.add.image(0, 0, SheetKey.Scout, 0).setDepth(CombatDepth.Enemies);
    this.arcs = scene.add.image(0, 0, CombatTexture.Arc).setDepth(CombatDepth.Enemies + 0.1);
    this.charge = scene.add.image(0, 0, CombatTexture.Charge).setDepth(CombatDepth.Enemies + 0.2);
    this.bar = scene.add.rectangle(0, 0, 10, BAR_HEIGHT + 3, 0x0a1a30, 0.75);
    this.level = scene.add.rectangle(0, 0, 10, BAR_HEIGHT, 0xffffff).setOrigin(0, 0.5);
    this.bar.setDepth(CombatDepth.Bars);
    this.level.setDepth(CombatDepth.Bars + 0.1);
    this.hide();
  }

  get free(): boolean {
    return this.model === null;
  }

  show(model: EnemyModel): void {
    this.model = model;
    this.falling = false;
    this.flash = 0;
    this.barTime = 0;
    this.smokeTime = 0;
    this.rotation = 0;
    this.body.setTexture(LOOKS[model.kind].sheet, 0).setDepth(CombatDepth.Enemies).setVisible(true);
    this.showEngine(LOOKS[model.kind].flame > 0);
  }

  hide(): void {
    this.model = null;
    const { body, flame, glow, contrail, arcs, charge, bar, level } = this;
    for (const part of [body, flame, glow, contrail, arcs, charge, bar, level]) part.setVisible(false);
  }

  /** `flash` is false for damage that comes in many small steps. */
  hurt(flash: boolean): void {
    if (flash) this.flash = FLASH;
    this.barTime = BAR_TIME;
  }

  /** Turns it into a wreck that burns, tumbles and finally breaks up. */
  shootDown(): void {
    if (!this.model) return;
    this.falling = true;
    this.timer = LOOKS[this.model.kind].fall;
    // Falls nose first. Small aircraft tumble, a bomber only leans over.
    this.spin = this.model.kind === 'bomber' ? -0.28 : -1.6 - Math.random() * 2;
    this.body.setDepth(CombatDepth.Wreck);
    this.showEngine(false);
    this.arcs.setVisible(false);
    this.charge.setVisible(false);
    this.bar.setVisible(false);
    this.level.setVisible(false);
  }

  update(seconds: number, clock: number, tint: number, still: boolean): void {
    const { model, body } = this;
    if (!model) return;
    if (this.falling) this.fall(model, seconds, still);
    if (!this.model) return;

    const { width } = model.stats;
    const sheet = this.sheets[model.kind];
    const rolls = sheet.rolls ?? [0];
    const middle = (rolls.length - 1) / 2;
    const bank = this.falling
      ? -MAX_BANK * Math.min(1, Math.abs(this.rotation) * 2)
      : Phaser.Math.Clamp(-model.vy * 0.17, -MAX_BANK, MAX_BANK);
    const frame = Math.round(middle + (bank / MAX_BANK) * middle);
    const height = (width * sheet.height) / sheet.width;
    // Counts as moving forward, so an aircraft that only sidesteps does not point downwards.
    if (!this.falling) this.rotation = Math.atan2(-model.vy, Math.max(-model.vx, 330)) * 0.45;

    this.flash = Math.max(0, this.flash - seconds);
    body
      .setFrame(frame)
      .setPosition(model.x, model.y)
      .setDisplaySize(width, height)
      .setRotation(this.rotation);
    if (this.flash > 0 && !still) body.setTintFill(0xfff1dc);
    else body.setTint(this.falling ? 0x8d8078 : model.disabled ? DARK : tint);

    if (this.falling) return;
    if (model.disabled) this.showEngine(false);
    else this.drawFlame(model, sheet, frame, height, clock);
    this.drawArcs(model, seconds, still);
    this.drawCharge(model, clock, still);
    this.drawBar(model, seconds, height);
    this.showDamage(model, seconds, width);
  }

  private showEngine(visible: boolean): void {
    for (const part of [this.flame, this.glow, this.contrail]) part.setVisible(visible);
  }

  /** Smoke at half its health, then sparks, and fire shortly before the end. */
  private showDamage(model: EnemyModel, seconds: number, width: number): void {
    if (model.health >= 0.5) return;
    this.trail(model.x + width * 0.2, model.y, seconds, width * 0.09);
    if (Math.random() < seconds * 3.5) {
      this.effects.crackle(model.x + (Math.random() - 0.3) * width * 0.6, model.y);
    }
    if (model.health < 0.28 && Math.random() < seconds * 26) {
      this.effects.flame(model.x + width * (0.08 + Math.random() * 0.16), model.y, width * 0.16, 60);
    }
  }

  private drawCharge(model: EnemyModel, clock: number, still: boolean): void {
    const { charge, muzzle } = model;
    this.charge.setVisible(charge > 0);
    if (charge === 0) return;
    const size = (12 + 0.24 * model.stats.width * charge) * (still ? 1 : 1 + 0.14 * Math.sin(clock * 50));
    this.charge.setPosition(muzzle.x, muzzle.y).setDisplaySize(size, size).setRotation(clock * 5);
  }

  private drawArcs(model: EnemyModel, seconds: number, still: boolean): void {
    this.arcs.setVisible(model.disabled);
    if (!model.disabled) return;
    const { width } = model.stats;
    this.arcs.setPosition(model.x, model.y);
    this.arcTime -= seconds;
    if (this.arcTime > 0) return;
    // Jumps to another place several times per second.
    this.arcTime = still ? 1 : 0.06;
    this.arcs
      .setDisplaySize(width * (0.75 + Math.random() * 0.3), width * (0.4 + Math.random() * 0.15))
      .setRotation((Math.random() - 0.5) * 0.7)
      .setFlip(Math.random() < 0.5, Math.random() < 0.5)
      .setAlpha(still ? 0.8 : 0.55 + Math.random() * 0.45);
  }

  private drawFlame(
    model: EnemyModel,
    sheet: Sheet,
    frame: number,
    height: number,
    clock: number,
  ): void {
    const share = LOOKS[model.kind].flame;
    const nozzle = sheet.anchors?.[frame]?.nozzle;
    if (!share || !nozzle) return;
    const { width } = model.stats;
    const x = (nozzle[0] - 0.5) * width;
    const y = (nozzle[1] - 0.5) * height;
    const [cos, sin] = [Math.cos(this.rotation), Math.sin(this.rotation)];
    // An elite also flies backwards, but its engines never go out.
    const power = Math.min(1.9, Math.max(0.55, -model.vx / model.stats.speed));
    const flicker = 0.92 + 0.08 * Math.sin(clock * 47 + model.stats.width + model.y * 0.02);
    this.showEngine(true);
    const [atX, atY] = [model.x + x * cos - y * sin, model.y + x * sin + y * cos];
    const direction = this.rotation + Math.PI;
    this.flame
      .setFrame(flameFrame(clock, width + model.y))
      .setPosition(atX, atY)
      .setRotation(direction)
      .setDisplaySize(width * share * power * flicker, width * 0.085);
    this.glow
      .setPosition(atX, atY)
      .setDisplaySize(width * 0.24 * power * flicker, width * 0.24 * power * flicker)
      .setAlpha(0.7);
    this.contrail
      .setPosition(atX, atY)
      .setRotation(direction)
      .setDisplaySize(width * 1.15 * power, width * 0.05)
      .setAlpha(0.3);
  }

  private drawBar(model: EnemyModel, seconds: number, height: number): void {
    this.barTime = Math.max(0, this.barTime - seconds);
    const visible = this.barTime > 0;
    this.bar.setVisible(visible);
    this.level.setVisible(visible);
    if (!visible) return;
    const length = model.stats.width * 0.42;
    const y = model.y - Math.min(height * 0.5, 62) - 8;
    const alpha = Math.min(1, this.barTime * 3);
    this.bar.setPosition(model.x, y).setSize(length + 3, BAR_HEIGHT + 3).setAlpha(alpha);
    this.level
      .setPosition(model.x - length / 2, y)
      .setSize(Math.max(2, length * model.health), BAR_HEIGHT)
      .setFillStyle(model.health > 0.35 ? 0xffb454 : 0xff5a4a)
      .setAlpha(alpha);
  }

  private fall(model: EnemyModel, seconds: number, still: boolean): void {
    const { width } = model.stats;
    const before = this.timer;
    this.timer -= seconds;
    model.vy += 520 * seconds * (model.kind === 'bomber' ? 0.3 : 1);
    model.x += model.vx * 0.9 * seconds;
    model.y += model.vy * seconds;
    this.rotation += this.spin * seconds;
    this.trail(model.x, model.y, seconds, width * 0.13);

    // A large aircraft explodes in several places on its way down.
    const every = 0.34;
    if (model.kind === 'bomber' && Math.floor(before / every) !== Math.floor(this.timer / every)) {
      const along = (Math.random() - 0.5) * width * 0.7;
      const at = [model.x + along, model.y - along * this.rotation] as const;
      this.explosions.at('rocket', ...at, model.vx * 0.5, model.vy * 0.5);
    }
    if (this.timer > 0) return;
    this.explosions.at(model.kind, model.x, model.y, model.vx, model.vy, still);
    this.hide();
  }

  private trail(x: number, y: number, seconds: number, size: number): void {
    this.smokeTime -= seconds;
    if (this.smokeTime > 0) return;
    this.smokeTime = this.effects.rich ? 0.045 : 0.09;
    this.effects.puff(x, y, 'dark', { from: size, to: size * 3, life: 0.7, alpha: 0.55, vx: 40 });
    if (this.falling) this.effects.flame(x, y, size * 2);
  }
}
