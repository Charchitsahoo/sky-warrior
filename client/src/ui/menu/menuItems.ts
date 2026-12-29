import type { MenuItemId, PanelId } from '../../navigation/routes';

interface MenuItem {
  id: MenuItemId;
  label: string;
  /** One line shown below the list while the entry is highlighted. */
  hint: string;
}

export const MENU_ITEMS: readonly MenuItem[] = [
  { id: 'flight', label: 'Quick battle', hint: 'Enemy aircraft in waves. Last as long as you can.' },
  { id: 'campaign', label: 'Campaign', hint: 'Nine missions, three skies, three bosses.' },
  { id: 'endless', label: 'Endless survival', hint: 'One life against waves that never stop.' },
  { id: 'hangar', label: 'Aircraft hangar', hint: 'Choose, upgrade and repaint your aircraft.' },
  { id: 'multiplayer', label: 'Multiplayer', hint: 'Dogfights for two to four pilots.' },
  { id: 'settings', label: 'Settings', hint: 'Sound, graphics and motion.' },
];

export type UpcomingId = Exclude<PanelId, 'settings'>;

/** What a part of the game will offer. Shown instead of pretending that it works. */
export const UPCOMING: Record<UpcomingId, { title: string; intro: string; plans: string[] }> = {
  campaign: {
    title: 'Campaign',
    intro: 'Fight your way across three skies, one mission at a time.',
    plans: [
      'Nine missions, each three to five minutes long',
      'A boss at the end of every third mission',
      'Up to three stars per mission, and credits to spend in the hangar',
    ],
  },
  endless: {
    title: 'Endless survival',
    intro: 'No finish line. See how many waves you can hold.',
    plans: [
      'Waves that keep growing in size and skill',
      'A boss on every tenth wave',
      'A score multiplier that drops when you get hit',
    ],
  },
  hangar: {
    title: 'Aircraft hangar',
    intro: 'Five aircraft, each with its own special ability.',
    plans: [
      'Unlock new aircraft by flying missions',
      'Upgrade guns, missiles, hull and engines',
      'Change the paint and markings',
    ],
  },
  multiplayer: {
    title: 'Multiplayer',
    intro: 'Create a room, share the code and settle it in the air.',
    plans: [
      'Matches for two to four pilots',
      'First to ten kills, or the best score after five minutes',
      'Upgrades are switched off, so skill decides',
    ],
  },
  profile: {
    title: 'Pilot profile',
    intro: 'You are flying as a guest. There is no account to create, now or later.',
    plans: [
      'A call sign that other pilots see in a multiplayer room',
      'Your best scores and achievements from this session',
    ],
  },
};
