import type { ReactNode } from 'react';
import type { AbilityKind, PowerUpKind } from '../../game/config/powerups';
import { Icon } from './icons';

const shield = <path d="M16 4l10 3.5v8c0 6.5-4.5 11-10 13-5.5-2-10-6.5-10-13v-8z" />;

const abilityIcons: Record<AbilityKind, ReactNode> = {
  strike: (
    <Icon>
      <path
        d="M27 5c-4.5-.2-8 1.3-10.5 3.8l-5.3 5.3 6.7 6.7 5.3-5.3C25.7 13 27.2 9.5 27 5z"
        fill="currentColor"
        stroke="none"
      />
      <path d="M11 14.5l-4.5 1.2 2.6 3.1M17.5 21l-1.2 4.5-3.1-2.6M8.5 23.5L4 28M4.5 20.5L3 22M11.5 27.5L10 29" />
    </Icon>
  ),
  emp: (
    <Icon>
      <path d="M18.5 4.5L10 18h5.2l-1.7 9.5L22 14h-5.2z" fill="currentColor" stroke="none" />
      <path d="M7.5 7a13 13 0 000 18M24.5 7a13 13 0 010 18" />
    </Icon>
  ),
  shield: (
    <Icon>
      {shield}
      <path d="M16 9.5l5 1.8v4.5c0 3.6-2.2 6-5 7.3z" fill="currentColor" stroke="none" />
    </Icon>
  ),
};

/** The same symbols as on the power-ups in the sky. */
const powerUpIcons: Record<PowerUpKind, ReactNode> = {
  health: (
    <Icon>
      <path d="M16 6v20M6 16h20" strokeWidth="5" strokeLinecap="butt" />
    </Icon>
  ),
  shield: (
    <Icon>
      <g fill="currentColor">{shield}</g>
    </Icon>
  ),
  rapid: (
    <Icon>
      <path d="M5 8l6 8-6 8M13 8l6 8-6 8M21 8l6 8-6 8" strokeWidth="3.4" />
    </Icon>
  ),
  double: (
    <Icon>
      <path d="M4 13l8 8M12 13l-8 8M18 12.5c0-6 9-6 9 0 0 4-9 6-9 11h9.5" strokeWidth="3.2" />
    </Icon>
  ),
  weapon: (
    <Icon>
      <path d="M7 12l9-6 9 6M7 19l9-6 9 6M7 26l9-6 9 6" strokeWidth="3.2" />
    </Icon>
  ),
  score: (
    <Icon>
      <path
        d="M16 4l3.7 7.9 8.6 1.1-6.3 5.9 1.6 8.6L16 23.3l-7.6 4.2L10 18.9 3.7 13l8.6-1.1z"
        fill="currentColor"
      />
    </Icon>
  ),
};

/** The same outline as the small missiles in the weapon panel. */
export const MissileIcon = () => (
  <Icon>
    <path
      d="M16 3c2 2.3 2.8 4.3 2.8 7.2V21l3 4.5V31L16 28.5 10.2 31v-5.5l3-4.5V10.2C13.2 7.3 14 5.3 16 3z"
      fill="currentColor"
      stroke="none"
    />
  </Icon>
);

/** A gunsight. */
export const TriggerIcon = () => (
  <Icon>
    <circle cx="16" cy="16" r="8.5" strokeWidth="2.4" />
    <path d="M16 3v8M16 21v8M3 16h8M21 16h8" strokeWidth="2.4" />
    <circle cx="16" cy="16" r="1.6" fill="currentColor" stroke="none" />
  </Icon>
);

export const AbilityIcon = ({ kind }: { kind: AbilityKind }) => abilityIcons[kind];
export const PowerUpIcon = ({ kind }: { kind: PowerUpKind }) => powerUpIcons[kind];
