export const TextureKey = {
  Emblem: 'emblem',
} as const;

export interface SvgAsset {
  key: string;
  /** Path inside `client/public`, without a leading slash. */
  path: string;
}

/**
 * Every SVG that must be loaded before the game can start.
 *
 * The `width` and `height` written inside the SVG file set the texture size. Do not
 * pass a size to Phaser's loader instead: if a host answers a missing file with a
 * web page, that code path throws and loading never finishes.
 */
export const SVG_ASSETS: readonly SvgAsset[] = [
  { key: TextureKey.Emblem, path: 'assets/images/emblem.svg' },
];
