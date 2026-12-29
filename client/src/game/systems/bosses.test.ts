import { beforeEach, describe, expect, it } from 'vitest';
import type { AttackName, BossKind } from '../config/bosses';
import { BOSS_BATTLE, BOSS_KINDS, BOSSES, LANCE } from '../config/bosses';
import { PLAYER } from '../config/combat';
import { EMP } from '../config/powerups';
import type { BossModel } from '../entities/BossModel';
import { NO_COMMANDS as IDLE } from '../input/ControlSource';
import { Combat } from './Combat';
import type { FakeEvents } from './testKit';
import { aircraftAt, fakeEvents, NoSupplies, play, Script, seeded, STEP, VIEW } from './testKit';
import { bossOf, planWave, WaveDirector } from './WaveDirector';

const player = aircraftAt(220, 360);
/** Nothing can hurt this one, so an attack can be watched to its end. */
const ghost = aircraftAt(220, 5000);

let events: FakeEvents;
beforeEach(() => {
  events = fakeEvents();
});

const meet = (boss: BossKind, tier = 0): Combat =>
  new Combat(events, new Script([{ boss, tier }]), new NoSupplies());
const bossIn = (combat: Combat): BossModel => {
  if (!combat.boss) throw new Error('No boss');
  return combat.boss;
};
const shells = (combat: Combat): number => combat.fire.shells.filter(({ active }) => active).length;
/** Waits until the boss has arrived. */
function arrive(boss: BossKind, tier = 0): Combat {
  const combat = meet(boss, tier);
  play(combat, IDLE, STEP, player);
  play(combat, IDLE, 10, player, () => !bossIn(combat).entering);
  return combat;
}
/** Damages the boss until it reaches the given phase. */
function weaken(combat: Combat, phase: number): void {
  const boss = bossIn(combat);
  play(combat, IDLE, 60, ghost, () => {
    if (boss.phase < phase) boss.damage(4);
    return boss.phase >= phase;
  });
}

describe('boss waves', () => {
  it('every fifth wave is a boss. They take turns and return stronger', () => {
    expect([5, 10, 15, 20, 25].map(bossOf)).toEqual([
      { boss: 'ironclad', tier: 0 }, { boss: 'obsidian', tier: 0 },
      { boss: 'ironclad', tier: 1 }, { boss: 'obsidian', tier: 1 }, { boss: 'ironclad', tier: 2 },
    ]);
    for (let wave = 1; wave <= 20; wave++) {
      expect(planWave(wave, seeded(wave)).some((spawn) => 'boss' in spawn)).toBe(wave % 5 === 0);
    }
  });

  it('a boss is announced, waits for an empty sky, and keeps other waves away', () => {
    const director = new WaveDirector(seeded(4));
    const place = { x: 0.2, y: 0.5 };
    while (director.wave < 4) director.update(0.1, 0, place);
    // Somebody is still there, so the boss does not come yet.
    for (let i = 0; i < 400; i++) director.update(0.1, 1, place);
    expect(director.wave).toBe(4);
    while (director.wave < 5) director.update(0.1, 0, place);
    expect(director.warning).toMatchObject({ boss: 'ironclad', tier: 0 });

    let share = 0;
    let time = 0;
    let arrived = director.update(STEP, 0, place);
    while (arrived.length === 0) {
      expect(director.warning?.share).toBeGreaterThanOrEqual(share);
      share = director.warning?.share ?? 0;
      arrived = director.update(STEP, 0, place);
      time += STEP;
    }
    expect(time).toBeCloseTo(BOSS_BATTLE.warning, 0);
    expect(arrived).toHaveLength(1);
    expect(director.warning).toBeNull();
    for (let i = 0; i < 1000; i++) expect(director.update(0.1, 1, place)).toEqual([]);
    expect(director.wave).toBe(5);
    for (let i = 0; i < (BOSS_BATTLE.rest + 0.3) * 10; i++) director.update(0.1, 0, place);
    expect(director.wave).toBe(6);
  });
});

describe.each(BOSS_KINDS)('%s', (kind) => {
  it('enters from outside the screen without shooting, and stays inside', () => {
    const combat = meet(kind);
    play(combat, IDLE, STEP, player);
    const boss = bossIn(combat);
    expect(boss.x - boss.stats.width / 2).toBeGreaterThan(VIEW.width);
    const time = play(combat, IDLE, 10, player, () => !boss.entering);
    expect(time).toBeLessThan(5);
    expect(events.shellFired).not.toHaveBeenCalled();
    play(combat, IDLE, 5, ghost, () => {
      expect(boss.box.y).toBeGreaterThan(60);
      expect(boss.box.y).toBeLessThan(660);
      return false;
    });
    expect(boss.box.x).toBeLessThan(VIEW.width);
  });

  it('uses every attack of every phase, and shoots or moves in each one', () => {
    const { phases } = BOSSES[kind];
    phases.forEach(({ attacks }, phase) => {
      const combat = arrive(kind);
      weaken(combat, phase);
      const boss = bossIn(combat);
      const seen = new Map<AttackName, number>();
      play(combat, IDLE, 60, aircraftAt(220, 360), () => {
        combat.health.protect(1);
        const { attack } = boss;
        const activity = events.shellFired.mock.calls.length +
          (boss.dashing || boss.danger?.burning ? 1 : 0) + combat.enemies.length - 1;
        if (attack) seen.set(attack, (seen.get(attack) ?? 0) + activity);
        events.shellFired.mockClear();
        return seen.size === attacks.length && [...seen.values()].every((count) => count > 0);
      });
      expect(new Set(seen.keys())).toEqual(new Set(attacks));
      expect([...seen.values()].every((count) => count > 0)).toBe(true);
    });
  });

  it('staggers when it loses a part of its armour, and its shells disappear', () => {
    const combat = arrive(kind);
    const boss = bossIn(combat);
    play(combat, IDLE, 20, ghost, () => shells(combat) > 5);
    expect(shells(combat)).toBeGreaterThan(5);
    const second = boss.stats.phases[1];
    if (!second) throw new Error('No second phase');
    // Hit by the player, so that the battle notices the new phase.
    const missing = Math.ceil((boss.health - second.below) * boss.strength) + 2;
    boss.damage(Math.max(0, missing - 6));
    play(combat, IDLE, 6, aircraftAt(420, boss.box.y), () => {
      const free = combat.bullets.find(({ active }) => !active);
      if (free && boss.phase === 0) {
        const { x, y } = boss.box;
        Object.assign(free, { active: true, x, y, lastX: x - 20, lastY: y, vx: 900, vy: 0, damage: 4 });
      }
      return boss.phase === 1;
    });
    expect(events.bossStaggered).toHaveBeenCalledOnce();
    expect(shells(combat)).toBe(0);
    expect([boss.staggered, boss.attack]).toEqual([true, null]);
    events.shellFired.mockClear();
    play(combat, IDLE, BOSS_BATTLE.stagger * 0.9, ghost);
    expect(events.shellFired).not.toHaveBeenCalled();
    play(combat, IDLE, 3, ghost, () => boss.attack !== null);
    expect(boss.attack).toBe(second.attacks[0]);
  });

  it('is only stopped for a moment by an EMP blast', () => {
    const combat = arrive(kind);
    const boss = bossIn(combat);
    play(combat, IDLE, 10, ghost, () => boss.attack !== null);
    boss.disable(EMP.disable);
    expect([boss.disabled, boss.attack]).toEqual([true, null]);
    play(combat, IDLE, EMP.disable * BOSS_BATTLE.emp + 0.05, ghost);
    expect(boss.disabled).toBe(false);
  });

  it('goes down once, with everyone beside it, and leaves rewards', () => {
    const combat = arrive(kind);
    combat.health.hit(30);
    const boss = bossIn(combat);
    play(combat, IDLE, 20, ghost, () => shells(combat) > 5);
    const before = combat.abilities.emp.left;
    boss.damage(boss.strength - 1);
    combat.missiles.slice(0, 3).forEach((missile) =>
      Object.assign(missile, {
        active: true, x: boss.box.x, y: boss.box.y, lastX: boss.box.x - 9, lastY: boss.box.y, vx: 1, vy: 0,
      }));
    combat.update(IDLE, player, VIEW, STEP);
    expect(events.enemyDestroyed).toHaveBeenCalledExactlyOnceWith(boss, 'missile');
    expect([combat.score, combat.kills, combat.bossesDefeated]).toEqual([BOSSES[kind].score, 1, 1]);
    expect([combat.boss, combat.enemies.length, shells(combat)]).toEqual([null, 0, 0]);
    expect(combat.powerUps.filter(({ active }) => active).map((powerUp) => powerUp.kind).sort())
      .toEqual(['health', 'weapon']);
    expect(combat.abilities.emp.left).toBe(before + 1);
    expect(combat.health.protected).toBe(true);
  });

  it('has more health and attacks faster when it returns', () => {
    const strength = (tier: number): number => bossIn(arrive(kind, tier)).strength;
    expect(strength(0)).toBe(BOSSES[kind].health);
    expect(strength(2)).toBeGreaterThan(strength(1));
    const shots = (tier: number): number => {
      events = fakeEvents();
      const combat = arrive(kind, tier);
      play(combat, IDLE, 14, ghost);
      return events.shellFired.mock.calls.length;
    };
    expect(shots(1)).toBeGreaterThan(shots(0) * 1.15);
  });
});

describe('ironclad', () => {
  it('launches flying bombs, which go down together with it', () => {
    const combat = arrive('ironclad');
    weaken(combat, 2);
    const boss = bossIn(combat);
    play(combat, IDLE, 12, ghost, () => combat.enemies.length > 1);
    expect(combat.enemies.some((enemy) => enemy.kind === 'kamikaze')).toBe(true);
    const flying = combat.enemies.length;
    boss.damage(boss.strength - 1);
    combat.gun.update(false, 0, combat.weapon, 1, () => undefined);
    const bullet = combat.bullets[0];
    if (!bullet) throw new Error('No bullet');
    const { x, y } = boss.box;
    Object.assign(bullet, { active: true, x, y, lastX: x - 9, lastY: y, vx: 1, vy: 0 });
    combat.update(IDLE, ghost, VIEW, STEP);
    expect(combat.kills).toBe(flying);
    expect(combat.enemies).toHaveLength(0);
  });
});

describe('obsidian', () => {
  /** Waits until the attack is announced. */
  const announced = (attack: 'lance' | 'dash'): Combat => {
    const combat = arrive('obsidian');
    weaken(combat, 1);
    play(combat, IDLE, 40, () => {
      combat.health.protect(0.1);
      return player;
    }, () => bossIn(combat).danger?.attack === attack);
    combat.fire.stopAll(() => undefined);
    return combat;
  };

  it('its lance shows where it will burn, and only burns there', () => {
    for (const escapes of [false, true]) {
      events = fakeEvents();
      const combat = announced('lance');
      const boss = bossIn(combat);
      const pilot = { y: player.y };
      let warned = 0;
      let burned = 0;
      play(combat, IDLE, 3, () => {
        // Leaves at a normal speed, but only after the line stands still.
        if (escapes && boss.danger?.locked) pilot.y -= 330 * STEP;
        return aircraftAt(player.x, pilot.y);
      }, () => {
        if (boss.danger && !boss.danger.burning) warned += STEP;
        return events.playerHurt.mock.calls.length > 0 || Boolean(boss.danger?.burning && escapes && warned > 0.9 && (burned += STEP) > LANCE.burn * 0.9);
      });
      expect(warned).toBeGreaterThan(LANCE.warning * 0.9);
      expect(events.playerHurt).toHaveBeenCalledTimes(escapes ? 0 : 1);
      if (!escapes) {
        expect(events.playerHurt).toHaveBeenCalledWith(expect.anything(), expect.anything(), 'beam');
        expect(combat.health.level).toBeCloseTo(1 - LANCE.damage / PLAYER.health);
      }
    }
  });

  it('dashes through the whole screen, can be dodged, and returns from the right', () => {
    const combat = announced('dash');
    const boss = bossIn(combat);
    const pilot = { y: player.y };
    let leftmost = Infinity;
    play(combat, IDLE, 5, () => {
      if (boss.danger?.locked) pilot.y -= 330 * STEP;
      return aircraftAt(player.x, Math.max(92, pilot.y));
    }, () => {
      leftmost = Math.min(leftmost, boss.x);
      return leftmost < 0 && boss.x > VIEW.width;
    });
    expect(leftmost).toBeLessThan(0);
    expect(boss.x).toBeGreaterThan(VIEW.width);
    expect(events.playerHurt).not.toHaveBeenCalled();
    play(combat, IDLE, 3, ghost);
    expect(boss.box.x).toBeLessThan(VIEW.width);
  });

  it('does not break off a dash when it is badly hit', () => {
    const combat = announced('dash');
    const boss = bossIn(combat);
    play(combat, IDLE, 5, ghost, () => boss.dashing);
    boss.damage(boss.strength - 20);
    expect([boss.dashing, boss.phase]).toEqual([true, 1]);
    play(combat, IDLE, 3, ghost, () => !boss.dashing);
    boss.damage(1);
    expect(boss.phase).toBe(2);
  });
});
