import type * as Phaser from 'phaser';
import { EMP } from '../config/powerups';
import type { Combat } from '../systems/Combat';
import { CombatDepth } from './CombatEffects';
import { CombatTexture } from './combatTextures';

/** The ring keeps glowing for a moment after the wave has stopped. */
const AFTERGLOW = 0.28;

/** The shock wave of the EMP blast: two electric rings that turn against each other. */
export class EmpDisplay {
  private readonly rings: Phaser.GameObjects.Image[];
  private glow = 0;

  constructor(scene: Phaser.Scene) {
    this.rings = [0, 1].map(() =>
      scene.add.image(0, 0, CombatTexture.Shock).setDepth(CombatDepth.Light).setVisible(false),
    );
  }

  update({ pulse }: Combat, seconds: number): void {
    this.glow = pulse.active ? AFTERGLOW : Math.max(0, this.glow - seconds);
    const share = this.glow / AFTERGLOW;
    const grown = pulse.radius / EMP.radius;
    // The bright line of the picture is a little inside its edge.
    const size = (pulse.radius * 2) / 0.9 + (1 - share) * 60;
    this.rings.forEach((ring, i) => {
      ring.setVisible(this.glow > 0);
      if (this.glow <= 0) return;
      ring
        .setPosition(pulse.x, pulse.y)
        .setDisplaySize(size * (1 - i * 0.07), size * (1 - i * 0.07))
        .setRotation((i ? -1.4 : 1) * grown * 1.5)
        .setAlpha(share * (1 - i * 0.35));
    });
  }
}
