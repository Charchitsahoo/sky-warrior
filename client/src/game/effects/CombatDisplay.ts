import type * as Phaser from 'phaser';
import { GUN, MISSILE, PLAYER, WAVES } from '../config/combat';
import type { EnemyModel } from '../entities/EnemyModel';
import type { Attacker, Cause, Combat, CombatEvents, Projectile } from '../systems/Combat';
import { CombatDepth, CombatEffects } from './CombatEffects';
import { CombatTexture } from './combatTextures';
import { EnemyDisplay } from './EnemyDisplay';
import { MissileDisplay } from './MissileDisplay';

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
    this.muzzles = [CombatDepth.NearGun, CombatDepth.FarGun].map((depth) => ({
      image: scene.add
        .image(0, 0, CombatTexture.Muzzle)
        .setOrigin(0.12, 0.5)
        .setDepth(depth + 0.1)
        .setVisible(false),
      time: 0,
    }));
    this.missiles = Array.from({ length: MISSILE.pool }, () => new MissileDisplay(scene, this.effects));
    this.enemies = Array.from({ length: ENEMY_DISPLAYS }, () => new EnemyDisplay(scene, this.effects));
  }

  /** Particles that are visible now. */
  get live(): number {
    return this.effects.live;
  }

  update(
    combat: Combat,
    seconds: number,
    { clock, tint, rich, still }: { clock: number; tint: number; rich: boolean; still: boolean },
  ): void {
    this.effects.rich = rich;
    this.effects.update(seconds);
    combat.bullets.forEach((bullet, i) => this.drawTracer(bullet, i));
    combat.missiles.forEach((missile, i) => this.missiles[i]?.update(missile, clock, tint));
    for (const enemy of this.enemies) enemy.update(seconds, clock, tint, still);
    this.muzzles.forEach((muzzle, i) => {
      const gun = this.player.guns[i];
      muzzle.time -= seconds;
      muzzle.image.setVisible(muzzle.time > 0 && !combat.health.destroyed);
      if (gun) muzzle.image.setPosition(gun.x, gun.y);
    });
    this.smokeFromPlayer(combat, seconds);
  }

  gunFired(gun: number): void {
    const muzzle = this.muzzles[gun];
    const at = this.player.guns[gun];
    if (!muzzle || !at) return;
    muzzle.time = MUZZLE_TIME;
    const size = 0.8 + Math.random() * 0.45;
    muzzle.image
      .setPosition(at.x, at.y)
      .setDisplaySize(64 * size, 40 * size)
      .setRotation((Math.random() - 0.5) * 0.25)
      .setFlipY(Math.random() < 0.5)
      .setVisible(true);
    this.effects.gunSmoke(at.x, at.y);
  }

  missileIgnited(missile: Readonly<Projectile>): void {
    // Displays are drawn by position in the pool, so any of them can show the start.
    this.missiles[0]?.ignite(missile);
  }

  bulletHit(x: number, y: number): void {
    this.effects.impact(x, y);
  }

  missileExploded(x: number, y: number): void {
    this.effects.blast(x, y);
    this.shake(0.6);
  }

  enemyEntered(enemy: EnemyModel): void {
    const display = this.enemies.find(({ free }) => free);
    if (!display) return;
    display.show(enemy);
    this.shown.set(enemy, display);
  }

  enemyHurt(enemy: EnemyModel): void {
    this.shown.get(enemy)?.hurt();
  }

  enemyDestroyed(enemy: EnemyModel, cause: Cause): void {
    const display = this.shown.get(enemy);
    this.shown.delete(enemy);
    const heavy = enemy.kind === 'bomber';
    if (cause === 'bullet' || heavy) {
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

  private drawTracer(bullet: Readonly<Projectile>, index: number): void {
    const tracer = this.tracers[index];
    if (!tracer) return;
    tracer.setVisible(bullet.active);
    if (!bullet.active) return;
    // The trail never reaches back behind the gun.
    const length = Math.min(TRACER.length, bullet.x - bullet.startX + 14);
    const far = bullet.y < this.player.y && length < TRACER.length;
    tracer
      .setPosition(bullet.x, bullet.y)
      .setDisplaySize(length, TRACER.height)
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
