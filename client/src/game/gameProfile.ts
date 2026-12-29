import type { BackdropControls } from './backdrop/BackdropControls';

/** Which game `PhaserGame` should start. */
export type GameProfile =
  /** The animated sky behind the landing page and menus. It fills its container. */
  | { kind: 'backdrop'; controls: BackdropControls }
  /** The Phase 1 test picture in the fixed 16:9 world that gameplay will use. */
  | { kind: 'engine-test' };
