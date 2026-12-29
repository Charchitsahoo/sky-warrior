import type { createGame as CreateGame } from './createGame';
import type { GameError } from './events/gameError';
import { toGameError } from './events/gameError';
import { GameEventBus } from './events/GameEventBus';
import type { GameProfile } from './gameProfile';

export type GameStatus =
  /** `progress` is null while the engine itself is downloading. */
  | { phase: 'loading'; progress: number | null }
  | { phase: 'ready' }
  | { phase: 'error'; error: GameError };

/**
 * Downloads the engine, starts the game inside `container` and reports its status.
 *
 * Returns a cleanup function. It is safe to call at any moment, including before
 * the download has finished. React's StrictMode does exactly that in development.
 */
export function mountGame(
  container: HTMLElement,
  onStatus: (status: GameStatus) => void,
  profile: GameProfile,
): () => void {
  const bus = new GameEventBus();
  let game: { destroy(removeCanvas: boolean): void } | null = null;
  let finished = false;

  const fail = (error: GameError): void => {
    if (finished) return;
    finished = true; // The first error wins, and nothing after it is reported.
    onStatus({ phase: 'error', error });
  };

  bus.on('progress', (progress) => {
    if (!finished) onStatus({ phase: 'loading', progress });
  });
  bus.on('ready', () => {
    if (!finished) onStatus({ phase: 'ready' });
  });
  bus.on('error', fail);

  const start = async (): Promise<void> => {
    let createGame: typeof CreateGame;
    try {
      ({ createGame } = await import('./createGame'));
    } catch (cause) {
      fail(toGameError('engine-download', cause));
      return;
    }

    if (finished) return;

    try {
      game = createGame(container, bus, profile);
    } catch (cause) {
      fail(toGameError('engine-start', cause));
    }
  };

  onStatus({ phase: 'loading', progress: null });
  void start();

  return () => {
    finished = true;
    bus.clear();
    game?.destroy(true);
    game = null;
  };
}
