import { describe, expect, it } from 'vitest';
import { GUN, MISSILE, PLAYER, WAVES } from '../config/combat';
import type { EnemyKind } from '../config/enemies';
import { ENEMIES } from '../config/enemies';
import { WEAPONS } from '../config/powerups';
import type { Course } from '../entities/EnemyModel';
import { EnemyModel } from '../entities/EnemyModel';
import { PlayerHealth } from '../entities/PlayerHealth';
import { overlaps, pathHits } from './collision';
import { MachineGun } from './MachineGun';
import { Magazine } from './Magazine';
import type { EnemySpawn } from './WaveDirector';
import { clearOf, planWave, WaveDirector } from './WaveDirector';

/** Random numbers that are the same in every run. */
function seeded(seed: number): () => number {
  let state = seed;
  return () => {
    state = (state * 16807) % 2147483647;
    return state / 2147483647;
  };
}

describe('MachineGun', () => {
  const { interval } = WEAPONS[1];
  const fire = (gun: MachineGun, trigger: boolean, seconds: number, fps = 60): number => {
    let shots = 0;
    for (let i = 0; i < Math.round(seconds * fps); i++) {
      gun.update(trigger, 1 / fps, WEAPONS[1], 1, () => shots++);
    }
    return shots;
  };

  it.each([20, 60, 144])('has the same rate of fire at %i frames per second', (fps) => {
    expect(Math.abs(fire(new MachineGun(), true, 2, fps) - 2 / interval)).toBeLessThanOrEqual(1);
  });

  it('shoots at once, but not faster by tapping', () => {
    const gun = new MachineGun();
    expect(fire(gun, true, 1 / 60)).toBe(1);
    let shots = 0;
    for (let i = 0; i < 60; i++) shots += fire(gun, i % 2 === 0, 1 / 60);
    expect(shots).toBeLessThanOrEqual(Math.ceil(1 / interval));
  });

  it('does not save up shots while it is not firing', () => {
    const gun = new MachineGun();
    fire(gun, false, 5);
    expect(fire(gun, true, 1 / 60)).toBe(1);
  });

  it('overheats when it is held too long, cools down, and works again', () => {
    const gun = new MachineGun();
    fire(gun, true, 5);
    expect(gun.status).toBe('firing');
    fire(gun, true, 1.2);
    expect(gun.heat).toBeGreaterThan(GUN.resumeHeat);
    expect(gun.status).toBe('overheated');
    expect(fire(gun, true, 0.3)).toBe(0);
    expect(fire(gun, true, 2)).toBeGreaterThan(0);
  });
});

describe('Magazine', () => {
  it('needs time between launches and runs out', () => {
    const rack = new Magazine(MISSILE);
    expect(rack.take()).toBe('taken');
    expect(rack.take()).toBe('waiting');
    expect(rack.left).toBe(MISSILE.stock - 1);
    for (let i = 1; i < MISSILE.stock; i++) {
      rack.update(MISSILE.interval);
      expect(rack.readiness).toBe(1);
      expect(rack.take()).toBe('taken');
    }
    rack.update(60);
    expect(rack.take()).toBe('empty');
    expect(rack.left).toBe(0);
    expect(rack.readiness).toBe(0);
  });

  it('can be filled up, but not beyond its limit', () => {
    const magazine = new Magazine({ stock: 1, most: 2, interval: 5 });
    magazine.take();
    magazine.add();
    expect([magazine.left, magazine.waiting]).toEqual([1, 5]);
    magazine.add(9);
    expect(magazine.left).toBe(2);
  });
});

describe('collisions', () => {
  const box = { x: 100, y: 50, width: 40, height: 20 };

  it('catches a bullet that jumps over the target in one frame', () => {
    expect(pathHits(0, 50, 1000, 50, box)).toBeCloseTo(0.08);
    expect(pathHits(0, 61, 1000, 61, box)).toBeNull();
    expect(pathHits(0, 50, 70, 50, box)).toBeNull();
    expect(pathHits(130, 50, 500, 50, box)).toBeNull();
    expect(pathHits(100, 50, 100, 50, box)).toBe(0);
    expect(pathHits(80, 0, 120, 100, box)).not.toBeNull();
  });

  it('knows when two aircraft touch', () => {
    expect(overlaps(box, { ...box, x: 139 })).toBe(true);
    expect(overlaps(box, { ...box, x: 141 })).toBe(false);
    expect(overlaps(box, { ...box, y: 71 })).toBe(false);
  });
});

describe('EnemyModel', () => {
  const LIMITS = { top: 80, bottom: 640, right: 1280 };
  const enemy = (values: Partial<Course> = {}): EnemyModel =>
    new EnemyModel({
      kind: 'scout', pattern: 'straight', x: 1300, y: 300, goal: 300, pace: 1, phase: 0, toughness: 1,
      ...values,
    });
  const fly = (
    model: EnemyModel,
    seconds: number,
    target: { x: number; y: number } | null = null,
  ): void => {
    for (let i = 0; i < seconds * 60; i++) model.advance(1 / 60, target, LIMITS);
  };

  it.each(['straight', 'weave', 'cross', 'zigzag', 'hunt'] as const)('crosses the screen with "%s"', (pattern) => {
    const model = enemy({ pattern, goal: 500 });
    let [top, bottom] = [Infinity, -Infinity];
    for (let i = 0; i < 6 * 60; i++) {
      model.advance(1 / 60, { x: 200, y: 600 }, LIMITS);
      top = Math.min(top, model.y);
      bottom = Math.max(bottom, model.y);
    }
    expect(model.x).toBeLessThan(0);
    expect(top).toBeGreaterThan(LIMITS.top - 40);
    expect(bottom).toBeLessThan(LIMITS.bottom + 40);
    if (pattern === 'straight') expect(bottom - top).toBe(0);
    else expect(bottom - top).toBeGreaterThan(100);
  });

  it('hunts the player, and gives up after passing', () => {
    const model = enemy({ kind: 'kamikaze', pattern: 'hunt', y: 200 });
    fly(model, 1.5, { x: 300, y: 500 });
    expect(model.y).toBeGreaterThan(330);
    const passed = enemy({ pattern: 'hunt', x: 100 });
    fly(passed, 1, { x: 300, y: 600 });
    expect(passed.y).toBeCloseTo(300);
  });

  it('is destroyed exactly once', () => {
    const model = enemy();
    expect([1, 1, 1, 1, 5].map((damage) => model.damage(damage))).toEqual([
      false, false, true, false, false,
    ]);
  });

  it('has five kinds, all different in what they can take, how fast they are and what they give', () => {
    const kinds = Object.values(ENEMIES);
    expect(kinds).toHaveLength(5);
    for (const value of ['health', 'speed', 'score', 'width'] as const) {
      expect(new Set(kinds.map((stats) => stats[value])).size).toBeGreaterThanOrEqual(value === 'speed' ? 4 : 5);
    }
    expect(new Set(kinds.map(({ gunnery }) => JSON.stringify(gunnery))).size).toBe(5);
  });
});

describe('PlayerHealth', () => {
  it('is safe for a moment after a hit, and reaches zero once', () => {
    const health = new PlayerHealth();
    expect(health.hit(40)).toBe('hurt');
    expect(health.hit(40)).toBe('ignored');
    health.update(PLAYER.safeTime);
    expect(health.hit(40)).toBe('hurt');
    health.update(PLAYER.safeTime);
    expect(health.level).toBeCloseTo(0.2);
    expect(health.hit(40)).toBe('destroyed');
    expect(health.level).toBe(0);
    health.update(10);
    expect(health.hit(40)).toBe('ignored');
  });
});

describe('waves', () => {
  const enemies = (wave: number, seed: number): EnemySpawn[] =>
    planWave(wave, seeded(seed)).filter((spawn) => 'kind' in spawn);
  const threat = (wave: number, seed: number): number =>
    enemies(wave, seed).reduce((sum, { kind }) => sum + ENEMIES[kind].threat, 0);

  it('get harder: more threat, faster enemies, and new kinds', () => {
    const average = (wave: number): number => {
      const seeds = Array.from({ length: 30 }, (_, i) => i + 1);
      return seeds.reduce((sum, seed) => sum + threat(wave, seed), 0) / seeds.length;
    };
    const levels = [1, 3, 6, 11].map(average);
    expect(levels).toEqual([...levels].sort((a, b) => a - b));

    const kinds = (wave: number): Set<EnemyKind> =>
      new Set(enemies(wave, 3).map(({ kind }) => kind));
    expect(kinds(1)).toEqual(new Set(['scout']));
    expect(kinds(2).has('interceptor')).toBe(true);
    expect(kinds(3).has('kamikaze')).toBe(true);
    expect(kinds(4).has('bomber')).toBe(true);
    expect(kinds(6).has('elite')).toBe(true);
    expect(enemies(8, 1)[0]?.pace).toBeGreaterThan(1.2);
    expect(enemies(99, 1)[0]?.pace).toBe(WAVES.topSpeedFactor);
  });

  it('keep every enemy inside the sky', () => {
    for (let wave = 1; wave < 25; wave++) {
      for (const { height, goal } of enemies(wave, wave * 7)) {
        expect(height).toBeGreaterThanOrEqual(0);
        expect(height).toBeLessThanOrEqual(1);
        expect(goal).toBeGreaterThan(-0.2);
      }
    }
  });

  it('start after a pause, wait for the last enemy, and never flood the screen', () => {
    const director = new WaveDirector(seeded(5));
    const middle = { x: 0.2, y: 0.5 };
    expect(director.update(1, 0, middle)).toEqual([]);
    expect(director.wave).toBe(0);
    let alive = 0;
    for (let i = 0; i < 60 * 8; i++) alive += director.update(1 / 60, alive, middle).length;
    expect(director.wave).toBe(1);
    expect(alive).toBe(planWaveSize(1, 5));
    for (let i = 0; i < 60 * 5; i++) director.update(1 / 60, 0, middle);
    expect(director.wave).toBe(2);

    const crowded = new WaveDirector(seeded(9));
    for (let i = 0; i < 60 * 60; i++) {
      expect(crowded.update(1 / 60, WAVES.maxEnemies, middle)).toEqual([]);
    }
  });

  function planWaveSize(wave: number, seed: number): number {
    return planWave(wave, seeded(seed)).length;
  }

  it('do not appear in front of a player at the right edge', () => {
    for (const y of [0, 0.1, 0.5, 0.9, 1]) {
      for (let height = 0; height <= 1; height += 0.05) {
        const moved = clearOf({ x: 0.95, y }, height);
        expect(Math.abs(moved - y)).toBeGreaterThanOrEqual(0.25);
        expect(moved).toBeGreaterThanOrEqual(0);
        expect(moved).toBeLessThanOrEqual(1);
        expect(clearOf({ x: 0.3, y }, height)).toBe(height);
      }
    }
  });
});
