import type { ReactNode } from 'react';
import { links } from '../../navigation/routes';
import { usePreferences } from '../../settings/PreferencesContext';
import type { GraphicsQuality, MotionPreference } from '../../settings/settings';
import { useFullscreen } from '../components/useFullscreen';
import { MenuPanel } from './MenuPanel';

const GRAPHICS: readonly { value: GraphicsQuality; label: string }[] = [
  { value: 'high', label: 'High' },
  { value: 'performance', label: 'Performance' },
];

const MOTION: readonly { value: MotionPreference; label: string }[] = [
  { value: 'system', label: 'Same as device' },
  { value: 'full', label: 'Full' },
  { value: 'reduced', label: 'Reduced' },
];

export function SettingsPanel() {
  const { settings, update, sounds } = usePreferences();
  const fullscreen = useFullscreen();

  return (
    <MenuPanel title="Settings">
      <div className="settings">
        <Row label="Sound" note="Wind, engines and menu sounds">
          <button
            type="button"
            role="switch"
            aria-checked={settings.sound}
            aria-label="Sound"
            className="switch"
            onClick={() => update({ sound: !settings.sound })}
          >
            {settings.sound ? 'On' : 'Off'}
          </button>
        </Row>
        <Row label="Volume" note={`${Math.round(settings.volume * 100)}%`}>
          <input
            type="range"
            min={0}
            max={100}
            step={5}
            aria-label="Volume"
            value={Math.round(settings.volume * 100)}
            style={{ '--fill': `${settings.volume * 100}%` }}
            disabled={!settings.sound}
            onChange={(event) => update({ volume: Number(event.target.value) / 100 })}
            onPointerUp={() => sounds.select()}
          />
        </Row>
        <Row label="Graphics" note="Performance draws fewer details">
          <Choice
            name="graphics"
            label="Graphics"
            options={GRAPHICS}
            value={settings.graphics}
            onChange={(graphics) => update({ graphics })}
          />
        </Row>
        <Row label="Motion" note="Reduced keeps the background still">
          <Choice
            name="motion"
            label="Motion"
            options={MOTION}
            value={settings.motion}
            onChange={(motion) => update({ motion })}
          />
        </Row>
        {fullscreen.supported && (
          <Row label="Full screen">
            <button
              type="button"
              role="switch"
              aria-checked={fullscreen.active}
              aria-label="Full screen"
              className="switch"
              onClick={() => void fullscreen.toggle()}
            >
              {fullscreen.active ? 'On' : 'Off'}
            </button>
          </Row>
        )}
        <Row label="Engine test" note="Checks frame rate and graphics support">
          <a className="settings__link" href={links.engineTest} onClick={() => sounds.select()}>
            Open test
          </a>
        </Row>
      </div>
      <p className="settings__lifetime">Changes last until you reload the page.</p>
    </MenuPanel>
  );
}

function Row({ label, note, children }: { label: string; note?: string; children: ReactNode }) {
  return (
    <div className="settings__row">
      <div>
        <span className="settings__label">{label}</span>
        {note && <span className="settings__note">{note}</span>}
      </div>
      {children}
    </div>
  );
}

interface ChoiceProps<T extends string> {
  name: string;
  label: string;
  options: readonly { value: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
}

function Choice<T extends string>({ name, label, options, value, onChange }: ChoiceProps<T>) {
  const { sounds } = usePreferences();
  return (
    <div className="choice" role="radiogroup" aria-label={label}>
      {options.map((option) => (
        <label key={option.value}>
          <input
            type="radio"
            name={name}
            value={option.value}
            checked={option.value === value}
            onChange={() => {
              sounds.select();
              onChange(option.value);
            }}
          />
          <span>{option.label}</span>
        </label>
      ))}
    </div>
  );
}
