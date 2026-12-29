import type * as Phaser from 'phaser';
import type { Combat } from '../systems/Combat';
import { CombatDepth } from './CombatEffects';
import { CombatTexture } from './combatTextures';

const SIZE = { width: 288, height: 176 } as const;
const APPEAR = 0.22;
/** For the last seconds it flickers as a warning. */
const WARNING = 1.3;
const FLASH = 0.18;

/** The energy shield around the player's aircraft. */
export class ShieldDisplay {
  private readonly bubble: Phaser.GameObjects.Image;
  /** From 0 (gone) to 1 (completely there). */
  private presence = 0;
  private flash = 0;

  constructor(scene: Phaser.Scene) {
    this.bubble = scene.add
      .image(0, 0, CombatTexture.Shield)
      .setDepth(CombatDepth.Shield)
      .setVisible(false);
  }

  hit(): void {
    this.flash = FLASH;
  }

  update(
    combat: Combat,
    player: { readonly x: number; readonly y: number },
    seconds: number,
    clock: number,
    still: boolean,
  ): void {
    const left = combat.buffs.left('shield');
    const wanted = left > 0 && !combat.health.destroyed;
    const step = seconds / APPEAR;
    this.presence = Math.min(1, Math.max(0, this.presence + (wanted ? step : -step)));
    this.flash = Math.max(0, this.flash - seconds);
    this.bubble.setVisible(this.presence > 0);
    if (this.presence === 0) return;

    const ending = wanted && left < WARNING;
    const flicker = still ? 0.6 : Math.sin(clock * 30) > 0 ? 1 : 0.35;
    const breath = still ? 0 : Math.sin(clock * 4) * 0.015;
    // Opens a little too far at first and breaks outwards at the end.
    const size = wanted
      ? 0.6 + 0.4 * this.presence + 0.12 * Math.sin(this.presence * Math.PI)
      : 1.25 - 0.25 * this.presence;
    const hit = this.flash / FLASH;
    this.bubble
      .setPosition(player.x + 4, player.y + 2)
      .setDisplaySize(SIZE.width * (size + breath + hit * 0.06), SIZE.height * (size + breath + hit * 0.06))
      .setAlpha(this.presence * (ending ? flicker : 0.86 + hit * 0.14));
    if (hit > 0.4 && !still) this.bubble.setTintFill(0xf0faff);
    else this.bubble.clearTint();
  }
}
