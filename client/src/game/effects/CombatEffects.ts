import * as Phaser from 'phaser';
import { EffectTexture } from '../backdrop/effectTextures';
import { SheetKey } from '../config/assets';
import { CombatTexture, createCombatTextures } from './combatTextures';
import { ParticlePool } from './ParticlePool';
import { openSheet } from './sheets';

/** Drawing order. The player's aircraft is at 30. */
export const CombatDepth = {
  /** In front of the sky, but behind the sun, which stays bright. */
  Gloom: 1.5,
  /** Behind the clouds in front, but in front of the mountains. */
  Distant: 11,
  DangerLine: 25.1,
  /** Behind the smoke, so that it burns visibly. */
  Boss: 25.5,
  Smoke: 26,
  Wreck: 27,
  Enemies: 28,
  FarGun: 29,
  Shield: 30.5,
  Missiles: 31,
  NearGun: 32,
  Debris: 33,
  Fire: 34,
  Fireballs: 35,
  Sparks: 36,
  Light: 37,
  PowerUps: 37.5,
  /** Nothing covers a shell, because everything that can hurt must be visible. */
  Shells: 37.8,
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
  private readonly glints: ParticlePool;
  private readonly fireballs: Fireball[];
  private readonly frames: number;
  private readonly debrisKinds: number;
  private nextFireball = 0;

  constructor(scene: Phaser.Scene) {
    createCombatTextures(scene);
    this.frames = openSheet(scene, SheetKey.Explosion).count;
    this.debrisKinds = openSheet(scene, SheetKey.Debris).count;
    const add = Phaser.BlendModes.ADD;
    const { Smoke, Fire, Spark, Ring, Glint } = CombatTexture;
    this.smoke = new ParticlePool(scene, {
      texture: Smoke, depth: CombatDepth.Smoke, count: 200, fadeIn: 0.12,
    });
    this.fire = new ParticlePool(scene, { texture: Fire, depth: CombatDepth.Fire, count: 56 });
    this.sparks = new ParticlePool(scene, {
      texture: Spark, depth: CombatDepth.Sparks, count: 72, streaks: true,
    });
    this.debris = new ParticlePool(scene, {
      texture: SheetKey.Debris, depth: CombatDepth.Debris, count: 32,
    });
    this.rings = new ParticlePool(scene, { texture: Ring, depth: CombatDepth.Light, count: 10 });
    this.lights = new ParticlePool(scene, {
      texture: EffectTexture.Glow, depth: CombatDepth.Light, count: 16, blend: add,
    });
    this.glints = new ParticlePool(scene, { texture: Glint, depth: CombatDepth.PowerUps, count: 48 });
    this.fireballs = Array.from({ length: 26 }, () => ({
      image: scene.add
        .image(0, 0, SheetKey.Explosion, 0)
        .setDepth(CombatDepth.Fireballs)
        .setVisible(false),
      age: 0, life: 1, vx: 0, vy: 0,
    }));
  }

  /** Everything visible now, for checking the performance budget. */
  get live(): number {
    const { smoke, fire, sparks, debris, rings, lights, glints } = this;
    const pools = [smoke, fire, sparks, debris, rings, lights, glints];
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
    this.glints.update(seconds);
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

  flame(x: number, y: number, size: number, vx = WIND): void {
    this.fire.emit({
      x, y, vx: vx + vary(40), vy: -20 + vary(40),
      life: 0.22 + Math.random() * 0.2, from: size, to: size * 0.35,
    });
  }

  /** A bullet strikes metal: a spark shower without a fireball. */
  impact(x: number, y: number): void {
    this.light(x, y, 62, 0.1, 0xffd9a0);
    this.fire.emit({ x, y, vx: WIND * 0.5, vy: 0, life: 0.11, from: 24, to: 9 });
    this.spray(x, y, this.rich ? 5 : 2, 420, { direction: Math.PI, spread: 1.1, size: 3.4 });
  }

  /** The laser melts metal. Called many times per second, so each one is small. */
  melt(x: number, y: number): void {
    this.light(x, y, 90, 0.08, 0xc79bff);
    this.fire.emit({ x, y, vx: WIND * 0.5, vy: vary(60), life: 0.12, from: 26, to: 8 });
    this.spray(x, y, this.rich ? 2 : 1, 480, { direction: Math.PI, spread: 1.3, size: 3.6 });
  }

  /** A small star that twinkles around something. */
  glint(x: number, y: number, spread: number, tint: number): void {
    const angle = Math.random() * Math.PI * 2;
    this.glints.emit({
      x: x + Math.cos(angle) * spread,
      y: y + Math.sin(angle) * spread,
      vx: Math.cos(angle) * 22,
      vy: Math.sin(angle) * 22 + 34,
      life: 0.5 + Math.random() * 0.4,
      from: 10 + Math.random() * 9,
      to: 3,
      tint: Math.random() < 0.5 ? 0xffffff : tint,
      spin: vary(3),
    });
  }

  /** A coloured ring and stars that fly outwards from a collected power-up. */
  collect(x: number, y: number, tint: number): void {
    this.light(x, y, 260, 0.22, tint);
    this.ring(x, y, 230, 0.42, tint);
    const count = this.rich ? 18 : 8;
    for (let i = 0; i < count; i++) {
      const angle = ((i + Math.random() * 0.6) / count) * Math.PI * 2;
      const speed = 170 + Math.random() * 190;
      this.glints.emit({
        x, y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        drag: 3,
        life: 0.45 + Math.random() * 0.3,
        from: 22,
        to: 6,
        tint: i % 3 ? tint : 0xffffff,
        spin: vary(6),
      });
    }
  }

  /** A ring that grows to `size` and fades. */
  ring(x: number, y: number, size: number, life: number, tint: number): void {
    this.rings.emit({ x, y, vx: 0, vy: 0, life, from: size * 0.12, to: size, alpha: 0.95, tint });
  }

  /** The flash in the middle of the EMP blast. */
  discharge(x: number, y: number): void {
    this.light(x, y, 760, 0.3, 0x8f9bff);
    this.light(x, y, 300, 0.2, 0xffffff);
    for (let i = 0; i < (this.rich ? 14 : 6); i++) this.glint(x, y, 60 + Math.random() * 90, 0x8f9bff);
  }

  /** A missile of a strike explodes. There are several, so each one is smaller. */
  smallBlast(x: number, y: number): void {
    this.light(x, y, 380, 0.2, 0xffc27a);
    this.fireball(x, y, 150, 0.75, WIND * 0.6, 0);
    this.ring(x, y, 230, 0.32, 0xfff0d6);
    this.spray(x, y, this.rich ? 9 : 4, 640, { size: 4 });
    this.cloud(x, y, this.rich ? 3 : 1, 44, 'dark');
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

  /** A boss is gone: a flash, several shock waves, a wall of fire and a rain of wreckage. */
  annihilate(x: number, y: number, size: number, still: boolean): void {
    // Reduced motion: no flash that fills the screen.
    if (!still) this.light(x, y, size * 5.5, 0.6, 0xffffff);
    this.light(x, y, size * 3, 0.9, 0xffa860);
    for (const [grow, life] of [[1.5, 0.55], [2.4, 0.8], [3.4, 1.15]] as const) this.ring(x, y, size * grow, life, 0xfff0d6);
    this.fireball(x, y, size * 0.95, 1.5, WIND * 0.4, -20);
    const count = this.rich ? 9 : 5;
    for (let i = 0; i < count; i++) {
      const angle = (i / count) * Math.PI * 2;
      const [dx, dy] = [Math.cos(angle), Math.sin(angle)];
      this.fireball(x + dx * size * 0.32, y + dy * size * 0.2, size * (0.3 + Math.random() * 0.25), 1 + Math.random() * 0.5, dx * 130 + WIND * 0.5, dy * 100);
    }
    for (const share of [-0.3, 0, 0.3]) this.breakUp(x + size * share, y, size * 0.5, share * 500, -90);
    this.spray(x, y, this.rich ? 40 : 16, 1050, { size: 5.5 });
    this.cloud(x, y, this.rich ? 16 : 7, size * 0.32, 'dark');
  }

  /** A shell is stopped before it hits anything. */
  fizzle(x: number, y: number): void {
    this.glints.emit({ x, y, vx: WIND * 0.4 + vary(50), vy: vary(50), life: 0.4, from: 26, to: 6, tint: 0xff8ac4, spin: vary(5) });
  }

  /** The flash of an enemy gun. */
  enemyMuzzle(x: number, y: number): void {
    this.light(x, y, 74, 0.09, 0xff7ab8);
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
