import type * as Phaser from 'phaser';

export const HEADLINE_FONT = 'Saira Extra Condensed';
const FONT_STYLE = `800 100px "${HEADLINE_FONT}"`;
const TEXT_DEPTH = 24;
const LINE_HEIGHT = 0.82;

/** Tall screens get a two-line headline and other aircraft positions. */
export const isWide = (width: number, height: number): boolean => width / height > 0.95;

interface Letter {
  text: Phaser.GameObjects.Text;
  line: number;
  /** Left edge for a font size of 100. */
  offset: number;
  order: number;
}

/** Waits for the headline font, but never long enough to hold up the game. */
export async function loadHeadlineFont(): Promise<void> {
  const limit = new Promise((resolve) => setTimeout(resolve, 2500));
  await Promise.race([document.fonts.load(FONT_STYLE).catch(() => undefined), limit]);
}

/**
 * The giant landing page headline. It is drawn by Phaser so that the aircraft can
 * fly in front of it. The page itself holds the same words for screen readers.
 */
export class Headline {
  private readonly scene: Phaser.Scene;
  private readonly lines: readonly (readonly string[])[];
  private letters: Letter[] = [];
  private lineWidths: number[] = [];
  private layoutId = -1;
  private fontSize = 0;
  private top = 0;
  private screenWidth = 0;

  /** `lines` lists the possible line breaks: one for wide and one for tall screens. */
  constructor(scene: Phaser.Scene, lines: readonly (readonly string[])[]) {
    this.scene = scene;
    this.lines = lines;
  }

  /** `top` is the space above the headline in pixels. */
  resize(width: number, height: number, top: number): void {
    const layoutId = isWide(width, height) ? 0 : 1;
    if (layoutId !== this.layoutId) this.build(layoutId);
    const widest = Math.max(...this.lineWidths, 1);
    const limit = (layoutId === 0 ? 0.36 : 0.2) * height;
    this.fontSize = Math.min(((width * 0.88) / widest) * 100, limit);
    this.top = top;
    this.screenWidth = width;
    for (const { text } of this.letters) {
      text.setFontSize(this.fontSize);
      const fill = text.context.createLinearGradient(0, 0, 0, text.height);
      fill.addColorStop(0.25, '#ffffff');
      fill.addColorStop(0.8, '#cfe6f8');
      text.setFill(fill);
    }
  }

  /** Lower edge of the letters in pixels, before scrolling. */
  get bottom(): number {
    const lastLine = Math.max(0, this.lineWidths.length - 1);
    return this.top + (lastLine * LINE_HEIGHT + 0.8) * this.fontSize;
  }

  /**
   * `reveal` runs from 0 (hidden) to 1 (all letters in place). `offset` moves the
   * headline up together with the page, in pixels.
   */
  update(reveal: number, offset: number, alpha: number): void {
    const count = this.letters.length;
    for (const { text, line, offset: left, order } of this.letters) {
      const local = Math.min(1, Math.max(0, reveal * 1.9 - (order / count) * 0.9));
      const eased = 1 - (1 - local) ** 3;
      const lineWidth = ((this.lineWidths[line] ?? 0) * this.fontSize) / 100;
      const margin = this.layoutId === 0 ? this.screenWidth * 0.03 : (this.screenWidth - lineWidth) / 2;
      const x = margin + (left * this.fontSize) / 100;
      const y = this.top + line * this.fontSize * LINE_HEIGHT + (1 - eased) * this.fontSize * 0.28;
      text.setPosition(x, y - offset).setAlpha(alpha * eased).setVisible(alpha * eased > 0.01);
    }
  }

  private build(layoutId: number): void {
    this.layoutId = layoutId;
    for (const { text } of this.letters) text.destroy();
    this.letters = [];
    this.lineWidths = [];
    const lines = this.lines[layoutId] ?? [];
    const measure = document.createElement('canvas').getContext('2d');
    if (!measure) return;
    measure.font = FONT_STYLE;
    lines.forEach((line, lineIndex) => {
      this.lineWidths.push(measure.measureText(line).width);
      [...line].forEach((character, i) => {
        if (character === ' ') return;
        // Measuring everything before the letter keeps the font's own spacing.
        const offset =
          measure.measureText(line.slice(0, i + 1)).width - measure.measureText(character).width;
        const text = this.scene.add
          .text(0, 0, character, { fontFamily: `"${HEADLINE_FONT}"`, fontStyle: '800', fontSize: 100 })
          .setDepth(TEXT_DEPTH);
        this.letters.push({ text, line: lineIndex, offset, order: this.letters.length });
      });
    });
  }
}
