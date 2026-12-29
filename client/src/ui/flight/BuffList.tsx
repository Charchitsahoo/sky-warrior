import type { Ref } from 'react';
import { useImperativeHandle, useRef } from 'react';
import type { BuffKind } from '../../game/config/powerups';
import { BUFF_KINDS } from '../../game/config/powerups';
import { PowerUpIcon } from '../icons/battleIcons';
import type { InstrumentHandle } from './instrument';
import { InstrumentWriter } from './instrument';
import { colorOf } from './powerUpColor';
import './powerUps.css';

const NAMES: Readonly<Record<BuffKind, string>> = {
  shield: 'Shield',
  rapid: 'Rapid fire',
  double: 'Double damage',
};

/** The effects that are active now, each with a bar that runs out. */
export function BuffList({ ref }: { ref: Ref<InstrumentHandle> }) {
  const list = useRef<HTMLUListElement>(null);
  const writer = useRef(new InstrumentWriter());

  useImperativeHandle(ref, () => ({
    show({ buffs }) {
      BUFF_KINDS.forEach((kind, i) => {
        const item = list.current?.children[i] as HTMLElement | undefined;
        if (!item) return;
        const { left, share } = buffs[kind];
        const { current: write } = writer;
        write.data(item, 'state', left === 0 ? 'off' : left < 2 ? 'ending' : 'on');
        write.style(item, '--level', share.toFixed(2));
        write.text(item.querySelector('[data-value]'), `${Math.ceil(left)} s`);
      });
    },
  }));

  return (
    <ul ref={list} className="buffs" aria-label="Active power-ups">
      {BUFF_KINDS.map((kind) => (
        <li key={kind} data-state="off" style={colorOf(kind)}>
          <PowerUpIcon kind={kind} />
          <span className="buffs__name">{NAMES[kind]}</span>
          <span data-value>0 s</span>
          <i className="buffs__bar" aria-hidden="true" />
        </li>
      ))}
    </ul>
  );
}
