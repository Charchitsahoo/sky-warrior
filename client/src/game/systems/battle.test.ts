import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ENEMIES, GUN, MISSILE, PLAYER } from '../config/combat';
import { ABILITY_KINDS } from '../config/powerups';
import type { EnemyModel } from '../entities/EnemyModel';
import type { Commands } from '../input/ControlSource';
import { NO_COMMANDS as IDLE } from '../input/ControlSource';
import type { Attacker, CombatEvents } from './Combat';
import { Combat } from './Combat';
import { PowerUpDirector } from './PowerUpDirector';
import type { Spawn } from './WaveDirector';
import { WaveDirector } from './WaveDirector';

const VIEW = { width: 1280, height: 720, zoom: 1 };
const FIRE: Commands = { ...IDLE, fire: true };
const LAUNCH: Commands = { ...IDLE, missile: true };
const STEP = 1 / 60;

const player: Attacker = {
  x: 300,
  y: 360,
  guns: [{ x: 340, y: 360 }, { x: 340, y: 360 }, { x: 396, y: 360 }],
  rails: [{ x: 300, y: 365 }],
};

/** For tests that are not about power-ups. */
class NoSupplies extends PowerUpDirector {
  override update(): null {
    return null;
  }
}

/** Sends exactly the enemies of a test instead of random waves. */
class Script extends WaveDirector {
  private waiting: Spawn[];
  constructor(spawns: Partial<Spawn>[]) {
    super();
    this.waiting = spawns.map((spawn) => ({
      kind: 'scout', pattern: 'straight', height: 0.561, goal: 0.561, phase: 0, pace: 1, toughness: 1,
      ...spawn,
    }));
  }
  override update(): Spawn[] {
    return this.waiting.splice(0);
  }
}

describe('Combat', () => {
  let events: { [Name in keyof CombatEvents]: ReturnType<typeof vi.fn<CombatEvents[Name]>> };

  beforeEach(() => {
    events = {
      gunFired: vi.fn(), missileIgnited: vi.fn(), bulletHit: vi.fn(), missileExploded: vi.fn(),
      laserHit: vi.fn(), shieldHit: vi.fn(), powerUpCollected: vi.fn(), abilityUsed: vi.fn(),
      enemyEntered: vi.fn(), enemyHurt: vi.fn(), enemyDestroyed: vi.fn(), enemyLeft: vi.fn(),
      playerHurt: vi.fn(), playerDestroyed: vi.fn(),
    };
  });

  const battle = (...spawns: Partial<Spawn>[]): Combat => 
    new Combat(events, new Script(spawns), new NoSupplies());
  const run = (
    combat: Combat,
    commands: Commands,
    seconds: number,
    { attacker = player, step = STEP } = {},
  ): void => {
    for (let i = 0; i < Math.round(seconds / step); i++) combat.update(commands, attacker, VIEW, step);
  };
  const FAR_AWAY: Attacker = { ...player, y: 90, guns: [{ x: 340, y: 90 }] };

  it('lets enemies enter outside the right edge and leave on the left', () => {
    const combat = battle({}, {}, { kind: 'bomber' });
    run(combat, IDLE, STEP);
    expect(combat.enemies).toHaveLength(3);
    const [a, b, c] = combat.enemies as [EnemyModel, EnemyModel, EnemyModel];
    for (const enemy of [a, b, c]) {
      expect(enemy.x - enemy.stats.width / 2).toBeGreaterThan(VIEW.width);
    }
    // They were sent at the same height, so they queue up instead of overlapping.
    expect(Math.abs(a.x - b.x)).toBeGreaterThan(ENEMIES.scout.hitbox.width);
    run(combat, IDLE, 25, { attacker: FAR_AWAY });
    expect(combat.enemies).toHaveLength(0);
    expect(events.enemyLeft).toHaveBeenCalledTimes(3);
    expect([combat.score, combat.kills]).toEqual([0, 0]);
  });

  it.each([1 / 144, 1 / 60, 1 / 12])('shoots enemies down in steps of %f s', (step) => {
    const combat = battle({});
    run(combat, FIRE, 4, { step });
    expect(events.bulletHit).toHaveBeenCalledTimes(ENEMIES.scout.health);
    expect(events.enemyDestroyed).toHaveBeenCalledExactlyOnceWith(expect.anything(), 'bullet');
    expect([combat.score, combat.kills]).toEqual([ENEMIES.scout.score, 1]);
    expect(combat.enemies).toHaveLength(0);
  });

  it('needs more bullets for a tougher enemy', () => {
    const combat = battle({ kind: 'interceptor' });
    run(combat, FIRE, 3);
    expect(events.bulletHit).toHaveBeenCalledTimes(ENEMIES.interceptor.health);
    expect(events.enemyHurt).toHaveBeenCalledTimes(ENEMIES.interceptor.health - 1);
    expect(combat.score).toBe(ENEMIES.interceptor.score);
  });

  it('lets a hunter reach a player who hides at the bottom of the screen', () => {
    const combat = battle({ kind: 'interceptor', pattern: 'hunt', height: 0.5 });
    run(combat, IDLE, 6, { attacker: { ...player, y: 644 } });
    expect(events.playerHurt).toHaveBeenCalledOnce();
  });

  it('fires straight ahead and never has more bullets than its pool', () => {
    const combat = battle();
    let most = 0;
    for (let i = 0; i < 300; i++) {
      combat.update(FIRE, player, VIEW, STEP);
      const active = combat.bullets.filter((bullet) => bullet.active);
      most = Math.max(most, active.length);
      expect(active.every(({ y, vx }) => y === 360 && vx === GUN.speed)).toBe(true);
    }
    expect(most).toBeGreaterThan(4);
    expect(most).toBeLessThan(GUN.pool);
    expect(combat.bullets).toHaveLength(GUN.pool);
    run(combat, IDLE, 2);
    expect(combat.bullets.some(({ active }) => active)).toBe(false);
  });

  it('launches a missile that ignites, hits and destroys', () => {
    const combat = battle({ kind: 'interceptor', height: 0.66 });
    run(combat, IDLE, 1.2);
    run(combat, LAUNCH, STEP);
    expect(combat.rack.left).toBe(MISSILE.stock - 1);
    expect(events.missileIgnited).not.toHaveBeenCalled();
    run(combat, IDLE, 1.5);
    expect(events.missileIgnited).toHaveBeenCalledOnce();
    expect(events.missileExploded).toHaveBeenCalledOnce();
    expect(events.enemyDestroyed).toHaveBeenCalledExactlyOnceWith(expect.anything(), 'missile');
    expect(combat.score).toBe(ENEMIES.interceptor.score);
  });

  it('damages everyone near the explosion, each of them once', () => {
    const combat = battle({}, { height: 0.71 }, { height: 0.42 }, { height: 1 });
    run(combat, IDLE, 1.2);
    run(combat, LAUNCH, STEP);
    run(combat, IDLE, 1.2);
    expect(events.missileExploded).toHaveBeenCalledOnce();
    expect(events.enemyDestroyed).toHaveBeenCalledTimes(3);
    expect(combat.kills).toBe(3);
    expect(combat.enemies).toHaveLength(1);
  });

  it('counts an enemy once when several shots arrive together', () => {
    const combat = battle({});
    run(combat, IDLE, 1);
    const target = combat.enemies[0];
    if (!target) throw new Error('No enemy');
    for (const bullet of combat.bullets.slice(0, 10)) {
      Object.assign(bullet, {
        active: true, x: target.x, y: target.y, lastX: target.x - 60, lastY: target.y, vx: 1, vy: 0,
      });
    }
    run(combat, IDLE, STEP);
    expect(events.enemyDestroyed).toHaveBeenCalledOnce();
    expect([combat.score, combat.kills]).toEqual([ENEMIES.scout.score, 1]);
    expect(combat.bullets.filter(({ active }) => active)).toHaveLength(7);
  });

  it('runs out of missiles and says so', () => {
    const combat = battle();
    for (let i = 0; i < MISSILE.stock; i++) {
      run(combat, LAUNCH, STEP);
      run(combat, IDLE, MISSILE.interval);
    }
    expect(combat.rack.left).toBe(0);
    expect(combat.refusal).toBeNull();
    run(combat, LAUNCH, STEP);
    expect(combat.refusal).toEqual({ what: 'missile', why: 'empty' });
    expect(events.missileIgnited).toHaveBeenCalledTimes(MISSILE.stock);
    run(combat, IDLE, 2);
    expect(combat.refusal).toBeNull();
  });

  it('hurts both sides in a collision', () => {
    const combat = battle({});
    run(combat, IDLE, 6);
    expect(events.playerHurt).toHaveBeenCalledOnce();
    expect(events.enemyDestroyed).toHaveBeenCalledExactlyOnceWith(expect.anything(), 'collision');
    expect(combat.health.level).toBeCloseTo(1 - ENEMIES.scout.ram / PLAYER.health);
  });

  it('ends after the last hit, stops the weapons, and shows the result later', () => {
    const combat = battle({ kind: 'bomber' }, { kind: 'bomber' }, { kind: 'bomber' });
    const attacker = { ...player };
    for (let i = 0; i < 60 * 20 && !combat.health.destroyed; i++) {
      // Follows the first bomber, so every hit counts as soon as it can.
      const target = combat.enemies.find(({ x }) => x < VIEW.width);
      if (target) Object.assign(attacker, { x: target.x, y: target.y });
      combat.update(IDLE, attacker, VIEW, STEP);
    }
    expect(events.playerDestroyed).toHaveBeenCalledOnce();
    expect(combat.over).toBe(false);
    run(combat, { ...FIRE, missile: true, abilities: ABILITY_KINDS }, PLAYER.resultDelay + 0.1);
    expect(combat.over).toBe(true);
    expect(events.gunFired).not.toHaveBeenCalled();
    expect(events.abilityUsed).not.toHaveBeenCalled();
    expect(combat.rack.left).toBe(MISSILE.stock);
    expect(events.playerDestroyed).toHaveBeenCalledOnce();
  });

  it.each([
    ['top left', 135, 92], ['top right', 1155, 92], ['middle', 640, 360],
    ['bottom left', 135, 644], ['bottom right', 1155, 644], ['right', 1155, 360],
  ])('has no safe place to wait: %s', (_name, x, y) => {
    for (const seed of [3, 11, 42]) {
      let state = seed;
      const random = (): number => (state = (state * 16807) % 2147483647) / 2147483647;
      const combat = new Combat(events, new WaveDirector(random), new NoSupplies());
      let seconds = 0;
      while (!combat.health.destroyed && seconds < 150) {
        combat.update(IDLE, { ...player, x, y }, VIEW, STEP);
        seconds += STEP;
      }
      expect(seconds).toBeLessThan(150);
    }
  });

  it('plays a long random battle without breaking its limits', () => {
    let state = 7;
    const random = (): number => (state = (state * 16807) % 2147483647) / 2147483647;
    const combat = new Combat(events, new WaveDirector(random), new PowerUpDirector(random));
    const attacker = {
      x: 300,
      y: 360,
      guns: [{ x: 340, y: 360 }, { x: 340, y: 360 }, { x: 396, y: 360 }],
      rails: [{ x: 300, y: 365 }],
    };
    for (let i = 0; i < 60 * 120; i++) {
      const y = 360 + Math.sin(i / 70) * 260;
      attacker.y = y;
      for (const point of [...attacker.guns, ...attacker.rails]) point.y = y;
      const abilities = i % 700 === 0 ? ABILITY_KINDS : [];
      combat.update({ ...FIRE, missile: i % 200 === 0, abilities }, attacker, VIEW, STEP);
      expect(combat.enemies.length).toBeLessThanOrEqual(16);
    }
    const entered = events.enemyEntered.mock.calls.length;
    const gone = events.enemyDestroyed.mock.calls.length + events.enemyLeft.mock.calls.length;
    expect(entered - gone).toBe(combat.enemies.length);
    expect(combat.kills).toBe(events.enemyDestroyed.mock.calls.length);
    expect(combat.kills).toBeGreaterThan(3);
  });
});
