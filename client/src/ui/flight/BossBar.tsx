import type { Ref } from 'react';
import { useImperativeHandle, useRef, useState } from 'react';
import type { InstrumentHandle } from './instrument';
import { InstrumentWriter } from './instrument';
import './boss.css';

/** The large health bar at the top. The marks show where the boss changes its tactics. */
export function BossBar({ ref }: { ref: Ref<InstrumentHandle> }) {
  const bar = useRef<HTMLDivElement>(null);
  const writer = useRef(new InstrumentWriter());
  // Changes once per boss, so this one can use React.
  const [marks, setMarks] = useState<readonly number[]>([]);

  useImperativeHandle(ref, () => ({
    show({ boss }) {
      const element = bar.current;
      if (!element) return;
      if (element.hidden !== !boss) element.hidden = !boss;
      if (!boss) return;
      setMarks(boss.marks);
      const { current: write } = writer;
      write.data(element, 'state', boss.entering ? 'entering' : boss.health < 0.34 ? 'critical' : 'fighting');
      write.style(element, '--level', boss.health.toFixed(3));
      // Rounded up, so it never says 0 while the boss is still flying.
      write.attribute(element, 'aria-valuenow', String(Math.ceil(boss.health * 100)));
    },
  }));

  return (
    <div ref={bar} className="boss-bar" role="meter" aria-label="Boss health" aria-valuemin={0} aria-valuemax={100} hidden>
      <i className="boss-bar__lost" />
      <i className="boss-bar__level" />
      {marks.map((mark) => (
        <i key={mark} className="boss-bar__mark" style={{ left: `${mark * 100}%` }} />
      ))}
    </div>
  );
}
