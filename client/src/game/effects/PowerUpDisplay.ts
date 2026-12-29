import type * as Phaser from 'phaser';
import { SheetKey } from '../config/assets';
import { POWER_UP_COLORS, POWER_UP_KINDS } from '../config/powerups';
import type { PowerUp } from '../entities/PowerUp';
import type { CombatEffects } from './CombatEffects';
import { CombatDepth } from './CombatEffects';
import { CombatTexture } from './combatTextures';
import type { Sheet } from './sheets';
import { openSheet } from './sheets';

const WIDTH = 66;
/** Seconds of the animation after it was collected. */
const COLLECT = 0.34;

/** Draws one power-up: a glowing badge that turns, and the pop when it is collected. */
export class PowerUpDisplay {
  private readonly halo: Phaser.GameObjects.Image;
  private readonly badge: Phaser.GameObjects.Image;
  private readonly sheet: Sheet;
  private readonly effects: CombatEffects;
  private collecting = 0;
  private glintTime = 0;

  constructor(scene: Phaser.Scene, effects: CombatEffects) {
    this.effects = effects;
    this.sheet = openSheet(scene, SheetKey.PowerUps);
    this.halo = scene.add.image(0, 0, CombatTexture.Halo).setDepth(CombatDepth.PowerUps - 0.1);
    this.badge = scene.add.image(0, 0, SheetKey.PowerUps, 0).setDepth(CombatDepth.PowerUps);
    this.hide();
  }

  collect(): void {
    this.collecting = COLLECT;
  }

  /** `player` is where a collected power-up flies to. */
  update(
    powerUp: Readonly<PowerUp>,
    player: { readonly x: number; readonly y: number },
    seconds: number,
    still: boolean,
  ): void {
    if (powerUp.active) this.float(powerUp, seconds, still);
    else if (this.collecting > 0) this.pop(powerUp, player, seconds);
    else this.hide();
  }

  private float(powerUp: Readonly<PowerUp>, seconds: number, still: boolean): void {
    const { x, y, age, kind } = powerUp;
    this.collecting = 0;
    const turn = still ? 0 : Math.sin(age * 2.1);
    const pulse = still ? 1 : 1 + Math.sin(age * 5) * 0.07;
    this.badge.setPosition(x, y).setAlpha(1).setVisible(true);
    this.show(kind, turn, 1);
    this.halo
      .setPosition(x, y)
      .setDisplaySize(WIDTH * 2.5 * pulse, WIDTH * 2.5 * pulse)
      .setRotation(still ? 0 : age * 0.7)
      .setTint(POWER_UP_COLORS[kind])
      .setAlpha(0.95)
      .setVisible(true);

    this.glintTime -= seconds;
    if (this.glintTime > 0 || !this.effects.rich) return;
    this.glintTime = 0.13;
    this.effects.glint(x, y, WIDTH * 0.6, POWER_UP_COLORS[kind]);
  }

  /** Jumps up a little and shrinks into the aircraft. */
  private pop(
    { x, y, kind }: Readonly<PowerUp>,
    player: { readonly x: number; readonly y: number },
    seconds: number,
  ): void {
    this.collecting -= seconds;
    const t = 1 - Math.max(0, this.collecting) / COLLECT;
    const pull = t * t;
    this.badge
      .setPosition(x + (player.x - x) * pull, y + (player.y - y) * pull - Math.sin(t * Math.PI) * 26)
      .setAlpha(1 - t ** 4);
    this.show(kind, 0, t < 0.35 ? 1 + t * 1.3 : 1.45 * (1 - (t - 0.35) / 0.65) ** 0.8);
    this.halo.setVisible(false);
  }

  private show(kind: PowerUp['kind'], turn: number, size: number): void {
    const { columns, width, height } = this.sheet;
    const middle = (columns - 1) / 2;
    const row = POWER_UP_KINDS.indexOf(kind);
    this.badge
      .setFrame(row * columns + Math.round(middle + turn * middle))
      .setDisplaySize(WIDTH * size, (WIDTH * size * height) / width);
  }

  private hide(): void {
    this.halo.setVisible(false);
    this.badge.setVisible(false);
  }
}
