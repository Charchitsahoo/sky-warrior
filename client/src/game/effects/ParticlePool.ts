import type * as Phaser from 'phaser';

/** How one particle starts and changes. Sizes are world units. */
export interface ParticleStart {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  from: number;
  to: number;
  alpha?: number;
  tint?: number;
  /** Share of the speed that is lost per second. */
  drag?: number;
  gravity?: number;
  rotation?: number;
  spin?: number;
  frame?: number;
}

interface Particle extends Required<ParticleStart> {
  readonly image: Phaser.GameObjects.Image;
  age: number;
}

interface PoolOptions {
  texture: string;
  depth: number;
  count: number;
  blend?: number;
  /** Turns into the direction of flight and gets longer with speed. */
  streaks?: boolean;
  /** Share of the life that is used to appear. */
  fadeIn?: number;
}

/**
 * A fixed number of pictures that are used again and again. When all are busy, the
 * oldest one is taken, so an explosion can never create new objects.
 */
export class ParticlePool {
  private readonly particles: Particle[];
  private readonly streaks: boolean;
  private readonly fadeIn: number;
  private next = 0;

  constructor(scene: Phaser.Scene, options: PoolOptions) {
    const { texture, depth, count, blend = 0, streaks = false, fadeIn = 0 } = options;
    this.streaks = streaks;
    this.fadeIn = fadeIn;
    this.particles = Array.from({ length: count }, () => ({
      image: scene.add.image(0, 0, texture).setDepth(depth).setBlendMode(blend).setVisible(false),
      x: 0, y: 0, vx: 0, vy: 0, life: 1, from: 0, to: 0, alpha: 1, tint: 0xffffff,
      drag: 0, gravity: 0, rotation: 0, spin: 0, frame: 0, age: 0,
    }));
  }

  /** Particles that are visible now. */
  get live(): number {
    return this.particles.reduce((sum, { image }) => sum + (image.visible ? 1 : 0), 0);
  }

  emit(start: ParticleStart): void {
    const particle = this.particles[this.next];
    if (!particle) return;
    this.next = (this.next + 1) % this.particles.length;
    particle.x = start.x;
    particle.y = start.y;
    particle.vx = start.vx;
    particle.vy = start.vy;
    particle.life = start.life;
    particle.from = start.from;
    particle.to = start.to;
    particle.alpha = start.alpha ?? 1;
    particle.drag = start.drag ?? 0;
    particle.gravity = start.gravity ?? 0;
    particle.rotation = start.rotation ?? 0;
    particle.spin = start.spin ?? 0;
    particle.age = 0;
    if (start.frame !== undefined) particle.image.setFrame(start.frame);
    particle.image.setTint(start.tint ?? 0xffffff).setVisible(true);
    this.draw(particle);
  }

  update(seconds: number): void {
    for (const particle of this.particles) {
      if (!particle.image.visible) continue;
      particle.age += seconds;
      if (particle.age >= particle.life) {
        particle.image.setVisible(false);
        continue;
      }
      const slow = Math.exp(-particle.drag * seconds);
      particle.vx *= slow;
      particle.vy = particle.vy * slow + particle.gravity * seconds;
      particle.x += particle.vx * seconds;
      particle.y += particle.vy * seconds;
      particle.rotation += particle.spin * seconds;
      this.draw(particle);
    }
  }

  private draw({ image, x, y, vx, vy, age, life, from, to, alpha, rotation }: Particle): void {
    const t = age / life;
    // Grows quickly at first, like hot gas.
    const size = from + (to - from) * (1 - (1 - t) ** 2);
    const appear = this.fadeIn > 0 ? Math.min(1, t / this.fadeIn) : 1;
    image.setPosition(x, y).setAlpha(alpha * appear * (1 - t) ** 1.2);
    if (this.streaks) {
      image
        .setRotation(Math.atan2(vy, vx))
        .setDisplaySize(size * (1.5 + Math.hypot(vx, vy) / 90), size);
    } else {
      image.setRotation(rotation).setDisplaySize(size, size);
    }
  }
}
