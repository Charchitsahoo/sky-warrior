import * as THREE from 'three';

/** Smooth curve through [x, value] points that never overshoots them. */
export function curve(points) {
  const p = [...points].sort((a, b) => a[0] - b[0]);
  const n = p.length;
  const slope = [];
  for (let i = 0; i < n - 1; i++) slope.push((p[i + 1][1] - p[i][1]) / (p[i + 1][0] - p[i][0]));
  const m = p.map((_, i) => {
    if (i === 0) return slope[0];
    if (i === n - 1) return slope[n - 2];
    const [a, b] = [slope[i - 1], slope[i]];
    return a * b <= 0 ? 0 : (2 * a * b) / (a + b);
  });
  return (x) => {
    if (x <= p[0][0]) return p[0][1];
    if (x >= p[n - 1][0]) return p[n - 1][1];
    let i = 0;
    while (x > p[i + 1][0]) i++;
    const h = p[i + 1][0] - p[i][0];
    const t = (x - p[i][0]) / h;
    const t2 = t * t;
    const t3 = t2 * t;
    return (
      (2 * t3 - 3 * t2 + 1) * p[i][1] +
      (t3 - 2 * t2 + t) * h * m[i] +
      (-2 * t3 + 3 * t2) * p[i + 1][1] +
      (t3 - t2) * h * m[i + 1]
    );
  };
}

/** Builds a surface from rows of points. `flip` reverses which side faces out. */
export function grid(rows, uvs, flip = false) {
  const cols = rows[0].length;
  const pos = [];
  const uv = [];
  const index = [];
  rows.forEach((row, r) =>
    row.forEach((point, c) => {
      pos.push(...point);
      uv.push(...uvs(r / (rows.length - 1), c / (cols - 1), point));
    }),
  );
  for (let r = 0; r < rows.length - 1; r++) {
    for (let c = 0; c < cols - 1; c++) {
      const a = r * cols + c;
      const [b, d, e] = [a + 1, a + cols, a + cols + 1];
      if (flip) index.push(a, d, b, b, d, e);
      else index.push(a, b, d, b, e, d);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  return geometry;
}

const spow = (v, e) => Math.sign(v) * Math.abs(v) ** e;

/** A body with rounded cross-sections along x. `n` = 2 is an ellipse, higher is boxier. */
export function loft({ from, to, width, top, bottom, centerY, centerZ = () => 0, n, shear, steps = 140, around = 72 }) {
  const rows = [];
  for (let i = 0; i <= steps; i++) {
    const x = from + ((to - from) * i) / steps;
    const e = 2 / n(x);
    const row = [];
    for (let j = 0; j <= around; j++) {
      const a = (j / around) * Math.PI * 2 - Math.PI / 2; // The seam is underneath.
      const s = spow(Math.sin(a), e);
      const y = centerY(x) + s * (s > 0 ? top(x) : bottom(x));
      const z = centerZ(x) + spow(Math.cos(a), e) * width(x);
      row.push([x + (shear ? shear(x, y, z) : 0), y, z]);
    }
    rows.push(row);
  }
  const geometry = grid(rows, (r, c) => [r, c]);
  // Join the shading where the first and last column meet.
  const normal = geometry.attributes.normal;
  for (let r = 0; r <= steps; r++) {
    const a = r * (around + 1);
    const b = a + around;
    const v = new THREE.Vector3(
      normal.getX(a) + normal.getX(b),
      normal.getY(a) + normal.getY(b),
      normal.getZ(a) + normal.getZ(b),
    ).normalize();
    normal.setXYZ(a, v.x, v.y, v.z);
    normal.setXYZ(b, v.x, v.y, v.z);
  }
  return geometry;
}

/**
 * A wing or tail. `lead` and `trail` give the x of each edge along the span (0 to
 * `span`), `thick` the half thickness. Returns top, bottom and tip surfaces.
 */
export function wing({ span, lead, trail, thick, side = 1, steps = 40, chord = 28 }) {
  const xs = [lead(0), lead(span), trail(0), trail(span)];
  const [min, max] = [Math.min(...xs), Math.max(...xs)];
  const uvs = (_r, _c, p) => [(p[0] - min) / (max - min), Math.abs(p[2]) / span];
  const profile = (t) => (t < 0.35 ? Math.sin(((t / 0.35) * Math.PI) / 2) ** 0.75 : 1 - ((t - 0.35) / 0.65) ** 1.6);
  const surface = (dir) => {
    const rows = [];
    for (let i = 0; i <= steps; i++) {
      const s = (i / steps) * span;
      const row = [];
      for (let j = 0; j <= chord; j++) {
        const t = (j / chord) ** 1.35;
        row.push([lead(s) + (trail(s) - lead(s)) * t, dir * (thick(s) * profile(t) + 0.004), s * side]);
      }
      rows.push(row);
    }
    return rows;
  };
  const up = surface(1);
  const down = surface(-1);
  return [
    grid(up, uvs, side < 0),
    grid(down, uvs, side > 0),
    grid([up[steps], down[steps]], uvs, side < 0),
  ];
}
