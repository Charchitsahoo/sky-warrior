import type { EnemyKind, EnemyStats } from '../config/enemies';
import { ENEMIES } from '../config/enemies';
import { EnemyGun } from '../systems/EnemyGun';
import type { Airspace, Target } from './Foe';
import { clamp, Foe } from './Foe';

/**
 * How an enemy moves on its way to the left:
 * `straight` keeps its height, `weave` swings up and down, `cross` changes to another
 * height, `zigzag` turns sharply again and again, `hunt` lines up with the player and
 * then dives forward, and `duel` stays in front of the player and dodges.
 */
export type Pattern = 'straight' | 'weave' | 'cross' | 'zigzag' | 'hunt' | 'duel';

export interface Course {
  kind: EnemyKind;
  pattern: Pattern;
  x: number;
  y: number;
  /** The height that `cross` ends at. */
  goal: number;
  /** Multiplies the normal speed. */
  pace: number;
  /** Multiplies the normal health. */
  toughness: number;
  /** Where in its swing a weaving enemy starts, in radians. */
  phase: number;
}

const WEAVE = { speed: 1.9, height: 85 } as const;
/** Seconds between two turns, and how fast it climbs or dives in between. */
const ZIGZAG = { turn: 0.58, climb: 330 } as const;
const HUNT = {
  climb: 190,
  /** Closer than this, it slows down and lines up. */
  distance: 460,
  slow: 0.45,
  /** It aims for a moment when it is almost level, and then dives. */
  height: 26,
  aim: 0.32,
  dash: 1.9,
  /** A dive hardly steers any more, so the player can still get out of the way. */
  dashClimb: 60,
} as const;
const DUEL = {
  /** Where it stays, as a share of the screen's width. */
  place: 0.77,
  time: 13,
  climb: 340,
  /** It gets out of the player's line of fire after this time. */
  reaction: 0.5,
  height: 48,
  sidestep: 190,
} as const;
/** An aircraft without power: share of its speed, and how fast it sinks. */
const DRIFT = { speed: 0.3, sink: 42 } as const;

/** One enemy without any pictures: where it is, how it moves, what it can take. */
export class EnemyModel extends Foe {
  readonly kind: EnemyKind;
  override readonly stats: EnemyStats;
  readonly gun: EnemyGun | null;
  private readonly course: Readonly<Course>;
  private age = 0;
  private aiming = 0;
  private dashing = false;
  private inSights = 0;
  private duelTime = 0;
  private duelGoal: number;

  constructor(course: Readonly<Course>) {
    const stats = ENEMIES[course.kind];
    super(course, stats, course.toughness);
    this.course = course;
    this.kind = course.kind;
    this.stats = stats;
    this.gun = stats.gunnery && new EnemyGun(stats.gunnery);
    this.vx = -stats.speed * course.pace;
    this.duelGoal = course.y;
  }

  /** Where its shots begin. */
  get muzzle(): { x: number; y: number } {
    return { x: this.x - this.stats.width * 0.45, y: this.y + this.stats.width * 0.025 };
  }

  /** How close it is to an attack, from 0 to 1. It glows while this grows. */
  get charge(): number {
    if (this.disabled) return 0;
    return this.dashing ? 1 : Math.max(this.gun?.charge ?? 0, this.aiming / HUNT.aim);
  }

  /** `target` is the player, or null when there is nobody left to chase. */
  advance(seconds: number, target: Target, space: Airspace): void {
    this.begin(seconds);
    const { pattern, pace } = this.course;
    if (!this.disabled) this.age += seconds;

    let vy = this.disabled ? DRIFT.sink : this.wantedClimb(target, space, seconds);
    // The player is always inside the screen, so a hunter needs no limits.
    if (vy === 0 || this.disabled || pattern !== 'hunt') {
      if (this.y < space.top) vy = Math.max(vy, 60);
      if (this.y > space.bottom) vy = Math.min(vy, -60);
    }
    const haste = this.disabled ? DRIFT.speed : this.haste(target, space, seconds);
    const grip = pattern === 'zigzag' || pattern === 'duel' ? 9 : 4;
    this.fly(-this.stats.speed * pace * haste, vy, { x: this.dashing ? 6 : 3, y: grip }, seconds);
  }

  override disable(seconds: number): void {
    super.disable(seconds);
    this.dashing = false;
    this.aiming = 0;
    this.gun?.reset();
  }

  /** Multiplies the speed. Below 0 it flies backwards. */
  private haste(target: Target, space: Airspace, seconds: number): number {
    switch (this.course.pattern) {
      case 'hunt':
        return this.hunt(target, seconds);
      case 'zigzag':
        // Short sprints make it hard to aim at.
        return 1 + 0.28 * Math.sin(this.age * 5 + this.course.phase);
      case 'duel': {
        this.duelTime += seconds;
        if (this.duelTime > DUEL.time || !target) return 1.7;
        const place = space.right * (DUEL.place + 0.06 * Math.sin(this.duelTime * 1.1 + this.course.phase));
        return clamp((this.x - place) / 130, 1.6);
      }
      default:
        return 1;
    }
  }

  private hunt(target: Target, seconds: number): number {
    if (this.dashing) return HUNT.dash;
    if (!target) return 1;
    const distance = this.x - target.x;
    if (distance < 0 || distance > HUNT.distance) return 1;
    if (this.aiming > 0 || Math.abs(target.y - this.y) < HUNT.height) this.aiming += seconds;
    this.dashing = this.aiming >= HUNT.aim;
    return HUNT.slow;
  }

  private wantedClimb(target: Target, space: Airspace, seconds: number): number {
    const { pattern, phase, goal } = this.course;
    switch (pattern) {
      case 'straight':
        return 0;
      case 'weave':
        return Math.cos(this.age * WEAVE.speed + phase) * WEAVE.speed * WEAVE.height;
      case 'cross':
        return clamp((goal - this.y) * 0.9, 130);
      case 'zigzag': {
        const up = Math.floor(this.age / ZIGZAG.turn + phase / Math.PI) % 2 === 0;
        return up ? -ZIGZAG.climb : ZIGZAG.climb;
      }
      case 'hunt':
        // It cannot turn around, so it gives up once it has passed.
        return target && target.x < this.x
          ? clamp((target.y - this.y) * 2.4, this.dashing ? HUNT.dashClimb : HUNT.climb)
          : 0;
      case 'duel':
        return clamp((this.duelHeight(target, space, seconds) - this.y) * 3.4, DUEL.climb);
    }
  }

  /** Stays near the player's height, but never for long in front of the guns. */
  private duelHeight(target: Target, space: Airspace, seconds: number): number {
    if (!target) return this.y;
    const { top, bottom } = space;
    const middle = (top + bottom) / 2;
    // On its way out it keeps away from the player.
    if (this.duelTime > DUEL.time) return target.y > middle ? top : bottom;

    this.inSights = Math.abs(target.y - this.y) < DUEL.height ? this.inSights + seconds : 0;
    const arrived = Math.abs(this.duelGoal - this.y) < 12;
    if (this.inSights > DUEL.reaction || (arrived && Math.abs(target.y - this.y) > DUEL.sidestep * 1.2)) {
      const side = target.y > middle ? -1 : 1;
      const near = Math.abs(target.y - middle) < (bottom - top) * 0.2;
      // In the middle there is room on both sides, so it changes sides.
      const way = near ? (this.y < target.y ? 1 : -1) : side;
      const distance = this.inSights > DUEL.reaction ? DUEL.sidestep : DUEL.sidestep * 0.5;
      this.duelGoal = Math.min(Math.max(target.y + way * distance, top), bottom);
      this.inSights = 0;
    }
    return this.duelGoal;
  }
}
