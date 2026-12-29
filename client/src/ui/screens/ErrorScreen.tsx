import type { GameError, GameErrorKind } from '../../game/events/gameError';
import './screens.css';

const MESSAGES: Record<GameErrorKind, { title: string; help: string }> = {
  'engine-download': {
    title: 'The game could not be downloaded',
    help: 'Check your internet connection, then reload.',
  },
  'engine-start': {
    title: 'The game could not start in this browser',
    help: 'Update your browser or turn on hardware acceleration in its settings, then reload.',
  },
  assets: {
    title: 'Some game files are missing',
    help: 'Check your internet connection, then reload.',
  },
  crash: {
    title: 'The game stopped unexpectedly',
    help: 'Reload to start again.',
  },
};

interface ErrorScreenProps {
  error: GameError;
}

export function ErrorScreen({ error }: ErrorScreenProps) {
  const { title, help } = MESSAGES[error.kind];

  return (
    <div className="screen screen--error" role="alert">
      <h1 className="screen__title">{title}</h1>
      <p className="screen__text">{help}</p>
      <button className="screen__button" type="button" onClick={() => window.location.reload()}>
        Reload game
      </button>
      <p className="screen__detail">Details: {error.detail}</p>
    </div>
  );
}
