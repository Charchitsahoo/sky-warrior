import { useEffect, useEffectEvent, useRef, useState, useSyncExternalStore } from 'react';
import { FlightLink } from '../../game/FlightLink';
import type { GameProfile } from '../../game/gameProfile';
import type { GameStatus } from '../../game/mountGame';
import { PhaserGame } from '../../game/PhaserGame';
import { usePreferences } from '../../settings/PreferencesContext';
import { Hud } from '../flight/Hud';
import { PauseMenu } from '../flight/PauseMenu';
import { ResultMenu } from '../flight/ResultMenu';
import { useTouchMode } from '../flight/useTouchMode';
import { ErrorScreen } from './ErrorScreen';
import { LoadingScreen } from './LoadingScreen';
import './screens.css';

/** The game canvas with its instruments, pause menu and result on top. */
export function PlayScreen() {
  const { settings, reducedMotion, sounds } = usePreferences();
  const [link] = useState(() => new FlightLink(sounds));
  const [profile] = useState<GameProfile>(() => ({ kind: 'flight', link }));
  const [status, setStatus] = useState<GameStatus>({ phase: 'loading', progress: null });
  const screenRef = useRef<HTMLElement>(null);
  const paused = useSyncExternalStore(link.onStateChange, () => link.paused);
  const result = useSyncExternalStore(link.onStateChange, () => link.result);
  const ready = status.phase === 'ready';
  const touch = useTouchMode();

  useEffect(() => {
    link.setPreferences(settings.graphics, reducedMotion);
  }, [link, settings.graphics, reducedMotion]);

  useEffect(() => {
    sounds.setPaused(paused);
    return () => sounds.setPaused(false);
  }, [sounds, paused]);

  const setPaused = (next: boolean): void => {
    if (next) sounds.back();
    else sounds.select();
    link.setPaused(next);
  };

  const onKeyDown = useEffectEvent((event: KeyboardEvent) => {
    if (event.code !== 'Escape' && event.code !== 'KeyP') return;
    if (event.repeat || event.ctrlKey || event.metaKey || event.altKey) return;
    event.preventDefault();
    if (!result) setPaused(!paused);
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
    // The menus take the focus while they are open. Afterwards it returns here.
    if (ready && !paused && !result) screenRef.current?.focus({ preventScroll: true });
  }, [ready, paused, result]);

  const restart = (): void => {
    sounds.select();
    link.restart();
  };

  return (
    <main
      ref={screenRef}
      className={`play-screen${paused || result ? ' has-dialog' : ''}`}
      tabIndex={-1}
      aria-label="Quick battle"
    >
      <PhaserGame profile={profile} onStatusChange={setStatus} />
      {status.phase === 'error' ? (
        <ErrorScreen error={status.error} />
      ) : (
        <>
          {ready && (
            <Hud
              link={link}
              inert={paused || result !== null}
              touch={touch}
              onPause={() => setPaused(true)}
            />
          )}
          {ready && paused && <PauseMenu onResume={() => setPaused(false)} onRestart={restart} />}
          {ready && result && <ResultMenu result={result} onRestart={restart} />}
          <LoadingScreen
            progress={status.phase === 'loading' ? status.progress : 1}
            done={ready}
          />
        </>
      )}
    </main>
  );
}
