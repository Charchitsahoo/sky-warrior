import type * as Phaser from 'phaser';
import { EffectTexture, flameFrame } from '../backdrop/effectTextures';
import { SheetKey } from '../config/assets';
import type { ShellStyle } from '../config/enemies';
import type { Shell } from '../systems/EnemyFire';
import type { CombatEffects } from './CombatEffects';
import { CombatDepth } from './CombatEffects';
import { CombatTexture } from './combatTextures';
import { openSheet } from './sheets';

const LOOKS: Readonly<Record<Exclude<ShellStyle, 'rocket'>, { texture: string; width: number; height: number }>> = {
  bolt: { texture: CombatTexture.Bolt, width: 46, height: 17 },
  orb: { texture: CombatTexture.Orb, width: 27, height: 27 },
  heavy: { texture: CombatTexture.Heavy, width: 42, height: 42 },
};
const ROCKET = { length: 58, flames: 8, smoke: 0.045 } as const;

/** Draws everything that enemies have fired. All of it is pink, so pink always means danger. */
export class ShellDisplay {
  private readonly images: Phaser.GameObjects.Image[];
  /** Rockets have an engine as well. There are never many, so they share a few flames. */
  private readonly flames: Phaser.GameObjects.Image[];
  private readonly rocketHeight: number;
  private readonly rocketFrames: number;
  private readonly effects: CombatEffects;
  private smokeTime = 0;

  constructor(scene: Phaser.Scene, count: number, effects: CombatEffects) {
    this.effects = effects;
    const sheet = openSheet(scene, SheetKey.Rocket);
    this.rocketHeight = (ROCKET.length * sheet.height) / sheet.width;
    this.rocketFrames = sheet.count;
    this.images = Array.from({ length: count }, () =>
      scene.add.image(0, 0, CombatTexture.Orb).setDepth(CombatDepth.Shells).setVisible(false),
    );
    this.flames = Array.from({ length: ROCKET.flames }, () =>
      scene.add
        .image(0, 0, EffectTexture.Flame)
        .setOrigin(0.985, 0.5)
        .setDepth(CombatDepth.Shells - 0.1)
        .setTint(0xff8ac0)
        .setVisible(false),
    );
  }

  update(shells: readonly Readonly<Shell>[], seconds: number, clock: number): void {
    let rockets = 0;
    this.smokeTime -= seconds;
    const smoke = this.smokeTime <= 0;
    if (smoke) this.smokeTime = ROCKET.smoke * (this.effects.rich ? 1 : 2);
    shells.forEach((shell, i) => {
      const image = this.images[i];
      if (!image) return;
      if (!shell.active) {
        if (image.visible) image.setVisible(false);
        return;
      }
      if (shell.style === 'rocket') {
        this.drawRocket(shell, image, this.flames[rockets++], clock, smoke);
        return;
      }
      const { texture, width, height } = LOOKS[shell.style];
      // Grows out of the barrel, and heavy shells pulse.
      const size = Math.min(1, 0.45 + shell.age * 7) * (shell.style === 'heavy' ? 1 + 0.07 * Math.sin(clock * 19 + i) : 1);
      image
        .setTexture(texture)
        .setPosition(shell.x, shell.y)
        .setRotation(shell.style === 'bolt' ? Math.atan2(shell.vy, shell.vx) : 0)
        .setDisplaySize(width * size, height * size)
        .setVisible(true);
    });
    for (let i = rockets; i < this.flames.length; i++) this.flames[i]?.setVisible(false);
  }

  private drawRocket(
    shell: Readonly<Shell>,
    image: Phaser.GameObjects.Image,
    flame: Phaser.GameObjects.Image | undefined,
    clock: number,
    smoke: boolean,
  ): void {
    const rotation = Math.atan2(shell.vy, shell.vx);
    image
      .setTexture(SheetKey.Rocket, Math.floor(shell.age * 14) % this.rocketFrames)
      .setPosition(shell.x, shell.y)
      .setRotation(rotation)
      .setDisplaySize(ROCKET.length, this.rocketHeight)
      .setVisible(true);
    const x = shell.x - Math.cos(rotation) * ROCKET.length * 0.46;
    const y = shell.y - Math.sin(rotation) * ROCKET.length * 0.46;
    flame
      ?.setFrame(flameFrame(clock, shell.y))
      .setPosition(x, y)
      .setRotation(rotation)
      .setDisplaySize(54 + 9 * Math.sin(clock * 67), 20)
      .setVisible(true);
    if (smoke) this.effects.puff(x, y, 'dark', { from: 12, to: 40, life: 0.7, alpha: 0.6, vx: -40 });
  }
}
