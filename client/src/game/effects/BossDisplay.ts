import * as Phaser from 'phaser';
import { EffectTexture, flameFrame } from '../backdrop/effectTextures';
import { SheetKey } from '../config/assets';
import type { AttackName, BossKind } from '../config/bosses';
import { BOSSES, LANCE } from '../config/bosses';
import type { BossModel, DangerLine } from '../entities/BossModel';
import type { Combat } from '../systems/Combat';
import type { CombatEffects } from './CombatEffects';
import type { Explosions } from './Explosions';
import { CombatDepth } from './CombatEffects';
import { CombatTexture } from './combatTextures';
import type { Sheet } from './sheets';
import { openSheet } from './sheets';

interface Look {
  sheet: SheetKey;
  /** Length and height of the engine flame. 0 if the engines cannot be seen. */
  flame: { length: number; height: number };
  /** Which guns glow before an attack. */
  charging: Partial<Record<AttackName, readonly string[]>>;
  /** Places that burn, one after the other, when the health falls below a share. */
  burns: readonly { below: number; x: number; y: number }[];
}

const LOOKS: Readonly<Record<BossKind, Look>> = {
  ironclad: {
    sheet: SheetKey.Ironclad,
    flame: { length: 0, height: 0 },
    charging: {
      broadside: ['top', 'chin'], barrage: ['nose'], hose: ['chin', 'bridge'], rockets: ['rockets'], drones: ['bay'],
    },
    burns: [
      { below: 0.7, x: 70, y: 0 }, { below: 0.5, x: -120, y: 6 }, { below: 0.33, x: 10, y: -30 },
      { below: 0.18, x: 170, y: 10 },
    ],
  },
  obsidian: {
    sheet: SheetKey.Obsidian,
    flame: { length: 150, height: 40 },
    charging: { needles: ['near', 'far'], spiral: ['core'], rings: ['core'], curtain: ['core'], lance: ['nose'] },
    burns: [
      { below: 0.7, x: 90, y: -30 }, { below: 0.5, x: -30, y: -40 }, { below: 0.36, x: 40, y: 40 },
      { below: 0.18, x: 120, y: -10 },
    ],
  },
};

const PINK = 0xff3d9a;
const FLASH = 0.06;
/** Seconds from the last hit to the final explosion. */
const FALL_TIME = 2.7;
/** The boss passes by in the distance while it is announced. */
const DISTANT = { width: 0.36, height: 0.27, tint: 0x8fb0d4 } as const;

interface Moment {
  clock: number;
  tint: number;
  still: boolean;
  width: number;
  height: number;
}

export interface BossActions {
  /** From 0 to 1. */
  shake: (strength: number) => void;
  /** The final explosion. */
  bossGone: (kind: BossKind, tier: number) => void;
}

/** Draws a boss: its approach, attacks, damage, and its end. There is never more than one. */
export class BossDisplay {
  private readonly body: Phaser.GameObjects.Image;
  /** A bright copy on top. It flashes softly, because a boss is hit many times per second. */
  private readonly flash: Phaser.GameObjects.Image;
  private readonly flame: Phaser.GameObjects.Image;
  private readonly charges: Phaser.GameObjects.Image[];
  private readonly line: Phaser.GameObjects.Image;
  private readonly beam: Phaser.GameObjects.Image;
  private readonly source: Phaser.GameObjects.Image;
  private readonly arcs: Phaser.GameObjects.Image;
  private readonly glow: Phaser.GameObjects.Image;
  private readonly contrails: Phaser.GameObjects.Image[];
  private readonly sheets: Readonly<Record<BossKind, Sheet>>;
  private readonly effects: CombatEffects;
  private readonly explosions: Explosions;
  private readonly actions: BossActions;
  private model: BossModel | null = null;
  private flashTime = 0;
  private burnTime = 0;
  private falling = 0;
  private rotation = 0;
  private arrived = false;
  private gatherTime = 0;
  private wasBurning = false;
  private wasDashing = false;

  constructor(
    scene: Phaser.Scene,
    effects: CombatEffects,
    explosions: Explosions,
    actions: BossActions,
  ) {
    this.effects = effects;
    this.explosions = explosions;
    this.actions = actions;
    this.sheets = {
      ironclad: openSheet(scene, SheetKey.Ironclad),
      obsidian: openSheet(scene, SheetKey.Obsidian),
    };
    const add = (texture: string, depth: number): Phaser.GameObjects.Image =>
      scene.add.image(0, 0, texture).setDepth(depth).setVisible(false);
    this.line = add(CombatTexture.DangerLine, CombatDepth.DangerLine).setOrigin(1, 0.5);
    this.flame = add(EffectTexture.Flame, CombatDepth.Boss - 0.1).setOrigin(0.985, 0.5).setTint(0xff7fbe);
    this.contrails = [0, 1].map(() => add(EffectTexture.Streak, CombatDepth.Boss - 0.2).setOrigin(1, 0.5));
    this.glow = add(EffectTexture.Glow, CombatDepth.Boss + 0.05)
      .setBlendMode(Phaser.BlendModes.ADD)
      .setTint(0xff5aa8);
    this.body = add(SheetKey.Ironclad, CombatDepth.Boss);
    this.flash = add(SheetKey.Ironclad, CombatDepth.Boss + 0.1).setBlendMode(Phaser.BlendModes.ADD);
    this.arcs = add(CombatTexture.Arc, CombatDepth.Boss + 0.2);
    this.charges = [0, 1].map(() => add(CombatTexture.Charge, CombatDepth.Boss + 0.3));
    this.beam = add(CombatTexture.DangerBeam, CombatDepth.Shells).setOrigin(1, 0.5);
    this.source = add(CombatTexture.Charge, CombatDepth.Shells + 0.1);
  }

  show(model: BossModel): void {
    this.model = model;
    this.falling = 0;
    this.flashTime = 0;
    this.rotation = 0;
    this.arrived = false;
    for (const image of [this.body, this.flash]) image.setTexture(LOOKS[model.kind].sheet, 0).setAlpha(1).setFlipX(false);
    this.body.setDepth(CombatDepth.Boss).setVisible(true);
  }

  /** The kind of boss that is falling right now. */
  get dying(): BossKind | null {
    return this.model && this.falling > 0 ? this.model.kind : null;
  }

  hurt(): void {
    this.flashTime = FLASH;
  }

  /** A part of the armour breaks off. */
  stagger(): void {
    if (!this.model) return;
    const { box, vx, vy } = this.model;
    this.explosions.at('stagger', box.x, box.y, vx, vy);
    for (const share of [-0.34, 0.32]) {
      this.explosions.at('rocket', box.x + box.width * share, box.y + (Math.random() - 0.5) * box.height);
    }
  }

  /** The last hit: it falls burning, and explodes a little later. */
  shootDown(): void {
    if (!this.model) return;
    this.falling = FALL_TIME;
    const { x, y } = this.model.box;
    this.explosions.at('stagger', x, y, this.model.vx, this.model.vy);
    this.effects.wave(x, y, 980, 0.8);
    const { line, beam, source, arcs, flame, glow, contrails, charges } = this;
    for (const part of [line, beam, source, arcs, flame, glow, ...contrails, ...charges]) part.setVisible(false);
  }

  update(combat: Combat, seconds: number, moment: Moment): void {
    const { model } = this;
    if (!model) {
      this.passBy(combat, moment);
      return;
    }
    if (this.falling > 0) {
      this.fall(model, seconds, moment);
      return;
    }
    this.drawBody(model, seconds, moment);
    this.drawCharge(model, seconds, moment);
    this.drawDanger(model, model.danger, moment);
    this.announceAttacks(model, moment);
    this.burn(model, seconds);
    if (!this.arrived && !model.entering) {
      // The air is pushed aside when it brakes.
      this.arrived = true;
      this.effects.wave(model.box.x, model.box.y, 900, 0.7);
      this.effects.ring(model.box.x, model.box.y, 700, 0.55, 0xffffff);
      this.actions.shake(0.75);
    } else if (model.entering && !moment.still) {
      this.actions.shake(seconds * 1.5);
    }
  }

  private passBy(combat: Combat, { width, height, still }: Moment): void {
    const { warning } = combat;
    // The first and last part belong to the text on the screen alone.
    const share = warning ? (warning.share - 0.12) / 0.8 : -1;
    const visible = share > 0 && share < 1 && !still;
    this.body.setVisible(visible);
    if (!visible || !warning) return;
    const sheet = this.sheets[warning.boss];
    const size = BOSSES[warning.boss].width * DISTANT.width;
    this.body
      .setTexture(LOOKS[warning.boss].sheet, Math.floor(sheet.count / 2))
      .setFlipX(true)
      .setDepth(CombatDepth.Distant)
      .setRotation(-0.04)
      .setPosition(-size + share * (width + size * 2), height * (DISTANT.height - share * 0.05))
      .setDisplaySize(size, (size * sheet.height) / sheet.width)
      .setTint(DISTANT.tint)
      .setAlpha(0.92);
  }

  private drawBody(model: BossModel, seconds: number, { clock, tint, still }: Moment): void {
    const { width } = model.stats;
    const sheet = this.sheets[model.kind];
    const rolls = sheet.rolls ?? [0];
    const limit = rolls.at(-1) || 1;
    const middle = (rolls.length - 1) / 2;
    const bank = Phaser.Math.Clamp(-model.vy * 0.1, -limit, limit);
    const frame = Math.round(middle + (bank / limit) * middle);
    const height = (width * sheet.height) / sheet.width;
    const wanted = Phaser.Math.Clamp((-model.vy / 900) * (model.dashing ? 0 : 1), -0.16, 0.16);
    this.rotation += (wanted - this.rotation) * (1 - Math.exp(-6 * seconds));
    const rumble = model.staggered && !still ? Math.sin(clock * 70) * 4 : 0;
    const [x, y] = [model.x + rumble, model.y];
    this.body.setFrame(frame).setPosition(x, y).setDisplaySize(width, height).setRotation(this.rotation);
    this.body.setTint(model.disabled ? 0x7f8bb8 : tint);

    this.flashTime = Math.max(0, this.flashTime - seconds);
    this.flash
      .setVisible(this.flashTime > 0)
      .setFrame(frame)
      .setPosition(x, y)
      .setDisplaySize(width, height)
      .setRotation(this.rotation)
      .setAlpha(still ? 0.25 : 0.55);

    this.arcs
      .setVisible(model.disabled)
      .setPosition(model.box.x, model.box.y)
      .setDisplaySize(width * 0.9, height * 0.9)
      .setRotation(still ? 0 : Math.floor(clock * 16) * 1.7);

    const { length, height: flameHeight } = LOOKS[model.kind].flame;
    const nozzle = sheet.anchors?.[frame]?.nozzle;
    const running = length > 0 && nozzle !== undefined && !model.disabled;
    for (const part of [this.flame, this.glow, ...this.contrails]) part.setVisible(running);
    if (!running) return;
    const power = model.dashing ? 2.4 : 0.75 + Phaser.Math.Clamp(-model.vx / 500, 0, 1);
    const [atX, atY] = [x + (nozzle[0] - 0.5) * width, y + (nozzle[1] - 0.5) * height];
    const light = width * (0.2 + 0.12 * power) * (0.94 + 0.06 * Math.sin(clock * 61));
    this.glow.setPosition(atX, atY).setDisplaySize(light, light).setAlpha(0.85);
    this.contrails.forEach((contrail, i) => {
      contrail
        .setPosition(atX + 20, atY + (i ? 1 : -1) * height * 0.13)
        .setRotation(Math.PI + this.rotation)
        .setDisplaySize(width * (0.5 + 0.5 * power), 9)
        .setAlpha(0.35)
        .setTint(0xffc4e2);
    });
    this.flame
      .setFrame(flameFrame(clock))
      .setPosition(atX, atY)
      .setRotation(Math.PI + this.rotation)
      .setDisplaySize(length * power * (0.94 + 0.06 * Math.sin(clock * 53)), flameHeight * (model.dashing ? 1.4 : 1));
  }

  private drawCharge(model: BossModel, seconds: number, { clock, still }: Moment): void {
    this.gatherTime -= seconds;
    const gather = this.gatherTime <= 0 && !still;
    if (gather) this.gatherTime = this.effects.rich ? 0.02 : 0.05;
    const guns = model.attack ? LOOKS[model.kind].charging[model.attack] : undefined;
    this.charges.forEach((image, i) => {
      const gun = guns?.[i];
      const power = model.attack === 'lance' ? (model.danger?.share ?? 0) : model.charge;
      const visible = gun !== undefined && power > 0;
      image.setVisible(visible);
      if (!visible) return;
      const { x, y } = model.gun(gun);
      const size = (20 + 86 * power) * (still ? 1 : 1 + 0.12 * Math.sin(clock * 48));
      image.setPosition(x, y).setDisplaySize(size, size).setRotation(clock * 4);
      if (gather) this.effects.gather(x, y, 60 + 90 * power, PINK);
    });
  }

  /** The moment in which a beam or a dash begins has to be felt. */
  private announceAttacks(model: BossModel, { still }: Moment): void {
    const burning = model.danger?.burning ?? false;
    if (burning && !this.wasBurning) {
      const { x, y } = model.gun('nose');
      if (!still) this.effects.light(x, y, 620, 0.22, 0xff7ab8);
      this.effects.ring(x, y, 260, 0.35, 0xffc4e2);
      this.actions.shake(0.6);
    }
    if (model.dashing && !this.wasDashing) {
      this.effects.wave(model.x + model.stats.width * 0.3, model.y, 760, 0.6);
      this.actions.shake(0.7);
    }
    this.wasBurning = burning;
    this.wasDashing = model.dashing;
  }

  /** The line shows exactly the part of the sky that will be hit. */
  private drawDanger(model: BossModel, danger: DangerLine | null, { clock, still }: Moment): void {
    const burning = danger?.burning ?? false;
    const from = model.gun('nose').x;
    this.line.setVisible(danger !== null && !burning && !model.dashing);
    this.beam.setVisible(burning);
    this.source.setVisible(burning);
    if (!danger) return;
    if (burning) {
      const size = LANCE.height * (still ? 1.9 : 1.9 + 0.22 * Math.sin(clock * 90));
      this.beam.setPosition(from, danger.y).setDisplaySize(from + 80, size);
      this.source.setPosition(from, danger.y).setDisplaySize(size * 1.9, size * 1.9).setRotation(clock * 9);
      // The air burns along the whole beam.
      const along = Math.random() * from;
      this.effects.glint(along, danger.y, LANCE.height * 0.6, 0xff8ac4);
      this.effects.spray(from, danger.y, 1, 500, { direction: Math.PI, spread: 0.8, size: 4 });
      if (!still) this.actions.shake(0.035);
      return;
    }
    const height = danger.attack === 'lance' ? LANCE.height : model.box.height;
    const blink = danger.locked && !still ? 0.72 + 0.28 * Math.sign(Math.sin(clock * 38)) : 0.4 + 0.35 * danger.share;
    this.line.setPosition(from + 10, danger.y).setDisplaySize(from + 90, height).setAlpha(blink).setTint(danger.locked ? 0xffffff : 0xffc4de);
  }

  /** Fire and smoke where it has been hit. The worse it is, the more places burn. */
  private burn(model: BossModel, seconds: number): void {
    this.burnTime -= seconds;
    if (this.burnTime > 0) return;
    this.burnTime = this.effects.rich ? 0.06 : 0.12;
    for (const { below, x, y } of LOOKS[model.kind].burns) {
      if (model.health > below) return;
      if (Math.random() < 0.08) this.effects.crackle(model.x + x + (Math.random() - 0.5) * 120, model.y + y);
      const at = [model.x + x + Math.random() * 14, model.y + y] as const;
      this.effects.puff(...at, 'dark', { from: 30, to: 120, life: 1, alpha: 0.72, vx: 170, vy: -55 });
      this.effects.flame(...at, 46 + Math.random() * 26, 130);
    }
  }

  private fall(model: BossModel, seconds: number, { tint, still }: Moment): void {
    const { width, hitbox } = model.stats;
    const before = this.falling;
    this.falling = Math.max(0, this.falling - seconds);
    const over = 1 - this.falling / FALL_TIME;
    model.vx += (-60 - model.vx) * (1 - Math.exp(-2 * seconds));
    model.vy = 26 + 150 * over ** 2;
    model.x += model.vx * seconds;
    model.y += model.vy * seconds;
    this.rotation -= seconds * 0.075;
    this.body
      .setPosition(model.x + (Math.random() - 0.5) * 7 * over, model.y)
      .setRotation(this.rotation)
      .setTint(over > 0.55 ? 0x8d8078 : tint);
    this.flash.setVisible(false);

    // One explosion after the other, faster and faster.
    const every = 0.21 - 0.09 * over;
    if (Math.floor(before / every) !== Math.floor(this.falling / every)) {
      const x = model.x + (Math.random() - 0.5) * hitbox.width * 0.95;
      const y = model.y + (Math.random() - 0.5) * hitbox.height * 0.9;
      this.explosions.at(Math.random() < 0.4 ? 'scout' : 'rocket', x, y, model.vx, model.vy);
      this.effects.fireball(x, y, 130 + Math.random() * 120, 0.7, model.vx, model.vy * 0.5);
    }
    this.burn(model, seconds);
    if (this.falling > 0) return;
    this.explosions.at('boss', model.x, model.y, model.vx, 0, still);
    // The hull breaks into three parts that explode on their own.
    for (const share of [-0.32, 0.05, 0.34]) {
      this.explosions.at('bomber', model.x + width * share, model.y, share * 700, -120, true);
    }
    this.effects.wave(model.x, model.y, 900, 0.5);
    this.model = null;
    this.body.setVisible(false);
    this.actions.bossGone(model.kind, model.tier);
  }
}
