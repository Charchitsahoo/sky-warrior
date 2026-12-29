import 'react';

declare module 'react' {
  /** Allows custom properties such as `--index` in `style`. */
  interface CSSProperties {
    [variable: `--${string}`]: string | number | undefined;
  }
}
