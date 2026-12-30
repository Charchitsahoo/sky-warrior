import type { CombatEvents } from './Combat';

const NAMES = [
  'gunFired', 'missileIgnited', 'bulletHit', 'laserHit', 'missileExploded', 'shieldHit', 'powerUpCollected',
  'abilityUsed', 'enemyEntered', 'enemyHurt', 'enemyDestroyed', 'enemyLeft', 'shellFired', 'shellStopped',
  'bossStaggered', 'playerHurt', 'playerDestroyed',
] as const satisfies readonly (keyof CombatEvents)[];

type Listener = (...values: unknown[]) => void;

/** Tells several listeners about the same battle, for example picture and sound. */
export function broadcast(...listeners: readonly Partial<CombatEvents>[]): CombatEvents {
  const entries = NAMES.map((name) => {
    const wanted = listeners.filter((listener) => listener[name]);
    const send: Listener = (...values) => {
      for (const listener of wanted) (listener[name] as Listener).apply(listener, values);
    };
    return [name, send] as const;
  });
  return Object.fromEntries(entries) as unknown as CombatEvents;
}
