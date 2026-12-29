import type { EnemyKind } from '../config/combat';
import { ENEMIES, WAVES } from '../config/combat';
import type { Pattern } from '../entities/EnemyModel';

/** An enemy to create. Heights run from 0 (top of the sky) to 1 (bottom). */
export interface Spawn {
  kind: EnemyKind;
  pattern: Pattern;
  height: number;
  goal: number;
  phase: number;
  pace: number;
  /** Multiplies the health of the enemy. */
  toughness: number;
}

interface PlannedSpawn extends Spawn {
  /** Seconds after the start of the wave. */
  at: number;
}

/** Position of the player: `x` as a share of the screen, `y` on the scale of `Spawn`. */
interface Place {
  x: number;
  y: number;
}

/**
 * Sends enemies in waves. Every wave has more threat points to spend than the one
 * before, so later waves bring more, tougher and faster enemies closer together.
 */
export class WaveDirector {
  private readonly random: () => number;
  private plan: PlannedSpawn[] = [];
  private number = 0;
  private rest: number = WAVES.firstDelay;
  private clock = 0;

  constructor(random: () => number = Math.random) {
    this.random = random;
  }

  /** 0 until the first wave begins. */
  get wave(): number {
    return this.number;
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
    }

    const now: Spawn[] = [];
    while (this.plan[0] && this.plan[0].at <= this.clock && alive + now.length < WAVES.maxEnemies) {
      const next = this.plan.shift();
      if (next) now.push({ ...next, height: entryHeight(player, next) });
    }

    const last = this.plan.length === 0;
    if (last && now.length === 0 && (alive === 0 || this.clock > this.lastEntry + WAVES.patience)) {
      this.rest = Math.max(WAVES.shortestDelay, WAVES.delay - this.number * 0.12);
    }
    if (now.length > 0) this.lastEntry = this.clock;
    return now;
  }

  private lastEntry = 0;
}

/** From here on, the player is close to where enemies enter. */
const NEAR_EDGE = 0.6;

/** A hunter that enters close to the player comes as near as is fair. */
function entryHeight(player: Readonly<Place>, { pattern, height }: Spawn): number {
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

export function planWave(wave: number, random: () => number): PlannedSpawn[] {
  const pace = Math.min(WAVES.topSpeedFactor, 1 + WAVES.speedPerWave * (wave - 1));
  const toughness = Math.min(
    WAVES.topToughness,
    1 + WAVES.toughnessPerWave * Math.max(0, wave - WAVES.toughFrom + 1),
  );
  let budget = WAVES.budget + WAVES.budgetPerWave * (wave - 1);
  let at = 0;
  const plan: PlannedSpawn[] = [];
  const add = (kind: EnemyKind, delay: number, values: Partial<Spawn> & { height: number }): void => {
    budget -= ENEMIES[kind].threat;
    plan.push({
      kind, pattern: 'straight', phase: 0, pace, toughness, goal: values.height, ...values,
      height: Math.min(1, Math.max(0, values.height)),
      at: at + delay,
    });
  };
  const allowed = (kind: EnemyKind): boolean =>
    wave >= ENEMIES[kind].firstWave && budget >= ENEMIES[kind].threat;

  // A new kind always shows up in its first wave, so the player gets to know it.
  if (allowed('bomber') && (wave === ENEMIES.bomber.firstWave || random() < 0.45)) {
    add('bomber', 0, { height: 0.25 + random() * 0.45 });
    at += 1.2;
  }
  while (budget >= ENEMIES.scout.threat) {
    const isNew = wave === ENEMIES.interceptor.firstWave && plan.length === 0;
    if (allowed('interceptor') && (isNew || random() < 0.42)) {
      const height = 0.1 + random() * 0.8;
      add('interceptor', 0, { pattern: 'hunt', height });
      if (allowed('interceptor') && random() < 0.5) {
        add('interceptor', 0.35, { pattern: 'hunt', height: 1 - height });
      }
    } else {
      addScouts(Math.min(5, Math.floor(budget)), random, add);
    }
    at += Math.max(0.8, 2.3 - wave * 0.13) * (0.8 + random() * 0.4);
  }
  return plan.sort((a, b) => a.at - b.at);
}

function addScouts(
  most: number,
  random: () => number,
  add: (kind: EnemyKind, delay: number, values: Partial<Spawn> & { height: number }) => void,
): void {
  const count = Math.max(1, Math.min(most, 2 + Math.floor(random() * 4)));
  const height = 0.18 + random() * 0.64;
  const formation = Math.floor(random() * 4);
  for (let i = 0; i < count; i++) {
    const side = i % 2 ? 1 : -1;
    const row = Math.ceil(i / 2);
    switch (formation) {
      case 0: // One behind the other, swinging together.
        add('scout', i * 0.42, { pattern: 'weave', height, phase: -i * 0.8 });
        break;
      case 1: // An arrowhead.
        add('scout', row * 0.3, { height: height + side * row * 0.14 });
        break;
      case 2: // A wall with gaps to slip through.
        add('scout', 0, { height: (i + 0.5) / count });
        break;
      default: // Two lines that change places.
        add('scout', row * 0.45, {
          pattern: 'cross',
          height: side < 0 ? 0.12 : 0.88,
          goal: side < 0 ? 0.75 : 0.25,
        });
    }
  }
}
