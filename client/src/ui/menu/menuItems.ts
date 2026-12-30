import type { MenuItemId } from '../../navigation/routes';

interface MenuItem {
  id: MenuItemId;
  label: string;
  /** One line shown below the list while the entry is highlighted. */
  hint: string;
}

export const MENU_ITEMS: readonly MenuItem[] = [
  { id: 'flight', label: 'Quick battle', hint: 'Enemy aircraft in waves, and a boss after every fifth.' },
  { id: 'help', label: 'How to play', hint: 'Controls, power-ups and three pieces of advice.' },
  { id: 'settings', label: 'Settings', hint: 'Sound, graphics and motion.' },
];
