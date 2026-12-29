import type { Ref } from 'react';
import type { SectionId } from '../../navigation/routes';
import { links } from '../../navigation/routes';
import './Altimeter.css';

const STOPS: readonly { id: SectionId; label: string }[] = [
  { id: 'about', label: 'About' },
  { id: 'features', label: 'Features' },
  { id: 'modes', label: 'Game modes' },
];

const TOP_FEET = 38_000;
const BOTTOM_FEET = 2_000;

export function altitudeText(progress: number): string {
  const feet = TOP_FEET - (TOP_FEET - BOTTOM_FEET) * progress;
  return `${(Math.round(feet / 100) * 100).toLocaleString('en-US')} ft`;
}

interface AltimeterProps {
  /** The page updates this element directly while scrolling, without re-rendering. */
  readoutRef: Ref<HTMLSpanElement>;
}

/**
 * The scroll indicator. The visitor descends through the clouds while scrolling, so
 * the scroll position is shown as an altitude. `--progress` comes from the page.
 */
export function Altimeter({ readoutRef }: AltimeterProps) {
  return (
    <nav className="altimeter" aria-label="Scroll position">
      <div className="altimeter__tape" aria-hidden="true" />
      <div className="altimeter__marker" aria-hidden="true">
        <span ref={readoutRef}>{altitudeText(0)}</span>
      </div>
      <ul>
        {STOPS.map(({ id, label }) => (
          <li key={id}>
            <a href={links.section(id)}>
              <span>{label}</span>
            </a>
          </li>
        ))}
      </ul>
    </nav>
  );
}
