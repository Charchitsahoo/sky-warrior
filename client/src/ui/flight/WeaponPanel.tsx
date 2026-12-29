import type { Ref } from 'react';
import { useImperativeHandle, useRef } from 'react';
import { MISSILE } from '../../game/config/combat';
import type { Telemetry } from '../../game/FlightLink';
import './WeaponPanel.css';

const GUN_TEXT = { ready: 'Ready', firing: 'Firing', overheated: 'Overheated' } as const;

export interface WeaponPanelHandle {
  show(now: Telemetry): void;
}

/**
 * Gun and missiles. Like the other instruments it is written to directly, and only
 * where something has changed.
 */
export function WeaponPanel({ ref }: { ref: Ref<WeaponPanelHandle> }) {
  const panel = useRef<HTMLDivElement>(null);
  const gunText = useRef<HTMLSpanElement>(null);
  const heat = useRef<HTMLDivElement>(null);
  const count = useRef<HTMLSpanElement>(null);
  const missileText = useRef<HTMLSpanElement>(null);
  const rack = useRef<HTMLDivElement>(null);
  const warning = useRef<HTMLParagraphElement>(null);
  const last = useRef({ gun: '', heat: '', missiles: '', refused: '' });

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
      const level = now.heat.toFixed(2);
      if (before.heat !== level) {
        before.heat = level;
        heat.current?.style.setProperty('--level', level);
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

      const refused = String(now.missileRefused);
      if (before.refused !== refused) {
        before.refused = refused;
        element.dataset.refused = refused;
        if (warning.current) {
          warning.current.textContent = now.missileRefused ? 'No missiles left' : '';
        }
      }
    },
  }));

  return (
    <div ref={panel} className="weapons" data-gun="ready" data-missiles="ready">
      <p ref={warning} className="weapons__warning" role="status" />
      <div className="weapons__item weapons__gun">
        <p>
          <i className="weapons__light" aria-hidden="true" />
          Gun <kbd>Space</kbd>
        </p>
        <div ref={heat} className="weapons__heat" aria-hidden="true" />
        <span ref={gunText} className="weapons__state">
          Ready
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
