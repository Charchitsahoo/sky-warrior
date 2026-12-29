import type * as Phaser from 'phaser';
import type { SheetKey } from '../config/assets';
import { SHEET_DATA_KEY } from '../config/assets';

/** One picture with several frames, as described in `sheets.json`. */
export interface Sheet {
  width: number;
  height: number;
  columns: number;
  count: number;
  /** Bank angle of each frame in degrees. */
  rolls?: number[];
  /** Positions in each frame, as fractions of its size. */
  anchors?: Partial<Record<'nozzle' | 'nose', [x: number, y: number]>>[];
}

/** Returns the description of a sheet and cuts its texture into frames 0, 1, 2 and so on. */
export function openSheet(scene: Phaser.Scene, key: SheetKey): Sheet {
  const sheets = scene.cache.json.get(SHEET_DATA_KEY) as Record<SheetKey, Sheet>;
  const sheet = sheets[key];
  const texture = scene.textures.get(key);
  if (!texture.has('0')) {
    for (let i = 0; i < sheet.count; i++) {
      const column = i % sheet.columns;
      const row = Math.floor(i / sheet.columns);
      texture.add(i, 0, column * sheet.width, row * sheet.height, sheet.width, sheet.height);
    }
  }
  return sheet;
}
