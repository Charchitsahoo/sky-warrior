import * as THREE from 'three';
import { curve, loft, wing } from './geometry.js';
import { mesh, missile, tube } from './aircraft.js';
import { skin } from './paint.js';

/*
 * Original enemy aircraft. They share dark metal and crimson markings, and each has an
 * outline you can recognise at a glance. Axes are the same as in aircraft.js.
 */

const RED = '#d3202f';
const BONE = '#e6dfd2';

/** Paint schemes: main colour, underside, markings and the thin lines beside them. */
const CRIMSON = { base: '#4a505d', belly: '#2f343f', mark: RED, trim: BONE, glass: '#6b2a12' };
/** The other way round, so a flying bomb can never be taken for a fighter. */
const WARNING = { base: '#b3202c', belly: '#6d141d', mark: '#2a2d36', trim: BONE, glass: '#ff4a2a' };
/** The best pilots fly black and gold. */
const GILDED = { base: '#262b3a', belly: '#151824', mark: '#e3a72c', trim: '#fff0c4', glass: '#c98a1c' };

/** The colour of everything that is about to fire, in the pictures and in the game. */
export const DANGER = '#ff3d9a';

const cache = new Map();
export function materials(scheme = CRIMSON) {
  const known = cache.get(scheme);
  if (known) return known;
  const { base: DARK, belly: BELLY, mark: RED, trim: BONE } = scheme;
  const band = (ctx, points, style) => {
    ctx.fillStyle = style;
    ctx.beginPath();
    points.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
    ctx.closePath();
    ctx.fill();
  };
  const hull = skin(2048, 1024, 101, {
    base: DARK,
    columns: [0.08, 0.18, 0.29, 0.4, 0.52, 0.63, 0.75, 0.87],
    rows: [0.12, 0.25, 0.37, 0.5, 0.63, 0.75, 0.88],
    art: (ctx, w, h) => {
      const g = ctx.createLinearGradient(0, 0, 0, h);
      for (const [at, style] of [[0, BELLY], [0.2, BELLY], [0.32, DARK], [0.68, DARK], [0.8, BELLY], [1, BELLY]]) g.addColorStop(at, style);
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);
      // Crimson nose and a slash behind the cockpit.
      ctx.fillStyle = RED;
      ctx.fillRect(0, 0, w * 0.085, h);
      band(ctx, [[w * 0.47, 0], [w * 0.54, 0], [w * 0.6, h * 0.5], [w * 0.54, h], [w * 0.47, h], [w * 0.53, h * 0.5]], RED);
      ctx.fillStyle = BONE;
      ctx.fillRect(w * 0.085, 0, w * 0.008, h);
    },
  });
  const panel = (seed, art) =>
    skin(1024, 1024, seed, { base: DARK, columns: [0.25, 0.48, 0.72], rows: [0.2, 0.42, 0.64, 0.84], streaks: 70, art });
  const wingSkin = panel(131, (ctx, w, h) => {
    band(ctx, [[0, h * 0.72], [w, h * 0.62], [w, h * 0.8], [0, h * 0.9]], RED);
    band(ctx, [[0, h * 0.92], [w, h * 0.82], [w, h * 0.84], [0, h * 0.94]], BONE);
  });
  const finSkin = panel(151, (ctx, w, h) => {
    band(ctx, [[0, h * 0.42], [w, h * 0.3], [w, h], [0, h]], RED);
    band(ctx, [[0, h * 0.36], [w, h * 0.24], [w, h * 0.27], [0, h * 0.39]], BONE);
  });
  const plain = panel(171);
  const metal = new THREE.MeshStandardMaterial({ color: '#53565d', metalness: 0.95, roughness: 0.38, side: THREE.DoubleSide });
  const metalDark = new THREE.MeshStandardMaterial({ color: '#24262c', metalness: 0.85, roughness: 0.55, side: THREE.DoubleSide });
  const black = new THREE.MeshStandardMaterial({ color: '#08090c', roughness: 0.9, side: THREE.DoubleSide });
  const glass = new THREE.MeshPhysicalMaterial({
    color: scheme.glass, metalness: 0.3, roughness: 0.04, clearcoat: 1, envMapIntensity: 2.6,
  });
  const white = new THREE.MeshStandardMaterial({ color: '#b9b7b2', metalness: 0.2, roughness: 0.5 });
  const orangePaint = new THREE.MeshStandardMaterial({ color: RED, roughness: 0.5 });
  const flame = new THREE.MeshBasicMaterial({ color: '#ffb066', side: THREE.DoubleSide, toneMapped: false });
  const danger = new THREE.MeshBasicMaterial({ color: DANGER, side: THREE.DoubleSide, toneMapped: false });
  const made = { hull, wingSkin, finSkin, plain, metal, metalDark, black, glass, white, orangePaint, flame, danger };
  cache.set(scheme, made);
  return made;
}

export const body = (from, to, width, top, bottom, centerY = () => 0, n = 2.3) =>
  loft({ from, to, width: curve(width), top: curve(top), bottom: curve(bottom), centerY, n: () => n, steps: 130, around: 72 });

export function surface(group, options, material, [x, y, z], tilt) {
  const g = new THREE.Group();
  for (const part of wing(options)) g.add(mesh(part, material));
  g.position.set(x, y, z);
  g.rotation.x = tilt;
  group.add(g);
}

/** Housing, ribbed nozzle and a bright disc deep inside it. */
export function engine(group, m, { x, y, z, radius, length }) {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  g.add(tube([[length, radius * 0.8], [length * 0.6, radius], [0, radius * 0.96], [-radius * 0.2, radius * 0.86]], m.plain, 48));
  g.add(tube([[-radius * 0.2, radius * 0.86], [-radius * 1.3, radius * 0.66]], m.metal, 40));
  g.add(tube([[-radius * 0.1, radius * 0.8], [-radius * 1.28, radius * 0.6]], m.metalDark, 40));
  const disc = new THREE.Mesh(new THREE.CircleGeometry(radius * 0.72, 32), m.flame);
  disc.rotation.y = -Math.PI / 2;
  disc.position.x = -radius * 0.35;
  g.add(disc);
  group.add(g);
}

export const canopy = (m, from, to, width, height, y) =>
  mesh(
    loft({
      from,
      to,
      width: curve([[from, 0.02], [from * 0.7 + to * 0.3, width], [from * 0.35 + to * 0.65, width * 0.9], [to, 0.04]]),
      top: curve([[from, 0.02], [from * 0.65 + to * 0.35, height], [from * 0.35 + to * 0.65, height * 0.85], [to, 0.05]]),
      bottom: () => 0.05,
      centerY: () => y,
      n: () => 2,
      steps: 50,
      around: 48,
    }),
    m.glass,
  );

/** Small and quick: a tailless dart with one engine and one tall fin. */
function buildScout() {
  const m = materials();
  const jet = new THREE.Group();
  jet.add(mesh(body(6.2, -4.4,
    [[6.2, 0.02], [5, 0.26], [3, 0.52], [0, 0.72], [-3, 0.66], [-4.4, 0.56]],
    [[6.2, 0.02], [5, 0.24], [3, 0.5], [0, 0.72], [-3, 0.66], [-4.4, 0.56]],
    [[6.2, 0.02], [5, 0.22], [3, 0.42], [0, 0.6], [-3, 0.6], [-4.4, 0.54]]), m.hull));
  jet.add(canopy(m, 3.9, 0.7, 0.36, 0.52, 0.42));
  for (const side of [1, -1]) {
    surface(jet, { span: 3.7, side, lead: (s) => 1.9 - s * 1.45, trail: (s) => -4 - s * 0.05, thick: (s) => 0.15 - 0.03 * s }, m.wingSkin, [0, -0.1, side * 0.5], side * 0.06);
    surface(jet, { span: 1.15, side, lead: (s) => 3.7 - s * 0.9, trail: (s) => 2.7 - s * 0.55, thick: () => 0.05 }, m.plain, [0, 0.1, side * 0.4], side * 0.1);
    // Air intakes hug the body below the cockpit.
    jet.add(mesh(loft({
      from: 2.1, to: -1.6, width: () => 0.26, top: () => 0.34, bottom: () => 0.34, centerY: () => -0.1,
      centerZ: curve([[2.1, side * 0.72], [-1.6, side * 0.52]]), n: () => 4, steps: 30, around: 40,
    }), m.plain));
    const mouth = mesh(new THREE.CircleGeometry(0.25, 24), m.black);
    mouth.rotation.y = Math.PI / 2;
    mouth.position.set(2.115, -0.1, side * 0.72);
    jet.add(mouth);
  }
  surface(jet, { span: 2.5, side: 1, lead: (s) => -1 - s * 1.15, trail: (s) => -4.1 - s * 0.35, thick: (s) => 0.1 - 0.025 * s }, m.finSkin, [0, 0.45, 0], -Math.PI / 2);
  engine(jet, m, { x: -4.3, y: 0, z: 0, radius: 0.58, length: 1.4 });
  jet.userData.anchors = { nozzle: new THREE.Vector3(-5.05, 0, 0), nose: new THREE.Vector3(6.2, 0, 0) };
  return jet;
}

/** Fast and aggressive: a long nose and wings that sweep forwards. */
function buildInterceptor() {
  const m = materials();
  const jet = new THREE.Group();
  jet.add(mesh(body(9.4, -5.6,
    [[9.4, 0.02], [8, 0.26], [5.4, 0.56], [2, 0.98], [-2, 1.5], [-5.6, 1.36]],
    [[9.4, 0.02], [8, 0.22], [5.4, 0.54], [2, 0.86], [-2, 0.72], [-5.6, 0.46]],
    [[9.4, 0.02], [8, 0.2], [5.4, 0.44], [2, 0.6], [-2, 0.66], [-5.6, 0.5]], () => 0, 2.5), m.hull));
  jet.add(canopy(m, 6.4, 2.2, 0.42, 0.66, 0.44));
  for (const side of [1, -1]) {
    surface(jet, { span: 4.9, side, lead: (s) => -0.6 + s * 0.62, trail: (s) => -4.4 + s * 0.98, thick: (s) => 0.17 - 0.026 * s }, m.wingSkin, [0, 0, side * 1.2], side * 0.03);
    surface(jet, { span: 1.9, side, lead: (s) => 4.4 - s * 0.95, trail: (s) => 2.7 - s * 0.6, thick: () => 0.055 }, m.plain, [0, 0.2, side * 0.6], side * 0.06);
    surface(jet, { span: 2.7, side, lead: (s) => -2.5 - s * 1.05, trail: (s) => -5.6 - s * 0.5, thick: (s) => 0.1 - 0.024 * s }, m.finSkin, [0, 0.35, side * 1.1], -side * (Math.PI / 2 - 0.34));
    engine(jet, m, { x: -5.4, y: -0.02, z: side * 0.76, radius: 0.64, length: 2 });
    const store = missile(m);
    store.position.set(0.1, -0.5, side * 3.4);
    jet.add(store);
    jet.add(mesh(loft({
      from: 3.2, to: -1.5, width: () => 0.4, top: () => 0.42, bottom: () => 0.42, centerY: () => -0.32,
      centerZ: () => side * 1.05, n: () => 5, shear: (x, y) => (x > 2 ? -0.7 * (y + 0.32) : 0), steps: 30, around: 40,
    }), m.plain));
    const mouth = mesh(new THREE.PlaneGeometry(0.66, 0.74), m.black);
    mouth.rotation.set(0, Math.PI / 2, 0);
    mouth.position.set(3.14, -0.32, side * 1.05);
    jet.add(mouth);
  }
  jet.userData.anchors = { nozzle: new THREE.Vector3(-6.2, 0, 0), nose: new THREE.Vector3(9.4, 0, 0) };
  return jet;
}

/** Slow and tough: a deep hull, four engines under a high wing, and a T-shaped tail. */
function buildBomber() {
  const m = materials();
  const jet = new THREE.Group();
  jet.add(mesh(body(10.2, -10.6,
    [[10.2, 0.3], [9.2, 1.05], [7, 1.62], [2, 1.8], [-4, 1.66], [-8, 0.9], [-10.6, 0.2]],
    [[10.2, 0.25], [9.2, 0.85], [7, 1.5], [2, 1.7], [-4, 1.55], [-8, 1.05], [-10.6, 0.5]],
    [[10.2, 0.25], [9.2, 0.95], [7, 1.45], [2, 1.6], [-4, 1.35], [-8, 0.45], [-10.6, 0.05]], () => 0, 2.7), m.hull));
  jet.add(canopy(m, 9.1, 5.6, 0.95, 0.9, 0.95));
  // Glazed bomb-aimer's window under the nose, and a gun bulge on the back.
  const chin = mesh(new THREE.SphereGeometry(0.72, 32, 24), m.glass);
  chin.position.set(8.4, -0.75, 0);
  const turret = mesh(new THREE.SphereGeometry(0.7, 32, 24), m.metalDark);
  turret.position.set(-2.6, 1.55, 0);
  jet.add(chin, turret);
  for (const dz of [-0.2, 0.2]) {
    const barrel = tube([[1.9, 0.05], [0, 0.07]], m.metal, 12);
    barrel.position.set(-2.2, 1.85, dz);
    barrel.rotation.z = 0.12;
    jet.add(barrel);
  }
  for (const side of [1, -1]) {
    surface(jet, { span: 10.5, side, lead: (s) => 3 - s * 0.42, trail: (s) => -2.2 - s * 0.12, thick: (s) => 0.4 - 0.03 * s }, m.wingSkin, [0, 1.25, side * 1.2], -side * 0.04);
    for (const [x, z] of [[1.7, 3.9], [0.7, 6.9]]) {
      engine(jet, m, { x: x - 1.8, y: 0.35, z: side * z, radius: 0.72, length: 3.4 });
      const mouth = mesh(new THREE.CircleGeometry(0.52, 28), m.black);
      mouth.rotation.y = Math.PI / 2;
      mouth.position.set(x + 1.62, 0.35, side * z);
      jet.add(mouth);
    }
    surface(jet, { span: 3.8, side, lead: (s) => -9.4 - s * 0.45, trail: (s) => -11.9 - s * 0.15, thick: () => 0.12 }, m.wingSkin, [0, 4.55, 0], 0);
  }
  surface(jet, { span: 4, side: 1, lead: (s) => -6.6 - s * 0.75, trail: (s) => -10.6 - s * 0.32, thick: () => 0.2 }, m.finSkin, [0, 0.6, 0], -Math.PI / 2);
  jet.userData.anchors = {
    nozzle: new THREE.Vector3(-0.9, 0.35, 5.4),
    nose: new THREE.Vector3(10.2, 0, 0),
  };
  return jet;
}

/** A flying bomb: a fat red body, a striped warhead with an eye, and one huge engine. */
function buildKamikaze() {
  const m = materials(WARNING);
  const jet = new THREE.Group();
  jet.add(mesh(body(3.2, -3.4,
    [[3.2, 0.9], [1.5, 1.06], [-1, 1], [-3.4, 0.8]],
    [[3.2, 0.9], [1.5, 1.06], [-1, 1], [-3.4, 0.8]],
    [[3.2, 0.9], [1.5, 1.06], [-1, 1], [-3.4, 0.8]]), m.hull));
  // The warhead: dark and pale rings, then the fuse.
  const rings = [[3.2, 0.93], [3.55, 0.96], [3.9, 0.95], [4.25, 0.89], [4.6, 0.77], [4.9, 0.58]];
  rings.slice(0, -1).forEach(([x, r], i) => {
    const [x2, r2] = rings[i + 1];
    jet.add(tube([[x2, r2], [x, r]], i % 2 ? m.white : m.metalDark, 48));
  });
  jet.add(tube([[5.15, 0.3], [4.9, 0.58]], m.metalDark, 40));
  const eye = new THREE.Mesh(new THREE.SphereGeometry(0.34, 32, 24), m.danger);
  eye.position.x = 5.1;
  jet.add(eye);
  jet.add(tube([[6.3, 0.02], [5.2, 0.07]], m.metal, 12));
  for (let i = 0; i < 4; i++) {
    const pivot = new THREE.Group();
    pivot.rotation.x = Math.PI / 4 + (i * Math.PI) / 2;
    surface(pivot, { span: 2.5, side: 1, lead: (s) => 0.6 - s * 1.15, trail: (s) => -3.2 - s * 0.42, thick: (s) => 0.13 - 0.03 * s }, m.wingSkin, [0, 0, 0.75], 0);
    surface(pivot, { span: 0.8, side: 1, lead: (s) => 2.6 - s * 0.9, trail: (s) => 1.5 - s * 0.3, thick: () => 0.06 }, m.plain, [0, 0, 0.9], 0);
    // Boosters between the fins.
    const booster = tube([[0.4, 0.02], [0, 0.2], [-2.6, 0.24], [-3, 0.17]], m.metalDark, 24);
    booster.rotation.x = Math.PI / 4;
    booster.position.set(-0.4, Math.cos((i * Math.PI) / 2) * 1.12, Math.sin((i * Math.PI) / 2) * 1.12);
    jet.add(pivot, booster);
  }
  engine(jet, m, { x: -3.3, y: 0, z: 0, radius: 0.86, length: 1 });
  jet.userData.anchors = { nozzle: new THREE.Vector3(-4.4, 0, 0), nose: new THREE.Vector3(5.4, 0, 0) };
  return jet;
}

/** The ace: a flat black manta with gold edges, cranked wings and two leaning fins. */
function buildElite() {
  const m = materials(GILDED);
  const jet = new THREE.Group();
  jet.add(mesh(body(9.6, -5.4,
    [[9.6, 0.02], [8, 0.34], [5, 0.86], [1.5, 1.9], [-2.5, 2.2], [-5.4, 1.7]],
    [[9.6, 0.02], [8, 0.24], [5, 0.58], [1.5, 0.82], [-2.5, 0.62], [-5.4, 0.34]],
    [[9.6, 0.02], [8, 0.18], [5, 0.38], [1.5, 0.52], [-2.5, 0.54], [-5.4, 0.36]], () => 0, 1.9), m.hull));
  jet.add(canopy(m, 6.8, 2.4, 0.46, 0.62, 0.42));
  for (const side of [1, -1]) {
    // The front edge has a kink: steep near the body, flat further out.
    const lead = (s) => (s < 1.9 ? 3.6 - s * 2.1 : -0.39 - (s - 1.9) * 0.85);
    const trail = (s) => (s < 2.8 ? -4.6 + s * 0.55 : -3.06 - (s - 2.8) * 0.9);
    surface(jet, { span: 5.8, side, lead, trail, thick: (s) => 0.2 - 0.028 * s, steps: 60 }, m.wingSkin, [0, 0, side * 1.1], side * 0.02);
    surface(jet, { span: 1.7, side, lead: (s) => 5 - s * 1.1, trail: (s) => 3.7 - s * 0.7, thick: () => 0.055 }, m.wingSkin, [0, 0.12, side * 0.7], side * 0.12);
    surface(jet, { span: 2.6, side, lead: (s) => -2 - s * 1.1, trail: (s) => -5 - s * 0.62, thick: (s) => 0.1 - 0.024 * s }, m.finSkin, [0, 0.35, side * 1.45], -side * (Math.PI / 2 - 0.55));
    engine(jet, m, { x: -5.2, y: 0, z: side * 0.82, radius: 0.6, length: 1.9 });
    // Glowing guns in the wing roots.
    const gun = tube([[2.9, 0.05], [1.2, 0.12], [-0.6, 0.12]], m.metalDark, 20);
    gun.position.set(0, -0.16, side * 2.2);
    const light = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.07, 0.09), m.danger);
    light.position.set(-0.4, 0.62, side * 1.35);
    light.rotation.z = -0.06;
    jet.add(gun, light);
  }
  jet.userData.anchors = { nozzle: new THREE.Vector3(-6, 0, 0), nose: new THREE.Vector3(9.6, 0, 0) };
  return jet;
}

function buildMissile() {
  const group = new THREE.Group();
  const m = { ...materials() };
  m.white = new THREE.MeshStandardMaterial({ color: '#eef2f5', metalness: 0.1, roughness: 0.4 });
  m.orangePaint = new THREE.MeshStandardMaterial({ color: '#f07f2e', roughness: 0.5 });
  group.add(missile(m));
  group.userData.anchors = { nozzle: new THREE.Vector3(-1.45, 0, 0), nose: new THREE.Vector3(1.75, 0, 0) };
  return group;
}

/** The enemy's missile: thicker, black, with a red nose. */
function buildRocket() {
  const m = { ...materials() };
  const group = new THREE.Group();
  m.white = new THREE.MeshStandardMaterial({ color: '#30333d', metalness: 0.4, roughness: 0.45 });
  m.metalDark = new THREE.MeshStandardMaterial({ color: '#e02a48', emissive: '#a01030', roughness: 0.4 });
  const model = missile(m);
  model.scale.set(1, 1.5, 1.5);
  group.add(model);
  group.userData.anchors = { nozzle: new THREE.Vector3(-1.45, 0, 0), nose: new THREE.Vector3(1.75, 0, 0) };
  return group;
}

/** Torn pieces for the moment an aircraft breaks apart. */
function buildDebris(index) {
  const m = materials();
  const group = new THREE.Group();
  const jagged = (points, depth, material) => {
    const shape = new THREE.Shape();
    points.forEach(([x, y], i) => (i ? shape.lineTo(x, y) : shape.moveTo(x, y)));
    const geometry = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: true, bevelSize: 0.03, bevelThickness: 0.03, bevelSegments: 1 });
    geometry.translate(0, 0, -depth / 2);
    // The paint image covers one square, so the shape is fitted into it.
    const uv = geometry.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 0.3 + 0.5, uv.getY(i) * 0.3 + 0.62);
    return mesh(geometry, material);
  };
  const pieces = [
    () => jagged([[-1.4, -0.5], [-0.7, 0.1], [-0.9, 0.7], [0.1, 0.9], [0.5, 0.5], [1.4, 0.4], [1.0, -0.2], [0.3, -0.7], [-0.4, -0.4]], 0.16, m.wingSkin),
    () => jagged([[-0.9, -1.1], [-1, 0.2], [-0.4, 1.3], [0.2, 0.7], [0.4, 1.1], [0.8, 0], [0.5, -0.9], [0, -0.6]], 0.12, m.finSkin),
    () => tube([[0.7, 0.62], [0.2, 0.74], [-0.5, 0.7], [-0.9, 0.5]], m.metal, 9),
    () => jagged([[-0.8, -0.4], [-0.5, 0.5], [0.1, 0.3], [0.7, 0.7], [0.9, -0.2], [0.2, -0.6]], 0.3, m.plain),
  ];
  const piece = pieces[index]();
  piece.rotation.set(0.5 + index * 0.35, 0.5 - index * 0.3, 0.3 * index);
  group.add(piece);
  group.userData.anchors = {};
  return group;
}

export const MODELS = {
  scout: buildScout,
  interceptor: buildInterceptor,
  bomber: buildBomber,
  kamikaze: buildKamikaze,
  elite: buildElite,
  rocket: buildRocket,
  missile: buildMissile,
  'debris-0': () => buildDebris(0),
  'debris-1': () => buildDebris(1),
  'debris-2': () => buildDebris(2),
  'debris-3': () => buildDebris(3),
};
