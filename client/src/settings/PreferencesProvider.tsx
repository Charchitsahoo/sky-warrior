import { useCallback, useEffect, useMemo, useState, useSyncExternalStore } from 'react';
import type { ReactNode } from 'react';
import { SoundEngine } from '../audio/SoundEngine';
import { PreferencesContext } from './PreferencesContext';
import type { Settings } from './settings';
import { DEFAULT_SETTINGS } from './settings';

const REDUCED_MOTION = '(prefers-reduced-motion: reduce)';

function subscribeToMotion(onChange: () => void): () => void {
  const query = window.matchMedia(REDUCED_MOTION);
  query.addEventListener('change', onChange);
  return () => query.removeEventListener('change', onChange);
}

/** Holds the settings in memory, together with the sound engine for the whole interface. */
export function PreferencesProvider({ children }: { children: ReactNode }) {
  const [settings, setSettings] = useState<Settings>(DEFAULT_SETTINGS);
  const [sounds] = useState(() => new SoundEngine());
  const systemReducesMotion = useSyncExternalStore(
    subscribeToMotion,
    () => window.matchMedia(REDUCED_MOTION).matches,
  );
  const reducedMotion =
    settings.motion === 'reduced' || (settings.motion === 'system' && systemReducesMotion);

  const update = useCallback((change: Partial<Settings>) => {
    setSettings((current) => ({ ...current, ...change }));
  }, []);

  useEffect(() => sounds.attach(), [sounds]);
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent): void => {
      if (event.code !== 'KeyM' || event.repeat || event.ctrlKey || event.metaKey || event.altKey) return;
      setSettings((current) => ({ ...current, sound: !current.sound }));
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);
  const { sound, volume, music, effects } = settings;
  useEffect(
    () => sounds.configure({ sound, volume, music, effects }),
    [sounds, sound, volume, music, effects],
  );
  useEffect(() => {
    // Lets the style sheets follow the in-game setting as well.
    document.documentElement.dataset.motion = reducedMotion ? 'reduced' : 'full';
  }, [reducedMotion]);

  const value = useMemo(
    () => ({ settings, update, reducedMotion, sounds }),
    [settings, update, reducedMotion, sounds],
  );
  return <PreferencesContext value={value}>{children}</PreferencesContext>;
}
