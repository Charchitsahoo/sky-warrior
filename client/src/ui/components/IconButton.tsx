import type { ReactNode } from 'react';
import { usePreferences } from '../../settings/PreferencesContext';

interface IconButtonProps {
  label: string;
  /** For on/off controls. Leave it out for buttons that perform an action. */
  pressed?: boolean;
  onClick: () => void;
  /**
   * Reacts when a finger comes down. Browsers do not report a click while another finger
   * is on the screen, for example on the stick.
   */
  immediate?: boolean;
  children: ReactNode;
}

export function IconButton({ label, pressed, onClick, immediate = false, children }: IconButtonProps) {
  const { sounds } = usePreferences();
  return (
    <button
      type="button"
      className="icon-button"
      aria-label={label}
      aria-pressed={pressed}
      title={label}
      onPointerEnter={() => sounds.hover()}
      onPointerDown={(event) => {
        // 0 is a finger or the left mouse button.
        if (immediate && event.button === 0) onClick();
      }}
      onClick={(event) => {
        // `detail` is 0 for clicks from the keyboard and from screen readers.
        if (!immediate || event.detail === 0) onClick();
      }}
    >
      {children}
    </button>
  );
}
