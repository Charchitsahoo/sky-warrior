import { ENEMIES, GUN, MISSILE, PLAYER, WAVES } from '../config/combat';
import { EnemyModel } from '../entities/EnemyModel';
import { PlayerHealth } from '../entities/PlayerHealth';
import type { Commands } from '../input/ControlSource';
import type { View } from '../viewport';
import type { Box } from './collision';
import { overlaps, pathHits } from './collision';
import { MachineGun } from './MachineGun';
import { MissileRack } from './MissileRack';
import type { Spawn } from './WaveDirector';
import { WaveDirector } from './WaveDirector';

interface Point {
  readonly x: number;
  readonly y: number;
}

/** Where the player's aircraft and its weapons are in this frame. */
export interface Attacker extends Point {
  readonly guns: readonly Point[];
  readonly rails: readonly Point[];
}

export interface Projectile {
  active: boolean;
  x: number;
  y: number;
  lastX: number;
  lastY: number;
  /** Where it was fired. */
  startX: number;
  vx: number;
  vy: number;
  age: number;
}

export type Cause = 'bullet' | 'missile' | 'collision';

/** What the scene needs to know to show and announce it. */
export interface CombatEvents {
  gunFired(gun: number): void;
  missileIgnited(missile: Readonly<Projectile>): void;
  bulletHit(x: number, y: number, enemy: EnemyModel): void;
  missileExploded(x: number, y: number): void;
  enemyEntered(enemy: EnemyModel): void;
  enemyHurt(enemy: EnemyModel): void;
  enemyDestroyed(enemy: EnemyModel, cause: Cause): void;
  enemyLeft(enemy: EnemyModel): void;
  playerHurt(x: number, y: number): void;
  playerDestroyed(): void;
}

const EMPTY_WARNING = 1.5;
/** Bullets and missiles live a little beyond the right edge. */
const OUTSIDE = 60;

/**
 * The rules of one battle: weapons, enemies, hits, health and score. It draws nothing
 * and does not import Phaser, so tests can play whole battles in milliseconds.
 *
 * Every restart creates a new `Combat`, so nothing can be left over from the last one.
 */
export class Combat {
  readonly bullets: readonly Projectile[] = createPool(GUN.pool);
  readonly missiles: readonly Projectile[] = createPool(MISSILE.pool);
  readonly gun = new MachineGun();
  readonly rack = new MissileRack();
  readonly health = new PlayerHealth();
  private readonly events: CombatEvents;
  private readonly director: WaveDirector;
  private readonly body: Box = { x: 0, y: 0, ...PLAYER.hitbox };
  private flying: EnemyModel[] = [];
  private points = 0;
  private destroyedEnemies = 0;
  private shots = 0;
  private launches = 0;
  private warning = 0;
  private sinceEnd = 0;

  constructor(events: CombatEvents, director = new WaveDirector()) {
    this.events = events;
    this.director = director;
  }

  get enemies(): readonly EnemyModel[] {
    return this.flying;
  }

  get score(): number {
    return this.points;
  }

  /** Enemies destroyed. */
  get kills(): number {
    return this.destroyedEnemies;
  }

  get wave(): number {
    return this.director.wave;
  }

  /** True for a moment after an attempt to launch a missile without having one. */
  get missileRefused(): boolean {
    return this.warning > 0;
  }

  /** True when the player is destroyed and the explosion has been shown. */
  get over(): boolean {
    return this.sinceEnd >= PLAYER.resultDelay;
  }

  update(commands: Readonly<Commands>, player: Attacker, view: View, seconds: number): void {
    const { health } = this;
    health.update(seconds);
    this.rack.update(seconds);
    this.warning = Math.max(0, this.warning - seconds);
    if (health.destroyed) this.sinceEnd += seconds;
    this.body.x = player.x;
    this.body.y = player.y;

    this.moveProjectiles(view, seconds);
    const { lanes } = WAVES;
    const limits = { top: view.height * lanes.top, bottom: view.height * lanes.bottom };
    for (const enemy of this.flying) {
      enemy.advance(seconds, health.destroyed ? null : player, limits);
    }
    this.useWeapons(commands, player, seconds);

    this.hitWithBullets();
    this.hitWithMissiles(view);
    if (!health.destroyed) this.collide();
    this.removeEnemies();

    if (!health.destroyed) {
      const place = {
        x: player.x / view.width,
        y: (player.y - limits.top) / (limits.bottom - limits.top),
      };
      for (const spawn of this.director.update(seconds, this.flying.length, place)) {
        this.enter(spawn, view, limits);
      }
    }
  }

  private useWeapons(commands: Readonly<Commands>, player: Attacker, seconds: number): void {
    const alive = !this.health.destroyed;
    this.gun.update(commands.fire && alive, seconds, (late) => {
      const gun = this.shots++ % player.guns.length;
      const muzzle = player.guns[gun];
      const bullet = this.bullets.find(({ active }) => !active);
      if (!muzzle || !bullet) return;
      launch(bullet, muzzle, GUN.speed, 0);
      // The shot was due a moment ago, so it has already travelled a little.
      bullet.x += GUN.speed * late;
      this.events.gunFired(gun);
    });

    if (!commands.missile || !alive) return;
    const missile = this.missiles.find(({ active }) => !active);
    const rail = player.rails[this.launches % player.rails.length];
    if (!missile || !rail) return;
    const result = this.rack.launch();
    if (result === 'empty') this.warning = EMPTY_WARNING;
    if (result !== 'launched') return;
    this.launches += 1;
    launch(missile, rail, MISSILE.startSpeed * 0.3, MISSILE.dropSpeed);
  }

  private moveProjectiles(view: View, seconds: number): void {
    for (const bullet of this.bullets) {
      if (bullet.active) move(bullet, view, seconds);
    }
    for (const missile of this.missiles) {
      if (!missile.active) continue;
      const falling = missile.age < MISSILE.dropTime;
      if (falling && missile.age + seconds >= MISSILE.dropTime) {
        missile.vx = MISSILE.startSpeed;
        this.events.missileIgnited(missile);
      } else if (!falling) {
        missile.vx = Math.min(MISSILE.topSpeed, missile.vx + MISSILE.acceleration * seconds);
        const climb = this.guide(missile);
        missile.vy += (climb - missile.vy) * (1 - Math.exp(-7 * seconds));
      }
      move(missile, view, seconds);
    }
  }

  /** The missile flies forward and only drifts towards what is already ahead of it. */
  private guide(missile: Readonly<Projectile>): number {
    let nearest = Infinity;
    let climb = 0;
    for (const enemy of this.flying) {
      const ahead = enemy.x - missile.x;
      const side = enemy.y - missile.y;
      if (ahead <= 0 || Math.abs(side) > 150 || ahead >= nearest) continue;
      nearest = ahead;
      climb = Math.min(Math.max(side * 6, -MISSILE.guidance), MISSILE.guidance);
    }
    return climb;
  }

  /** The first enemy on the path of a projectile, and where it is hit. */
  private firstHit(shot: Readonly<Projectile>): { enemy: EnemyModel; x: number; y: number } | null {
    let found: EnemyModel | null = null;
    let first = Infinity;
    for (const enemy of this.flying) {
      if (enemy.destroyed) continue;
      // Seen from the enemy, so its own movement in this frame counts as well.
      const at = pathHits(
        shot.lastX + enemy.x - enemy.lastX,
        shot.lastY + enemy.y - enemy.lastY,
        shot.x,
        shot.y,
        enemy.box,
      );
      if (at === null || at >= first) continue;
      first = at;
      found = enemy;
    }
    if (!found) return null;
    return {
      enemy: found,
      x: shot.lastX + (shot.x - shot.lastX) * first,
      y: shot.lastY + (shot.y - shot.lastY) * first,
    };
  }

  private hitWithBullets(): void {
    for (const bullet of this.bullets) {
      if (!bullet.active) continue;
      const hit = this.firstHit(bullet);
      if (!hit) continue;
      bullet.active = false;
      this.events.bulletHit(hit.x, hit.y, hit.enemy);
      this.damage(hit.enemy, GUN.damage, 'bullet');
    }
  }

  private hitWithMissiles(view: View): void {
    for (const missile of this.missiles) {
      if (!missile.active) continue;
      const hit = this.firstHit(missile);
      if (!hit || hit.x > view.width) continue;
      missile.active = false;
      this.events.missileExploded(hit.x, hit.y);
      this.damage(hit.enemy, MISSILE.damage, 'missile');
      for (const enemy of this.flying) {
        const near = distanceTo(enemy.box, hit) <= MISSILE.blastRadius;
        if (enemy !== hit.enemy && near) this.damage(enemy, MISSILE.blastDamage, 'missile');
      }
    }
  }

  private collide(): void {
    for (const enemy of this.flying) {
      if (enemy.destroyed || this.health.protected || !overlaps(this.body, enemy.box)) continue;
      const result = this.health.hit(enemy.stats.ram);
      this.damage(enemy, PLAYER.ram, 'collision');
      if (result === 'destroyed') {
        this.events.playerDestroyed();
        return;
      }
      this.events.playerHurt((enemy.x + this.body.x) / 2, (enemy.y + this.body.y) / 2);
    }
  }

  /** The only place that damages enemies and counts points, so each one counts once. */
  private damage(enemy: EnemyModel, amount: number, cause: Cause): void {
    if (enemy.destroyed) return;
    if (!enemy.damage(amount)) {
      this.events.enemyHurt(enemy);
      return;
    }
    this.points += enemy.stats.score;
    this.destroyedEnemies += 1;
    this.events.enemyDestroyed(enemy, cause);
  }

  private removeEnemies(): void {
    const remaining = this.flying.filter((enemy) => {
      const left = enemy.x < -enemy.stats.width;
      if (left) this.events.enemyLeft(enemy);
      return !left && !enemy.destroyed;
    });
    if (remaining.length !== this.flying.length) this.flying = remaining;
  }

  private enter(spawn: Spawn, view: View, limits: { top: number; bottom: number }): void {
    const { width, hitbox } = ENEMIES[spawn.kind];
    const height = (at: number): number => limits.top + at * (limits.bottom - limits.top);
    const box: Box = { x: view.width + width / 2 + 30, y: height(spawn.height), ...hitbox };
    // Queue up behind anyone who is entering at the same height.
    while (this.flying.some((other) => overlaps(box, other.box))) box.x += width;
    const enemy = new EnemyModel({ ...spawn, x: box.x, y: box.y, goal: height(spawn.goal) });
    this.flying.push(enemy);
    this.events.enemyEntered(enemy);
  }
}

function createPool(size: number): Projectile[] {
  return Array.from({ length: size }, () => ({
    active: false, x: 0, y: 0, lastX: 0, lastY: 0, startX: 0, vx: 0, vy: 0, age: 0,
  }));
}

function launch(shot: Projectile, from: Point, vx: number, vy: number): void {
  shot.active = true;
  shot.x = shot.lastX = shot.startX = from.x;
  shot.y = shot.lastY = from.y;
  shot.vx = vx;
  shot.vy = vy;
  shot.age = 0;
}

function move(shot: Projectile, view: View, seconds: number): void {
  shot.lastX = shot.x;
  shot.lastY = shot.y;
  shot.x += shot.vx * seconds;
  shot.y += shot.vy * seconds;
  shot.age += seconds;
  if (shot.x > view.width + OUTSIDE) shot.active = false;
}

/** Distance from a point to the nearest edge of a box, or 0 inside it. */
function distanceTo(box: Readonly<Box>, { x, y }: Point): number {
  const dx = Math.max(0, Math.abs(x - box.x) - box.width / 2);
  const dy = Math.max(0, Math.abs(y - box.y) - box.height / 2);
  return Math.hypot(dx, dy);
}
