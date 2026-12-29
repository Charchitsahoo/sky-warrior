import type { KeyboardEvent, ReactNode } from 'react';
import { useEffect, useId, useRef } from 'react';
import { usePreferences } from '../../settings/PreferencesContext';
import './FlightDialog.css';

const STEP: Partial<Record<string, number>> = { ArrowDown: 1, KeyS: 1, ArrowUp: -1, KeyW: -1 };

interface FlightDialogProps {
  title: string;
  /** Shown between the title and the buttons. */
  details?: ReactNode;
  /** Milliseconds in which keys do nothing, so battle keys cannot press a button. */
  guard?: number;
  /** The buttons. */
  children: ReactNode;
}

/** A menu over the game, used with the arrow keys, W and S, or a pointer. */
export function FlightDialog({ title, details, guard = 0, children }: FlightDialogProps) {
  const { sounds } = usePreferences();
  const listRef = useRef<HTMLDivElement>(null);
  const titleId = useId();
  const openedAt = useRef(0);
  /** False until a key is pressed here. Keys that are still held do not count. */
  const pressedHere = useRef(false);

  useEffect(() => {
    openedAt.current = performance.now();
    listRef.current?.querySelector('button')?.focus({ preventScroll: true });
  }, []);

  const handleKeyDown = (event: KeyboardEvent<HTMLElement>): void => {
    if (!event.repeat) pressedHere.current = performance.now() - openedAt.current >= guard;
    if (!pressedHere.current) {
      event.preventDefault();
      return;
    }
    const step = STEP[event.code];
    if (step === undefined || event.ctrlKey || event.metaKey || event.altKey) return;
    event.preventDefault();
    const buttons = [...(listRef.current?.querySelectorAll('button') ?? [])];
    const index = buttons.findIndex((button) => button === document.activeElement);
    buttons[(index + step + buttons.length) % buttons.length]?.focus();
  };

  return (
    <div
      className="flight-dialog"
      onKeyDown={handleKeyDown}
      onKeyUp={(event) => {
        // Letting go of the trigger would otherwise press the highlighted button.
        if (!pressedHere.current) event.preventDefault();
      }}
      // A click beside the buttons must not take the keyboard away from them.
      onMouseDown={(event) => event.preventDefault()}
    >
      <div
        className="flight-dialog__box"
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
      >
        <h2 id={titleId}>{title}</h2>
        {details}
        <div
          ref={listRef}
          className="flight-dialog__actions"
          onPointerOver={(event) => {
            // As in the main menu, the pointer and the keyboard share one highlight.
            if (event.target instanceof Element) event.target.closest('button')?.focus();
          }}
          onFocus={() => sounds.hover()}
        >
          {children}
        </div>
      </div>
    </div>
  );
}
