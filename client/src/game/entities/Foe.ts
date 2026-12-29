import type { BossKind } from '../config/bosses';
import type { EnemyKind, FoeStats } from '../config/enemies';
import type { Box } from '../systems/collision';

/** The part of the sky that enemies use. */
export interface Airspace {
  top: number;
  bottom: number;
  /** The right edge of the screen. */
  right: number;
}

/** Position of the player, or null when there is nobody left to chase. */
export type Target = { readonly x: number; readonly y: number } | null;

/**
 * Everything that the player can shoot down. Bullets, missiles, the laser, the EMP blast
 * and the shield only know this class, so they work on enemies and bosses alike.
 */
export abstract class Foe {
  abstract readonly kind: EnemyKind | BossKind;
  abstract readonly stats: FoeStats;
  x: number;
  y: number;
  vx = 0;
  vy = 0;
  /** The part that can be hit. It moves with the aircraft. */
  readonly box: Box;
  /** Position at the start of the current frame. */
  lastX: number;
  lastY: number;
  private readonly full: number;
  private readonly offset: { readonly x: number; readonly y: number };
  private points: number;
  private stunned = 0;

  constructor(
    { x, y }: { readonly x: number; readonly y: number },
    stats: FoeStats,
    toughness: number,
    offset = { x: 0, y: 0 },
  ) {
    this.x = this.lastX = x;
    this.y = this.lastY = y;
    this.offset = offset;
    this.box = { x: x + offset.x, y: y + offset.y, ...stats.hitbox };
    this.full = Math.round(stats.health * toughness);
    this.points = this.full;
  }

  /** From 0 to 1. */
  get health(): number {
    return this.points / this.full;
  }

  /** Damage it can still take. */
  get strength(): number {
    return this.points;
  }

  /** True while its systems are knocked out. */
  get disabled(): boolean {
    return this.stunned > 0;
  }

  get destroyed(): boolean {
    return this.points === 0;
  }

  abstract advance(seconds: number, target: Target, space: Airspace): void;

  disable(seconds: number): void {
    this.stunned = Math.max(this.stunned, seconds);
  }

  /** Returns true for the hit that destroys it, and never again after that. */
  damage(amount: number): boolean {
    if (this.destroyed) return false;
    this.points = Math.max(0, this.points - amount);
    return this.destroyed;
  }

  protected begin(seconds: number): void {
    this.lastX = this.x;
    this.lastY = this.y;
    this.stunned = Math.max(0, this.stunned - seconds);
  }

  /** Changes the speed gradually, moves, and takes the hitbox along. */
  protected fly(vx: number, vy: number, grip: { x: number; y: number }, seconds: number): void {
    this.vx += (vx - this.vx) * (1 - Math.exp(-grip.x * seconds));
    this.vy += (vy - this.vy) * (1 - Math.exp(-grip.y * seconds));
    this.x += this.vx * seconds;
    this.y += this.vy * seconds;
    this.moveBox();
  }

  protected moveBox(): void {
    this.box.x = this.x + this.offset.x;
    this.box.y = this.y + this.offset.y;
  }
}

export function clamp(value: number, limit: number): number {
  return Math.min(Math.max(value, -limit), limit);
}
