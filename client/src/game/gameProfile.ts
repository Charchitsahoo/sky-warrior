import type { BackdropControls } from './backdrop/BackdropControls';
import type { FlightLink } from './FlightLink';

/** Which game `PhaserGame` should start. */
export type GameProfile =
  /** The animated sky behind the landing page and menus. It fills its container. */
  | { kind: 'backdrop'; controls: BackdropControls }
  /** The playable game. It fills its container as well. */
  | { kind: 'flight'; link: FlightLink }
  /** The Phase 1 test picture in a fixed 16:9 frame. */
  | { kind: 'engine-test' };
