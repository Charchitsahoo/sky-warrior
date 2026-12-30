import * as m from 'motion/react-m';
import { useEffect, useRef } from 'react';
import type { ReactNode } from 'react';
import { links } from '../../navigation/routes';
import { usePreferences } from '../../settings/PreferencesContext';
import { BackIcon } from '../icons/icons';

interface MenuPanelProps {
  title: string;
  /** Uses more of a wide window. */
  wide?: boolean;
  children: ReactNode;
}

/** Takes the place of the menu list while one entry is open. */
export function MenuPanel({ title, wide = false, children }: MenuPanelProps) {
  const { sounds } = usePreferences();
  const titleRef = useRef<HTMLHeadingElement>(null);

  // Tells screen readers what opened and keeps the keyboard inside the panel.
  useEffect(() => titleRef.current?.focus({ preventScroll: true }), []);

  return (
    <m.section
      className={wide ? 'panel panel--wide' : 'panel'}
      aria-labelledby="panel-title"
      initial={{ opacity: 0, x: 60 }}
      animate={{ opacity: 1, x: 0, transition: { duration: 0.55, ease: [0.16, 1, 0.3, 1] } }}
      exit={{ opacity: 0, x: 40, transition: { duration: 0.18, ease: 'easeIn' } }}
    >
      <h2 ref={titleRef} id="panel-title" tabIndex={-1}>
        {title}
      </h2>
      {children}
      <a
        className="panel__back"
        href={links.menu}
        onPointerEnter={() => sounds.hover()}
        onClick={() => sounds.back()}
      >
        <BackIcon />
        Back to menu
      </a>
    </m.section>
  );
}
