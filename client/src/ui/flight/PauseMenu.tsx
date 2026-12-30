import { goTo, links } from '../../navigation/routes';
import { usePreferences } from '../../settings/PreferencesContext';
import { useFullscreen } from '../components/useFullscreen';
import type { VolumeKind } from '../components/VolumeSlider';
import { VOLUME_NAMES, VolumeSlider } from '../components/VolumeSlider';
import { FlightDialog } from './FlightDialog';

interface PauseMenuProps {
  onResume: () => void;
  onRestart: () => void;
}

const VOLUMES: readonly VolumeKind[] = ['volume', 'music', 'effects'];

export function PauseMenu({ onResume, onRestart }: PauseMenuProps) {
  const { settings, update, sounds } = usePreferences();
  const fullscreen = useFullscreen();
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
        className="flight-dialog__setting"
        onClick={() => update({ sound: !settings.sound })}
      >
        Sound <span aria-hidden="true">{settings.sound ? 'On' : 'Off'}</span>
      </button>
      {VOLUMES.map((kind) => (
        <label key={kind} className="flight-dialog__setting">
          <span>{VOLUME_NAMES[kind]}</span>
          <VolumeSlider kind={kind} />
        </label>
      ))}
      {fullscreen.supported && (
        <button
          type="button"
          role="switch"
          aria-checked={fullscreen.active}
          className="flight-dialog__setting"
          onClick={() => void fullscreen.toggle()}
        >
          Full screen <span aria-hidden="true">{fullscreen.active ? 'On' : 'Off'}</span>
        </button>
      )}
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
