export const TextureKey = {
  Emblem: 'emblem',
  Cirrus: 'cirrus',
  MountainsFar: 'mountains-far',
  MountainsNear: 'mountains-near',
  CloudbankFar: 'cloudbank-far',
  CloudbankNear: 'cloudbank-near',
  Cloud1: 'cloud-1',
  Cloud2: 'cloud-2',
  Cloud3: 'cloud-3',
} as const;

/** `path` is inside `client/public`, without a leading slash. */
export type Asset =
  /**
   * The `width` and `height` written inside the SVG file set the texture size. Do not
   * pass a size to Phaser's loader instead: if a host answers a missing file with a
   * web page, that code path throws and loading never finishes.
   */
  | { type: 'svg'; key: string; path: string }
  | { type: 'image'; key: string; path: string }
  | { type: 'json'; key: string; path: string };

/**
 * `chase` is seen from behind with visible engines, `hero` from the side, both for
 * the menus. `flight` is the one you play with, and can bank much further.
 * All are rendered by `tools/art-studio`.
 */
export type AircraftView = 'chase' | 'hero' | 'flight';
const AIRCRAFT_FRAMES: Record<AircraftView, number> = { chase: 11, hero: 11, flight: 21 };

export const aircraftFrameKey = (view: AircraftView, frame: number): string =>
  `kestrel-${view}-${frame}`;
export const aircraftDataKey = (view: AircraftView): string => `kestrel-${view}`;

const menuImage = (key: string): Asset => ({
  type: 'image',
  key,
  path: `assets/menu/${key}.webp`,
});

/** All bank angles of one aircraft view, and the file that says where its engines are. */
export function aircraftAssets(view: AircraftView): Asset[] {
  const frames = Array.from({ length: AIRCRAFT_FRAMES[view] }, (_, i) =>
    menuImage(aircraftFrameKey(view, i)),
  );
  const key = aircraftDataKey(view);
  return [{ type: 'json', key, path: `assets/menu/${key}.json` }, ...frames];
}

/** Pictures with many frames in one file. `SHEET_DATA_KEY` describes where each one is. */
export const SheetKey = {
  Scout: 'scout',
  Interceptor: 'interceptor',
  Bomber: 'bomber',
  Kamikaze: 'kamikaze',
  Elite: 'elite',
  Ironclad: 'ironclad',
  Obsidian: 'obsidian',
  Rocket: 'rocket',
  Missile: 'missile',
  Debris: 'debris',
  Explosion: 'explosion',
  PowerUps: 'powerups',
} as const;
export type SheetKey = (typeof SheetKey)[keyof typeof SheetKey];
export const SHEET_DATA_KEY = 'combat-sheets';

/** Needed by the engine test picture. */
export const ENGINE_TEST_ASSETS: readonly Asset[] = [
  { type: 'svg', key: TextureKey.Emblem, path: 'assets/images/emblem.svg' },
];

/** Clouds and mountains, shared by the menus and the game. */
const SKY_ASSETS: readonly Asset[] = [
  menuImage(TextureKey.Cirrus),
  menuImage(TextureKey.MountainsFar),
  menuImage(TextureKey.MountainsNear),
  menuImage(TextureKey.CloudbankFar),
  menuImage(TextureKey.CloudbankNear),
  menuImage(TextureKey.Cloud1),
  menuImage(TextureKey.Cloud2),
  menuImage(TextureKey.Cloud3),
];

/** Needed before the landing page can appear. */
export const BACKDROP_ASSETS: readonly Asset[] = [...SKY_ASSETS, ...aircraftAssets('chase')];

/** Loaded quietly after the landing page is visible, ready for the main menu. */
export const MENU_ASSETS: readonly Asset[] = aircraftAssets('hero');

/** Needed before a flight can start. */
export const FLIGHT_ASSETS: readonly Asset[] = [
  ...SKY_ASSETS,
  ...aircraftAssets('flight'),
  { type: 'json', key: SHEET_DATA_KEY, path: 'assets/combat/sheets.json' },
  ...Object.values(SheetKey).map((key): Asset => ({
    type: 'image',
    key,
    path: `assets/combat/${key}.webp`,
  })),
];
