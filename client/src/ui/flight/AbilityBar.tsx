import type { Ref } from 'react';
import { useImperativeHandle, useRef } from 'react';
import type { AbilityKind } from '../../game/config/powerups';
import { ABILITIES, ABILITY_KINDS } from '../../game/config/powerups';
import type { Telemetry } from '../../game/FlightLink';
import { AbilityIcon } from '../icons/battleIcons';
import type { InstrumentHandle } from './instrument';
import { InstrumentWriter } from './instrument';
import './AbilityBar.css';

const LABELS: Readonly<Record<AbilityKind, { key: string; short: string }>> = {
  strike: { key: 'Q', short: 'Strike' },
  emp: { key: 'R', short: 'EMP' },
  shield: { key: 'F', short: 'Shield' },
};

interface AbilityBarProps {
  ref: Ref<InstrumentHandle>;
  onUse: (ability: AbilityKind) => void;
}

/**
 * One button per special ability: a ring that fills up while it recharges, the seconds
 * that are left, and how many uses remain.
 */
export function AbilityBar({ ref, onUse }: AbilityBarProps) {
  const bar = useRef<HTMLDivElement>(null);
  const writer = useRef(new InstrumentWriter());

  useImperativeHandle(ref, () => ({
    show(now) {
      const buttons = bar.current?.children;
      if (!buttons) return;
      ABILITY_KINDS.forEach((kind, i) => {
        const button = buttons[i] as HTMLButtonElement;
        const { left, readiness, waiting } = now.abilities[kind];
        const state = stateOf(kind, now);
        const { current: write } = writer;
        const [count, seconds] = button.querySelectorAll<HTMLElement>('[data-value]');
        write.data(button, 'state', state);
        write.style(button, '--ready', left === 0 ? '0' : readiness.toFixed(2));
        write.text(count, String(left));
        write.text(seconds, state === 'waiting' ? String(Math.ceil(waiting)) : '');
        write.attribute(button, 'aria-label', describe(kind, left, state));
      });
    },
  }));

  return (
    <div ref={bar} className="abilities" role="group" aria-label="Special abilities">
      {ABILITY_KINDS.map((kind) => {
        const { key, short } = LABELS[kind];
        return (
          <button
            key={kind}
            type="button"
            className="ability"
            data-state="ready"
            title={ABILITIES[kind].name}
            aria-label={describe(kind, ABILITIES[kind].stock, 'ready')}
            aria-keyshortcuts={key}
            // The keys Q, R and F do the same. A focused button would catch the space bar.
            tabIndex={-1}
            onMouseDown={(event) => event.preventDefault()}
            // Not on click: browsers do not report one while another finger is on the stick.
            onPointerDown={(event) => {
              if (event.button === 0) onUse(kind);
            }}
            // `detail` is 0 for clicks from the keyboard and from screen readers.
            onClick={(event) => {
              if (event.detail === 0) onUse(kind);
            }}
          >
            <span className="ability__dial" aria-hidden="true">
              <AbilityIcon kind={kind} />
              <span className="ability__count" data-value>
                {ABILITIES[kind].stock}
              </span>
              <span className="ability__seconds" data-value />
            </span>
            <span className="ability__name" aria-hidden="true">
              <kbd>{key}</kbd> {short}
            </span>
          </button>
        );
      })}
    </div>
  );
}

type State = 'ready' | 'waiting' | 'empty' | 'active';

function stateOf(kind: AbilityKind, { abilities, buffs }: Telemetry): State {
  if (kind === 'shield' && buffs.shield.left > 0) return 'active';
  if (abilities[kind].left === 0) return 'empty';
  return abilities[kind].waiting > 0 ? 'waiting' : 'ready';
}

const STATE_TEXT = { ready: 'ready', waiting: 'recharging', empty: 'used up', active: 'active' } as const;

const describe = (kind: AbilityKind, left: number, state: State): string =>
  `${ABILITIES[kind].name}, ${left} left, ${STATE_TEXT[state]}`;
