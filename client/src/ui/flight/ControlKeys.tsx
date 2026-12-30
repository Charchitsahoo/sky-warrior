import './ControlKeys.css';

/** A short reminder of the controls. The arrow keys work as well as the letters. */
export function ControlKeys({ touch }: { touch: boolean }) {
  if (touch) {
    return (
      <div className="keys keys--touch">
        <p className="keys__list">Drag on the left to fly. Hold the trigger to shoot.</p>
        <p className="keys__list keys__turn">Turn your phone sideways for a larger view.</p>
      </div>
    );
  }
  return (
    <div className="keys">
      <p className="keys__list">
        <span>
          <kbd>W</kbd> <kbd>A</kbd> <kbd>S</kbd> <kbd>D</kbd> or <kbd>↑</kbd> <kbd>←</kbd>{' '}
          <kbd>↓</kbd> <kbd>→</kbd> Fly
        </span>
        <span>
          <kbd>Esc</kbd> Pause
        </span>
        <span>
          <kbd>M</kbd> Sound
        </span>
      </p>
    </div>
  );
}
