import type * as Phaser from 'phaser';
import { GUN, MISSILE, PLAYER, WAVES } from '../config/combat';
import type { EnemyModel } from '../entities/EnemyModel';
import type { AbilityKind, Barrel } from '../config/powerups';
import { POWER_UP_COLORS, POWER_UPS } from '../config/powerups';
import type { PowerUp } from '../entities/PowerUp';
import type { Attacker, Cause, Combat, CombatEvents } from '../systems/Combat';
import type { Bullet } from '../systems/projectiles';
import { CombatDepth, CombatEffects } from './CombatEffects';
import { CombatTexture } from './combatTextures';
import { EmpDisplay } from './EmpDisplay';
import { EnemyDisplay } from './EnemyDisplay';
import { LaserDisplay } from './LaserDisplay';
import { MissileDisplay } from './MissileDisplay';
import { PowerUpDisplay } from './PowerUpDisplay';
import { ShieldDisplay } from './ShieldDisplay';

const TRACER = { length: 122, height: 16 } as const;
const MUZZLE_TIME = 0.045;
/** Enemies on screen plus the wrecks that are still falling. */
const ENEMY_DISPLAYS = WAVES.maxEnemies + 6;

/** Shows what happens in a `Combat`. It never changes the battle itself. */
export class CombatDisplay implements CombatEvents {
  private readonly effects: CombatEffects;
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
  private readonly shown = new Map<EnemyModel, EnemyDisplay>();
  private readonly player: Attacker;
  private readonly shake: (strength: number) => void;
  private readonly hurtPlayer: () => void;
  private smokeTime = 0;

  constructor(
    scene: Phaser.Scene,
    player: Attacker,
    actions: { shake: (strength: number) => void; hurtPlayer: () => void },
  ) {
    this.player = player;
    this.shake = actions.shake;
    this.hurtPlayer = actions.hurtPlayer;
    this.effects = new CombatEffects(scene);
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
    this.enemies = Array.from({ length: ENEMY_DISPLAYS }, () => new EnemyDisplay(scene, this.effects));
    this.powerUps = Array.from({ length: POWER_UPS.pool }, () => new PowerUpDisplay(scene, this.effects));
    this.shield = new ShieldDisplay(scene);
    this.laser = new LaserDisplay(scene);
    this.emp = new EmpDisplay(scene);
  }

  /** Particles that are visible now. */
  get live(): number {
    return this.effects.live;
  }

  update(
    combat: Combat,
    seconds: number,
    { clock, tint, rich, still, width }: {
      clock: number;
      tint: number;
      rich: boolean;
      still: boolean;
      /** Of the visible world. */
      width: number;
    },
  ): void {
    this.effects.rich = rich;
    this.effects.update(seconds);
    combat.bullets.forEach((bullet, i) => this.drawTracer(bullet, i));
    combat.missiles.forEach((missile, i) => this.missiles[i]?.update(missile, clock, tint));
    for (const enemy of this.enemies) enemy.update(seconds, clock, tint, still);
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
    this.smokeFromPlayer(combat, seconds);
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
    this.effects.gunSmoke(at.x, at.y);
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
    if (strike) this.effects.smallBlast(x, y);
    else this.effects.blast(x, y);
    this.shake(strike ? 0.35 : 0.6);
  }

  enemyEntered(enemy: EnemyModel): void {
    const display = this.enemies.find(({ free }) => free);
    if (!display) return;
    display.show(enemy);
    this.shown.set(enemy, display);
  }

  enemyHurt(enemy: EnemyModel, cause: Cause): void {
    this.shown.get(enemy)?.hurt(cause !== 'laser');
  }

  enemyDestroyed(enemy: EnemyModel, cause: Cause): void {
    const display = this.shown.get(enemy);
    this.shown.delete(enemy);
    const heavy = enemy.kind === 'bomber';
    if (cause === 'bullet' || cause === 'laser' || cause === 'emp' || heavy) {
      // Shot down: it catches fire here and breaks up a little later.
      this.effects.fireball(enemy.x, enemy.y, enemy.stats.width * 0.55, 0.5, enemy.vx * 0.6);
      display?.shootDown();
    } else {
      this.effects.breakUp(enemy.x, enemy.y, enemy.stats.width, enemy.vx, enemy.vy);
      display?.hide();
    }
    this.shake(heavy ? 0.7 : 0.16);
  }

  enemyLeft(enemy: EnemyModel): void {
    this.shown.get(enemy)?.hide();
    this.shown.delete(enemy);
  }

  playerHurt(x: number, y: number): void {
    this.effects.fireball(x, y, 110, 0.5);
    this.effects.impact(x, y);
    this.hurtPlayer();
    this.shake(0.7);
  }

  playerDestroyed(): void {
    const { x, y } = this.player;
    this.effects.blast(x, y);
    this.effects.breakUp(x, y, 230, 0, 0);
    this.hurtPlayer();
    this.shake(1);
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

  private smokeFromPlayer(combat: Combat, seconds: number): void {
    const { health } = combat;
    if (health.destroyed || health.level > PLAYER.critical) return;
    this.smokeTime -= seconds;
    if (this.smokeTime > 0) return;
    this.smokeTime = this.effects.rich ? 0.05 : 0.1;
    const { x, y } = this.player;
    this.effects.puff(x - 50, y - 4, 'dark', { from: 15, to: 60, life: 0.9, alpha: 0.6, vx: -340 });
    if (health.level < PLAYER.critical / 2) this.effects.flame(x - 44, y - 6, 24);
  }
}
