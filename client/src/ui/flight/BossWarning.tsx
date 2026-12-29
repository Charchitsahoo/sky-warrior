import type { Ref } from 'react';
import { useImperativeHandle, useRef, useState } from 'react';
import type { Telemetry } from '../../game/FlightLink';
import type { InstrumentHandle } from './instrument';
import './boss.css';

/** Announces a boss across the whole screen before it arrives. */
export function BossWarning({ ref }: { ref: Ref<InstrumentHandle> }) {
  // Appears once every few minutes, so this one can use React.
  const [boss, setBoss] = useState<Telemetry['warning']>(null);
  const shown = useRef<string | undefined>(undefined);

  useImperativeHandle(ref, () => ({
    show({ warning }) {
      if (warning?.name === shown.current) return;
      shown.current = warning?.name;
      setBoss(warning);
    },
  }));

  if (!boss) return null;
  return (
    <div className="boss-warning" role="alert">
      <p>Warning: boss approaching</p>
      <strong>{boss.name}</strong>
      <p>{boss.title}</p>
    </div>
  );
}
