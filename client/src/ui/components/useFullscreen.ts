import { useSyncExternalStore } from 'react';
import { isTouchOnly } from '../isTouchOnly';

function subscribe(onChange: () => void): () => void {
  document.addEventListener('fullscreenchange', onChange);
  return () => document.removeEventListener('fullscreenchange', onChange);
}

/** Phones turn sideways in full screen. Only some browsers can do that, and only there. */
async function turnSideways(): Promise<void> {
  if (!isTouchOnly()) return;
  const orientation = window.screen.orientation as ScreenOrientation & {
    lock?: (orientation: 'landscape') => Promise<void>;
  };
  await orientation.lock?.('landscape');
}

export function useFullscreen() {
  const active = useSyncExternalStore(subscribe, () => document.fullscreenElement !== null);

  const toggle = async (): Promise<void> => {
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else {
        await document.documentElement.requestFullscreen({ navigationUI: 'hide' });
        await turnSideways();
      }
    } catch {
      // The browser or an embedding page refused. The button state stays correct.
    }
  };

  return { supported: document.fullscreenEnabled === true, active, toggle };
}
