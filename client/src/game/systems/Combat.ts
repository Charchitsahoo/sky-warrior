import type { BossKind } from '../config/bosses';
import { LANCE } from '../config/bosses';
import { GUN, MISSILE, PLAYER, WAVES } from '../config/combat';
import type { ShellStyle } from '../config/enemies';
import { ENEMIES, ENEMY_FIRE, SHELLS } from '../config/enemies';
import type { AbilityKind, Barrel, PowerUpKind, Weapon, WeaponLevel } from '../config/powerups';
import {
  ABILITIES, ABILITY_KINDS, EMP, POWER_UPS, RESUPPLY, SHIELD, STRIKE, TOP_LEVEL, WEAPONS,
} from '../config/powerups';
import { BossModel } from '../entities/BossModel';
import { EnemyModel } from '../entities/EnemyModel';
import type { Airspace, Foe } from '../entities/Foe';
import { PlayerHealth } from '../entities/PlayerHealth';
import { PowerUp } from '../entities/PowerUp';
import type { Commands } from '../input/ControlSource';
import type { View } from '../viewport';
import { ordersFor } from './bossOrders';
import { Buffs } from './Buffs';
import type { Box } from './collision';
import { distanceTo, overlaps } from './collision';
import { EmpPulse } from './EmpPulse';
import type { Shell } from './EnemyFire';
import { EnemyFire } from './EnemyFire';
import { MachineGun } from './MachineGun';
import { Magazine } from './Magazine';
import { guide, MissileStrike } from './MissileStrike';
import { PowerUpDirector } from './PowerUpDirector';
import type { Missile, Point } from './projectiles';
import { createBullets, createMissiles, firstHit, launch, move } from './projectiles';
import type { BossWarning, EnemySpawn } from './WaveDirector';
import { WaveDirector } from './WaveDirector';

/** Where the player's aircraft and its weapons are in this frame. */
export interface Attacker extends Point {
  /** Near wing, far wing and nose, as in `Barrel`. */
  readonly guns: readonly Point[];
  readonly rails: readonly Point[];
}

export type Cause = 'bullet' | 'laser' | 'missile' | 'emp' | 'shield' | 'collision' | 'chain';
/** What hurt the player. */
export type Danger = 'collision' | 'beam' | ShellStyle;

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
  bulletHit(x: number, y: number, enemy: Foe): void;
  laserHit(x: number, y: number, enemy: Foe): void;
  missileExploded(x: number, y: number, strike: boolean): void;
  shieldHit(x: number, y: number): void;
  powerUpCollected(powerUp: Readonly<PowerUp>, useful: boolean): void;
  abilityUsed(ability: AbilityKind): void;
  enemyEntered(enemy: Foe): void;
  enemyHurt(enemy: Foe, cause: Cause): void;
  enemyDestroyed(enemy: Foe, cause: Cause): void;
  enemyLeft(enemy: Foe): void;
  shellFired(x: number, y: number, style: ShellStyle): void;
  /** A shell disappeared without hitting: shot down, burned out, or stopped by a blast. */
  shellStopped(shell: Readonly<Shell>): void;
  /** A boss lost a part of its armour and now fights harder. */
  bossStaggered(boss: BossModel): void;
  playerHurt(x: number, y: number, danger: Danger): void;
  playerDestroyed(): void;
}

/** Rewards never start lower than this, so there is time to reach them. */
const REWARD_HEIGHT = 300;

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
  readonly fire = new EnemyFire();
  readonly health = new PlayerHealth();
  private readonly events: CombatEvents;
  private readonly director: WaveDirector;
  private readonly supplies: PowerUpDirector;
  private readonly strike = new MissileStrike();
  private readonly body: Box = { x: 0, y: 0, ...PLAYER.hitbox };
  private readonly core: Box = { x: 0, y: 0, ...PLAYER.core };
  private readonly bubble: Box = { x: 0, y: 0, ...SHIELD.hitbox };
  private flying: Foe[] = [];
  private leader: BossModel | null = null;
  private readonly victories: BossKind[] = [];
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

  get enemies(): readonly Foe[] {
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

  /** The boss that is fighting now. */
  get boss(): BossModel | null {
    return this.leader;
  }

  /** Set while a boss is announced, before it arrives. */
  get warning(): BossWarning | null {
    return this.director.warning;
  }

  get bossesDefeated(): number {
    return this.victories.length;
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
    this.body.x = this.core.x = this.bubble.x = player.x;
    this.body.y = this.core.y = this.bubble.y = player.y;

    this.moveProjectiles(view, seconds);
    const { lanes } = WAVES;
    const space = { top: view.height * lanes.top, bottom: view.height * lanes.bottom, right: view.width };
    const target = health.destroyed ? null : player;
    for (const enemy of this.flying) enemy.advance(seconds, target, space);
    this.fire.update(view, seconds, target, (shell) => this.events.shellStopped(shell));
    if (target) this.shootAtPlayer(target, space, seconds);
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
    // The shock wave and the shield also stop everything that enemies have fired.
    if (this.pulse.active) this.stopShells({ x: this.pulse.x, y: this.pulse.y, width: 0, height: 0 }, this.pulse.radius);
    if (!health.destroyed) {
      if (this.buffs.active('shield')) {
        this.stopShells(this.bubble);
        this.pushWithShield();
      } else {
        this.collide();
        this.takeFire();
      }
    }
    if (!health.destroyed) this.collect();
    this.removeEnemies();

    if (!health.destroyed) {
      this.sendSupplies(view, seconds);
      const place = {
        x: player.x / view.width,
        y: (player.y - space.top) / (space.bottom - space.top),
      };
      for (const spawn of this.director.update(seconds, this.flying.length, place)) {
        if ('boss' in spawn) this.enterBoss(new BossModel(spawn.boss, spawn.tier, space));
        else this.enter(spawn, space);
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

  /** Every enemy that is ready fires, and a boss goes on with its attacks. */
  private shootAtPlayer(target: Point, space: Airspace, seconds: number): void {
    const { fire, shells } = this.director.aggression;
    for (const enemy of this.flying) {
      if (enemy instanceof BossModel) {
        const orders = ordersFor(enemy, this.fire, target, space, {
          fired: (at, style) => this.events.shellFired(at.x, at.y, style),
          launched: (drone) => this.add(drone),
        });
        enemy.act(seconds, orders);
      } else if (enemy instanceof EnemyModel) {
        const { muzzle } = enemy;
        const ready = !enemy.disabled && muzzle.x < space.right && muzzle.x - target.x > ENEMY_FIRE.closest;
        enemy.gun?.update(seconds, ready, fire, (volley) => {
          this.fire.fire(muzzle, volley, target, shells, ENEMY_FIRE.lead - enemy.vx);
          this.events.shellFired(muzzle.x, muzzle.y, volley.style);
        });
      }
    }
  }

  private stopShells(box: Readonly<Box>, reach = 12): void {
    this.fire.stopNear(box, reach, (shell) => this.events.shellStopped(shell));
  }

  /** Shells and the beam of a boss. */
  private takeFire(): void {
    if (this.health.protected) return;
    const { core, leader } = this;
    const danger = leader?.danger;
    if (leader && danger?.burning) {
      const from = leader.gun('nose');
      const level = Math.abs(core.y - from.y) * 2 < LANCE.height + core.height;
      if (level && core.x - core.width / 2 < from.x) {
        this.hurt(LANCE.damage, core.x + core.width / 2, from.y, 'beam');
        return;
      }
    }
    const shell = this.fire.hit(core);
    if (shell) this.hurt(SHELLS[shell.style].damage, shell.x, shell.y, shell.style, PLAYER.safeTimeShell);
  }

  private hurt(amount: number, x: number, y: number, danger: Danger, safeTime?: number): void {
    const result = this.health.hit(amount, safeTime);
    if (result === 'destroyed') this.events.playerDestroyed();
    else if (result === 'hurt') this.events.playerHurt(x, y, danger);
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
    this.fire.burn(nose, height, view.width, (shell) => this.events.shellStopped(shell));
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
      guide(missile, this.flying, this.missiles, view.width, seconds, () =>
        this.events.missileIgnited(missile),
      );
      move(missile, view, seconds);
    }
  }

  private hitWithBullets(): void {
    for (const bullet of this.bullets) {
      if (!bullet.active) continue;
      const rocket = this.fire.shootDown(bullet);
      if (rocket) {
        bullet.active = false;
        this.events.shellStopped(rocket);
        continue;
      }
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
      this.stopShells({ x: hit.x, y: hit.y, width: 0, height: 0 }, blastRadius);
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
      const { box } = enemy;
      // For a large boss, this is the nearest point of its hull and not its middle.
      const nearest = (at: number, middle: number, size: number): number =>
        Math.min(Math.max(at, middle - size / 2), middle + size / 2);
      const x = nearest(this.body.x, box.x, box.width);
      const y = nearest(this.body.y, box.y, box.height);
      this.hurt(enemy.stats.ram, (x + this.body.x) / 2, (y + this.body.y) / 2, 'collision');
      this.damage(enemy, PLAYER.ram, 'collision');
      if (this.health.destroyed) return;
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
    this.resupply();
  }

  private resupply(): void {
    for (const kind of ABILITY_KINDS) this.abilities[kind].add();
    this.rack.add(RESUPPLY.missiles);
  }

  /** The only place that damages enemies and counts points, so each one counts once. */
  private damage(enemy: Foe, amount: number, cause: Cause): void {
    if (enemy.destroyed) return;
    const boss = enemy instanceof BossModel ? enemy : null;
    const phase = boss?.phase;
    if (!enemy.damage(amount)) {
      this.events.enemyHurt(enemy, cause);
      if (boss && boss.phase !== phase) {
        this.clearSky();
        this.events.bossStaggered(boss);
      }
      return;
    }
    this.points += enemy.stats.score;
    this.destroyedEnemies += 1;
    this.events.enemyDestroyed(enemy, cause);
    if (boss) this.winAgainst(boss);
  }

  private clearSky(): void {
    this.fire.stopAll((shell) => this.events.shellStopped(shell));
  }

  /** Everyone who fought beside the boss goes down with it, and the player is rewarded. */
  private winAgainst(boss: BossModel): void {
    this.leader = null;
    this.victories.push(boss.kind);
    this.clearSky();
    for (const other of this.flying) this.damage(other, Infinity, 'chain');
    this.health.protect(PLAYER.safeTime * 2);

    const rewards: PowerUpKind[] = [
      this.weaponLevel < TOP_LEVEL ? 'weapon' : 'double',
      this.health.level < 1 ? 'health' : 'score',
    ];
    rewards.forEach((kind, i) => {
      const free = this.powerUps.find(({ active }) => !active);
      free?.drop(kind, boss.box.x - 90 - i * 190, Math.min(boss.box.y, REWARD_HEIGHT));
    });
    this.resupply();
  }

  private removeEnemies(): void {
    const remaining = this.flying.filter((enemy) => {
      const left = enemy.x < -enemy.stats.width;
      if (left) this.events.enemyLeft(enemy);
      return !left && !enemy.destroyed;
    });
    if (remaining.length !== this.flying.length) this.flying = remaining;
  }

  private enterBoss(boss: BossModel): void {
    this.leader = boss;
    this.add(boss);
  }

  private enter(spawn: EnemySpawn, space: Airspace): void {
    const { width, hitbox } = ENEMIES[spawn.kind];
    const height = (at: number): number => space.top + at * (space.bottom - space.top);
    const box: Box = { x: space.right + width / 2 + 30, y: height(spawn.height), ...hitbox };
    // Queue up behind anyone who is entering at the same height.
    while (this.flying.some((other) => overlaps(box, other.box))) box.x += width;
    this.add(new EnemyModel({ ...spawn, x: box.x, y: box.y, goal: height(spawn.goal) }));
  }

  private add(enemy: Foe): void {
    this.flying.push(enemy);
    this.events.enemyEntered(enemy);
  }
}
