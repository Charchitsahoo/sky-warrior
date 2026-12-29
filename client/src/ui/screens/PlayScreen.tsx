import { useEffect, useEffectEvent, useRef, useState, useSyncExternalStore } from 'react';
import { FlightLink } from '../../game/FlightLink';
import type { GameProfile } from '../../game/gameProfile';
import type { GameStatus } from '../../game/mountGame';
import { PhaserGame } from '../../game/PhaserGame';
import { usePreferences } from '../../settings/PreferencesContext';
import { Hud } from '../flight/Hud';
import { PauseMenu } from '../flight/PauseMenu';
import { ErrorScreen } from './ErrorScreen';
import { LoadingScreen } from './LoadingScreen';
import './screens.css';

/** Free flight: the game canvas with its instruments and pause menu on top. */
export function PlayScreen() {
  const { settings, reducedMotion, sounds } = usePreferences();
  const [link] = useState(() => new FlightLink());
  const [profile] = useState<GameProfile>(() => ({ kind: 'flight', link }));
  const [status, setStatus] = useState<GameStatus>({ phase: 'loading', progress: null });
  const screenRef = useRef<HTMLElement>(null);
  const paused = useSyncExternalStore(link.onStateChange, () => link.paused);
  const ready = status.phase === 'ready';

  useEffect(() => {
    link.setPreferences(settings.graphics, reducedMotion);
  }, [link, settings.graphics, reducedMotion]);

  const setPaused = (next: boolean): void => {
    if (next) sounds.back();
    else sounds.select();
    link.setPaused(next);
  };

  const onKeyDown = useEffectEvent((event: KeyboardEvent) => {
    if (event.code !== 'Escape' && event.code !== 'KeyP') return;
    if (event.repeat || event.ctrlKey || event.metaKey || event.altKey) return;
    event.preventDefault();
    setPaused(!paused);
  });

  useEffect(() => {
    if (!ready) return;
    const handleKey = (event: KeyboardEvent): void => onKeyDown(event);
    const pause = (): void => link.setPaused(true);
    // Escape in full screen only tells the browser to leave it, so that pauses too.
    const pauseWithoutFullscreen = (): void => {
      if (!document.fullscreenElement) pause();
    };
    window.addEventListener('keydown', handleKey);
    window.addEventListener('blur', pause);
    document.addEventListener('visibilitychange', pause);
    document.addEventListener('fullscreenchange', pauseWithoutFullscreen);
    return () => {
      window.removeEventListener('keydown', handleKey);
      window.removeEventListener('blur', pause);
      document.removeEventListener('visibilitychange', pause);
      document.removeEventListener('fullscreenchange', pauseWithoutFullscreen);
    };
  }, [link, ready]);

  useEffect(() => {
    // The pause menu takes the focus while it is open. Afterwards it returns here.
    if (ready && !paused) screenRef.current?.focus({ preventScroll: true });
  }, [ready, paused]);

  return (
    <main ref={screenRef} className="play-screen" tabIndex={-1} aria-label="Free flight">
      <PhaserGame profile={profile} onStatusChange={setStatus} />
      {status.phase === 'error' ? (
        <ErrorScreen error={status.error} />
      ) : (
        <>
          {ready && <Hud link={link} inert={paused} onPause={() => setPaused(true)} />}
          {ready && paused && (
            <PauseMenu
              onResume={() => setPaused(false)}
              onRestart={() => {
                sounds.select();
                link.restart();
              }}
            />
          )}
          <LoadingScreen
            progress={status.phase === 'loading' ? status.progress : 1}
            done={ready}
          />
        </>
      )}
    </main>
  );
}
