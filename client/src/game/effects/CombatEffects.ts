import * as Phaser from 'phaser';
import { EffectTexture } from '../backdrop/effectTextures';
import { SheetKey } from '../config/assets';
import { CombatTexture, createCombatTextures } from './combatTextures';
import { ParticlePool } from './ParticlePool';
import { openSheet } from './sheets';

/** Drawing order. The player's aircraft is at 30. */
export const CombatDepth = {
  Smoke: 26,
  Wreck: 27,
  Enemies: 28,
  FarGun: 29,
  Missiles: 31,
  NearGun: 32,
  Debris: 33,
  Fire: 34,
  Fireballs: 35,
  Sparks: 36,
  Light: 37,
  Bars: 38,
} as const;

/** The world streams past, so everything that floats in the air drifts to the left. */
const WIND = -150;

/** `trail` is a little darker than a cloud, so it stays visible in front of one. */
const SMOKE = { white: 0xf2f4f6, trail: 0xc6ccd4, grey: 0x9b9893, dark: 0x4b4643 } as const;
type SmokeColor = keyof typeof SMOKE;

interface Fireball {
  image: Phaser.GameObjects.Image;
  age: number;
  life: number;
  vx: number;
  vy: number;
}

const vary = (amount: number): number => (Math.random() * 2 - 1) * amount;

/**
 * Everything that burns, smokes, sparks and breaks. All pictures come from pools of a
 * fixed size, and all movement uses the time it is given, so pausing freezes it.
 */
export class CombatEffects {
  /** False uses about half of the particles. */
  rich = true;
  private readonly smoke: ParticlePool;
  private readonly fire: ParticlePool;
  private readonly sparks: ParticlePool;
  private readonly debris: ParticlePool;
  private readonly rings: ParticlePool;
  private readonly lights: ParticlePool;
  private readonly fireballs: Fireball[];
  private readonly frames: number;
  private readonly debrisKinds: number;
  private nextFireball = 0;

  constructor(scene: Phaser.Scene) {
    createCombatTextures(scene);
    this.frames = openSheet(scene, SheetKey.Explosion).count;
    this.debrisKinds = openSheet(scene, SheetKey.Debris).count;
    const add = Phaser.BlendModes.ADD;
    const { Smoke, Fire, Spark, Ring } = CombatTexture;
    this.smoke = new ParticlePool(scene, {
      texture: Smoke, depth: CombatDepth.Smoke, count: 120, fadeIn: 0.12,
    });
    this.fire = new ParticlePool(scene, { texture: Fire, depth: CombatDepth.Fire, count: 56 });
    this.sparks = new ParticlePool(scene, {
      texture: Spark, depth: CombatDepth.Sparks, count: 72, streaks: true,
    });
    this.debris = new ParticlePool(scene, {
      texture: SheetKey.Debris, depth: CombatDepth.Debris, count: 32,
    });
    this.rings = new ParticlePool(scene, { texture: Ring, depth: CombatDepth.Light, count: 4 });
    this.lights = new ParticlePool(scene, {
      texture: EffectTexture.Glow, depth: CombatDepth.Light, count: 12, blend: add,
    });
    this.fireballs = Array.from({ length: 14 }, () => ({
      image: scene.add
        .image(0, 0, SheetKey.Explosion, 0)
        .setDepth(CombatDepth.Fireballs)
        .setVisible(false),
      age: 0, life: 1, vx: 0, vy: 0,
    }));
  }

  /** Everything visible now, for checking the performance budget. */
  get live(): number {
    const pools = [this.smoke, this.fire, this.sparks, this.debris, this.rings, this.lights];
    const fireballs = this.fireballs.filter(({ image }) => image.visible).length;
    return pools.reduce((sum, pool) => sum + pool.live, fireballs);
  }

  update(seconds: number): void {
    this.smoke.update(seconds);
    this.fire.update(seconds);
    this.sparks.update(seconds);
    this.debris.update(seconds);
    this.rings.update(seconds);
    this.lights.update(seconds);
    for (const ball of this.fireballs) {
      if (!ball.image.visible) continue;
      ball.age += seconds;
      const frame = Math.floor((ball.age / ball.life) * this.frames);
      if (frame >= this.frames) {
        ball.image.setVisible(false);
        continue;
      }
      ball.image.setFrame(frame);
      ball.image.x += ball.vx * seconds;
      ball.image.y += ball.vy * seconds;
    }
  }

  /** Thin smoke from a gun barrel. */
  gunSmoke(x: number, y: number): void {
    if (!this.rich) return;
    this.puff(x, y, 'white', { from: 7, to: 30, life: 0.35, alpha: 0.35, vx: WIND * 1.6 });
  }

  puff(
    x: number,
    y: number,
    color: SmokeColor,
    look: { from: number; to: number; life: number; alpha: number; vx?: number; vy?: number },
  ): void {
    this.smoke.emit({
      ...look,
      x,
      y,
      vx: (look.vx ?? WIND) + vary(24),
      vy: (look.vy ?? -8) + vary(18),
      tint: SMOKE[color],
      rotation: Math.random() * Math.PI * 2,
      spin: vary(0.8),
    });
  }

  flame(x: number, y: number, size: number): void {
    this.fire.emit({
      x, y, vx: WIND + vary(40), vy: -20 + vary(40),
      life: 0.22 + Math.random() * 0.2, from: size, to: size * 0.35,
    });
  }

  /** A bullet strikes metal: a spark shower without a fireball. */
  impact(x: number, y: number): void {
    this.light(x, y, 62, 0.1, 0xffd9a0);
    this.fire.emit({ x, y, vx: WIND * 0.5, vy: 0, life: 0.11, from: 24, to: 9 });
    this.spray(x, y, this.rich ? 5 : 2, 420, { direction: Math.PI, spread: 1.1, size: 3.4 });
  }

  /** A missile explodes: large fireballs, a shock ring, sparks and thick smoke. */
  blast(x: number, y: number): void {
    this.light(x, y, 620, 0.26, 0xffc27a);
    this.fireball(x, y, 215, 0.95, WIND * 0.6, 0);
    if (this.rich) this.fireball(x + vary(34), y + vary(34), 150, 0.75, WIND * 0.6 + vary(60), vary(60));
    this.rings.emit({ x, y, vx: WIND * 0.6, vy: 0, life: 0.38, from: 40, to: 370, alpha: 0.8 });
    this.spray(x, y, this.rich ? 22 : 9, 760, { size: 4.6 });
    this.cloud(x, y, this.rich ? 9 : 4, 60, 'dark');
  }

  /** An aircraft breaks up. `size` is its width. */
  breakUp(x: number, y: number, size: number, vx: number, vy: number): void {
    const drift = WIND * 0.5 + vx * 0.3;
    this.light(x, y, size * 2.6, 0.18, 0xffb066);
    this.fireball(x, y, size * 0.95, 0.7, drift, vy * 0.3);
    this.spray(x, y, this.rich ? 10 : 4, 520, { size: 3.8 });
    this.cloud(x, y, this.rich ? 5 : 2, size * 0.3, 'grey');
    const pieces = Math.round((size / 30) * (this.rich ? 1 : 0.5));
    for (let i = 0; i < pieces; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = 90 + Math.random() * 260;
      const length = size * (0.08 + Math.random() * 0.12);
      this.debris.emit({
        x: x + vary(size * 0.2),
        y: y + vary(size * 0.08),
        vx: drift + Math.cos(angle) * speed,
        vy: vy * 0.3 + Math.sin(angle) * speed - 90,
        gravity: 620,
        drag: 0.6,
        life: 0.8 + Math.random() * 0.7,
        from: length,
        to: length,
        rotation: angle,
        spin: vary(13),
        frame: Math.floor(Math.random() * this.debrisKinds),
      });
    }
  }

  /** One more explosion on something that is already burning. */
  fireball(x: number, y: number, size: number, life: number, vx = WIND, vy = 0): void {
    const ball = this.fireballs[this.nextFireball];
    if (!ball) return;
    this.nextFireball = (this.nextFireball + 1) % this.fireballs.length;
    ball.age = 0;
    ball.life = life;
    ball.vx = vx;
    ball.vy = vy;
    // The gas fills about three quarters of a frame, so the picture is larger.
    ball.image
      .setFrame(0)
      .setPosition(x, y)
      .setDisplaySize(size * 1.35, size * 1.35)
      .setRotation(Math.random() * Math.PI * 2)
      .setFlipX(Math.random() < 0.5)
      .setVisible(true);
  }

  private light(x: number, y: number, size: number, life: number, tint: number): void {
    this.lights.emit({ x, y, vx: WIND * 0.5, vy: 0, life, from: size, to: size * 0.7, tint });
  }

  private cloud(x: number, y: number, count: number, spread: number, color: SmokeColor): void {
    for (let i = 0; i < count; i++) {
      this.puff(x + vary(spread), y + vary(spread * 0.7), color, {
        from: spread * 0.7,
        to: spread * (1.9 + Math.random()),
        life: 0.9 + Math.random() * 0.7,
        alpha: 0.5,
        vy: -26,
      });
    }
  }

  private spray(
    x: number,
    y: number,
    count: number,
    speed: number,
    { direction = 0, spread = Math.PI, size }: { direction?: number; spread?: number; size: number },
  ): void {
    for (let i = 0; i < count; i++) {
      const angle = direction + vary(spread);
      const own = speed * (0.35 + Math.random() * 0.65);
      this.sparks.emit({
        x, y,
        vx: Math.cos(angle) * own + WIND * 0.5,
        vy: Math.sin(angle) * own,
        drag: 3.2,
        gravity: 340,
        life: 0.22 + Math.random() * 0.38,
        from: size,
        to: size * 0.4,
      });
    }
  }
}
