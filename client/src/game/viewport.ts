/** The part of the world a player sees, in world units. */
export interface View {
  width: number;
  height: number;
  /** Canvas pixels per world unit. */
  zoom: number;
}

const VIEW_HEIGHT = 720;
const MIN_VIEW_WIDTH = 960;

/**
 * Fits the world to a canvas of any shape without empty bars.
 *
 * The height is always 720 units, so dodging feels the same everywhere, and wide
 * screens simply see further ahead. Tall screens keep a useful width instead and
 * see more sky above and below.
 */
export function viewFor(canvasWidth: number, canvasHeight: number): View {
  const aspect = canvasWidth / canvasHeight;
  const width = Math.max(VIEW_HEIGHT * aspect, MIN_VIEW_WIDTH);
  return { width, height: width / aspect, zoom: canvasWidth / width };
}
