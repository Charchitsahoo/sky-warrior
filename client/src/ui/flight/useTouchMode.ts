import { useEffect, useState } from 'react';
import { isGameKey } from '../../game/input/KeyboardSource';
import { isTouchOnly } from '../isTouchOnly';

/**
 * True while the player uses the screen. Laptops with a touch screen change with
 * whatever was used last.
 */
export function useTouchMode(): boolean {
  const [touch, setTouch] = useState(isTouchOnly);
  useEffect(() => {
    const onPointerDown = (event: PointerEvent): void => {
      if (event.pointerType === 'touch') setTouch(true);
    };
    const onKeyDown = (event: KeyboardEvent): void => {
      if (isGameKey(event.code)) setTouch(false);
    };
    window.addEventListener('pointerdown', onPointerDown, { passive: true });
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, []);
  return touch;
}
