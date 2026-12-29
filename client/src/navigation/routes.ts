export const MENU_ITEM_IDS = [
  'campaign',
  'endless',
  'hangar',
  'multiplayer',
  'settings',
] as const;
export type MenuItemId = (typeof MENU_ITEM_IDS)[number];

/** Panels that can be open inside the menu. `profile` is reached from the top bar. */
export type PanelId = MenuItemId | 'profile';

export const SECTION_IDS = ['about', 'features', 'modes'] as const;
export type SectionId = (typeof SECTION_IDS)[number];

export type Route =
  | { screen: 'landing'; section: SectionId | null }
  | { screen: 'menu'; panel: PanelId | null }
  | { screen: 'engine-test' };

const isOneOf = <T extends string>(list: readonly T[], value: string): value is T =>
  (list as readonly string[]).includes(value);

/**
 * Screens live in the part of the address after `#`, so the browser's back button
 * and reload work without a router library or any server setup.
 */
export function parseRoute(hash: string): Route {
  const path = hash.replace(/^#\/?/, '');
  if (path === 'engine-test') return { screen: 'engine-test' };
  const [first = '', second = ''] = path.split('/');
  if (first === 'menu') {
    const known = second === 'profile' || isOneOf(MENU_ITEM_IDS, second);
    return { screen: 'menu', panel: known ? second : null };
  }
  return { screen: 'landing', section: isOneOf(SECTION_IDS, first) ? first : null };
}

export const links = {
  landing: '#/',
  section: (id: SectionId): string => `#${id}`,
  menu: '#/menu',
  panel: (id: PanelId): string => `#/menu/${id}`,
  engineTest: '#/engine-test',
} as const;

export function goTo(link: string): void {
  window.location.hash = link;
}
