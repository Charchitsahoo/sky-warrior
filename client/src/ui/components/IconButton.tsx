import type { ReactNode } from 'react';
import { usePreferences } from '../../settings/PreferencesContext';

interface IconButtonProps {
  label: string;
  /** For on/off controls. Leave it out for buttons that perform an action. */
  pressed?: boolean;
  onClick: () => void;
  children: ReactNode;
}

export function IconButton({ label, pressed, onClick, children }: IconButtonProps) {
  const { sounds } = usePreferences();
  return (
    <button
      type="button"
      className="icon-button"
      aria-label={label}
      aria-pressed={pressed}
      title={label}
      onPointerEnter={() => sounds.hover()}
      onClick={onClick}
    >
      {children}
    </button>
  );
}
