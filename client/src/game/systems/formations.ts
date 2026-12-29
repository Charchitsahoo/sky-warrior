import type { EnemyKind } from '../config/enemies';
import { ENEMIES } from '../config/enemies';
import type { Pattern } from '../entities/EnemyModel';

/** One aircraft of a formation. Heights run from 0 (top of the lanes) to 1 (bottom). */
export interface Member {
  kind: EnemyKind;
  pattern: Pattern;
  height: number;
  /** Where a crossing aircraft goes to. */
  goal: number;
  phase: number;
  /** Seconds after the first one. */
  delay: number;
}

interface Formation {
  /** It always appears in this wave, so the player gets to know it. */
  from: number;
  /** How often it is chosen, compared with the others. */
  weight: number;
  /** `size` is how many scouts the rest of the budget can pay for. */
  build: (random: () => number, size: number) => Member[];
}

const member = (kind: EnemyKind, height: number, values: Partial<Member> = {}): Member => ({
  kind, height, goal: height, pattern: 'straight', phase: 0, delay: 0, ...values,
});
const between = (random: () => number, from: number, to: number): number => from + random() * (to - from);
/** 1, -1, 2, -2 and so on: alternately below and above the leader. */
const place = (i: number): { side: number; row: number } => ({ side: i % 2 ? 1 : -1, row: Math.ceil(i / 2) });
const squad = (random: () => number, size: number): number =>
  Math.max(1, Math.min(5, size, 2 + Math.floor(random() * 4)));

export const FORMATIONS: Readonly<Record<string, Formation>> = {
  /** One behind the other, swinging together. */
  snake: {
    from: 1, weight: 10,
    build: (random, size) => {
      const height = between(random, 0.18, 0.82);
      return list(squad(random, size), (i) =>
        member('scout', height, { pattern: 'weave', delay: i * 0.42, phase: -i * 0.8 }));
    },
  },
  arrowhead: {
    from: 1, weight: 10,
    build: (random, size) => {
      const height = between(random, 0.3, 0.7);
      return list(squad(random, size), (i) => {
        const { side, row } = place(i);
        return member('scout', height + side * row * 0.14, { delay: row * 0.3 });
      });
    },
  },
  /** A wall with gaps to slip through. */
  wall: {
    from: 1, weight: 9,
    build: (random, size) => {
      const count = squad(random, size);
      return list(count, (i) => member('scout', (i + 0.5) / count));
    },
  },
  /** Two lines that change places. */
  crossing: {
    from: 1, weight: 9,
    build: (random, size) =>
      list(squad(random, size), (i) => {
        const { side, row } = place(i);
        return member('scout', side < 0 ? 0.12 : 0.88, {
          pattern: 'cross', goal: side < 0 ? 0.75 : 0.25, delay: row * 0.45,
        });
      }),
  },
  /** Fast aircraft that turn against each other. */
  dancers: {
    from: 2, weight: 16,
    build: (random, size) => {
      const height = between(random, 0.2, 0.8);
      return list(size < 5 ? 1 : 2, (i) =>
        member('interceptor', i ? 1 - height : height, { pattern: 'zigzag', phase: i * Math.PI, delay: i * 0.3 }));
    },
  },
  /** Flying bombs from above and below. */
  dive: {
    from: 3, weight: 15,
    build: (random, size) =>
      list(Math.min(3, Math.max(1, Math.floor(size / 1.75))), (i) =>
        member('kamikaze', i % 2 ? between(random, 0.75, 1) : between(random, 0, 0.25), {
          pattern: 'hunt', delay: i * 0.75,
        })),
  },
  heavy: {
    from: 4, weight: 12,
    build: (random) => [member('bomber', between(random, 0.25, 0.7))],
  },
  /** Closes in from the top and the bottom at the same time. */
  pincer: {
    from: 4, weight: 9,
    build: (random, size) => {
      const middle = between(random, 0.4, 0.6);
      return list(Math.min(6, Math.max(2, size)), (i) => {
        const { side, row } = place(i + 1);
        return member('scout', side < 0 ? 0 : 1, {
          pattern: 'cross', goal: middle + side * (0.12 + row * 0.05), delay: (row - 1) * 0.4,
        });
      });
    },
  },
  ace: {
    from: 6, weight: 13,
    build: (random) => [member('elite', between(random, 0.25, 0.75), { pattern: 'duel' })],
  },
  /** A bomber with scouts above and below it. */
  escort: {
    from: 7, weight: 12,
    build: (random) => {
      const height = between(random, 0.38, 0.62);
      return [
        member('bomber', height),
        ...[-0.3, 0.3].flatMap((offset) => [
          member('scout', height + offset, { delay: 0.4 }),
          member('scout', height + offset, { delay: 1 }),
        ]),
      ];
    },
  },
  /** Fast aircraft in a slanted line. */
  echelon: {
    from: 8, weight: 11,
    build: (random) => {
      const down = random() < 0.5;
      return list(3, (i) =>
        member('interceptor', down ? 0.15 + i * 0.3 : 0.85 - i * 0.3, { pattern: 'zigzag', delay: i * 0.4 }));
    },
  },
  swarm: {
    from: 9, weight: 9,
    build: (random) =>
      list(5, (i) => member('kamikaze', between(random, 0, 1), { pattern: 'hunt', delay: i * 0.55 })),
  },
  /** An ace with two fast wingmen. */
  wing: {
    from: 11, weight: 11,
    build: (random) => {
      const height = between(random, 0.35, 0.65);
      return [
        member('elite', height, { pattern: 'duel' }),
        member('interceptor', height - 0.3, { pattern: 'zigzag', delay: 0.5 }),
        member('interceptor', height + 0.3, { pattern: 'zigzag', phase: Math.PI, delay: 0.5 }),
      ];
    },
  },
  /** Two bombers that push the player into flying bombs. */
  fortress: {
    from: 13, weight: 10,
    build: () => [
      member('bomber', 0.14),
      member('bomber', 0.86, { delay: 0.6 }),
      member('kamikaze', 0.5, { pattern: 'hunt', delay: 1.6 }),
      member('kamikaze', 0.5, { pattern: 'hunt', delay: 2.4 }),
    ],
  },
};

export const threatOf = (members: readonly Member[]): number =>
  members.reduce((sum, { kind }) => sum + ENEMIES[kind].threat, 0);

/** Chooses a formation that this wave allows and can pay for. */
export function nextFormation(
  wave: number,
  budget: number,
  first: boolean,
  random: () => number,
): Member[] | null {
  const size = Math.floor(budget);
  if (first) {
    const fresh = Object.values(FORMATIONS).find(({ from }) => from === wave && wave > 1);
    const members = fresh?.build(random, size);
    if (members && threatOf(members) <= budget) return members;
  }
  // Later waves use the simple formations less often.
  const weight = ({ from, weight }: Formation): number => weight * (from === 1 ? Math.max(0.3, 1 - wave * 0.05) : 1);
  const options = Object.values(FORMATIONS)
    .filter(({ from }) => from <= wave)
    .map((formation) => ({ weight: weight(formation), members: formation.build(random, size) }))
    .filter(({ members }) => threatOf(members) <= budget);
  let rest = random() * options.reduce((sum, option) => sum + option.weight, 0);
  return options.find((option) => (rest -= option.weight) < 0)?.members ?? null;
}

function list(count: number, build: (i: number) => Member): Member[] {
  return Array.from({ length: count }, (_, i) => build(i));
}
