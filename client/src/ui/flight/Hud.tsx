import { useEffect, useRef } from 'react';
import type { FlightLink } from '../../game/FlightLink';
import { IconButton } from '../components/IconButton';
import { PauseIcon } from '../icons/icons';
import { ControlKeys } from './ControlKeys';
import type { TapeHandle } from './Tape';
import { Tape } from './Tape';
import './Hud.css';

interface HudProps {
  link: FlightLink;
  /** True while the pause menu is open, so the keyboard cannot reach this layer. */
  inert: boolean;
  onPause: () => void;
}

/**
 * The instruments. Their values change on every frame, so they are written straight
 * into the page instead of going through React.
 */
export function Hud({ link, inert, onPause }: HudProps) {
  const speed = useRef<TapeHandle>(null);
  const altitude = useRef<TapeHandle>(null);
  const hull = useRef<HTMLDivElement>(null);
  const hullText = useRef<HTMLSpanElement>(null);
  const score = useRef<HTMLSpanElement>(null);

  useEffect(
    () =>
      link.onTelemetry((now) => {
        speed.current?.show(now.speedKmh);
        altitude.current?.show(now.altitudeFeet);
        hull.current?.style.setProperty('--level', String(now.hull));
        write(hullText.current, `${Math.round(now.hull * 100)}%`);
        write(score.current, String(now.score).padStart(6, '0'));
      }),
    [link],
  );

  return (
    <div className="hud" inert={inert}>
      <div className="hud__hull">
        <span>Hull</span>
        <div ref={hull} className="hud__bar" />
        <span ref={hullText}>100%</span>
      </div>
      <h1 className="hud__mission">Free flight</h1>
      <div className="hud__score">
        <span>Score</span>
        <span ref={score} className="hud__digits">
          000000
        </span>
        <IconButton label="Pause" onClick={onPause}>
          <PauseIcon />
        </IconButton>
      </div>

      <Tape ref={speed} name="Speed" unit="km/h" side="left" from={400} to={1400} step={100} />
      <ControlKeys />
      <Tape
        ref={altitude}
        name="Altitude"
        unit="ft"
        side="right"
        from={14_000}
        to={38_000}
        step={2000}
        rounding={10}
      />
    </div>
  );
}

/** Leaves the page alone when nothing changed. */
function write(element: HTMLElement | null, value: string): void {
  if (element && element.textContent !== value) element.textContent = value;
}
