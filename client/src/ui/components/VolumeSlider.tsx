import { usePreferences } from '../../settings/PreferencesContext';
import type { Settings } from '../../settings/settings';
import './VolumeSlider.css';

export type VolumeKind = 'volume' | 'music' | 'effects';

export const VOLUME_NAMES: Readonly<Record<VolumeKind, string>> = {
  volume: 'Master volume',
  music: 'Music',
  effects: 'Effects',
};

export const percent = (settings: Settings, kind: VolumeKind): string => `${Math.round(settings[kind] * 100)}%`;

/** One of the three volumes. Letting go plays an example, so the change can be heard. */
export function VolumeSlider({ kind }: { kind: VolumeKind }) {
  const { settings, update, sounds } = usePreferences();
  const example = (): void => {
    // The music plays all the time, so it needs no example.
    if (kind !== 'music') sounds.play('powerUp');
  };
  return (
    <input
      type="range"
      className="volume-slider"
      min={0}
      max={100}
      step={5}
      aria-label={VOLUME_NAMES[kind]}
      aria-valuetext={percent(settings, kind)}
      value={Math.round(settings[kind] * 100)}
      style={{ '--fill': percent(settings, kind) }}
      disabled={!settings.sound}
      onChange={(event) => update({ [kind]: Number(event.target.value) / 100 })}
      onPointerUp={example}
      onKeyUp={(event) => {
        if (event.code.startsWith('Arrow')) example();
      }}
    />
  );
}
