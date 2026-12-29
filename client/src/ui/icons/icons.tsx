import type { ReactNode } from 'react';
import type { MenuItemId } from '../../navigation/routes';

/** Original line icons on a 32 by 32 grid. They are decorative; buttons carry the text. */
export function Icon({ children }: { children: ReactNode }) {
  return (
    <svg
      className="icon"
      viewBox="0 0 32 32"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {children}
    </svg>
  );
}

/** The swept chevron that is also painted on the aircraft's wings. */
const jet = (x: number, y: number, size: number): string =>
  `M${x + size} ${y - size}L${x - size * 0.75} ${y - size * 0.1}L${x} ${y}L${x + size * 0.1} ${y + size * 0.75}Z`;

const menuIcons: Record<MenuItemId, ReactNode> = {
  flight: (
    <Icon>
      <path d={jet(19, 13, 8)} fill="currentColor" stroke="none" />
      <path d="M4 22h8M8 27h14M17 22h11" />
    </Icon>
  ),
  campaign: (
    <Icon>
      <path d="M4 25l5-7 5 3 6-9" strokeDasharray="2.5 3.4" />
      <circle cx="4.5" cy="25.5" r="1.8" />
      <path d={jet(23, 9, 6)} fill="currentColor" stroke="none" />
      <path d="M17 27h11M20 23.5h8" />
    </Icon>
  ),
  endless: (
    <Icon>
      <path d="M16 16c-2.6-3.8-4.6-5.6-7.2-5.6a5.6 5.6 0 000 11.2c2.6 0 4.6-1.8 7.2-5.6s4.6-5.6 7.2-5.6a5.6 5.6 0 11-4.3 9.2" />
      <path d="M22.3 16.4l-3.8 3 4 2.8" />
    </Icon>
  ),
  hangar: (
    <Icon>
      <path d="M3 27V15.5C3 9.7 8.8 5 16 5s13 4.7 13 10.5V27" />
      <path d="M7 27V16.5C7 12 11 8.7 16 8.7s9 3.3 9 7.8V27" opacity=".55" />
      <path d="M16 13l1.3 5.2 5 3.6v1.5l-5-.9-.4 2.3 1.6 1.3h-5l1.6-1.3-.4-2.3-5 .9v-1.5l5-3.6z" fill="currentColor" stroke="none" />
    </Icon>
  ),
  multiplayer: (
    <Icon>
      <path d={jet(20, 10.5, 6)} fill="currentColor" stroke="none" />
      <path d={jet(10, 18, 5)} />
      <path d={jet(23, 24, 4)} />
    </Icon>
  ),
  settings: (
    <Icon>
      <path d="M4 9h13M23 9h5M4 16h4M14 16h14M4 23h11M21 23h7" />
      <circle cx="20" cy="9" r="2.8" />
      <circle cx="11" cy="16" r="2.8" />
      <circle cx="18" cy="23" r="2.8" />
    </Icon>
  ),
};

export const MenuIcon = ({ id }: { id: MenuItemId }) => menuIcons[id];

export const SoundIcon = ({ on }: { on: boolean }) => (
  <Icon>
    <path d="M5 12.5v7h4.5L16 25V7l-6.5 5.5z" />
    {on ? (
      <path d="M20 12.3a5.3 5.3 0 010 7.4M23.3 8.8a10.2 10.2 0 010 14.4" />
    ) : (
      <path d="M20.5 12.5l7 7M27.5 12.5l-7 7" />
    )}
  </Icon>
);

export const FullscreenIcon = ({ active }: { active: boolean }) => (
  <Icon>
    <path
      d={
        active
          ? 'M12 5v7H5M20 5v7h7M12 27v-7H5M20 27v-7h7'
          : 'M5 12V5h7M20 5h7v7M27 20v7h-7M12 27H5v-7'
      }
    />
  </Icon>
);

/** A flight helmet with the visor down. */
export const PilotIcon = () => (
  <Icon>
    <path d="M6 20v-4C6 9.9 10.5 5 16 5s10 4.9 10 11v4" />
    <path d="M6.2 14.5h19.6v3.3c0 2.6-2.6 4.2-5.3 4.2h-9c-2.7 0-5.3-1.6-5.3-4.2z" fill="currentColor" stroke="none" />
    <path d="M12 22.5l1.5 4h5l1.5-4" />
  </Icon>
);

export const PauseIcon = () => (
  <Icon>
    <path d="M11 7v18M21 7v18" strokeWidth="4" strokeLinecap="butt" />
  </Icon>
);

export const ArrowIcon = () => (
  <Icon>
    <path d="M6 16h19M18 9l7 7-7 7" />
  </Icon>
);

export const BackIcon = () => (
  <Icon>
    <path d="M26 16H7M14 9l-7 7 7 7" />
  </Icon>
);

export const LogoMark = () => (
  <svg className="logo__mark" viewBox="0 0 48 40" aria-hidden="true">
    <path d="M46 4L3 19.5l17 3.6z" fill="var(--color-paper)" />
    <path d="M46 4L20 23.1l3.4 13.4z" fill="var(--color-sky-low)" />
    <path d="M20 23.1l-9.5 8.4M23.4 28l-5.6 5" stroke="var(--color-dawn)" strokeWidth="2.6" strokeLinecap="round" />
  </svg>
);
