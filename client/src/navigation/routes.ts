/** Panels that can be open inside the menu. `profile` is reached from the top bar. */
export const PANEL_IDS = [
  'campaign',
  'endless',
  'hangar',
  'multiplayer',
  'settings',
  'profile',
] as const;
export type PanelId = (typeof PANEL_IDS)[number];

/** Entries of the main menu. `flight` starts the game, the others open their panel. */
export type MenuItemId = 'flight' | Exclude<PanelId, 'profile'>;

export const SECTION_IDS = ['about', 'features', 'modes'] as const;
export type SectionId = (typeof SECTION_IDS)[number];

export type Route =
  | { screen: 'landing'; section: SectionId | null }
  | { screen: 'menu'; panel: PanelId | null }
  | { screen: 'play' }
  | { screen: 'engine-test' };

/** Screens that share the live background: the landing page and the main menu. */
export type FrontEndRoute = Extract<Route, { screen: 'landing' | 'menu' }>;

const isOneOf = <T extends string>(list: readonly T[], value: string): value is T =>
  (list as readonly string[]).includes(value);

/**
 * Screens live in the part of the address after `#`, so the browser's back button
 * and reload work without a router library or any server setup.
 */
export function parseRoute(hash: string): Route {
  const path = hash.replace(/^#\/?/, '');
  if (path === 'play') return { screen: 'play' };
  if (path === 'engine-test') return { screen: 'engine-test' };
  const [first = '', second = ''] = path.split('/');
  if (first === 'menu') {
    return { screen: 'menu', panel: isOneOf(PANEL_IDS, second) ? second : null };
  }
  return { screen: 'landing', section: isOneOf(SECTION_IDS, first) ? first : null };
}

export const links = {
  landing: '#/',
  section: (id: SectionId): string => `#${id}`,
  menu: '#/menu',
  panel: (id: PanelId): string => `#/menu/${id}`,
  play: '#/play',
  engineTest: '#/engine-test',
} as const;

export function goTo(link: string): void {
  window.location.hash = link;
}
