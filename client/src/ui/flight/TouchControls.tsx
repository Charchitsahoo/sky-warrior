import type { PointerEvent, ReactNode, Ref } from 'react';
import { useEffect, useImperativeHandle, useRef } from 'react';
import type { TouchPad } from '../../game/input/TouchPad';
import { FloatingStick, STICK_RADIUS } from '../../game/input/TouchPad';
import { MissileIcon, TriggerIcon } from '../icons/battleIcons';
import type { InstrumentHandle } from './instrument';
import { InstrumentWriter } from './instrument';
import './TouchControls.css';

const NOBODY = -1;

interface TouchControlsProps {
  ref: Ref<InstrumentHandle>;
  pad: TouchPad;
  /** False while a menu is open. All thumbs are let go then. */
  active: boolean;
  /** The ability buttons, which lie within reach of the right thumb. */
  children: ReactNode;
}

/**
 * A stick for the left thumb, a trigger and a missile button for the right one. Everything
 * reacts when a finger comes down, because browsers report clicks only for the first finger.
 */
export function TouchControls({ ref, pad, active, children }: TouchControlsProps) {
  const zone = useRef<HTMLDivElement>(null);
  const stick = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const missiles = useRef<HTMLButtonElement>(null);
  const count = useRef<HTMLSpanElement>(null);
  const writer = useRef(new InstrumentWriter());
  const floating = useRef(new FloatingStick());
  const thumb = useRef(NOBODY);

  useImperativeHandle(ref, () => ({
    show({ gun, heat, missiles: left, missileReady }) {
      const { current: write } = writer;
      if (trigger.current) {
        write.data(trigger.current, 'gun', gun);
        write.style(trigger.current, '--heat', heat.toFixed(2));
      }
      if (missiles.current) {
        write.data(missiles.current, 'state', left === 0 ? 'empty' : missileReady < 1 ? 'loading' : 'ready');
        write.attribute(missiles.current, 'aria-label', `Launch missile, ${left} left`);
      }
      if (count.current) write.text(count.current, String(left));
    },
  }));

  const letGo = (): void => {
    thumb.current = NOBODY;
    pad.steer({ x: 0, y: 0 });
    stick.current?.classList.remove('is-held');
    stick.current?.style.setProperty('--x', '0px');
    stick.current?.style.setProperty('--y', '0px');
  };

  useEffect(() => {
    if (active) return;
    letGo();
    pad.release();
    trigger.current?.classList.remove('is-held');
    // `letGo` only touches refs and the pad.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active, pad]);

  /** Coordinates inside the zone, in which the stick is placed. */
  const steer = (event: PointerEvent, begin: boolean): void => {
    const area = zone.current?.getBoundingClientRect();
    const element = stick.current;
    if (!area || !element) return;
    const x = event.clientX - area.left;
    const y = event.clientY - area.top;
    if (begin) floating.current.press(x, y);
    const direction = floating.current.move(x, y);
    pad.steer(direction);
    element.style.setProperty('--left', `${floating.current.base.x}px`);
    element.style.setProperty('--top', `${floating.current.base.y}px`);
    element.style.setProperty('--x', `${direction.x * STICK_RADIUS}px`);
    element.style.setProperty('--y', `${direction.y * STICK_RADIUS}px`);
    element.classList.add('is-held');
  };

  const hold = (event: PointerEvent<HTMLElement>, held: boolean): void => {
    if (held) event.currentTarget.setPointerCapture(event.pointerId);
    event.currentTarget.classList.toggle('is-held', held);
    pad.holdTrigger(held);
  };

  return (
    <div className="touch" onContextMenu={(event) => event.preventDefault()}>
      <div
        ref={zone}
        className="touch__zone"
        aria-hidden="true"
        onPointerDown={(event) => {
          if (thumb.current !== NOBODY) return;
          thumb.current = event.pointerId;
          event.currentTarget.setPointerCapture(event.pointerId);
          steer(event, true);
        }}
        onPointerMove={(event) => {
          if (event.pointerId === thumb.current) steer(event, false);
        }}
        onLostPointerCapture={(event) => {
          if (event.pointerId === thumb.current) letGo();
        }}
      >
        <div ref={stick} className="touch__stick">
          <i />
        </div>
      </div>
      <div className="touch__right">
        {children}
        <div className="touch__weapons">
          <button
            ref={missiles}
            type="button"
            className="touch__button touch__missile"
            tabIndex={-1}
            onPointerDown={(event) => {
              if (event.button === 0) pad.launchMissile();
            }}
            onClick={(event) => {
              // Only from a screen reader or a keyboard. Fingers have already launched it.
              if (event.detail === 0) pad.launchMissile();
            }}
          >
            <MissileIcon />
            <span ref={count} aria-hidden="true" />
          </button>
          <button
            ref={trigger}
            type="button"
            className="touch__button touch__trigger"
            aria-label="Fire the gun"
            tabIndex={-1}
            onPointerDown={(event) => {
              if (event.button === 0) hold(event, true);
            }}
            onLostPointerCapture={(event) => hold(event, false)}
          >
            <TriggerIcon />
          </button>
        </div>
      </div>
    </div>
  );
}
