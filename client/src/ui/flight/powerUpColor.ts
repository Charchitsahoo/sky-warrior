import type { CSSProperties } from 'react';
import type { PowerUpKind } from '../../game/config/powerups';
import { POWER_UP_COLORS } from '../../game/config/powerups';

/** The colour of a power-up as `--power`, the same one that it glows with in the sky. */
export const colorOf = (kind: PowerUpKind): CSSProperties =>
  ({ '--power': `#${POWER_UP_COLORS[kind].toString(16).padStart(6, '0')}` }) as CSSProperties;
