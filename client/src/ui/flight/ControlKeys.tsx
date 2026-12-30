import './ControlKeys.css';

/** A short reminder of the controls. The arrow keys work as well as the letters. */
export function ControlKeys() {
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
      <p className="keys__touch">You need a keyboard to fly. Touch controls come later.</p>
    </div>
  );
}
