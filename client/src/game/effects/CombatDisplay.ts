import type * as Phaser from 'phaser';
import { GUN, MISSILE, PLAYER, WAVES } from '../config/combat';
import type { BossKind } from '../config/bosses';
import { ENEMY_FIRE } from '../config/enemies';
import type { EnemyKind, ShellStyle } from '../config/enemies';
import { BossModel } from '../entities/BossModel';
import { EnemyModel } from '../entities/EnemyModel';
import type { Foe } from '../entities/Foe';
import type { AbilityKind, Barrel } from '../config/powerups';
import { POWER_UP_COLORS, POWER_UPS } from '../config/powerups';
import type { PowerUp } from '../entities/PowerUp';
import type { Attacker, Cause, Combat, CombatEvents, Danger } from '../systems/Combat';
import type { Shell } from '../systems/EnemyFire';
import type { Bullet } from '../systems/projectiles';
import type { BossActions } from './BossDisplay';
import { BossDisplay } from './BossDisplay';
import { CombatDepth, CombatEffects } from './CombatEffects';
import { CombatTexture } from './combatTextures';
import { EmpDisplay } from './EmpDisplay';
import { EnemyDisplay } from './EnemyDisplay';
import type { ExplosionActions } from './Explosions';
import { Explosions } from './Explosions';
import { LaserDisplay } from './LaserDisplay';
import { MissileDisplay } from './MissileDisplay';
import { PowerUpDisplay } from './PowerUpDisplay';
import { ShellDisplay } from './ShellDisplay';
import { ShieldDisplay } from './ShieldDisplay';

const TRACER = { length: 122, height: 16 } as const;
const MUZZLE_TIME = 0.05;
/** The hull below which the player's aircraft begins to spark. */
const SPARKS_BELOW = 0.6;
/** Time almost stops when a boss is shot down, and then gets faster again. */
const SLOW_MOTION = { time: 1.5, tempo: 0.22, hold: 0.55 } as const;
/** Enemies on screen plus the wrecks that are still falling. */
const ENEMY_DISPLAYS = WAVES.maxEnemies + 6;

export interface DisplayActions extends ExplosionActions, BossActions {
  hurtPlayer: () => void;
}

/** Shows what happens in a `Combat`. It never changes the battle itself. */
export class CombatDisplay implements CombatEvents {
  private readonly effects: CombatEffects;
  private readonly explosions: Explosions;
  private readonly tracers: Phaser.GameObjects.Image[];
  private readonly muzzles: { image: Phaser.GameObjects.Image; time: number }[];
  private readonly missiles: MissileDisplay[];
  private readonly enemies: EnemyDisplay[];
  private readonly powerUps: PowerUpDisplay[];
  private readonly shield: ShieldDisplay;
  private readonly laser: LaserDisplay;
  private readonly emp: EmpDisplay;
  /** Power-ups that were collected since the last frame. */
  private readonly collected = new Set<Readonly<PowerUp>>();
  private readonly boss: BossDisplay;
  private readonly shells: ShellDisplay;
  private readonly shown = new Map<Foe, EnemyDisplay>();
  private slowTime = 0;
  private still = false;
  private readonly player: Attacker;
  private readonly shake: (strength: number) => void;
  private readonly hurtPlayer: () => void;
  private smokeTime = 0;

  constructor(scene: Phaser.Scene, player: Attacker, actions: DisplayActions) {
    this.player = player;
    this.shake = actions.shake;
    this.hurtPlayer = actions.hurtPlayer;
    this.effects = new CombatEffects(scene);
    this.explosions = new Explosions(scene, this.effects, actions);
    this.tracers = Array.from({ length: GUN.pool }, () =>
      scene.add.image(0, 0, CombatTexture.Tracer).setOrigin(0.97, 0.5).setVisible(false),
    );
    this.muzzles = [CombatDepth.NearGun, CombatDepth.FarGun, CombatDepth.NearGun].map((depth) => ({
      image: scene.add
        .image(0, 0, CombatTexture.Muzzle)
        .setOrigin(0.12, 0.5)
        .setDepth(depth + 0.1)
        .setVisible(false),
      time: 0,
    }));
    this.missiles = Array.from({ length: MISSILE.pool }, () => new MissileDisplay(scene, this.effects));
    this.enemies = Array.from({ length: ENEMY_DISPLAYS }, () => new EnemyDisplay(scene, this.effects, this.explosions));
    this.powerUps = Array.from({ length: POWER_UPS.pool }, () => new PowerUpDisplay(scene, this.effects));
    this.shield = new ShieldDisplay(scene);
    this.laser = new LaserDisplay(scene);
    this.emp = new EmpDisplay(scene);
    this.boss = new BossDisplay(scene, this.effects, this.explosions, actions);
    this.shells = new ShellDisplay(scene, ENEMY_FIRE.pool, this.effects);
  }

  /** How fast time runs, from 0 to 1. `seconds` is real time. */
  tempo(seconds: number): number {
    if (this.slowTime <= 0) return 1;
    this.slowTime -= seconds;
    const { time, hold, tempo } = SLOW_MOTION;
    const back = Math.min(1, Math.max(0, 1 - this.slowTime / (time * (1 - hold))));
    return tempo + (1 - tempo) * back * back;
  }

  /** The boss that was beaten and is still falling. */
  get dyingBoss(): BossKind | null {
    return this.boss.dying;
  }

  /** Particles that are visible now. */
  get live(): number {
    return this.effects.live;
  }

  update(
    combat: Combat,
    seconds: number,
    { clock, tint, rich, still, width, height }: {
      clock: number;
      tint: number;
      rich: boolean;
      still: boolean;
      /** Of the visible world. */
      width: number;
      height: number;
    },
  ): void {
    this.still = still;
    this.effects.rich = rich;
    this.effects.update(seconds);
    this.explosions.update(seconds);
    combat.bullets.forEach((bullet, i) => this.drawTracer(bullet, i));
    combat.missiles.forEach((missile, i) => this.missiles[i]?.update(missile, clock, tint));
    for (const enemy of this.enemies) enemy.update(seconds, clock, tint, still);
    this.boss.update(combat, seconds, { clock, tint, still, width, height });
    this.shells.update(combat.fire.shells, seconds, clock);
    combat.powerUps.forEach((powerUp, i) => {
      const display = this.powerUps[i];
      if (this.collected.has(powerUp)) display?.collect();
      display?.update(powerUp, this.player, seconds, still);
    });
    this.collected.clear();
    this.shield.update(combat, this.player, seconds, clock, still);
    this.laser.update(combat, this.player.guns[2], width, seconds, { clock, still });
    this.emp.update(combat, seconds);
    this.muzzles.forEach((muzzle, i) => {
      const gun = this.player.guns[i];
      muzzle.time -= seconds;
      muzzle.image.setVisible(muzzle.time > 0 && !combat.health.destroyed);
      if (gun) muzzle.image.setPosition(gun.x, gun.y);
    });
    this.showPlayerDamage(combat, seconds);
  }

  gunFired(gun: Barrel, strong: boolean): void {
    const muzzle = this.muzzles[gun];
    const at = this.player.guns[gun];
    if (!muzzle || !at) return;
    muzzle.time = MUZZLE_TIME;
    const size = (strong ? 1.15 : 0.8) + Math.random() * 0.45;
    muzzle.image
      .setPosition(at.x, at.y)
      .setDisplaySize(64 * size, 40 * size)
      .setRotation((Math.random() - 0.5) * 0.25)
      .setFlipY(Math.random() < 0.5)
      .setVisible(true);
    this.effects.light(at.x + 14, at.y, strong ? 150 : 104, 0.07, strong ? 0xff8a70 : 0xffc46a);
    this.effects.gunSmoke(at.x, at.y);
    this.effects.casing(at.x - 26, at.y + 4);
  }

  missileIgnited(): void {
    this.shake(0.14);
  }

  laserHit(x: number, y: number): void {
    this.effects.melt(x, y);
  }

  shieldHit(x: number, y: number): void {
    this.shield.hit();
    this.effects.impact((x + this.player.x) / 2, (y + this.player.y) / 2);
    this.shake(0.3);
  }

  powerUpCollected(powerUp: Readonly<PowerUp>): void {
    this.collected.add(powerUp);
    this.effects.collect(powerUp.x, powerUp.y, POWER_UP_COLORS[powerUp.kind]);
  }

  abilityUsed(ability: AbilityKind): void {
    const { x, y } = this.player;
    if (ability === 'emp') {
      this.effects.discharge(x, y);
      this.shake(0.55);
    } else if (ability === 'shield') {
      this.effects.ring(x, y, 380, 0.4, POWER_UP_COLORS.shield);
    }
  }

  bulletHit(x: number, y: number): void {
    this.effects.impact(x, y);
  }

  missileExploded(x: number, y: number, strike: boolean): void {
    this.explosions.at(strike ? 'strike' : 'missile', x, y, 0, 0, this.still);
  }

  shellFired(x: number, y: number, style: ShellStyle): void {
    const powerful = style === 'heavy' || style === 'rocket';
    this.effects.enemyMuzzle(x, y, powerful ? 150 : 74);
    if (powerful) this.shake(style === 'rocket' ? 0.16 : 0.09);
  }

  shellStopped({ x, y, style }: Readonly<Shell>): void {
    if (style === 'rocket') this.explosions.at('rocket', x, y);
    else this.effects.fizzle(x, y);
  }

  bossStaggered(): void {
    this.boss.stagger();
  }

  enemyEntered(enemy: Foe): void {
    if (enemy instanceof BossModel) this.boss.show(enemy);
    if (!(enemy instanceof EnemyModel)) return;
    const display = this.enemies.find(({ free }) => free);
    if (!display) return;
    display.show(enemy);
    this.shown.set(enemy, display);
  }

  enemyHurt(enemy: Foe, cause: Cause): void {
    if (enemy instanceof BossModel) this.boss.hurt();
    this.shown.get(enemy)?.hurt(cause !== 'laser');
  }

  enemyDestroyed(enemy: Foe, cause: Cause): void {
    if (enemy instanceof BossModel) {
      this.boss.shootDown();
      this.slowTime = SLOW_MOTION.time;
      return;
    }
    const display = this.shown.get(enemy);
    this.shown.delete(enemy);
    const heavy = enemy.kind === 'bomber' || enemy.kind === 'elite';
    if (cause === 'bullet' || cause === 'laser' || cause === 'emp' || heavy) {
      // Shot down: it catches fire here and breaks up a little later.
      this.explosions.at(heavy ? 'scout' : 'rocket', enemy.x, enemy.y, enemy.vx, enemy.vy);
      display?.shootDown();
    } else {
      this.explosions.at(enemy.kind as EnemyKind, enemy.x, enemy.y, enemy.vx, enemy.vy, this.still);
      display?.hide();
    }
  }

  enemyLeft(enemy: Foe): void {
    this.shown.get(enemy)?.hide();
    this.shown.delete(enemy);
  }

  playerHurt(x: number, y: number, danger: Danger): void {
    const small = danger === 'bolt' || danger === 'orb';
    this.effects.fireball(x, y, small ? 64 : 110, small ? 0.35 : 0.5);
    this.effects.impact(x, y);
    this.effects.embers(x, y, this.effects.rich ? 8 : 3, 120);
    this.hurtPlayer();
    this.shake(small ? 0.35 : 0.7);
  }

  playerDestroyed(): void {
    const { x, y } = this.player;
    this.explosions.at('player', x, y, 0, 0, this.still);
    this.hurtPlayer();
  }

  private drawTracer(bullet: Readonly<Bullet>, index: number): void {
    const tracer = this.tracers[index];
    if (!tracer) return;
    tracer.setVisible(bullet.active);
    if (!bullet.active) return;
    // The trail never reaches back behind the gun.
    const flown = Math.hypot(bullet.x - bullet.startX, bullet.y - bullet.startY);
    const length = Math.min(TRACER.length, flown + 14);
    const far = bullet.startY < this.player.y && length < TRACER.length;
    // Heavier bullets are thicker.
    const height = TRACER.height * Math.min(1.7, 0.75 + 0.25 * bullet.damage);
    tracer
      .setPosition(bullet.x, bullet.y)
      .setTexture(bullet.strong ? CombatTexture.StrongTracer : CombatTexture.Tracer)
      .setDisplaySize(length, height)
      .setRotation(Math.atan2(bullet.vy, bullet.vx))
      .setDepth(far ? CombatDepth.FarGun : CombatDepth.NearGun);
  }

  /** The worse the hull, the more it sparks, smokes and burns. */
  private showPlayerDamage(combat: Combat, seconds: number): void {
    const { health } = combat;
    if (health.destroyed || health.level > SPARKS_BELOW) return;
    const { x, y } = this.player;
    if (Math.random() < seconds * (health.level > PLAYER.critical ? 1.1 : 3)) {
      this.effects.crackle(x + (Math.random() - 0.6) * 130, y + (Math.random() - 0.5) * 16);
    }
    this.smokeTime -= seconds;
    if (this.smokeTime > 0) return;
    this.smokeTime = this.effects.rich ? 0.05 : 0.1;
    const critical = health.level <= PLAYER.critical;
    this.effects.puff(x - 50, y - 4, critical ? 'dark' : 'grey', {
      from: critical ? 17 : 11, to: critical ? 72 : 44, life: 0.95, alpha: critical ? 0.65 : 0.4, vx: -340,
    });
    if (!critical) return;
    this.effects.flame(x - 44, y - 6, 22 + 26 * (1 - health.level / PLAYER.critical), -260);
    if (health.level < PLAYER.critical / 2) this.effects.flame(x - 12, y - 9, 24, -260);
  }
}
