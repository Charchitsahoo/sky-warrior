import { stagger } from 'motion/react';
import type { Variants } from 'motion/react';
import * as m from 'motion/react-m';
import { useEffect, useEffectEvent, useRef } from 'react';
import { sessionBest } from '../../game/FlightLink';
import type { MenuItemId } from '../../navigation/routes';
import { links } from '../../navigation/routes';
import { usePreferences } from '../../settings/PreferencesContext';
import { MenuIcon } from '../icons/icons';
import { MENU_ITEMS } from './menuItems';

const list: Variants = {
  hidden: {},
  shown: { transition: { delayChildren: stagger(0.07, { startDelay: 0.15 }) } },
  gone: { opacity: 0, x: -40, transition: { duration: 0.2, ease: 'easeIn' } },
};

const row: Variants = {
  hidden: { opacity: 0, x: -70 },
  shown: { opacity: 1, x: 0, transition: { duration: 0.65, ease: [0.16, 1, 0.3, 1] } },
};

const STEP: Partial<Record<string, number>> = { ArrowDown: 1, s: 1, ArrowUp: -1, w: -1 };

interface MenuListProps {
  active: MenuItemId;
  onActivate: (id: MenuItemId) => void;
}

/** The entries. Pointer, keyboard focus and arrow keys all move one highlight. */
export function MenuList({ active, onActivate }: MenuListProps) {
  const { sounds } = usePreferences();
  const itemRefs = useRef(new Map<MenuItemId, HTMLAnchorElement>());
  const best = sessionBest();
  const index = MENU_ITEMS.findIndex(({ id }) => id === active);

  const focusItem = (id: MenuItemId): void => {
    itemRefs.current.get(id)?.focus({ preventScroll: true });
  };

  /** Runs whenever an entry gets the focus, whether by pointer or by keyboard. */
  const activate = (id: MenuItemId): void => {
    if (id === active) return;
    sounds.hover();
    onActivate(id);
  };

  const move = useEffectEvent((step: number) => {
    const next = MENU_ITEMS[(index + step + MENU_ITEMS.length) % MENU_ITEMS.length];
    if (next) focusItem(next.id);
  });

  const focusActive = useEffectEvent(() => focusItem(active));

  useEffect(() => {
    focusActive();
    const onKeyDown = (event: KeyboardEvent): void => {
      const step = STEP[event.key];
      if (step === undefined || event.ctrlKey || event.metaKey || event.altKey) return;
      event.preventDefault();
      move(step);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  return (
    <m.nav
      className="menu-list"
      aria-label="Main menu"
      variants={list}
      initial="hidden"
      animate="shown"
      exit="gone"
    >
      <ul>
        <m.li
          className="menu-list__frame"
          aria-hidden="true"
          variants={row}
          style={{ '--index': index }}
        />
        {MENU_ITEMS.map(({ id, label }) => (
          <m.li key={id} variants={row}>
            <a
              ref={(element) => {
                if (element) itemRefs.current.set(id, element);
                return () => {
                  itemRefs.current.delete(id);
                };
              }}
              href={id === 'flight' ? links.play : links.panel(id)}
              className={id === active ? 'is-active' : undefined}
              onPointerEnter={() => focusItem(id)}
              onFocus={() => activate(id)}
              onClick={() => {
                sounds.select();
                if (id === 'flight') sounds.boost();
              }}
            >
              <MenuIcon id={id} />
              <span className="menu-list__label">{label}</span>
              {id === 'flight' && best > 0 && (
                <span className="menu-list__best">
                  Best <strong>{best.toLocaleString('en-US')}</strong>
                </span>
              )}
            </a>
          </m.li>
        ))}
      </ul>
      <m.p variants={row} className="menu-list__hint">
        {MENU_ITEMS[index]?.hint}
      </m.p>
    </m.nav>
  );
}
