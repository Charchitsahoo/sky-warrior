import { useState } from 'react';
import type { GameStatus } from '../../game/mountGame';
import { PhaserGame } from '../../game/PhaserGame';
import { ErrorScreen } from './ErrorScreen';
import { LoadingScreen } from './LoadingScreen';
import './screens.css';

/** The game canvas with the loading and error screens on top of it. */
export function GameScreen() {
  const [status, setStatus] = useState<GameStatus>({ phase: 'loading', progress: null });

  return (
    <main className="game-screen">
      <PhaserGame onStatusChange={setStatus} />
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
