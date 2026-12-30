import { createContext, use } from 'react';
import type { SoundEngine } from '../audio/SoundEngine';
import type { Settings } from './settings';

export interface Preferences {
  settings: Settings;
  update: (change: Partial<Settings>) => void;
  /** The result of the motion setting and the operating system's own setting. */
  reducedMotion: boolean;
  sounds: Pick<
    SoundEngine,
    'hover' | 'select' | 'back' | 'boost' | 'play' | 'loop' | 'music' | 'jingle' | 'setPaused' | 'stopLoops'
  >;
}

export const PreferencesContext = createContext<Preferences | null>(null);

export function usePreferences(): Preferences {
  const preferences = use(PreferencesContext);
  if (!preferences) throw new Error('usePreferences needs a PreferencesProvider above it');
  return preferences;
}
