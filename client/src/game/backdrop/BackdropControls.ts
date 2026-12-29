/** What the animated background shows. Each menu entry has its own sky and pose. */
export type BackdropView =
  | 'landing'
  | 'flight'
  | 'campaign'
  | 'endless'
  | 'hangar'
  | 'multiplayer'
  | 'settings';

export type BackdropQuality = 'high' | 'performance';

/**
 * The remote control React holds for the background.
 *
 * React writes to it and the Phaser scene reads it every frame. Unlike events, the
 * latest value is always there, so nothing is lost while the engine still loads.
 * This file must not import Phaser.
 */
export class BackdropControls {
  private currentView: BackdropView = 'landing';
  private currentScroll = 0;
  private currentPageOffset = 0;
  private currentPointer = { x: 0, y: 0 };
  private currentQuality: BackdropQuality = 'high';
  private motionReduced = false;

  get view(): BackdropView {
    return this.currentView;
  }

  /** How far the landing page is scrolled, from 0 (top) to 1 (bottom). */
  get scroll(): number {
    return this.currentScroll;
  }

  /** How far the landing page is scrolled, in screen heights. */
  get pageOffset(): number {
    return this.currentPageOffset;
  }

  /** Pointer position from -1 to 1 on both axes, 0 in the middle. */
  get pointer(): Readonly<{ x: number; y: number }> {
    return this.currentPointer;
  }

  get quality(): BackdropQuality {
    return this.currentQuality;
  }

  get reducedMotion(): boolean {
    return this.motionReduced;
  }

  setView(view: BackdropView): void {
    this.currentView = view;
  }

  setScroll(progress: number, pageOffset: number): void {
    this.currentScroll = Math.min(1, Math.max(0, progress));
    this.currentPageOffset = Math.max(0, pageOffset);
  }

  setPointer(x: number, y: number): void {
    this.currentPointer = { x, y };
  }

  setPreferences(quality: BackdropQuality, reducedMotion: boolean): void {
    this.currentQuality = quality;
    this.motionReduced = reducedMotion;
  }
}
