import { ENEMIES, GUN, MISSILE, PLAYER, WAVES } from '../config/combat';
import type { AbilityKind, Barrel, PowerUpKind, Weapon, WeaponLevel } from '../config/powerups';
import {
  ABILITIES, ABILITY_KINDS, EMP, POWER_UPS, RESUPPLY, SHIELD, STRIKE, TOP_LEVEL, WEAPONS,
} from '../config/powerups';
import { EnemyModel } from '../entities/EnemyModel';
import { PlayerHealth } from '../entities/PlayerHealth';
import { PowerUp } from '../entities/PowerUp';
import type { Commands } from '../input/ControlSource';
import type { View } from '../viewport';
import { Buffs } from './Buffs';
import type { Box } from './collision';
import { distanceTo, overlaps } from './collision';
import { EmpPulse } from './EmpPulse';
import { MachineGun } from './MachineGun';
import { Magazine } from './Magazine';
import { MissileStrike, steer } from './MissileStrike';
import { PowerUpDirector } from './PowerUpDirector';
import type { Missile, Point } from './projectiles';
import { createBullets, createMissiles, firstHit, launch, move } from './projectiles';
import type { Spawn } from './WaveDirector';
import { WaveDirector } from './WaveDirector';

/** Where the player's aircraft and its weapons are in this frame. */
export interface Attacker extends Point {
  /** Near wing, far wing and nose, as in `Barrel`. */
  readonly guns: readonly Point[];
  readonly rails: readonly Point[];
}

export type Cause = 'bullet' | 'laser' | 'missile' | 'emp' | 'shield' | 'collision';

/** Something the player asked for that is not possible now. */
export interface Refusal {
  what: 'missile' | AbilityKind;
  why: 'empty' | 'recharging' | 'no-target' | 'active';
}

/** The last power-up that was collected. */
export interface Pickup {
  kind: PowerUpKind;
  /** False if it was not needed and gave a few points instead. */
  useful: boolean;
  /** Counts all of them, so two equal ones in a row can be told apart. */
  number: number;
}

/** What the scene needs to know to show and announce it. */
export interface CombatEvents {
  gunFired(barrel: Barrel, strong: boolean): void;
  missileIgnited(missile: Readonly<Missile>): void;
  bulletHit(x: number, y: number, enemy: EnemyModel): void;
  laserHit(x: number, y: number, enemy: EnemyModel): void;
  missileExploded(x: number, y: number, strike: boolean): void;
  shieldHit(x: number, y: number): void;
  powerUpCollected(powerUp: Readonly<PowerUp>, useful: boolean): void;
  abilityUsed(ability: AbilityKind): void;
  enemyEntered(enemy: EnemyModel): void;
  enemyHurt(enemy: EnemyModel, cause: Cause): void;
  enemyDestroyed(enemy: EnemyModel, cause: Cause): void;
  enemyLeft(enemy: EnemyModel): void;
  playerHurt(x: number, y: number): void;
  playerDestroyed(): void;
}

/** Seconds for which a refusal is shown. */
const REFUSAL_TIME = 1.5;

/**
 * The rules of one battle: weapons, power-ups, abilities, enemies, hits, health and
 * score. It draws nothing and does not import Phaser, so tests can play whole battles
 * in milliseconds.
 *
 * Every restart creates a new `Combat`, so nothing can be left over from the last one.
 */
export class Combat {
  readonly bullets = createBullets(GUN.pool);
  readonly missiles = createMissiles(MISSILE.pool);
  readonly powerUps: readonly PowerUp[] = Array.from({ length: POWER_UPS.pool }, () => new PowerUp());
  readonly gun = new MachineGun();
  readonly rack = new Magazine(MISSILE);
  readonly abilities: Readonly<Record<AbilityKind, Magazine>> = {
    strike: new Magazine(ABILITIES.strike),
    emp: new Magazine(ABILITIES.emp),
    shield: new Magazine(ABILITIES.shield),
  };
  readonly buffs = new Buffs();
  readonly pulse = new EmpPulse();
  readonly health = new PlayerHealth();
  private readonly events: CombatEvents;
  private readonly director: WaveDirector;
  private readonly supplies: PowerUpDirector;
  private readonly strike = new MissileStrike();
  private readonly body: Box = { x: 0, y: 0, ...PLAYER.hitbox };
  private readonly bubble: Box = { x: 0, y: 0, ...SHIELD.hitbox };
  private flying: EnemyModel[] = [];
  private weaponLevel: WeaponLevel = 1;
  private points = 0;
  private destroyedEnemies = 0;
  private volleys = 0;
  private launches = 0;
  private lastPickup: Pickup | null = null;
  private lastRefusal: Refusal | null = null;
  private refusalTime = 0;
  private shieldWait = 0;
  private suppliedWave = 0;
  private sinceEnd = 0;

  constructor(events: CombatEvents, director = new WaveDirector(), supplies = new PowerUpDirector()) {
    this.events = events;
    this.director = director;
    this.supplies = supplies;
  }

  get enemies(): readonly EnemyModel[] {
    return this.flying;
  }

  get level(): WeaponLevel {
    return this.weaponLevel;
  }

  get weapon(): Weapon {
    return WEAPONS[this.weaponLevel];
  }

  /** True while the laser is burning. */
  get beaming(): boolean {
    return this.weapon.beam !== undefined && this.gun.status === 'firing';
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

  get pickup(): Pickup | null {
    return this.lastPickup;
  }

  /** Set for a moment after the player asked for something that is not possible. */
  get refusal(): Refusal | null {
    return this.lastRefusal;
  }

  /** True when the player is destroyed and the explosion has been shown. */
  get over(): boolean {
    return this.sinceEnd >= PLAYER.resultDelay;
  }

  update(commands: Readonly<Commands>, player: Attacker, view: View, seconds: number): void {
    const { health } = this;
    this.updateTimers(seconds);
    if (health.destroyed) this.sinceEnd += seconds;
    this.body.x = this.bubble.x = player.x;
    this.body.y = this.bubble.y = player.y;

    this.moveProjectiles(view, seconds);
    const { lanes } = WAVES;
    const limits = { top: view.height * lanes.top, bottom: view.height * lanes.bottom };
    for (const enemy of this.flying) {
      enemy.advance(seconds, health.destroyed ? null : player, limits);
    }
    for (const powerUp of this.powerUps) powerUp.update(seconds, view.height);

    this.fireGun(commands.fire && !health.destroyed, player, view, seconds);
    if (!health.destroyed) {
      if (commands.missile) this.launchMissile(player);
      for (const ability of commands.abilities) this.activate(ability, player, view);
      this.strike.update(seconds, player.rails, this.missiles, (missile) =>
        this.events.missileIgnited(missile),
      );
    }

    this.hitWithBullets();
    this.hitWithMissiles(view);
    this.pulse.update(seconds, this.flying, (enemy) => {
      enemy.disable(EMP.disable);
      this.damage(enemy, EMP.damage, 'emp');
    });
    if (!health.destroyed) {
      if (this.buffs.active('shield')) this.pushWithShield();
      else this.collide();
    }
    if (!health.destroyed) this.collect();
    this.removeEnemies();

    if (!health.destroyed) {
      this.sendSupplies(view, seconds);
      const place = {
        x: player.x / view.width,
        y: (player.y - limits.top) / (limits.bottom - limits.top),
      };
      for (const spawn of this.director.update(seconds, this.flying.length, place)) {
        this.enter(spawn, view, limits);
      }
    }
  }

  private updateTimers(seconds: number): void {
    const shielded = this.buffs.active('shield');
    this.health.update(seconds);
    this.buffs.update(seconds);
    if (shielded && !this.buffs.active('shield')) this.health.protect(SHIELD.afterglow);
    this.rack.update(seconds);
    for (const kind of ABILITY_KINDS) this.abilities[kind].update(seconds);
    this.shieldWait = Math.max(0, this.shieldWait - seconds);
    this.refusalTime -= seconds;
    if (this.refusalTime <= 0) this.lastRefusal = null;
  }

  private refuse(what: Refusal['what'], why: Refusal['why']): void {
    this.lastRefusal = { what, why };
    this.refusalTime = REFUSAL_TIME;
  }

  private fireGun(trigger: boolean, player: Attacker, view: View, seconds: number): void {
    const { weapon } = this;
    const strong = this.buffs.active('double');
    const factor = strong ? POWER_UPS.double : 1;
    const haste = this.buffs.active('rapid') ? POWER_UPS.rapid : 1;
    this.gun.update(trigger, seconds, weapon, haste, (late) => {
      if (weapon.beam) this.burn(weapon.beam.damage * factor, weapon.beam.height, player, view);
      const volley = weapon.volleys[this.volleys++ % weapon.volleys.length] ?? [];
      for (const { barrel, angle, damage } of volley) {
        const muzzle = player.guns[barrel];
        const bullet = this.bullets.find(({ active }) => !active);
        if (!muzzle || !bullet) continue;
        const direction = (angle * Math.PI) / 180;
        launch(bullet, muzzle, Math.cos(direction) * GUN.speed, Math.sin(direction) * GUN.speed);
        bullet.damage = damage * factor;
        bullet.strong = strong;
        // The shot was due a moment ago, so it has already travelled a little.
        bullet.x += bullet.vx * late;
        bullet.y += bullet.vy * late;
        this.events.gunFired(barrel, strong);
      }
    });
  }

  /** One pulse of the laser. It goes through everything in front of the nose. */
  private burn(damage: number, height: number, player: Attacker, view: View): void {
    const nose = player.guns[2];
    if (!nose) return;
    for (const enemy of this.flying) {
      const { box } = enemy;
      const front = Math.max(nose.x, box.x - box.width / 2);
      const missed = Math.abs(box.y - nose.y) * 2 > box.height + height;
      if (enemy.destroyed || missed || box.x + box.width / 2 < nose.x || front > view.width) continue;
      this.events.laserHit(front, nose.y, enemy);
      this.damage(enemy, damage, 'laser');
    }
  }

  private launchMissile(player: Attacker): void {
    const missile = this.missiles.find(({ active }) => !active);
    const rail = player.rails[this.launches % player.rails.length];
    if (!missile || !rail) return;
    const result = this.rack.take();
    if (result === 'empty') this.refuse('missile', 'empty');
    if (result !== 'taken') return;
    this.launches += 1;
    launch(missile, rail, MISSILE.startSpeed * 0.3, MISSILE.dropSpeed);
    missile.strike = false;
    missile.target = null;
  }

  private activate(ability: AbilityKind, player: Attacker, view: View): void {
    const magazine = this.abilities[ability];
    if (magazine.left === 0) return this.refuse(ability, 'empty');
    if (magazine.waiting > 0) return this.refuse(ability, 'recharging');
    // Nothing is wasted by pressing the key at a bad moment.
    if (ability === 'shield') {
      if (this.buffs.active('shield')) return this.refuse(ability, 'active');
    } else if (!this.flying.some(({ x }) => x < view.width)) {
      return this.refuse(ability, 'no-target');
    }
    magazine.take();
    if (ability === 'strike') this.strike.start();
    else if (ability === 'emp') this.pulse.start(player);
    else this.buffs.start('shield', SHIELD.duration);
    this.events.abilityUsed(ability);
  }

  private moveProjectiles(view: View, seconds: number): void {
    for (const bullet of this.bullets) {
      if (bullet.active) move(bullet, view, seconds);
    }
    for (const missile of this.missiles) {
      if (!missile.active) continue;
      const falling = !missile.strike && missile.age < MISSILE.dropTime;
      if (missile.strike) {
        steer(missile, this.flying, this.missiles, view.width, seconds);
      } else if (falling && missile.age + seconds >= MISSILE.dropTime) {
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
  private guide(missile: Readonly<Missile>): number {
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

  private hitWithBullets(): void {
    for (const bullet of this.bullets) {
      if (!bullet.active) continue;
      const hit = firstHit(bullet, this.flying);
      if (!hit) continue;
      bullet.active = false;
      this.events.bulletHit(hit.x, hit.y, hit.enemy);
      this.damage(hit.enemy, bullet.damage, 'bullet');
    }
  }

  private hitWithMissiles(view: View): void {
    for (const missile of this.missiles) {
      if (!missile.active) continue;
      const hit = firstHit(missile, this.flying);
      if (!hit || hit.x > view.width) continue;
      const { damage, blastRadius, blastDamage } = missile.strike ? STRIKE : MISSILE;
      missile.active = false;
      this.events.missileExploded(hit.x, hit.y, missile.strike);
      this.damage(hit.enemy, damage, 'missile');
      for (const enemy of this.flying) {
        const near = distanceTo(enemy.box, hit) <= blastRadius;
        if (enemy !== hit.enemy && near) this.damage(enemy, blastDamage, 'missile');
      }
    }
  }

  /** While the shield is up, whatever touches it is damaged instead of the player. */
  private pushWithShield(): void {
    if (this.shieldWait > 0) return;
    for (const enemy of this.flying) {
      if (enemy.destroyed || !overlaps(this.bubble, enemy.box)) continue;
      this.shieldWait = SHIELD.interval;
      this.events.shieldHit(enemy.x, enemy.y);
      this.damage(enemy, SHIELD.damage, 'shield');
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

  private collect(): void {
    for (const powerUp of this.powerUps) {
      if (!powerUp.active || !overlaps(this.body, powerUp.box)) continue;
      powerUp.active = false;
      const useful = this.apply(powerUp.kind);
      if (!useful) this.points += POWER_UPS.consolation;
      const number = (this.lastPickup?.number ?? 0) + 1;
      this.lastPickup = { kind: powerUp.kind, useful, number };
      this.events.powerUpCollected(powerUp, useful);
    }
  }

  /** Returns false if the player has no use for it now. */
  private apply(kind: PowerUpKind): boolean {
    switch (kind) {
      case 'health':
        if (this.health.level === 1) return false;
        this.health.repair(POWER_UPS.repair);
        return true;
      case 'weapon':
        if (this.weaponLevel === TOP_LEVEL) return false;
        this.weaponLevel = (this.weaponLevel + 1) as WeaponLevel;
        return true;
      case 'score':
        this.points += POWER_UPS.bonus;
        return true;
      default:
        this.buffs.start(kind, POWER_UPS.duration[kind]);
        return true;
    }
  }

  /** Drops power-ups, and refills missiles and abilities every few waves. */
  private sendSupplies(view: View, seconds: number): void {
    // The clock starts with the first wave, not while the sky is still empty.
    if (this.wave === 0) return;
    const free = this.powerUps.find(({ active }) => !active);
    const next = this.supplies.update(seconds, { hull: this.health.level, level: this.weaponLevel });
    if (next && free) free.drop(next.kind, next.x * view.width);

    if (this.wave < this.suppliedWave + RESUPPLY.waves + 1) return;
    this.suppliedWave = this.wave - 1;
    for (const kind of ABILITY_KINDS) this.abilities[kind].add();
    this.rack.add(RESUPPLY.missiles);
  }

  /** The only place that damages enemies and counts points, so each one counts once. */
  private damage(enemy: EnemyModel, amount: number, cause: Cause): void {
    if (enemy.destroyed) return;
    if (!enemy.damage(amount)) {
      this.events.enemyHurt(enemy, cause);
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
