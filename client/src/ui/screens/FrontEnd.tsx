import { AnimatePresence, domAnimation, LazyMotion, MotionConfig } from 'motion/react';
import { useEffect, useState } from 'react';
import { BackdropControls } from '../../game/backdrop/BackdropControls';
import type { GameProfile } from '../../game/gameProfile';
import type { GameStatus } from '../../game/mountGame';
import { PhaserGame } from '../../game/PhaserGame';
import { prefetchFlight } from '../../game/prefetchFlight';
import type { FrontEndRoute } from '../../navigation/routes';
import { usePreferences } from '../../settings/PreferencesContext';
import { TopBar } from '../components/TopBar';
import { LandingPage } from '../landing/LandingPage';
import { MainMenu } from '../menu/MainMenu';
import { ErrorScreen } from './ErrorScreen';
import { LoadingScreen } from './LoadingScreen';
import './screens.css';

interface FrontEndProps {
  route: FrontEndRoute;
}

/** Landing page and main menu, sharing one live background. */
export function FrontEnd({ route }: FrontEndProps) {
  const { settings, reducedMotion, sounds } = usePreferences();
  const [controls] = useState(() => new BackdropControls());
  const [profile] = useState<GameProfile>(() => ({ kind: 'backdrop', controls }));
  const [status, setStatus] = useState<GameStatus>({ phase: 'loading', progress: null });
  const view = route.screen === 'landing' ? 'landing' : null;

  useEffect(() => {
    controls.setPreferences(settings.graphics, reducedMotion);
  }, [controls, settings.graphics, reducedMotion]);

  useEffect(() => sounds.music('menu'), [sounds]);

  const ready = status.phase === 'ready';
  useEffect(() => (ready ? prefetchFlight() : undefined), [ready]);

  useEffect(() => {
    // The menu picks its own view. Setting a first one here lets the aircraft leave
    // at once, while the landing page is still fading out.
    controls.setView(view ?? 'flight');
  }, [controls, view]);

  useEffect(() => {
    const onPointerMove = (event: PointerEvent): void => {
      controls.setPointer(
        (event.clientX / window.innerWidth) * 2 - 1,
        (event.clientY / window.innerHeight) * 2 - 1,
      );
    };
    window.addEventListener('pointermove', onPointerMove, { passive: true });
    return () => window.removeEventListener('pointermove', onPointerMove);
  }, [controls]);

  return (
    <LazyMotion features={domAnimation} strict>
      <MotionConfig reducedMotion={reducedMotion ? 'always' : 'never'}>
        <div className="front-end">
          <div className="front-end__backdrop" aria-hidden="true">
            <PhaserGame profile={profile} onStatusChange={setStatus} />
          </div>
          {status.phase === 'error' ? (
            <ErrorScreen error={status.error} />
          ) : (
            <>
              {ready && (
                <>
                  <AnimatePresence mode="wait">
                    {route.screen === 'landing' ? (
                      <LandingPage key="landing" controls={controls} section={route.section} />
                    ) : (
                      <MainMenu key="menu" controls={controls} panel={route.panel} />
                    )}
                  </AnimatePresence>
                  <TopBar screen={route.screen} />
                </>
              )}
              <LoadingScreen
                progress={status.phase === 'loading' ? status.progress : 1}
                done={ready}
              />
            </>
          )}
        </div>
      </MotionConfig>
    </LazyMotion>
  );
}
