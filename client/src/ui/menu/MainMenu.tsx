import { AnimatePresence } from 'motion/react';
import * as m from 'motion/react-m';
import { useEffect, useEffectEvent, useState } from 'react';
import type { BackdropControls } from '../../game/backdrop/BackdropControls';
import type { MenuItemId, PanelId } from '../../navigation/routes';
import { goTo, links } from '../../navigation/routes';
import { usePreferences } from '../../settings/PreferencesContext';
import { MenuList } from './MenuList';
import { SettingsPanel } from './SettingsPanel';
import { UpcomingPanel } from './UpcomingPanel';
import './MainMenu.css';

interface MainMenuProps {
  controls: BackdropControls;
  panel: PanelId | null;
}

export function MainMenu({ controls, panel }: MainMenuProps) {
  const { sounds } = usePreferences();
  const [active, setActive] = useState<MenuItemId>(
    panel && panel !== 'profile' ? panel : 'campaign',
  );
  const shown = panel && panel !== 'profile' ? panel : active;

  useEffect(() => controls.setView(shown), [controls, shown]);

  const goBack = useEffectEvent(() => {
    sounds.back();
    goTo(panel ? links.menu : links.landing);
  });
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent): void => {
      // In full screen, Escape already means "leave full screen".
      if (event.key === 'Escape' && !document.fullscreenElement) goBack();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  return (
    <m.main
      className="menu"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1, transition: { duration: 0.6 } }}
      exit={{ opacity: 0, transition: { duration: 0.3 } }}
    >
      <h1 className="visually-hidden">Main menu</h1>
      <div className="menu__stage">
        <AnimatePresence mode="wait">
          {panel === null && <MenuList key="list" active={active} onActivate={setActive} />}
          {panel === 'settings' && <SettingsPanel key="settings" />}
          {panel !== null && panel !== 'settings' && <UpcomingPanel key={panel} id={panel} />}
        </AnimatePresence>
      </div>
      <footer className="menu__footer">
        <span>Version {__APP_VERSION__}</span>
        <span className="menu__keys">
          {panel === null && (
            <>
              <kbd>↑</kbd> <kbd>↓</kbd> Choose <kbd>Enter</kbd> Open
            </>
          )}{' '}
          <kbd>Esc</kbd> Back
        </span>
      </footer>
    </m.main>
  );
}
