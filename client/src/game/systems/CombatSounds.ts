import type { BattleSounds } from '../../audio/BattleSounds';
import type { SoundName } from '../../audio/effects';
import type { ExplosionKind } from '../config/explosions';
import { PLAYER } from '../config/combat';
import type { ShellStyle } from '../config/enemies';
import type { AbilityKind, Barrel } from '../config/powerups';
import type { BossModel } from '../entities/BossModel';
import type { PowerUp } from '../entities/PowerUp';
import type { Combat, CombatEvents } from './Combat';
import type { Shell } from './EnemyFire';
import type { Missile } from './projectiles';
import type { Strike } from './Weather';

const EXPLOSION_SOUNDS: Readonly<Record<ExplosionKind, readonly [SoundName, level: number]>> = {
  rocket: ['smallExplosion', 0.6],
  scout: ['smallExplosion', 1],
  strike: ['explosion', 0.65],
  kamikaze: ['explosion', 0.9],
  interceptor: ['explosion', 0.8],
  missile: ['explosion', 1],
  elite: ['largeExplosion', 0.85],
  bomber: ['largeExplosion', 1],
  stagger: ['stagger', 1],
  player: ['crash', 1],
  boss: ['bossExplosion', 1],
};

const SHELL_SOUNDS: Readonly<Record<ShellStyle, SoundName>> = {
  bolt: 'enemyGun', orb: 'enemyGun', heavy: 'enemyHeavy', rocket: 'rocket',
};

/** Seconds between two warnings of a hull that is nearly destroyed. */
const ALARM_EVERY = 1.25;
/** The sound of distant lightning arrives this much later. */
const THUNDER_DELAY = 1.5;

type Heard = Omit<
  CombatEvents,
  'laserHit' | 'enemyEntered' | 'enemyHurt' | 'enemyDestroyed' | 'enemyLeft' | 'bossStaggered' | 'missileExploded'
  | 'playerDestroyed'
>;

/** Turns what happens in a battle into sound and music. It never changes the battle. */
export class CombatSounds implements Heard {
  private readonly sounds: BattleSounds;
  private readonly width: () => number;
  private wasAnnounced = false;
  private wasOverheated = false;
  private wasOver = false;
  private refusal: unknown = null;
  private boss: BossModel | null = null;
  private charging = false;
  private burning = false;
  private dashing = false;
  private alarmTime = 0;
  private strikes = 0;
  private thunder: { wait: number; pan: number; level: number } | null = null;

  /** `width` is the width of the visible world, for left and right. */
  constructor(sounds: BattleSounds, width: () => number) {
    this.sounds = sounds;
    this.width = width;
    sounds.music('battle');
  }

  /** An explosion on the screen, so picture and sound always match. */
  exploded(kind: ExplosionKind, x: number): void {
    const [sound, level] = EXPLOSION_SOUNDS[kind];
    this.at(sound, x, level);
  }

  gunFired(_barrel: Barrel, strong: boolean): void {
    this.sounds.play(strong ? 'heavyGun' : 'gun', { pan: -0.4 });
  }

  missileIgnited({ x, strike }: Readonly<Missile>): void {
    this.at('missile', x, strike ? 0.5 : 1);
  }

  bulletHit(x: number): void {
    this.at('impact', x);
  }

  shieldHit(x: number): void {
    this.at('shieldHit', x);
  }

  powerUpCollected({ kind }: Readonly<PowerUp>, useful: boolean): void {
    const upgrade = kind === 'weapon' && useful;
    this.sounds.play(upgrade ? 'weaponUp' : kind === 'score' || !useful ? 'bonus' : 'powerUp');
  }

  abilityUsed(ability: AbilityKind): void {
    this.sounds.play(ability);
  }

  shellFired(x: number, _y: number, style: ShellStyle): void {
    this.at(SHELL_SOUNDS[style], x);
  }

  shellStopped({ x, style }: Readonly<Shell>): void {
    if (style !== 'rocket') this.at('fizzle', x);
  }

  playerHurt(x: number): void {
    this.at('hurt', x);
  }

  /** The boss has exploded and is gone. */
  bossGone(): void {
    // Nobody celebrates if the player was shot down as well.
    if (this.wasOver) return;
    this.sounds.jingle('victory');
    this.sounds.music('battle');
  }

  destroy(): void {
    this.sounds.stopLoops();
  }

  /** Everything that lasts longer than a moment. Call it once per frame. */
  update(combat: Combat, sky: { rain: number; strike: Readonly<Strike> }, speed: number, seconds: number): void {
    const { sounds } = this;
    const { destroyed, level } = combat.health;
    sounds.loop('laser', combat.beaming && !destroyed ? 1 : 0);
    sounds.loop('rain', sky.rain);
    sounds.loop('jet', destroyed ? 0 : 0.62 + 0.38 * speed);

    if (combat.warning && !this.wasAnnounced) {
      sounds.play('siren');
      sounds.music('boss');
    }
    this.wasAnnounced = combat.warning !== null;
    this.followBoss(combat.boss);

    const overheated = combat.gun.status === 'overheated';
    if (overheated && !this.wasOverheated) sounds.play('overheat');
    this.wasOverheated = overheated;
    if (combat.refusal && combat.refusal !== this.refusal) sounds.play('refused');
    this.refusal = combat.refusal;

    this.alarmTime -= seconds;
    if (!destroyed && level <= PLAYER.critical && this.alarmTime <= 0) {
      this.alarmTime = ALARM_EVERY;
      sounds.play('hullAlarm');
    }
    if (destroyed && !this.wasOver) {
      sounds.music(null);
      sounds.jingle('defeat');
    }
    this.wasOver = destroyed;
    this.followStorm(sky.strike, seconds);
  }

  private followBoss(boss: BossModel | null): void {
    if (boss !== this.boss) {
      this.boss = boss;
      if (boss) this.sounds.play('dash', { pan: 0.8 });
    }
    const danger = boss?.danger ?? null;
    const [charging, burning] = [danger !== null, danger?.burning ?? false];
    const dashing = boss?.dashing ?? false;
    if (charging && !this.charging) this.sounds.play('charge', { pan: 0.5 });
    if (burning && !this.burning) this.sounds.play('lance');
    if (dashing && !this.dashing) this.sounds.play('dash', { pan: 0.3 });
    this.sounds.loop('beam', burning ? 1 : 0);
    [this.charging, this.burning, this.dashing] = [charging, burning, dashing];
  }

  private followStorm(strike: Readonly<Strike>, seconds: number): void {
    if (strike.number !== this.strikes) {
      this.strikes = strike.number;
      const wait = 0.12 + (1 - strike.strength) * THUNDER_DELAY;
      this.thunder = { wait, pan: strike.x * 2 - 1, level: 0.45 + 0.55 * strike.strength };
    }
    if (!this.thunder) return;
    this.thunder.wait -= seconds;
    if (this.thunder.wait > 0) return;
    this.sounds.play('thunder', this.thunder);
    this.thunder = null;
  }

  private at(name: SoundName, x: number, level = 1): void {
    this.sounds.play(name, { pan: (x / Math.max(1, this.width())) * 2 - 1, level });
  }
}
