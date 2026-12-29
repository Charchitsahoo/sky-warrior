import type { Ref } from 'react';
import { useImperativeHandle, useRef } from 'react';
import './Tape.css';

export interface TapeHandle {
  show(value: number): void;
}

interface TapeProps {
  ref: Ref<TapeHandle>;
  name: string;
  unit: string;
  /** The screen edge it sits on. The scale faces the middle of the screen. */
  side: 'left' | 'right';
  /** First and last number on the scale, and the distance between numbers. */
  from: number;
  to: number;
  step: number;
  /** The readout moves in steps of this size. */
  rounding?: number;
}

/** A moving scale behind a fixed readout, as in a real cockpit display. */
export function Tape({ ref, name, unit, side, from, to, step, rounding = 1 }: TapeProps) {
  const scale = useRef<HTMLOListElement>(null);
  const readout = useRef<HTMLSpanElement>(null);

  useImperativeHandle(ref, () => {
    let shown = '';
    return {
      show(value) {
        if (!scale.current || !readout.current) return;
        const place = `translateY(calc(var(--mark) * ${((value - from) / step).toFixed(3)}))`;
        if (place === shown) return;
        shown = place;
        scale.current.style.transform = place;
        const text = format(Math.round(value / rounding) * rounding);
        if (readout.current.textContent !== text) readout.current.textContent = text;
      },
    };
  }, [from, step, rounding]);

  const marks = Array.from({ length: Math.round((to - from) / step) + 1 }, (_, i) => i);
  return (
    <div className={`tape tape--${side}`}>
      <div className="tape__name">
        {name} <span>{unit}</span>
      </div>
      <div className="tape__window">
        <ol ref={scale} className="tape__scale" aria-hidden="true">
          {marks.map((i) => (
            <li key={i} style={{ '--index': i }}>
              {format(from + i * step)}
            </li>
          ))}
        </ol>
        <span ref={readout} className="tape__readout" />
      </div>
    </div>
  );
}

function format(value: number): string {
  return value.toLocaleString('en');
}
