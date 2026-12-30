import * as Phaser from 'phaser';
import { EffectTexture } from '../backdrop/effectTextures';
import { SheetKey } from '../config/assets';
import { CombatTexture, createCombatTextures } from './combatTextures';
import { ParticlePool } from './ParticlePool';
import { openSheet } from './sheets';

/** Drawing order. The player's aircraft is at 30. */
export const CombatDepth = {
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
export const WIND = -150;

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
  private readonly scrap: ParticlePool;
  private readonly glow: ParticlePool;
  private readonly waves: ParticlePool;
  private readonly casings: ParticlePool;
  private readonly rings: ParticlePool;
  private readonly lights: ParticlePool;
  private readonly glints: ParticlePool;
  private readonly fireballs: Fireball[];
  private readonly frames: number;
  private readonly debrisKinds: number;
  private readonly pools: readonly ParticlePool[];
  private nextFireball = 0;

  constructor(scene: Phaser.Scene) {
    createCombatTextures(scene);
    this.frames = openSheet(scene, SheetKey.Explosion).count;
    this.debrisKinds = openSheet(scene, SheetKey.Debris).count;
    const add = Phaser.BlendModes.ADD;
    const { Smoke, Fire, Spark, Ring, Glint, Ember, Wave, Casing } = CombatTexture;
    this.smoke = new ParticlePool(scene, {
      texture: Smoke, depth: CombatDepth.Smoke, count: 220, fadeIn: 0.12,
    });
    this.fire = new ParticlePool(scene, { texture: Fire, depth: CombatDepth.Fire, count: 56 });
    this.sparks = new ParticlePool(scene, {
      texture: Spark, depth: CombatDepth.Sparks, count: 110, streaks: true,
    });
    this.scrap = new ParticlePool(scene, {
      texture: SheetKey.Debris, depth: CombatDepth.Debris, count: 44,
    });
    this.glow = new ParticlePool(scene, {
      texture: Ember, depth: CombatDepth.Sparks, count: 110, blend: add,
    });
    this.waves = new ParticlePool(scene, { texture: Wave, depth: CombatDepth.Light, count: 12 });
    this.casings = new ParticlePool(scene, { texture: Casing, depth: CombatDepth.Debris, count: 20 });
    this.rings = new ParticlePool(scene, { texture: Ring, depth: CombatDepth.Light, count: 10 });
    this.lights = new ParticlePool(scene, {
      texture: EffectTexture.Glow, depth: CombatDepth.Light, count: 28, blend: add,
    });
    this.glints = new ParticlePool(scene, { texture: Glint, depth: CombatDepth.PowerUps, count: 48 });
    const { smoke, fire, sparks, scrap, glow, waves, casings, rings, lights, glints } = this;
    this.pools = [smoke, fire, sparks, scrap, glow, waves, casings, rings, lights, glints];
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
    const fireballs = this.fireballs.filter(({ image }) => image.visible).length;
    return this.pools.reduce((sum, pool) => sum + pool.live, fireballs);
  }

  update(seconds: number): void {
    for (const pool of this.pools) pool.update(seconds);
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
    if (!this.rich) return;
    this.ring(x, y, 46, 0.14, 0xffe2b0);
    if (Math.random() < 0.5) this.puff(x, y, 'grey', { from: 8, to: 34, life: 0.35, alpha: 0.4 });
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

  /** A shockwave: the air is pressed together and races outwards. */
  wave(x: number, y: number, size: number, life: number): void {
    this.waves.emit({ x, y, vx: WIND * 0.4, vy: 0, life, from: size * 0.1, to: size, alpha: 0.85 });
  }

  /** Glowing bits that float away and burn out. */
  embers(x: number, y: number, count: number, size: number): void {
    for (let i = 0; i < count; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = size * (0.35 + Math.random() * 1.5);
      this.glow.emit({
        x: x + vary(size * 0.15),
        y: y + vary(size * 0.15),
        vx: Math.cos(angle) * speed + WIND * 0.6,
        vy: Math.sin(angle) * speed - 40,
        drag: 1.9,
        gravity: 95,
        life: 0.7 + Math.random() * 1.1,
        from: 9 + Math.random() * 9,
        to: 3,
        tint: Math.random() < 0.5 ? 0xffb04a : 0xff7a2a,
      });
    }
  }

  /** Damaged wiring: a few sparks and a cold flash. */
  crackle(x: number, y: number): void {
    this.light(x, y, 58, 0.08, 0xbfe3ff);
    this.spray(x, y, this.rich ? 5 : 2, 330, { size: 3 });
  }

  /** Light that is drawn into one point, before something powerful is fired. */
  gather(x: number, y: number, radius: number, tint: number): void {
    const angle = Math.random() * Math.PI * 2;
    const [dx, dy] = [Math.cos(angle), Math.sin(angle)];
    const life = 0.32;
    this.glow.emit({
      x: x + dx * radius, y: y + dy * radius, vx: (-dx * radius) / life, vy: (-dy * radius) / life,
      life, from: 16, to: 5, tint,
    });
  }

  /** An empty cartridge falls out of the gun. */
  casing(x: number, y: number): void {
    if (!this.rich) return;
    this.casings.emit({
      x, y, vx: WIND * 1.7 + vary(50), vy: -70 + vary(50), gravity: 760, life: 0.7,
      from: 9, to: 9, rotation: Math.random() * 6, spin: vary(22),
    });
  }

  /** A shell is stopped before it hits anything. */
  fizzle(x: number, y: number): void {
    this.glints.emit({ x, y, vx: WIND * 0.4 + vary(50), vy: vary(50), life: 0.4, from: 26, to: 6, tint: 0xff8ac4, spin: vary(5) });
  }

  /** The flash of an enemy gun. `size` is larger for the guns of a boss. */
  enemyMuzzle(x: number, y: number, size = 74): void {
    this.light(x, y, size, 0.09, 0xff7ab8);
    if (size > 100) this.light(x, y, size * 0.45, 0.06, 0xffffff);
  }

  /** Pieces of metal that fly off in all directions. */
  debris(x: number, y: number, count: number, size: number, vx: number, vy: number): void {
    for (let i = 0; i < count; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = 90 + Math.random() * (170 + size * 0.5);
      const length = Math.min(46, 10 + size * (0.04 + Math.random() * 0.09));
      this.scrap.emit({
        x: x + vary(size * 0.2),
        y: y + vary(size * 0.08),
        vx: vx + Math.cos(angle) * speed,
        vy: vy + Math.sin(angle) * speed - 90,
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

  light(x: number, y: number, size: number, life: number, tint: number): void {
    this.lights.emit({ x, y, vx: WIND * 0.5, vy: 0, life, from: size, to: size * 0.7, tint });
  }

  cloud(x: number, y: number, count: number, spread: number, color: SmokeColor): void {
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

  spray(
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
