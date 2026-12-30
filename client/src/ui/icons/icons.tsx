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
  help: (
    <Icon>
      <path d="M7 5h15l4 4v18H7z" />
      <path d="M13 12.4a3.1 3.1 0 116 .8c-.5 1.6-2.9 1.9-2.9 4.2" />
      <circle cx="16.1" cy="21.6" r="1.3" fill="currentColor" stroke="none" />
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
