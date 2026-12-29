import { goTo, links } from '../../navigation/routes';
import { usePreferences } from '../../settings/PreferencesContext';
import { FlightDialog } from './FlightDialog';

interface PauseMenuProps {
  onResume: () => void;
  onRestart: () => void;
}

export function PauseMenu({ onResume, onRestart }: PauseMenuProps) {
  const { settings, update, sounds } = usePreferences();
  return (
    <FlightDialog title="Paused">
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
    </FlightDialog>
  );
}
