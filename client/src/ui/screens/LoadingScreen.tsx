import './screens.css';

interface LoadingScreenProps {
  /** From 0 to 1, or null while the total is not known yet. */
  progress: number | null;
  /** True when loading is complete and the screen should fade out. */
  done: boolean;
}

export function LoadingScreen({ progress, done }: LoadingScreenProps) {
  const percent = progress === null ? undefined : Math.round(progress * 100);

  return (
    <div className={`screen screen--loading${done ? ' screen--done' : ''}`} aria-hidden={done}>
      <p className="screen__title">Sky Warriors</p>
      <div
        className={`progress${percent === undefined ? ' progress--waiting' : ''}`}
        role="progressbar"
        aria-label="Loading the game"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={percent}
      >
        <div className="progress__fill" style={{ transform: `scaleX(${progress ?? 0.3})` }} />
      </div>
      <p className="screen__text">
        {percent === undefined ? 'Starting engine' : `Loading files, ${percent}%`}
      </p>
    </div>
  );
}
