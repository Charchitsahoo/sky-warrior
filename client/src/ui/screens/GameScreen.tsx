import { useState } from 'react';
import type { GameProfile } from '../../game/gameProfile';
import type { GameStatus } from '../../game/mountGame';
import { PhaserGame } from '../../game/PhaserGame';
import { links } from '../../navigation/routes';
import { ErrorScreen } from './ErrorScreen';
import { LoadingScreen } from './LoadingScreen';
import './screens.css';

const PROFILE: GameProfile = { kind: 'engine-test' };

/**
 * The fixed 16:9 game canvas with loading and error screens on top of it. Until
 * Phase 3 adds gameplay, it shows the engine test picture.
 */
export function GameScreen() {
  const [status, setStatus] = useState<GameStatus>({ phase: 'loading', progress: null });

  return (
    <main className="game-screen">
      <PhaserGame profile={PROFILE} onStatusChange={setStatus} />
      <a className="game-screen__exit" href={links.panel('settings')}>
        Back to settings
      </a>
      {status.phase === 'error' ? (
        <ErrorScreen error={status.error} />
      ) : (
        <LoadingScreen
          progress={status.phase === 'loading' ? status.progress : 1}
          done={status.phase === 'ready'}
        />
      )}
    </main>
  );
}
