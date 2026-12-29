import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ENEMIES, MISSILE, PLAYER } from '../config/combat';
import type { AbilityKind, PowerUpKind, WeaponLevel } from '../config/powerups';
import {
  ABILITIES, ABILITY_KINDS, EMP, POWER_UP_KINDS, POWER_UPS, RESUPPLY, SHIELD, STRIKE, WEAPONS,
} from '../config/powerups';
import type { EnemyModel } from '../entities/EnemyModel';
import { PowerUp } from '../entities/PowerUp';
import type { Commands } from '../input/ControlSource';
import { NO_COMMANDS as IDLE } from '../input/ControlSource';
import { Buffs } from './Buffs';
import type { Attacker, CombatEvents } from './Combat';
import { Combat } from './Combat';
import { PowerUpDirector } from './PowerUpDirector';
import type { Spawn } from './WaveDirector';
import { WaveDirector } from './WaveDirector';

const VIEW = { width: 1280, height: 720, zoom: 1 };
const FIRE: Commands = { ...IDLE, fire: true };
const STEP = 1 / 60;
/** Height of the player on the scale of `Spawn`. */
const LEVEL = 0.561;

const player: Attacker = {
  x: 300,
  y: 360,
  guns: [{ x: 340, y: 368 }, { x: 334, y: 351 }, { x: 396, y: 361 }],
  rails: [{ x: 252, y: 387 }, { x: 286, y: 378 }],
};

function seeded(seed: number): () => number {
  let state = seed;
  return () => (state = (state * 16807) % 2147483647) / 2147483647;
}

class Script extends WaveDirector {
  private current = 1;
  private waiting: Spawn[];
  constructor(spawns: Partial<Spawn>[]) {
    super();
    this.waiting = spawns.map((spawn) => ({
      kind: 'scout', pattern: 'straight', height: LEVEL, goal: LEVEL, phase: 0, pace: 1, toughness: 1,
      ...spawn,
    }));
  }
  override get wave(): number {
    return this.current;
  }
  override set wave(wave: number) {
    this.current = wave;
  }
  override update(): Spawn[] {
    return this.waiting.splice(0);
  }
}

/** Drops exactly the power-ups of a test. */
class Supplies extends PowerUpDirector {
  readonly waiting: PowerUpKind[] = [];
  override update(): { kind: PowerUpKind; x: number } | null {
    const kind = this.waiting.shift();
    return kind ? { kind, x: 0.5 } : null;
  }
}

let events: { [Name in keyof CombatEvents]: ReturnType<typeof vi.fn<CombatEvents[Name]>> };
let supplies: Supplies;

beforeEach(() => {
  supplies = new Supplies();
  events = {
    gunFired: vi.fn(), missileIgnited: vi.fn(), bulletHit: vi.fn(), missileExploded: vi.fn(),
    laserHit: vi.fn(), shieldHit: vi.fn(), powerUpCollected: vi.fn(), abilityUsed: vi.fn(),
    enemyEntered: vi.fn(), enemyHurt: vi.fn(), enemyDestroyed: vi.fn(), enemyLeft: vi.fn(),
    playerHurt: vi.fn(), playerDestroyed: vi.fn(),
  };
});

const battle = (...spawns: Partial<Spawn>[]): Combat =>
  new Combat(events, new Script(spawns), supplies);

function run(combat: Combat, commands: Commands, seconds: number, attacker = player): void {
  for (let i = 0; i < Math.round(seconds / STEP); i++) combat.update(commands, attacker, VIEW, STEP);
}

/** Uses an ability once. */
const use = (combat: Combat, ...abilities: AbilityKind[]): void =>
  run(combat, { ...IDLE, abilities }, STEP);

/** Lets a power-up fall and moves the player into it. */
function collect(combat: Combat, ...kinds: PowerUpKind[]): void {
  for (const kind of kinds) {
    supplies.waiting.push(kind);
    run(combat, IDLE, STEP * 2);
    const powerUp = combat.powerUps.find(({ active }) => active);
    if (!powerUp) throw new Error('Nothing fell');
    run(combat, IDLE, STEP, { ...player, x: powerUp.x, y: powerUp.y });
  }
}

function raise(combat: Combat, level: WeaponLevel): void {
  while (combat.level < level) collect(combat, 'weapon');
}

const enemyOf = (combat: Combat): EnemyModel => {
  const [enemy] = combat.enemies;
  if (!enemy) throw new Error('No enemy');
  return enemy;
};

describe('falling power-ups', () => {
  it('sink from the top of the screen, sway, and disappear below it', () => {
    const powerUp = new PowerUp();
    powerUp.drop('health', 600);
    expect(powerUp.y).toBeLessThan(0);
    let [left, right, seconds] = [600, 600, 0];
    let before = powerUp.y;
    while (powerUp.active && seconds < 60) {
      powerUp.update(STEP, VIEW.height);
      expect(powerUp.y).toBeGreaterThan(before);
      before = powerUp.y;
      left = Math.min(left, powerUp.x);
      right = Math.max(right, powerUp.x);
      seconds += STEP;
    }
    expect(before).toBeGreaterThan(VIEW.height);
    expect(right - left).toBeGreaterThan(POWER_UPS.sway);
    // Long enough to reach it, short enough to have to decide.
    expect(seconds).toBeGreaterThan(6);
    expect(seconds).toBeLessThan(12);
  });

  it('are collected by touching them, once, and cannot be collected from far away', () => {
    const combat = battle();
    supplies.waiting.push('score');
    run(combat, IDLE, 1);
    expect(combat.powerUps.filter(({ active }) => active)).toHaveLength(1);
    expect(events.powerUpCollected).not.toHaveBeenCalled();
    run(combat, IDLE, 20, { ...player, x: 135 });
    expect(events.powerUpCollected).not.toHaveBeenCalled();
    expect(combat.powerUps.some(({ active }) => active)).toBe(false);

    collect(combat, 'score');
    run(combat, IDLE, 1);
    expect(events.powerUpCollected).toHaveBeenCalledOnce();
    expect(combat.score).toBe(POWER_UPS.bonus);
    expect(combat.pickup).toEqual({ kind: 'score', useful: true, number: 1 });
  });

  it('health repairs the hull up to 100 percent', () => {
    const combat = battle({}, {});
    run(combat, IDLE, 9);
    expect(events.playerHurt).toHaveBeenCalledTimes(2);
    const hull = 1 - (2 * ENEMIES.scout.ram) / PLAYER.health;
    expect(combat.health.level).toBeCloseTo(hull);
    collect(combat, 'health');
    expect(combat.health.level).toBeCloseTo(hull + POWER_UPS.repair / PLAYER.health);
    collect(combat, 'health');
    expect(combat.health.level).toBe(1);
  });

  it('gives points for a repair or an upgrade that is not needed', () => {
    const combat = battle();
    collect(combat, 'health');
    expect(combat.pickup).toEqual({ kind: 'health', useful: false, number: 1 });
    expect(combat.score).toBe(POWER_UPS.consolation);
    raise(combat, 4);
    collect(combat, 'weapon');
    expect(combat.level).toBe(4);
    expect(combat.score).toBe(2 * POWER_UPS.consolation);
  });

  it('shield keeps the player safe for a while, and a moment longer', () => {
    const combat = battle(...Array.from({ length: 5 }, (_, i) => ({ pace: 1 + i * 0.05 })));
    run(combat, IDLE, 2.4);
    collect(combat, 'shield');
    run(combat, IDLE, POWER_UPS.duration.shield - 0.1);
    expect(events.shieldHit).toHaveBeenCalled();
    expect(events.playerHurt).not.toHaveBeenCalled();
    expect(combat.health.level).toBe(1);
    expect(combat.buffs.active('shield')).toBe(true);
    run(combat, IDLE, 0.2);
    expect(combat.buffs.active('shield')).toBe(false);
    expect(combat.health.protected).toBe(true);
    run(combat, IDLE, SHIELD.afterglow + 0.1);
    expect(combat.health.protected).toBe(false);
  });

  it('rapid fire shoots faster for a while without more heat', () => {
    const shots = (combat: Combat): number => {
      events.gunFired.mockClear();
      run(combat, FIRE, 2);
      return events.gunFired.mock.calls.length;
    };
    const normal = battle();
    const slow = shots(normal);
    const combat = battle();
    collect(combat, 'rapid');
    expect(shots(combat) / slow).toBeCloseTo(POWER_UPS.rapid, 1);
    expect(combat.gun.heat).toBeCloseTo(normal.gun.heat, 1);
    run(combat, IDLE, POWER_UPS.duration.rapid);
    expect(shots(combat)).toBe(slow);
  });

  it.each([1, 2, 3, 4] as const)('double damage works with weapon level %i', (level) => {
    const damageIn = (combat: Combat): number => {
      const bomber = enemyOf(combat);
      const before = bomber.strength;
      run(combat, FIRE, 0.7);
      return before - bomber.strength;
    };
    const start = (extra: PowerUpKind[]): Combat => {
      const combat = battle({ kind: 'bomber', toughness: 9 });
      raise(combat, level);
      collect(combat, ...extra);
      run(combat, IDLE, 5);
      return combat;
    };
    const single = damageIn(start([]));
    expect(single).toBeGreaterThan(0);
    expect(damageIn(start(['double'])) / single).toBeCloseTo(POWER_UPS.double, 1);
  });
});

describe('weapon levels', () => {
  it('fire in patterns that look different', () => {
    const volley = (level: WeaponLevel): { count: number; angles: number[] } => {
      const combat = battle();
      raise(combat, level);
      run(combat, FIRE, STEP);
      const flying = combat.bullets.filter(({ active }) => active);
      const angles = flying.map(({ vx, vy }) => Number(((Math.atan2(vy, vx) * 180) / Math.PI).toFixed(1)));
      return { count: flying.length, angles: angles.sort((a, b) => a - b) };
    };
    expect(volley(1)).toEqual({ count: 1, angles: [0] });
    expect(volley(2)).toEqual({ count: 2, angles: [0, 0] });
    expect(volley(3)).toEqual({ count: 3, angles: [-4.5, 0, 4.5] });
    expect(volley(4)).toEqual({ count: 0, angles: [] });
  });

  it('do more damage with every level', () => {
    const power = ([1, 2, 3, 4] as const).map((level) => {
      const { interval, volleys, beam } = WEAPONS[level];
      const shots = volleys.flat().reduce((sum, { damage }) => sum + damage, 0) / volleys.length;
      return (beam ? beam.damage : shots) / interval;
    });
    expect(power).toEqual([...power].sort((a, b) => a - b));
    expect(new Set(power).size).toBe(4);
  });

  it('laser burns everything in its line, but nothing beside or behind it', () => {
    const combat = battle({}, { kind: 'interceptor' }, { height: 0.1 });
    raise(combat, 4);
    run(combat, IDLE, 2.1);
    const [front, second, above] = combat.enemies as [EnemyModel, EnemyModel, EnemyModel];
    expect(combat.beaming).toBe(false);
    run(combat, FIRE, STEP);
    expect(combat.beaming).toBe(true);
    expect([front.health, second.health, above.health].map((health) => health < 1)).toEqual([
      true, true, false,
    ]);
    run(combat, FIRE, 0.6);
    expect(events.enemyDestroyed.mock.calls.map(([, cause]) => cause)).toEqual(['laser', 'laser']);

    const behind = battle({});
    raise(behind, 4);
    run(behind, IDLE, 4.2, { ...player, y: 92 });
    expect(enemyOf(behind).x).toBeLessThan(player.x);
    events.laserHit.mockClear();
    run(behind, FIRE, 0.5);
    expect(events.laserHit).not.toHaveBeenCalled();
  });

  it('laser overheats and does not reach beyond the screen', () => {
    const combat = battle({});
    raise(combat, 4);
    const enemy = enemyOf(combat);
    expect(enemy.x - enemy.box.width / 2).toBeGreaterThan(VIEW.width);
    run(combat, FIRE, STEP * 2);
    expect(enemy.health).toBe(1);
    run(combat, FIRE, 1 / WEAPONS[4].heating);
    expect(combat.gun.status).toBe('overheated');
    expect(combat.beaming).toBe(false);
  });
});

describe('special abilities', () => {
  it.each(ABILITY_KINDS)('%s has a limited number of uses and a cooldown', (ability) => {
    // One enemy that stays far away from the player, so there is always a target.
    const combat = battle({ kind: 'bomber', height: 1, toughness: 99, pace: 0.05 });
    run(combat, IDLE, 30);
    const { stock, interval } = ABILITIES[ability];
    for (let used = 1; used <= stock; used++) {
      use(combat, ability);
      expect(events.abilityUsed).toHaveBeenCalledTimes(used);
      use(combat, ability);
      expect(events.abilityUsed).toHaveBeenCalledTimes(used);
      expect(combat.refusal?.what).toBe(ability);
      expect(combat.abilities[ability].left).toBe(stock - used);
      run(combat, IDLE, interval);
    }
    use(combat, ability);
    expect(combat.refusal).toEqual({ what: ability, why: 'empty' });
    run(combat, IDLE, 2);
    expect(combat.refusal).toBeNull();
  });

  it('are not wasted when there is no target or the shield is already up', () => {
    const combat = battle();
    use(combat, 'strike');
    expect(combat.refusal).toEqual({ what: 'strike', why: 'no-target' });
    use(combat, 'emp');
    expect(combat.refusal).toEqual({ what: 'emp', why: 'no-target' });
    collect(combat, 'shield');
    use(combat, 'shield');
    expect(combat.refusal).toEqual({ what: 'shield', why: 'active' });
    expect(events.abilityUsed).not.toHaveBeenCalled();
    expect(ABILITY_KINDS.map((kind) => combat.abilities[kind].left)).toEqual([2, 2, 2]);
  });

  it('missile strike hits enemies at every height with a missile each', () => {
    const heights = [0, 0.2, 0.45, 0.7, 0.9, 1];
    const combat = battle(...heights.map((height) => ({ kind: 'interceptor' as const, height })));
    run(combat, IDLE, 1.3);
    use(combat, 'strike');
    run(combat, IDLE, 2);
    expect(events.missileIgnited).toHaveBeenCalledTimes(STRIKE.missiles);
    expect(events.enemyDestroyed.mock.calls.map(([, cause]) => cause)).toEqual(heights.map(() => 'missile'));
    expect(combat.missiles.some(({ active }) => active)).toBe(false);
    // The ordinary missiles are a separate supply.
    expect(combat.rack.left).toBe(MISSILE.stock);
  });

  it('missile strike also catches enemies behind the player and never circles', () => {
    const combat = battle({ height: 0.1 }, { height: 0.95 }, { kind: 'bomber', height: 0.8 });
    run(combat, IDLE, 4.4);
    expect(combat.enemies.some(({ x }) => x < player.x)).toBe(true);
    use(combat, 'strike');
    run(combat, IDLE, 3);
    expect(combat.missiles.some(({ active }) => active)).toBe(false);
    expect(combat.kills).toBeGreaterThanOrEqual(2);
  });

  it('EMP damages and disables everyone near the player, once', () => {
    const combat = battle(
      { kind: 'interceptor', pattern: 'hunt', height: 0.4 },
      { height: 0.8, pace: 1.2 },
      { kind: 'bomber', height: 0.1 },
    );
    run(combat, IDLE, 2.3);
    const [hunter, scout, bomber] = combat.enemies as [EnemyModel, EnemyModel, EnemyModel];
    expect(Math.hypot(bomber.x - player.x, bomber.y - player.y)).toBeGreaterThan(EMP.radius + 200);
    use(combat, 'emp');
    expect(combat.pulse.active).toBe(true);
    run(combat, IDLE, EMP.growth);
    expect(combat.pulse.active).toBe(false);
    expect(scout.destroyed).toBe(true);
    expect(hunter.strength).toBe(ENEMIES.interceptor.health - EMP.damage);
    expect([hunter.disabled, bomber.disabled, bomber.health]).toEqual([true, false, 1]);
    const before = { ...hunter };
    run(combat, IDLE, 1, { ...player, y: 92 });
    expect(before.x - hunter.x).toBeLessThan(ENEMIES.interceptor.speed * 0.5);
    expect(hunter.y).toBeGreaterThan(before.y);
    run(combat, IDLE, EMP.disable, { ...player, y: 92 });
    expect(hunter.disabled).toBe(false);
  });

  it('shield ability protects, and hurts what it touches', () => {
    const combat = battle({}, {});
    run(combat, IDLE, 2.8);
    use(combat, 'shield');
    expect(combat.buffs.share('shield')).toBeCloseTo(1, 1);
    run(combat, IDLE, SHIELD.duration - 0.2);
    expect(events.playerHurt).not.toHaveBeenCalled();
    expect(events.enemyDestroyed.mock.calls.map(([, cause]) => cause)).toEqual(['shield', 'shield']);
    run(combat, IDLE, 0.3);
    expect(combat.buffs.active('shield')).toBe(false);
  });

  it('get one use back every few waves, together with some missiles', () => {
    const director = new Script([]);
    const combat = new Combat(events, director, supplies);
    collect(combat, 'shield');
    run(combat, IDLE, 10);
    use(combat, 'shield');
    run(combat, { ...IDLE, missile: true }, 5);
    const missiles = combat.rack.left;
    const left = (): number => combat.abilities.shield.left;
    expect([left(), missiles < MISSILE.stock - RESUPPLY.missiles]).toEqual([1, true]);
    for (let wave = 1; wave <= RESUPPLY.waves; wave++) {
      director.wave = wave;
      run(combat, IDLE, 0.5);
    }
    expect(left()).toBe(1);
    director.wave = RESUPPLY.waves + 1;
    run(combat, IDLE, 0.5);
    expect([left(), combat.rack.left]).toEqual([2, missiles + RESUPPLY.missiles]);
    for (let wave = 5; wave <= 30; wave++) {
      director.wave = wave;
      run(combat, IDLE, 0.1);
    }
    expect([left(), combat.rack.left]).toEqual([ABILITIES.shield.most, MISSILE.stock]);
  });

  it('start fresh in the next battle', () => {
    const first = battle({ kind: 'bomber' });
    raise(first, 3);
    collect(first, 'rapid', 'double', 'shield', 'score');
    run(first, IDLE, 3);
    use(first, 'strike', 'emp');
    const second = battle();
    expect([second.level, second.score, second.pickup, second.refusal]).toEqual([1, 0, null, null]);
    expect(ABILITY_KINDS.map((kind) => second.abilities[kind].left)).toEqual([2, 2, 2]);
    expect(second.missiles.some(({ active }) => active)).toBe(false);
    expect(['shield', 'rapid', 'double'].some((kind) => second.buffs.active(kind as 'shield'))).toBe(false);
  });
});

describe('Buffs', () => {
  it('start again, but are never cut short', () => {
    const buffs = new Buffs();
    buffs.start('rapid', 8);
    buffs.update(6);
    expect(buffs.share('rapid')).toBeCloseTo(0.25);
    buffs.start('rapid', 1);
    expect(buffs.left('rapid')).toBe(2);
    buffs.start('rapid', 8);
    expect([buffs.left('rapid'), buffs.share('rapid')]).toEqual([8, 1]);
    expect(buffs.active('double')).toBe(false);
  });
});

describe('PowerUpDirector', () => {
  const plan = (seed: number, minutes: number, needs = { hull: 0.6, level: 1 as WeaponLevel }) => {
    const director = new PowerUpDirector(seeded(seed));
    const list: { kind: PowerUpKind; x: number; at: number }[] = [];
    for (let i = 0; i < minutes * 3600; i++) {
      const next = director.update(STEP, needs);
      if (next) list.push({ ...next, at: i * STEP });
    }
    return list;
  };

  it('is not too generous, starts with an upgrade, and brings every kind', () => {
    const list = plan(5, 20);
    list.slice(1).forEach(({ at }, i) => {
      const pause = at - (list[i]?.at ?? 0);
      expect(pause).toBeGreaterThan(POWER_UPS.delay - 0.1);
      expect(pause).toBeLessThan(POWER_UPS.delay + POWER_UPS.delayRange + 0.1);
    });
    expect(list[0]?.kind).toBe('weapon');
    expect(new Set(list.map(({ kind }) => kind))).toEqual(new Set(POWER_UP_KINDS));
    expect(list.every(({ x }) => x >= POWER_UPS.area.from && x <= POWER_UPS.area.to)).toBe(true);
  });

  it('never sends the same kind twice in a row, and an upgrade often enough', () => {
    const kinds = plan(9, 30).map(({ kind }) => kind);
    let since = 0;
    kinds.forEach((kind, i) => {
      if (i > 0) expect(kind).not.toBe(kinds[i - 1]);
      since = kind === 'weapon' ? 0 : since + 1;
      expect(since).toBeLessThan(POWER_UPS.upgradeEvery);
    });
  });

  it('does not send what nobody needs', () => {
    const kinds = plan(3, 30, { hull: 1, level: 4 }).map(({ kind }) => kind);
    expect(kinds).not.toContain('health');
    expect(kinds).not.toContain('weapon');
  });
});
