import type { Ref } from 'react';
import { useImperativeHandle, useRef, useState } from 'react';
import type { Telemetry } from '../../game/FlightLink';
import type { InstrumentHandle } from './instrument';
import './boss.css';

/** Celebrates a boss that was shot down. The battle goes on behind it. */
export function VictoryBanner({ ref }: { ref: Ref<InstrumentHandle> }) {
  const [victory, setVictory] = useState<Telemetry['victory']>(null);
  const shown = useRef<Telemetry['victory']>(null);

  useImperativeHandle(ref, () => ({
    show({ victory: now }) {
      if (now === shown.current) return;
      shown.current = now;
      setVictory(now);
    },
  }));

  if (!victory) return null;
  return (
    <div className="victory" role="status">
      <strong>Victory</strong>
      <p>
        {victory.name} destroyed <b>+{victory.points.toLocaleString('en-US')}</b>
      </p>
    </div>
  );
}
