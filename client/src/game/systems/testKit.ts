import { vi } from 'vitest';
import type { Attacker, Combat, CombatEvents } from './Combat';
import type { Commands } from '../input/ControlSource';
import { PowerUpDirector } from './PowerUpDirector';
import type { Aggression, BossSpawn, EnemySpawn, Spawn } from './WaveDirector';
import { WaveDirector } from './WaveDirector';

/** Shared by the tests of the battle. Not part of the game. */

export const VIEW = { width: 1280, height: 720, zoom: 1 };
export const STEP = 1 / 60;
/** Height of the player on the scale of `EnemySpawn`. */
export const LEVEL = 0.561;

export function seeded(seed: number): () => number {
  let state = seed;
  return () => (state = (state * 16807) % 2147483647) / 2147483647;
}

export type FakeEvents = {
  [Name in keyof CombatEvents]: ReturnType<typeof vi.fn<CombatEvents[Name]>>;
};

export const fakeEvents = (): FakeEvents => ({
  gunFired: vi.fn(), missileIgnited: vi.fn(), bulletHit: vi.fn(), missileExploded: vi.fn(),
  laserHit: vi.fn(), shieldHit: vi.fn(), powerUpCollected: vi.fn(), abilityUsed: vi.fn(),
  enemyEntered: vi.fn(), enemyHurt: vi.fn(), enemyDestroyed: vi.fn(), enemyLeft: vi.fn(),
  shellFired: vi.fn(), shellStopped: vi.fn(), bossStaggered: vi.fn(),
  playerHurt: vi.fn(), playerDestroyed: vi.fn(),
});

/** For tests that are not about power-ups. */
export class NoSupplies extends PowerUpDirector {
  override update(): null {
    return null;
  }
}

/** Sends exactly the enemies of a test instead of random waves. They hold their fire. */
export class Script extends WaveDirector {
  private current = 1;
  private waiting: Spawn[];
  protected fire = 0;

  constructor(spawns: (Partial<EnemySpawn> | BossSpawn)[]) {
    super();
    this.waiting = spawns.map((spawn) =>
      'boss' in spawn
        ? spawn
        : {
            kind: 'scout', pattern: 'straight', height: LEVEL, goal: LEVEL, phase: 0, pace: 1, toughness: 1,
            ...spawn,
          },
    );
  }

  override get wave(): number {
    return this.current;
  }

  override set wave(wave: number) {
    this.current = wave;
  }

  override get aggression(): Aggression {
    return { fire: this.fire, shells: 1 };
  }

  override update(): Spawn[] {
    return this.waiting.splice(0);
  }
}

/** The same, with enemies that shoot. */
export class ArmedScript extends Script {
  protected override fire = 1;
}

/** An aircraft with all its guns at one place. */
export function aircraftAt(x: number, y: number): Attacker {
  return {
    x, y,
    guns: [{ x: x + 40, y: y + 8 }, { x: x + 34, y: y - 9 }, { x: x + 96, y: y + 1 }],
    rails: [{ x: x - 48, y: y + 27 }, { x: x - 14, y: y + 18 }],
  };
}

/** Runs a battle for some time, or until `stop` returns true. Returns the seconds it took. */
export function play(
  combat: Combat,
  commands: Commands,
  seconds: number,
  player: Attacker | (() => Attacker),
  stop: () => boolean = () => false,
): number {
  let time = 0;
  while (time < seconds - STEP / 2 && !stop()) {
    combat.update(commands, typeof player === 'function' ? player() : player, VIEW, STEP);
    time += STEP;
  }
  return time;
}
