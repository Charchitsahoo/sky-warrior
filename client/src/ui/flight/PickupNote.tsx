import type { Ref } from 'react';
import { useImperativeHandle, useRef, useState } from 'react';
import type { PowerUpKind, WeaponLevel } from '../../game/config/powerups';
import { POWER_UPS, WEAPONS } from '../../game/config/powerups';
import { PowerUpIcon } from '../icons/battleIcons';
import type { InstrumentHandle } from './instrument';
import { colorOf } from './powerUpColor';
import './powerUps.css';

interface Note {
  kind: PowerUpKind;
  number: number;
  text: string;
}

/** Names what was just collected. It fades by itself. */
export function PickupNote({ ref }: { ref: Ref<InstrumentHandle> }) {
  // Changes only every few seconds, so this one can use React.
  const [note, setNote] = useState<Note | null>(null);
  const shown = useRef(0);

  useImperativeHandle(ref, () => ({
    show({ pickup, level }) {
      const number = pickup?.number ?? 0;
      if (number === shown.current) return;
      shown.current = number;
      setNote(pickup && { kind: pickup.kind, number, text: textFor(pickup.kind, pickup.useful, level) });
    },
  }));

  return (
    <div className="pickup" role="status">
      {note && (
        <p key={note.number} style={colorOf(note.kind)}>
          <PowerUpIcon kind={note.kind} />
          {note.text}
        </p>
      )}
    </div>
  );
}

function textFor(kind: PowerUpKind, useful: boolean, level: WeaponLevel): string {
  if (!useful) return `+${POWER_UPS.consolation} points`;
  switch (kind) {
    case 'health':
      return `Hull repaired +${POWER_UPS.repair}%`;
    case 'weapon':
      return `Weapon level ${level}: ${WEAPONS[level].name}`;
    case 'score':
      return `+${POWER_UPS.bonus} points`;
    case 'shield':
      return 'Shield';
    case 'rapid':
      return 'Rapid fire';
    case 'double':
      return 'Double damage';
  }
}
