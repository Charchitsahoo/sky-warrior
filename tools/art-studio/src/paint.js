import * as THREE from 'three';

export const LIVERY = {
  light: '#cdd6de',
  mid: '#93a4b6',
  navy: '#12294a',
  blue: '#2f78b7',
  orange: '#f07f2e',
  line: 'rgba(18,28,44,0.78)',
};

export function random(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Paints colour, surface relief and roughness for one part of the aircraft. */
export function skin(width, height, seed, { base, art, columns, rows, streaks = 90 }) {
  const layers = ['color', 'relief', 'rough'].map(() => {
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    return canvas.getContext('2d');
  });
  const [color, relief, rough] = layers;
  const rand = random(seed);

  color.fillStyle = base;
  color.fillRect(0, 0, width, height);
  relief.fillStyle = '#808080';
  relief.fillRect(0, 0, width, height);
  rough.fillStyle = '#707070';
  rough.fillRect(0, 0, width, height);

  art?.(color, width, height);

  // Panels differ slightly in tone, as real ones do after repairs.
  const xs = [0, ...columns, 1];
  const ys = [0, ...rows, 1];
  for (let i = 0; i < xs.length - 1; i++) {
    for (let j = 0; j < ys.length - 1; j++) {
      const v = rand();
      const box = [xs[i] * width, ys[j] * height, (xs[i + 1] - xs[i]) * width, (ys[j + 1] - ys[j]) * height];
      color.fillStyle = v > 0.5 ? `rgba(255,255,255,${(v - 0.5) * 0.2})` : `rgba(10,24,44,${(0.5 - v) * 0.26})`;
      color.fillRect(...box);
      const g = Math.round(96 + rand() * 46);
      rough.fillStyle = `rgb(${g},${g},${g})`;
      rough.fillRect(...box);
    }
  }

  const line = (x1, y1, x2, y2, w = 2) => {
    for (const [ctx, style] of [[color, LIVERY.line], [relief, '#1c1c1c']]) {
      ctx.strokeStyle = style;
      ctx.lineWidth = w;
      ctx.beginPath();
      ctx.moveTo(x1 * width, y1 * height);
      ctx.lineTo(x2 * width, y2 * height);
      ctx.stroke();
    }
    // Rivets follow each seam.
    const length = Math.hypot((x2 - x1) * width, (y2 - y1) * height);
    const [nx, ny] = [((y2 - y1) * height) / length, (-(x2 - x1) * width) / length];
    for (let d = 8; d < length; d += 13) {
      const px = x1 * width + ((x2 - x1) * width * d) / length + nx * 6;
      const py = y1 * height + ((y2 - y1) * height * d) / length + ny * 6;
      color.fillStyle = 'rgba(20,32,50,0.32)';
      color.fillRect(px, py, 1.8, 1.8);
      relief.fillStyle = '#a8a8a8';
      relief.fillRect(px, py, 2, 2);
    }
  };

  // Seams stop and start instead of forming a perfect grid.
  for (const x of columns) for (let j = 0; j < ys.length - 1; j++) if (rand() > 0.16) line(x, ys[j], x, ys[j + 1]);
  for (const y of rows) for (let i = 0; i < xs.length - 1; i++) if (rand() > 0.22) line(xs[i], y, xs[i + 1], y);

  // Small access hatches.
  for (let i = 0; i < 26; i++) {
    const [x, y, w, h] = [rand() * 0.94, rand() * 0.94, 0.01 + rand() * 0.025, 0.012 + rand() * 0.03];
    for (const [ctx, style] of [[color, 'rgba(24,36,54,0.45)'], [relief, '#404040']]) {
      ctx.strokeStyle = style;
      ctx.lineWidth = 1.5;
      ctx.strokeRect(x * width, y * height, w * width, h * height);
    }
  }

  // Dirt pulled back by the airflow.
  for (let i = 0; i < streaks; i++) {
    const [x, y, l] = [rand() * width, rand() * height, (0.03 + rand() * 0.12) * width];
    const g = color.createLinearGradient(x, 0, x + l, 0);
    const a = 0.05 + rand() * 0.15;
    g.addColorStop(0, `rgba(22,30,44,${a})`);
    g.addColorStop(1, 'rgba(22,30,44,0)');
    color.fillStyle = g;
    color.fillRect(x, y, l, 1.5 + rand() * 4);
  }

  const [map, bumpMap, roughnessMap] = layers.map((ctx, i) => {
    const texture = new THREE.CanvasTexture(ctx.canvas);
    if (i === 0) texture.colorSpace = THREE.SRGBColorSpace;
    texture.anisotropy = 16;
    texture.flipY = false;
    return texture;
  });
  return new THREE.MeshPhysicalMaterial({
    map,
    bumpMap,
    bumpScale: 1.1,
    roughnessMap,
    roughness: 0.92,
    metalness: 0.28,
    clearcoat: 0.35,
    clearcoatRoughness: 0.38,
    side: THREE.DoubleSide,
  });
}
