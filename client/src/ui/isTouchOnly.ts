/** True on phones and tablets without a mouse. */
export const isTouchOnly = (): boolean =>
  window.matchMedia('(hover: none) and (pointer: coarse)').matches;
