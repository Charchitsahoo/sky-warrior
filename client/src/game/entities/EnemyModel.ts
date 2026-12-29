import type { EnemyKind, EnemyStats } from '../config/combat';
import { ENEMIES } from '../config/combat';
import type { Box } from '../systems/collision';

/**
 * How an enemy moves on its way to the left:
 * `straight` keeps its height, `weave` swings up and down, `cross` changes to another
 * height, and `hunt` slows down to line up with the player and then dashes forward.
 */
export type Pattern = 'straight' | 'weave' | 'cross' | 'hunt';

export interface Course {
  kind: EnemyKind;
  pattern: Pattern;
  x: number;
  y: number;
  /** The height that `cross` ends at. */
  goal: number;
  /** Multiplies the normal speed. */
  pace: number;
  /** Where in its swing a weaving enemy starts, in radians. */
  phase: number;
}

const WEAVE_SPEED = 1.9;
const WEAVE_HEIGHT = 85;
const HUNT_SPEED = 170;
/** Closer than this, a hunter lines up. It dashes when it is almost level. */
const HUNT_DISTANCE = 430;
const DASH_HEIGHT = 24;
/** A dash hardly steers any more, so the player can still get out of the way. */
const DASH_CLIMB = 55;

/** One enemy without any pictures: where it is, how it moves, what it can take. */
export class EnemyModel {
  readonly kind: EnemyKind;
  readonly stats: EnemyStats;
  x: number;
  y: number;
  vx: number;
  vy = 0;
  /** The part that can be hit. It moves with the aircraft. */
  readonly box: Box;
  /** Position at the start of the current frame. */
  lastX: number;
  lastY: number;
  private readonly course: Readonly<Course>;
  private points: number;
  private age = 0;
  private dashing = false;

  constructor(course: Readonly<Course>) {
    this.course = course;
    this.kind = course.kind;
    this.stats = ENEMIES[course.kind];
    this.points = this.stats.health;
    this.x = this.lastX = course.x;
    this.y = this.lastY = course.y;
    this.vx = -this.stats.speed * course.pace;
    this.box = { x: this.x, y: this.y, ...this.stats.hitbox };
  }

  /** From 0 to 1. */
  get health(): number {
    return this.points / this.stats.health;
  }

  get destroyed(): boolean {
    return this.points === 0;
  }

  /** `target` is the player, or null when there is nobody left to chase. */
  advance(
    seconds: number,
    target: { x: number; y: number } | null,
    limits: { top: number; bottom: number },
  ): void {
    this.lastX = this.x;
    this.lastY = this.y;
    this.age += seconds;

    let vy = this.wantedClimb(target);
    // The player is always inside the screen, so a hunter needs no limits.
    if (vy === 0 || this.course.pattern !== 'hunt') {
      if (this.y < limits.top) vy = Math.max(vy, 60);
      if (this.y > limits.bottom) vy = Math.min(vy, -60);
    }
    this.vy += (vy - this.vy) * (1 - Math.exp(-4 * seconds));

    const vx = -this.stats.speed * this.course.pace * this.haste(target);
    this.vx += (vx - this.vx) * (1 - Math.exp(-3 * seconds));

    this.x += this.vx * seconds;
    this.y += this.vy * seconds;
    this.box.x = this.x;
    this.box.y = this.y;
  }

  /** Returns true for the hit that destroys it, and never again after that. */
  damage(amount: number): boolean {
    if (this.destroyed) return false;
    this.points = Math.max(0, this.points - amount);
    return this.destroyed;
  }

  /** Changes of speed during a hunt. Everyone else keeps the same speed. */
  private haste(target: { x: number; y: number } | null): number {
    if (this.dashing) return 1.45;
    if (this.course.pattern !== 'hunt' || !target) return 1;
    const distance = this.x - target.x;
    if (distance < 0 || distance > HUNT_DISTANCE) return 1;
    this.dashing = Math.abs(target.y - this.y) < DASH_HEIGHT;
    return 0.45;
  }

  private wantedClimb(target: { x: number; y: number } | null): number {
    const { pattern, phase, goal } = this.course;
    switch (pattern) {
      case 'straight':
        return 0;
      case 'weave':
        return Math.cos(this.age * WEAVE_SPEED + phase) * WEAVE_SPEED * WEAVE_HEIGHT;
      case 'cross':
        return clamp((goal - this.y) * 0.9, 130);
      case 'hunt':
        // It cannot turn around, so it gives up once it has passed.
        return target && target.x < this.x
          ? clamp((target.y - this.y) * 2.4, this.dashing ? DASH_CLIMB : HUNT_SPEED)
          : 0;
    }
  }
}

function clamp(value: number, limit: number): number {
  return Math.min(Math.max(value, -limit), limit);
}
