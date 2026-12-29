import type { Ref } from 'react';
import { useImperativeHandle, useRef } from 'react';
import { MISSILE } from '../../game/config/combat';
import type { WeaponLevel } from '../../game/config/powerups';
import { ABILITIES, TOP_LEVEL, WEAPONS } from '../../game/config/powerups';
import type { Refusal } from '../../game/systems/Combat';
import type { InstrumentHandle } from './instrument';
import './WeaponPanel.css';

const GUN_TEXT = { ready: 'Ready', firing: 'Firing', overheated: 'Overheated' } as const;

const levels = Array.from({ length: TOP_LEVEL }, (_, i) => (i + 1) as WeaponLevel);

function textFor(refusal: Refusal | null): string {
  if (!refusal) return '';
  if (refusal.what === 'missile') return 'No missiles left';
  const { name } = ABILITIES[refusal.what];
  switch (refusal.why) {
    case 'empty':
      return `${name}: none left`;
    case 'recharging':
      return `${name} is recharging`;
    case 'no-target':
      return `${name}: no target in sight`;
    case 'active':
      return 'The shield is already up';
  }
}

/**
 * Gun and missiles. Like the other instruments it is written to directly, and only
 * where something has changed.
 */
export function WeaponPanel({ ref }: { ref: Ref<InstrumentHandle> }) {
  const panel = useRef<HTMLDivElement>(null);
  const name = useRef<HTMLSpanElement>(null);
  const level = useRef<HTMLSpanElement>(null);
  const gunText = useRef<HTMLSpanElement>(null);
  const heat = useRef<HTMLDivElement>(null);
  const count = useRef<HTMLSpanElement>(null);
  const missileText = useRef<HTMLSpanElement>(null);
  const rack = useRef<HTMLDivElement>(null);
  const warning = useRef<HTMLParagraphElement>(null);
  const last = useRef({ level: 0, gun: '', heat: '', missiles: '', refusal: '' });

  useImperativeHandle(ref, () => ({
    show(now) {
      const element = panel.current;
      if (!element) return;
      const before = last.current;

      if (before.gun !== now.gun) {
        before.gun = now.gun;
        element.dataset.gun = now.gun;
        if (gunText.current) gunText.current.textContent = GUN_TEXT[now.gun];
      }
      if (before.level !== now.level) {
        before.level = now.level;
        element.dataset.level = String(now.level);
        if (name.current) name.current.textContent = WEAPONS[now.level].name;
        if (level.current) level.current.textContent = String(now.level);
      }
      const temperature = now.heat.toFixed(2);
      if (before.heat !== temperature) {
        before.heat = temperature;
        heat.current?.style.setProperty('--level', temperature);
      }

      const state = now.missiles === 0 ? 'empty' : now.missileReady < 1 ? 'loading' : 'ready';
      const missiles = `${state} ${now.missiles}`;
      if (before.missiles !== missiles) {
        before.missiles = missiles;
        element.dataset.missiles = state;
        if (count.current) count.current.textContent = String(now.missiles);
        if (missileText.current) {
          missileText.current.textContent =
            state === 'empty' ? 'None left' : state === 'loading' ? 'Reloading' : 'Ready';
        }
        [...(rack.current?.children ?? [])].forEach((missile, i) => {
          missile.classList.toggle('is-used', i >= now.missiles);
        });
      }

      const refusal = textFor(now.refusal);
      if (before.refusal !== refusal) {
        before.refusal = refusal;
        element.dataset.refused = String(refusal !== '');
        if (warning.current) warning.current.textContent = refusal;
      }
    },
  }));

  return (
    <div ref={panel} className="weapons" data-level="1" data-gun="ready" data-missiles="ready">
      <p ref={warning} className="weapons__warning" role="status" />
      <div className="weapons__item weapons__gun">
        <p>
          <i className="weapons__light" aria-hidden="true" />
          <span ref={name}>{WEAPONS[1].name}</span> <kbd>Space</kbd>
        </p>
        <div ref={heat} className="weapons__heat" aria-hidden="true" />
        <span ref={gunText} className="weapons__state">
          Ready
        </span>
        <span className="weapons__level">
          Level{' '}
          <span ref={level} className="weapons__count">
            1
          </span>
          {levels.map((step) => (
            <i key={step} aria-hidden="true" />
          ))}
        </span>
      </div>
      <div className="weapons__item weapons__missiles">
        <p>
          Missiles <kbd>Shift</kbd>
        </p>
        <div ref={rack} className="weapons__rack" aria-hidden="true">
          {Array.from({ length: MISSILE.stock }, (_, i) => (
            <svg key={i} viewBox="0 0 10 24">
              <path d="M5 0c1.6 1.8 2.2 3.4 2.2 5.6V16l2.3 3.4V24L5 21.8.5 24v-4.6L2.8 16V5.6C2.8 3.4 3.4 1.8 5 0z" />
            </svg>
          ))}
        </div>
        <span className="weapons__state">
          <span ref={count} className="weapons__count">
            {MISSILE.stock}
          </span>{' '}
          <span ref={missileText}>Ready</span>
        </span>
      </div>
    </div>
  );
}
