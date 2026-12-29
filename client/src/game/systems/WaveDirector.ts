import type { BossKind } from '../config/bosses';
import { BOSS_BATTLE, BOSS_KINDS } from '../config/bosses';
import { WAVES } from '../config/combat';
import type { EnemyKind } from '../config/enemies';
import type { Pattern } from '../entities/EnemyModel';
import { nextFormation, threatOf } from './formations';

/** An enemy to create. Heights run from 0 (top of the sky) to 1 (bottom). */
export interface EnemySpawn {
  kind: EnemyKind;
  pattern: Pattern;
  height: number;
  goal: number;
  phase: number;
  pace: number;
  /** Multiplies the health of the enemy. */
  toughness: number;
}

export interface BossSpawn {
  boss: BossKind;
  /** 0 in the first battle with this boss, 1 when it returns, and so on. */
  tier: number;
}

export type Spawn = EnemySpawn | BossSpawn;

/** `at` is in seconds after the start of the wave. */
type Planned = Spawn & { at: number };

/** Position of the player: `x` as a share of the screen, `y` on the scale of `EnemySpawn`. */
interface Place {
  x: number;
  y: number;
}

/** A boss that has not arrived yet, and how much of the warning is over, from 0 to 1. */
export interface BossWarning extends BossSpawn {
  share: number;
}

/** How dangerous enemy guns are in a wave. Both are 1 at the start. */
export interface Aggression {
  fire: number;
  shells: number;
}

/**
 * Sends enemies in waves. Every wave has more threat points to spend than the one
 * before, so later waves bring more, tougher and faster enemies closer together.
 * Every fifth wave is a boss.
 */
export class WaveDirector {
  private readonly random: () => number;
  private plan: Planned[] = [];
  private number = 0;
  private rest: number = WAVES.firstDelay;
  private clock = 0;
  private lastEntry = 0;

  constructor(random: () => number = Math.random) {
    this.random = random;
  }

  /** 0 until the first wave begins. */
  get wave(): number {
    return this.number;
  }

  get warning(): BossWarning | null {
    const next = this.plan[0];
    if (!next || !('boss' in next)) return null;
    return { boss: next.boss, tier: next.tier, share: Math.min(1, this.clock / next.at) };
  }

  get aggression(): Aggression {
    const later = Math.max(0, this.number - 1);
    return {
      fire: Math.min(WAVES.topFire, 1 + WAVES.firePerWave * later),
      shells: Math.min(WAVES.topShellSpeed, 1 + WAVES.shellSpeedPerWave * later),
    };
  }

  /** Returns the enemies that enter now. `alive` is how many are still flying. */
  update(seconds: number, alive: number, player: Readonly<Place>): Spawn[] {
    this.clock += seconds;
    if (this.rest > 0) {
      this.rest -= seconds;
      if (this.rest > 0) return [];
      this.number += 1;
      this.plan = planWave(this.number, this.random);
      this.clock = 0;
      this.lastEntry = 0;
    }

    const now: Spawn[] = [];
    while (this.plan[0] && this.plan[0].at <= this.clock && alive + now.length < WAVES.maxEnemies) {
      const next = this.plan.shift();
      if (!next) break;
      now.push('boss' in next ? next : { ...next, height: entryHeight(player, next) });
    }

    if (this.plan.length === 0 && now.length === 0 && this.finished(alive)) {
      this.rest = isBossWave(this.number)
        ? BOSS_BATTLE.rest
        : Math.max(WAVES.shortestDelay, WAVES.delay - this.number * 0.12);
    }
    if (now.length > 0) this.lastEntry = this.clock;
    return now;
  }

  private finished(alive: number): boolean {
    if (alive === 0) return true;
    // A boss has the sky for itself: before it comes, and until it is gone.
    if (isBossWave(this.number) || isBossWave(this.number + 1)) return false;
    return this.clock > this.lastEntry + WAVES.patience;
  }
}

export const isBossWave = (wave: number): boolean => wave > 0 && wave % BOSS_BATTLE.every === 0;

/** The bosses take turns, and come back stronger. */
export function bossOf(wave: number): BossSpawn {
  const battle = wave / BOSS_BATTLE.every - 1;
  const boss = BOSS_KINDS[battle % BOSS_KINDS.length] ?? 'ironclad';
  return { boss, tier: Math.floor(battle / BOSS_KINDS.length) };
}

/** From here on, the player is close to where enemies enter. */
const NEAR_EDGE = 0.6;

/** A hunter that enters close to the player comes as near as is fair. */
function entryHeight(player: Readonly<Place>, { pattern, height }: EnemySpawn): number {
  if (pattern !== 'hunt' || player.x < NEAR_EDGE) return clearOf(player, height);
  return clearOf(player, player.y + (height < player.y ? -0.01 : 0.01));
}

/**
 * Enemies always enter from outside the right edge. Close to that edge, this also moves
 * them up or down, so nobody appears straight in front of the player's nose.
 */
export function clearOf(player: Readonly<Place>, height: number): number {
  const distance = 0.26;
  if (player.x < NEAR_EDGE || Math.abs(height - player.y) >= distance) return height;
  const above = player.y - distance;
  const below = player.y + distance;
  const preferred = height < player.y ? above : below;
  if (preferred >= 0 && preferred <= 1) return preferred;
  return preferred === above ? below : above;
}

export function planWave(wave: number, random: () => number): Planned[] {
  if (isBossWave(wave)) return [{ ...bossOf(wave), at: BOSS_BATTLE.warning }];

  const pace = Math.min(WAVES.topSpeedFactor, 1 + WAVES.speedPerWave * (wave - 1));
  const toughness = Math.min(
    WAVES.topToughness,
    1 + WAVES.toughnessPerWave * Math.max(0, wave - WAVES.toughFrom + 1),
  );
  let budget = WAVES.budget + WAVES.budgetPerWave * (wave - 1);
  let at = 0;
  const plan: Planned[] = [];
  for (;;) {
    const members = nextFormation(wave, budget, plan.length === 0, random);
    if (!members || members.length === 0) break;
    budget -= threatOf(members);
    for (const { delay, height, ...member } of members) {
      plan.push({
        ...member, pace, toughness, height: Math.min(1, Math.max(0, height)), at: at + delay,
      });
    }
    at += Math.max(0.9, 2.5 - wave * 0.12) * (0.8 + random() * 0.4);
  }
  return plan.sort((a, b) => a.at - b.at);
}
