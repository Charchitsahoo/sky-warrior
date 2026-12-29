import * as THREE from 'three';

/*
 * The six power-ups: a metal frame, a glossy coloured plate and a raised white symbol.
 * Every kind has its own outline as well as its own colour, so nobody has to tell them
 * apart by colour alone. They face the camera (+z).
 */

const TAU = Math.PI * 2;

/** A regular polygon, or a star when `inner` is given. Starts at the top. */
const ring = (count, radius, inner, turn = 0) =>
  Array.from({ length: inner ? count * 2 : count }, (_, i) => {
    const angle = Math.PI / 2 + turn - (i / (inner ? count * 2 : count)) * TAU;
    const r = inner && i % 2 ? inner : radius;
    return [Math.cos(angle) * r, Math.sin(angle) * r];
  });

function toShape(points, round = 0) {
  const shape = new THREE.Shape();
  if (!round) {
    points.forEach(([x, y], i) => (i ? shape.lineTo(x, y) : shape.moveTo(x, y)));
    shape.closePath();
    return shape;
  }
  // Cuts every corner and bridges it with a curve.
  points.forEach((corner, i) => {
    const before = points[(i + points.length - 1) % points.length];
    const after = points[(i + 1) % points.length];
    const towards = ([x, y]) => {
      const length = Math.hypot(x - corner[0], y - corner[1]);
      const t = Math.min(0.5, round / length);
      return [corner[0] + (x - corner[0]) * t, corner[1] + (y - corner[1]) * t];
    };
    const [a, b] = [towards(before), towards(after)];
    if (i) shape.lineTo(...a);
    else shape.moveTo(...a);
    shape.quadraticCurveTo(...corner, ...b);
  });
  shape.closePath();
  return shape;
}

const shield = (k) => {
  const shape = new THREE.Shape();
  shape.moveTo(0, 1.02 * k);
  shape.quadraticCurveTo(0.45 * k, 0.8 * k, 0.92 * k, 0.74 * k);
  shape.quadraticCurveTo(0.98 * k, -0.42 * k, 0, -1.08 * k);
  shape.quadraticCurveTo(-0.98 * k, -0.42 * k, -0.92 * k, 0.74 * k);
  shape.quadraticCurveTo(-0.45 * k, 0.8 * k, 0, 1.02 * k);
  return shape;
};

const move = (points, dx, dy, k = 1) => points.map(([x, y]) => [x * k + dx, y * k + dy]);
const CHEVRON = [[-0.2, 0.46], [0.06, 0.46], [0.32, 0], [0.06, -0.46], [-0.2, -0.46], [0.06, 0]];
const TURNED = CHEVRON.map(([x, y]) => [-y, x]);
const PLUS = [[-0.17, 0.52], [0.17, 0.52], [0.17, 0.17], [0.52, 0.17], [0.52, -0.17], [0.17, -0.17], [0.17, -0.52], [-0.17, -0.52], [-0.17, -0.17], [-0.52, -0.17], [-0.52, 0.17], [-0.17, 0.17]];
const TWO = [[-0.28, 0.48], [0.28, 0.48], [0.28, -0.08], [-0.08, -0.08], [-0.08, -0.28], [0.28, -0.28], [0.28, -0.48], [-0.28, -0.48], [-0.28, 0.1], [0.08, 0.1], [0.08, 0.28], [-0.28, 0.28]];
const TIMES = PLUS.map(([x, y]) => [(x - y) * Math.SQRT1_2 * 0.52, (x + y) * Math.SQRT1_2 * 0.52]);

const KINDS = {
  health: {
    color: '#17b862',
    outline: (k) => toShape([[-0.88, 0.88], [0.88, 0.88], [0.88, -0.88], [-0.88, -0.88]].map(([x, y]) => [x * k, y * k]), 0.42 * k),
    symbols: [toShape(PLUS, 0.05)],
  },
  shield: { color: '#1b86ff', outline: shield, symbols: [shield(0.5)] },
  rapid: {
    color: '#ff7a14',
    outline: (k) => toShape(ring(48, k)),
    symbols: [-0.42, -0.02, 0.38].map((x) => toShape(move(CHEVRON, x, 0, 0.92), 0.03)),
  },
  double: {
    color: '#e8263f',
    outline: (k) => toShape(ring(8, 1.03 * k, 0, Math.PI / 8), 0.1 * k),
    symbols: [toShape(move(TIMES, -0.4, -0.08), 0.03), toShape(move(TWO, 0.28, 0, 1.02), 0.04)],
  },
  weapon: {
    color: '#8a3dff',
    outline: (k) => toShape(ring(6, 1.06 * k), 0.12 * k),
    symbols: [-0.36, 0.02, 0.4].map((y) => toShape(move(TURNED, 0, y, 0.86), 0.03)),
  },
  score: {
    color: '#ffae00',
    outline: (k) => toShape(ring(5, 1.16 * k, 0.62 * k), 0.13 * k),
    symbols: [toShape(ring(5, 0.52, 0.23), 0.04)],
  },
};

function plate(shape, { z, depth, bevel, material }) {
  const geometry = new THREE.ExtrudeGeometry(shape, {
    depth, bevelEnabled: true, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 6, curveSegments: 24,
  });
  const part = new THREE.Mesh(geometry, material);
  part.position.z = z;
  part.castShadow = true;
  part.receiveShadow = true;
  return part;
}

function build(kind) {
  const { color, outline, symbols } = KINDS[kind];
  const group = new THREE.Group();
  const metal = new THREE.MeshStandardMaterial({ color: '#e9eef4', metalness: 0.92, roughness: 0.24 });
  const enamel = new THREE.MeshPhysicalMaterial({
    color, metalness: 0.1, roughness: 0.22, clearcoat: 1, clearcoatRoughness: 0.08,
    emissive: color, emissiveIntensity: 0.12,
  });
  const white = new THREE.MeshStandardMaterial({
    color: '#ffffff', roughness: 0.4, emissive: '#ffffff', emissiveIntensity: 1.4,
  });
  group.add(plate(outline(1), { z: -0.22, depth: 0.3, bevel: 0.09, material: metal }));
  group.add(plate(outline(0.84), { z: 0.16, depth: 0.03, bevel: 0.05, material: enamel }));
  for (const symbol of symbols) group.add(plate(symbol, { z: 0.24, depth: 0.05, bevel: 0.025, material: white }));
  group.userData.anchors = {};
  return group;
}

export const POWER_UPS = Object.keys(KINDS);
export const POWER_UP_MODELS = Object.fromEntries(POWER_UPS.map((kind) => [`power-${kind}`, () => build(kind)]));
