import { beforeEach, describe, expect, it } from 'vitest';
import { PLAYER, WAVES } from '../config/combat';
import type { EnemyKind } from '../config/enemies';
import { ENEMIES, ENEMY_FIRE, ENEMY_KINDS, SHELLS } from '../config/enemies';
import { EMP } from '../config/powerups';
import { EnemyModel } from '../entities/EnemyModel';
import { NO_COMMANDS as IDLE } from '../input/ControlSource';
import { Combat } from './Combat';
import type { Shell } from './EnemyFire';
import { FORMATIONS, threatOf } from './formations';
import type { FakeEvents } from './testKit';
import { aircraftAt, ArmedScript, fakeEvents, NoSupplies, play, Script, seeded, STEP, VIEW } from './testKit';
import type { EnemySpawn } from './WaveDirector';
import { planWave, WaveDirector } from './WaveDirector';

const player = aircraftAt(300, 360);
/** Far away from the height at which enemies enter in these tests. */
const aside = aircraftAt(200, 100);

let events: FakeEvents;
beforeEach(() => {
  events = fakeEvents();
});

const battle = (...spawns: Partial<EnemySpawn>[]): Combat =>
  new Combat(events, new ArmedScript(spawns), new NoSupplies());
const active = (combat: Combat): Shell[] => combat.fire.shells.filter((shell) => shell.active);
const only = (combat: Combat): EnemyModel => {
  const [enemy] = combat.enemies;
  if (!(enemy instanceof EnemyModel)) throw new Error('No enemy');
  return enemy;
};
const untilFired = (combat: Combat, at = aside): number =>
  play(combat, IDLE, 12, at, () => events.shellFired.mock.calls.length > 0);

describe('enemy guns', () => {
  it.each(ENEMY_KINDS)('%s: glows first, then fires, or never shoots at all', (kind) => {
    const combat = battle({ kind });
    let glow = 0;
    play(combat, IDLE, 12, aside, () => {
      glow = Math.max(glow, combat.enemies[0] ? only(combat).charge : 0);
      return events.shellFired.mock.calls.length > 0;
    });
    const armed = ENEMIES[kind].gunnery !== null;
    expect(events.shellFired.mock.calls.length > 0).toBe(armed);
    if (armed) expect(glow).toBeGreaterThan(0.9);
  });

  it('a scout shoots straight ahead, an interceptor at the player', () => {
    const scout = battle({ kind: 'scout' });
    untilFired(scout);
    expect(active(scout)[0]?.vy).toBeCloseTo(0);

    events = fakeEvents();
    const interceptor = battle({ kind: 'interceptor' });
    untilFired(interceptor);
    const shell = active(interceptor)[0];
    if (!shell) throw new Error('No shell');
    const missed = shell.y + (shell.vy / shell.vx) * (aside.x - shell.x) - aside.y;
    expect(Math.abs(missed)).toBeLessThan(2);
  });

  it('a bomber changes between two kinds of volleys', () => {
    const combat = battle({ kind: 'bomber' });
    const volleys: number[] = [];
    let before = 0;
    play(combat, IDLE, 7, aside, () => {
      const now = active(combat).length;
      if (now > before) volleys.push(now - before);
      before = now;
      return false;
    });
    expect(volleys.slice(0, 2)).toEqual([3, 4]);
  });

  it('shells are always faster than the aircraft behind them', () => {
    const combat = battle({ kind: 'scout', pace: 2.4 });
    untilFired(combat);
    const [shell] = active(combat);
    expect(-(shell?.vx ?? 0)).toBeGreaterThanOrEqual(-only(combat).vx + ENEMY_FIRE.lead - 1);
  });

  it('nobody shoots from outside the screen, from close by, or from behind', () => {
    const combat = battle({ kind: 'scout' }, { kind: 'bomber', height: 0.2 }, { kind: 'interceptor', height: 0.9 });
    play(combat, IDLE, 14, player, () => {
      for (const [x] of events.shellFired.mock.calls) {
        expect(x).toBeLessThan(VIEW.width);
        expect(x - player.x).toBeGreaterThan(ENEMY_FIRE.closest);
      }
      events.shellFired.mockClear();
      return false;
    });
  });

  it('an EMP blast keeps the survivors from shooting', () => {
    const combat = battle({ kind: 'bomber' });
    play(combat, IDLE, 3, aside);
    only(combat).disable(EMP.disable);
    events.shellFired.mockClear();
    play(combat, IDLE, EMP.disable - 0.1, aside);
    expect(events.shellFired).not.toHaveBeenCalled();
    expect(untilFired(combat)).toBeLessThan(4);
  });
});

describe('enemy movement', () => {
  const heights = (kind: EnemyKind, pattern: EnemySpawn['pattern']): number[] => {
    const combat = new Combat(events, new Script([{ kind, pattern, height: 0.5 }]), new NoSupplies());
    const seen: number[] = [];
    play(combat, IDLE, 3, aside, () => {
      if (combat.enemies[0]) seen.push(combat.enemies[0].y);
      return false;
    });
    return seen;
  };

  it('fast enemies change direction again and again', () => {
    const path = heights('interceptor', 'zigzag');
    const turns = path.filter((y, i) => {
      const [before, after] = [path[i - 1], path[i + 1]];
      return before !== undefined && after !== undefined && (y - before) * (after - y) < 0;
    });
    expect(turns.length).toBeGreaterThanOrEqual(4);
  });

  it('a kamikaze lines up, takes aim, and then dives much faster than it can turn', () => {
    const combat = battle({ kind: 'kamikaze', pattern: 'hunt', height: 0.2 });
    let slowest = Infinity;
    let fastest = 0;
    play(combat, IDLE, 6, player, () => {
      const [enemy] = combat.enemies;
      if (!enemy) return events.playerHurt.mock.calls.length > 0;
      if (enemy.x < 760) slowest = Math.min(slowest, -enemy.vx);
      fastest = Math.max(fastest, -enemy.vx);
      return false;
    });
    expect(slowest).toBeLessThan(ENEMIES.kamikaze.speed * 0.7);
    expect(fastest).toBeGreaterThan(ENEMIES.kamikaze.speed * 1.5);
    expect(events.playerHurt).toHaveBeenCalledExactlyOnceWith(expect.anything(), expect.anything(), 'collision');
  });

  it('a kamikaze misses a player who gets out of the way in time', () => {
    const combat = battle({ kind: 'kamikaze', pattern: 'hunt', height: 0.5 });
    const pilot = { y: 360 };
    play(combat, IDLE, 8, () => {
      // Starts to climb when the dive begins, at three quarters of the full speed.
      if (combat.enemies[0] && only(combat).charge === 1) pilot.y -= 300 * STEP;
      return aircraftAt(300, pilot.y);
    });
    expect(events.playerHurt).not.toHaveBeenCalled();
  });

  it('an elite stays in front of the player, gets out of the line of fire, and leaves', () => {
    const combat = new Combat(events, new Script([{ kind: 'elite', pattern: 'duel' }]), new NoSupplies());
    let inLine = 0;
    let longest = 0;
    let seconds = 0;
    play(combat, IDLE, 24, player, () => {
      const [elite] = combat.enemies;
      if (!elite) return seconds > 0;
      seconds += STEP;
      if (seconds > 3 && seconds < 13) {
        expect(elite.x).toBeGreaterThan(player.x + 400);
        inLine = Math.abs(elite.y - player.y) < 20 ? inLine + STEP : 0;
        longest = Math.max(longest, inLine);
      }
      return false;
    });
    expect(longest).toBeLessThan(1.2);
    expect(events.enemyLeft).toHaveBeenCalledOnce();
    expect(events.playerHurt).not.toHaveBeenCalled();
  });
});

describe('shells', () => {
  const empty = (): Combat => battle();

  it.each(['bolt', 'orb', 'heavy', 'rocket'] as const)('%s: one hit, its own damage, short safety', (style) => {
    const combat = empty();
    for (const y of [360, 362]) combat.fire.shoot({ x: 500, y }, 0, 400, style);
    play(combat, IDLE, 1, player);
    expect(events.playerHurt).toHaveBeenCalledExactlyOnceWith(expect.anything(), expect.anything(), style);
    expect(combat.health.level).toBeCloseTo(1 - SHELLS[style].damage / PLAYER.health);
  });

  it('only count when they come close to the middle of the aircraft', () => {
    const combat = empty();
    const near = (PLAYER.core.height + SHELLS.bolt.hitbox.height) / 2 + 1;
    for (const y of [360 - near, 360 + near]) combat.fire.shoot({ x: 500, y }, 0, 400, 'bolt');
    play(combat, IDLE, 2, player);
    expect(events.playerHurt).not.toHaveBeenCalled();
    expect(active(combat)).toHaveLength(0);
  });

  it('do not fly through the player when the game is slow', () => {
    const combat = empty();
    combat.fire.shoot({ x: 600, y: 360 }, 0, 700, 'bolt');
    for (let i = 0; i < 12; i++) combat.update(IDLE, player, VIEW, 0.1);
    expect(events.playerHurt).toHaveBeenCalledOnce();
  });

  it('can end the flight', () => {
    const combat = empty();
    play(combat, IDLE, 40, player, () => {
      if (active(combat).length === 0) combat.fire.shoot({ x: 420, y: 360 }, 0, 400, 'heavy');
      return combat.over;
    });
    expect(combat.health.destroyed).toBe(true);
    expect(events.playerDestroyed).toHaveBeenCalledOnce();
  });

  it('a rocket follows the player, but not for ever', () => {
    const combat = empty();
    combat.fire.shoot({ x: 900, y: 600 }, 0, 260, 'rocket');
    play(combat, IDLE, 5, player);
    expect(events.playerHurt).toHaveBeenCalledOnce();

    events = fakeEvents();
    const other = empty();
    other.fire.shoot({ x: 700, y: 360 }, 0, 260, 'rocket');
    let time = 0;
    // Flies in circles that a rocket cannot follow.
    play(other, IDLE, 8, () => {
      time += STEP;
      return aircraftAt(640 + Math.cos(time * 3) * 330, 360 + Math.sin(time * 3) * 260);
    }, () => active(other).length === 0);
    expect(time).toBeLessThan(ENEMY_FIRE.rocket.life + 0.1);
  });

  it('a rocket can be shot down, a bolt cannot', () => {
    const combat = empty();
    combat.fire.shoot({ x: 900, y: 368 }, 0, 260, 'rocket');
    play(combat, { ...IDLE, fire: true }, 1, player);
    expect(events.shellStopped).toHaveBeenCalledOnce();
    expect(events.playerHurt).not.toHaveBeenCalled();
    combat.fire.shoot({ x: 900, y: 368 }, 0, 260, 'bolt');
    play(combat, { ...IDLE, fire: true }, 4, player);
    expect(events.shellStopped).toHaveBeenCalledOnce();
    expect(events.playerHurt).toHaveBeenCalledOnce();
  });

  it('are stopped by the shield and by an EMP blast', () => {
    for (const ability of ['shield', 'emp'] as const) {
      events = fakeEvents();
      const combat = new Combat(events, new Script([{ kind: 'bomber', height: 0 }]), new NoSupplies());
      play(combat, IDLE, 2, player);
      for (let i = 0; i < 12; i++) combat.fire.shoot({ x: 560, y: 310 + i * 9 }, 0, 400, 'orb');
      combat.update({ ...IDLE, abilities: [ability] }, player, VIEW, STEP);
      play(combat, IDLE, 2, player);
      expect(events.shellStopped.mock.calls.length).toBeGreaterThan(5);
      expect(events.playerHurt).not.toHaveBeenCalled();
    }
  });

  it('never need more than the pool, and none is lost', () => {
    const combat = empty();
    for (let i = 0; i < ENEMY_FIRE.pool * 2; i++) combat.fire.shoot({ x: 640, y: 20 }, i, 200, 'orb');
    expect(active(combat)).toHaveLength(ENEMY_FIRE.pool);
    play(combat, IDLE, 9, player);
    expect(active(combat)).toHaveLength(0);
  });
});

describe('formations', () => {
  const entries = Object.entries(FORMATIONS);

  it.each(entries)('%s: everybody is in the sky, and can be paid for', (_name, { from, build }) => {
    const budget = WAVES.budget + WAVES.budgetPerWave * (from - 1);
    for (let seed = 1; seed < 40; seed++) {
      const members = build(seeded(seed), Math.floor(budget));
      expect(members.length).toBeGreaterThan(0);
      expect(threatOf(members)).toBeLessThanOrEqual(budget);
      for (const { kind, height, goal } of members) {
        expect(from).toBeGreaterThanOrEqual(ENEMIES[kind].firstWave);
        for (const at of [height, goal]) {
          expect(at).toBeGreaterThanOrEqual(-0.1);
          expect(at).toBeLessThanOrEqual(1.1);
        }
      }
    }
  });

  it('are introduced one after the other', () => {
    const waves = entries.map(([, { from }]) => from).filter((from) => from > 1);
    expect(waves.some((wave) => wave % 5 === 0)).toBe(false);
    expect(new Set(waves).size).toBeGreaterThanOrEqual(9);
    expect(entries.length).toBeGreaterThanOrEqual(12);
  });

  it('later waves mix more kinds of enemies', () => {
    const kinds = (wave: number): number => {
      const counts = Array.from({ length: 30 }, (_, i) =>
        new Set(planWave(wave, seeded(i + 1)).map((spawn) => ('kind' in spawn ? spawn.kind : 'boss'))).size);
      return counts.reduce((sum, count) => sum + count, 0) / counts.length;
    };
    expect(kinds(1)).toBe(1);
    expect(kinds(6)).toBeGreaterThan(2);
    expect(kinds(14)).toBeGreaterThan(3);
  });

  it('enemies shoot more often in later waves, up to a limit', () => {
    const at = (wave: number): { fire: number; shells: number } => {
      const director = new WaveDirector(seeded(1));
      while (director.wave < wave) director.update(1, 0, { x: 0.2, y: 0.5 });
      return director.aggression;
    };
    expect(at(1)).toEqual({ fire: 1, shells: 1 });
    expect(at(8).fire).toBeGreaterThan(at(4).fire);
    expect(at(8).shells).toBeGreaterThan(at(4).shells);
    expect(at(90)).toEqual({ fire: WAVES.topFire, shells: WAVES.topShellSpeed });
  });
});
