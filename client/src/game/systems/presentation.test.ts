import { describe, expect, it, vi } from 'vitest';
import type { BattleSounds } from '../../audio/BattleSounds';
import { SOUNDS } from '../../audio/effects';
import { ENEMY_KINDS } from '../config/enemies';
import { EXPLOSIONS } from '../config/explosions';
import { NO_COMMANDS as IDLE } from '../input/ControlSource';
import { broadcast } from './broadcast';
import { Combat } from './Combat';
import { CombatSounds } from './CombatSounds';
import { FrameGuard } from './FrameGuard';
import { aircraftAt, fakeEvents, NoSupplies, play, Script, STEP } from './testKit';

const calm = { rain: 0, strike: { number: 0, x: 0.5, shape: 0, strength: 1, age: 1 } };

/** Writes down what would be heard. */
function listen() {
  const heard: string[] = [];
  const loops = new Map<string, number>();
  const sounds: BattleSounds = {
    play: (name) => void heard.push(name),
    loop: (name, level) => void loops.set(name, level),
    stopLoops: () => loops.clear(),
    music: (song) => void heard.push(`music ${song}`),
    jingle: (song) => void heard.push(`jingle ${song}`),
  };
  /** What was heard since the last time. */
  const take = (): string[] => heard.splice(0);
  return { sounds, loops, take };
}

describe('explosions', () => {
  it('grow with the danger of the enemy, and the boss has by far the largest', () => {
    const order = ['rocket', 'scout', 'interceptor', 'elite', 'bomber', 'boss'] as const;
    for (const layer of ['size', 'wave', 'shake', 'embers', 'smoke'] as const) {
      const values = order.map((kind) => EXPLOSIONS[kind][layer]);
      expect(values).toEqual([...values].sort((a, b) => a - b));
    }
    expect(EXPLOSIONS.boss.size).toBeGreaterThan(EXPLOSIONS.bomber.size * 1.5);
    for (const kind of ENEMY_KINDS) expect(EXPLOSIONS[kind].size).toBeGreaterThan(0);
  });
});

describe('broadcast', () => {
  it('tells everyone who listens, with all values', () => {
    const [picture, sound] = [fakeEvents(), { bulletHit: vi.fn() }];
    const events = broadcast(picture, sound);
    events.bulletHit(1, 2, {} as never);
    events.playerDestroyed();
    expect(picture.bulletHit).toHaveBeenCalledWith(1, 2, {});
    expect(sound.bulletHit).toHaveBeenCalledWith(1, 2, {});
    expect(picture.playerDestroyed).toHaveBeenCalledTimes(1);
    // Every event that a battle can send is passed on.
    for (const name of Object.keys(picture)) expect(events).toHaveProperty(name);
  });
});

describe('battle sounds', () => {
  const player = aircraftAt(220, 360);

  it('hears guns, overheating and missiles in a real battle', () => {
    const { sounds, take } = listen();
    const audio = new CombatSounds(sounds, () => 1280);
    const combat = new Combat(broadcast(fakeEvents(), audio), new Script([]), new NoSupplies());
    expect(take()).toEqual(['music battle']);
    for (let i = 0; i < 12 / STEP; i++) {
      combat.update({ ...IDLE, fire: true, missile: i === 0 }, player, { width: 1280, height: 720, zoom: 1 }, STEP);
      audio.update(combat, calm, 0, STEP);
    }
    const heard = take();
    expect(heard.filter((name) => name === 'gun').length).toBeGreaterThan(20);
    expect(heard).toContain('missile');
    expect(heard).toContain('overheat');
  });

  it('changes the music with a boss, and celebrates once it is gone', () => {
    const { sounds, loops, take } = listen();
    const audio = new CombatSounds(sounds, () => 1280);
    const combat = new Combat(broadcast(fakeEvents(), audio), new Script([]), new NoSupplies());
    take();
    const during = (values: object): string[] => {
      audio.update(Object.assign(Object.create(combat) as Combat, values), calm, 0, STEP);
      return take();
    };
    Object.defineProperty(combat, 'warning', { value: null, writable: true });
    Object.defineProperty(combat, 'boss', { value: null, writable: true });
    expect(during({ warning: {} })).toEqual(['siren', 'music boss']);
    expect(during({ warning: {} })).toEqual([]);
    const boss = { danger: null, dashing: false };
    expect(during({ boss })).toEqual(['dash']);
    Object.assign(boss, { danger: { burning: false } });
    expect(during({ boss })).toEqual(['charge']);
    Object.assign(boss, { danger: { burning: true } });
    expect(during({ boss })).toEqual(['lance']);
    expect(loops.get('beam')).toBe(1);
    audio.exploded('boss', 640);
    audio.bossGone();
    expect(take()).toEqual(['bossExplosion', 'jingle victory', 'music battle']);
    during({});
    expect(loops.get('beam')).toBe(0);
    audio.destroy();
    expect(loops.size).toBe(0);
  });

  it('warns while the hull is low, and plays the defeat once', () => {
    const { sounds, take } = listen();
    const audio = new CombatSounds(sounds, () => 1280);
    const combat = new Combat(broadcast(fakeEvents(), audio), new Script([]), new NoSupplies());
    take();
    const during = (level: number, seconds: number): string[] => {
      const health = { level, destroyed: level === 0 };
      const now = Object.create(combat, { health: { value: health } }) as Combat;
      for (let i = 0; i < seconds / STEP; i++) audio.update(now, calm, 0, STEP);
      return take();
    };
    expect(during(0.9, 3)).toEqual([]);
    expect(during(0.1, 3)).toEqual(['hullAlarm', 'hullAlarm', 'hullAlarm']);
    expect(during(0, 3)).toEqual(['music null', 'jingle defeat']);
    // Nobody celebrates a boss that falls after the player.
    audio.bossGone();
    expect(take()).toEqual([]);
  });

  it('hears the thunder after the flash, and later if it is far away', () => {
    const { sounds, take } = listen();
    const audio = new CombatSounds(sounds, () => 1280);
    const combat = new Combat(fakeEvents(), new Script([]), new NoSupplies());
    play(combat, IDLE, STEP, player);
    take();
    const delay = (number: number, strength: number): number => {
      for (let i = 1; i < 300; i++) {
        audio.update(combat, { rain: 1, strike: { ...calm.strike, number, strength } }, 0, STEP);
        if (take().includes('thunder')) return i * STEP;
      }
      return Infinity;
    };
    const near = delay(1, 1);
    expect(near).toBeGreaterThan(0.1);
    expect(delay(2, 0.35)).toBeGreaterThan(near + 0.8);
    expect(delay(2, 0.35)).toBe(Infinity);
  });

  it('has a sound for everything', () => {
    for (const { level, gap } of Object.values(SOUNDS)) {
      expect(level).toBeGreaterThan(0);
      expect(level).toBeLessThanOrEqual(1);
      expect(gap).toBeGreaterThan(0);
    }
  });
});

describe('FrameGuard', () => {
  const run = (guard: FrameGuard, delta: number, seconds: number): boolean => {
    for (let time = 0; time < seconds * 1000; time += delta) guard.update(delta);
    return guard.overloaded;
  };

  it('ignores a fast computer, single hiccups and a hidden page', () => {
    const guard = new FrameGuard();
    expect(run(guard, 16.7, 20)).toBe(false);
    for (let i = 0; i < 20; i++) {
      guard.update(90);
      run(guard, 16.7, 1);
      guard.update(5000);
    }
    expect(guard.overloaded).toBe(false);
  });

  it('reduces the effects when it stays slow, and keeps that if it helps', () => {
    const guard = new FrameGuard();
    expect(run(guard, 30, 1.5)).toBe(false);
    expect(run(guard, 30, 3)).toBe(true);
    expect(run(guard, 17, 10)).toBe(true);
    expect(run(guard, 40, 10)).toBe(true);
  });

  it('takes the reduction back for good if the browser itself limits the frame rate', () => {
    const guard = new FrameGuard();
    expect(run(guard, 33.3, 4)).toBe(true);
    expect(run(guard, 33.3, 5)).toBe(false);
    expect(run(guard, 33.3, 30)).toBe(false);
  });
});
