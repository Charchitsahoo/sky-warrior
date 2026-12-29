import type { KeyboardEvent } from 'react';
import { useEffect, useRef } from 'react';
import { goTo, links } from '../../navigation/routes';
import { usePreferences } from '../../settings/PreferencesContext';
import './PauseMenu.css';

const STEP: Partial<Record<string, number>> = { ArrowDown: 1, KeyS: 1, ArrowUp: -1, KeyW: -1 };

interface PauseMenuProps {
  onResume: () => void;
  onRestart: () => void;
}

export function PauseMenu({ onResume, onRestart }: PauseMenuProps) {
  const { settings, update, sounds } = usePreferences();
  const listRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    listRef.current?.querySelector('button')?.focus({ preventScroll: true });
  }, []);

  const moveFocus = (event: KeyboardEvent<HTMLElement>): void => {
    const step = STEP[event.code];
    if (step === undefined || event.ctrlKey || event.metaKey || event.altKey) return;
    event.preventDefault();
    const buttons = [...(listRef.current?.querySelectorAll('button') ?? [])];
    const index = buttons.findIndex((button) => button === document.activeElement);
    buttons[(index + step + buttons.length) % buttons.length]?.focus();
  };

  return (
    <div
      className="pause"
      onKeyDown={moveFocus}
      // A click beside the buttons must not take the keyboard away from them.
      onMouseDown={(event) => event.preventDefault()}
    >
      <div className="pause__dialog" role="dialog" aria-modal="true" aria-labelledby="pause-title">
        <h2 id="pause-title">Paused</h2>
        <div
          ref={listRef}
          className="pause__actions"
          onPointerOver={(event) => {
            // As in the main menu, the pointer and the keyboard share one highlight.
            if (event.target instanceof Element) event.target.closest('button')?.focus();
          }}
          onFocus={() => sounds.hover()}
        >
          <button type="button" onClick={onResume}>
            Resume
          </button>
          <button type="button" onClick={onRestart}>
            Restart
          </button>
          <button
            type="button"
            role="switch"
            aria-checked={settings.sound}
            onClick={() => update({ sound: !settings.sound })}
          >
            Sound <span aria-hidden="true">{settings.sound ? 'On' : 'Off'}</span>
          </button>
          <button
            type="button"
            onClick={() => {
              sounds.back();
              goTo(links.menu);
            }}
          >
            Main menu
          </button>
        </div>
      </div>
    </div>
  );
}
