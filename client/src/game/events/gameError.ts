export type GameErrorKind =
  /** The engine file could not be downloaded. */
  | 'engine-download'
  /** The engine was downloaded but could not start, for example without a renderer. */
  | 'engine-start'
  /** One or more required assets are missing or broken. */
  | 'assets'
  /** Our own code threw an error while running. */
  | 'crash';

export interface GameError {
  kind: GameErrorKind;
  /** Technical detail for developers. Players see a friendlier text. */
  detail: string;
}

export function toGameError(kind: GameErrorKind, cause: unknown): GameError {
  return { kind, detail: cause instanceof Error ? cause.message : String(cause) };
}
