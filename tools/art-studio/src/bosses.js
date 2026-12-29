import * as THREE from 'three';
import { mesh, tube } from './aircraft.js';
import { body, canopy, engine, materials, surface } from './enemies.js';
import { curve, loft } from './geometry.js';

/*
 * The two bosses, both original. Axes are the same as in aircraft.js. The anchors named
 * `gun-…` are the places where the game lets their shots begin.
 */

/** A block with slanted edges. */
function plate(material, [length, height, depth], [x, y, z], slant = 0.25) {
  const shape = new THREE.Shape();
  const [l, h] = [length / 2, height / 2];
  shape.moveTo(-l, -h);
  shape.lineTo(l - slant, -h);
  shape.lineTo(l, -h + slant);
  shape.lineTo(l, h - slant);
  shape.lineTo(l - slant, h);
  shape.lineTo(-l + slant, h);
  shape.lineTo(-l, h - slant);
  const geometry = new THREE.ExtrudeGeometry(shape, {
    depth, bevelEnabled: true, bevelSize: 0.05, bevelThickness: 0.05, bevelSegments: 2,
  });
  geometry.translate(0, 0, -depth / 2);
  const uv = geometry.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 0.12 + 0.4, uv.getY(i) * 0.12 + 0.3);
  const block = mesh(geometry, material);
  block.position.set(x, y, z);
  return block;
}

/** A gun turret: ring, armoured dome and two long barrels. `down` hangs it upside down. */
function turret(group, m, [x, y, z], { size = 1, tilt = 0, down = false, turn = 0 }) {
  const g = new THREE.Group();
  const ring = mesh(new THREE.CylinderGeometry(0.95, 1.1, 0.4, 40), m.metalDark);
  const dome = mesh(new THREE.SphereGeometry(0.86, 40, 24, 0, Math.PI * 2, 0, Math.PI / 2), m.plain);
  dome.position.y = 0.16;
  dome.scale.set(1.15, 0.95, 1);
  g.add(ring, dome);
  const guns = new THREE.Group();
  guns.position.set(0.35, 0.46, 0);
  guns.rotation.z = tilt;
  for (const dz of [-0.3, 0.3]) {
    const barrel = tube([[3.1, 0.1], [3, 0.16], [2.6, 0.16], [2.55, 0.1], [0.4, 0.13], [0, 0.2]], m.metal, 20);
    barrel.position.z = dz;
    const mouth = new THREE.Mesh(new THREE.CircleGeometry(0.085, 16), m.danger);
    mouth.rotation.y = Math.PI / 2;
    mouth.position.set(3.11, 0, dz);
    guns.add(barrel, mouth);
  }
  g.add(guns);
  g.position.set(x, y, z);
  g.scale.setScalar(size);
  g.rotation.set(down ? Math.PI : 0, turn, 0);
  group.add(g);
}

/** Boss 1: a flying fortress with armour plates, four turrets and six engines. */
function buildIronclad() {
  const m = materials();
  const jet = new THREE.Group();
  jet.add(mesh(body(12, -11.6,
    [[12, 0.5], [11, 1.5], [8, 2.3], [1, 2.6], [-6, 2.3], [-11.6, 1]],
    [[12, 0.4], [11, 1], [8, 1.7], [1, 2.1], [-6, 1.8], [-11.6, 1.1]],
    [[12, 0.6], [11, 1.4], [8, 2], [1, 2.3], [-6, 1.7], [-11.6, 0.2]], () => 0, 4), m.hull));

  // A keel below, with the bay that launches drones.
  jet.add(plate(m.plain, [11, 1.2, 2.6], [0.6, -2.5, 0], 0.5));
  for (const side of [1, -1]) {
    const bay = new THREE.Mesh(new THREE.BoxGeometry(5.2, 0.34, 0.06), m.danger);
    bay.position.set(0.2, -2.5, side * 1.36);
    jet.add(bay);
    for (let i = 0; i < 6; i++) jet.add(plate(m.metalDark, [0.14, 0.56, 0.12], [-2.4 + i * 1.05, -2.5, side * 1.4], 0.03));
  }

  // The bridge: two storeys and a band of lit windows.
  jet.add(plate(m.plain, [5.4, 1.5, 2.6], [-2.6, 2.5, 0], 0.6));
  jet.add(plate(m.wingSkin, [3.2, 1.3, 2], [-3, 3.7, 0], 0.5));
  for (const side of [1, -1]) {
    for (let i = 0; i < 5; i++) {
      const pane = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.3, 0.06), m.flame);
      pane.position.set(-4.1 + i * 0.56, 3.85, side * 1.06);
      jet.add(pane);
    }
  }
  const front = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.3, 1.5), m.flame);
  front.position.set(-1.34, 3.85, 0);
  jet.add(front);
  for (const [x, height] of [[-3.8, 2.4], [-3.2, 1.7], [-4.3, 1.4]]) {
    const mast = mesh(new THREE.CylinderGeometry(0.035, 0.06, height, 10), m.metal);
    mast.position.set(x, 4.3 + height / 2, 0);
    jet.add(mast);
  }
  const dish = mesh(new THREE.SphereGeometry(0.62, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2.4), m.metalDark);
  dish.position.set(-2.3, 4.5, 0);
  dish.rotation.z = -1.1;
  jet.add(dish);

  for (const side of [1, -1]) {
    // Armour bolted to the flanks.
    for (const [x, length, y, height] of [[7.2, 3.4, 0.1, 2], [3.4, 3.6, 0.05, 2.4], [-0.7, 3.8, 0, 2.5], [-5, 4, 0, 2.2]]) {
      jet.add(plate(m.wingSkin, [length, height, 0.35], [x, y, side * (x > 6 ? 2.3 : 2.55)], 0.4));
    }
    // High wings with three engines each.
    surface(jet, { span: 9.6, side, lead: (s) => 3.4 - s * 0.36, trail: (s) => -3.8 + s * 0.06, thick: (s) => 0.62 - 0.045 * s }, m.wingSkin, [0, 1.3, side * 2.3], -side * 0.03);
    for (const [x, z] of [[2.2, 4.3], [1.4, 7], [0.6, 9.7]]) {
      engine(jet, m, { x: x - 3.4, y: 0.25, z: side * z, radius: 0.94, length: 4.4 });
      const mouth = mesh(new THREE.CircleGeometry(0.7, 32), m.black);
      mouth.rotation.y = Math.PI / 2;
      mouth.position.set(x + 1.02, 0.25, side * z);
      const hub = tube([[0.7, 0.02], [0.2, 0.2], [0, 0.24]], m.metal, 20);
      hub.position.set(x + 0.98, 0.25, side * z);
      jet.add(mouth, hub);
    }
    // Two tail fins, joined by a low tail wing.
    surface(jet, { span: 4.6, side, lead: (s) => -7.6 - s * 0.7, trail: (s) => -12 - s * 0.24, thick: (s) => 0.24 - 0.03 * s }, m.finSkin, [0, 0.9, side * 2.1], -side * (Math.PI / 2 - 0.18));
    surface(jet, { span: 5, side, lead: (s) => -8.4 - s * 0.4, trail: (s) => -11.4 - s * 0.16, thick: () => 0.17 }, m.wingSkin, [0, 0.7, side * 1], side * 0.03);
    // Boxes that hold the homing rockets.
    jet.add(plate(m.metalDark, [2.6, 1.1, 0.9], [5, -1.5, side * 2.9], 0.12));
    for (const dy of [-0.25, 0.25]) {
      for (const dz of [-0.22, 0.22]) {
        const tip = tube([[0.55, 0.01], [0.3, 0.13], [0, 0.18]], m.orangePaint, 16);
        tip.position.set(6.3, -1.5 + dy, side * 2.9 + dz);
        jet.add(tip);
      }
    }
  }

  // The ram at the front, and the main gun below it.
  jet.add(tube([[14.2, 0.05], [13.4, 0.34], [12.2, 0.62], [11.4, 0.7]], m.metal, 32));
  turret(jet, m, [6.6, 1.75, 0], { size: 1.15, tilt: 0.1 });
  turret(jet, m, [2, 2.05, 0], { size: 1, tilt: 0.24 });
  turret(jet, m, [8, -2, 0], { size: 1.1, tilt: 0.02, down: true });
  turret(jet, m, [-6.4, -1.75, 0], { size: 1, tilt: 0.14, down: true });
  jet.userData.anchors = {
    nozzle: new THREE.Vector3(-3.2, 0.25, 7),
    nose: new THREE.Vector3(14.2, 0, 0),
    'gun-top': new THREE.Vector3(10.4, 2.6, 0),
    'gun-bridge': new THREE.Vector3(5.3, 3.3, 0),
    'gun-chin': new THREE.Vector3(11.6, -2.5, 0),
    'gun-tail': new THREE.Vector3(-3, -2.6, 0),
    rockets: new THREE.Vector3(6.4, -1.5, 2.9),
    bay: new THREE.Vector3(0.2, -3.1, 1.4),
  };
  return jet;
}

/** Boss 2: black glass, blades that sweep forwards, and a bare reactor between two prongs. */
function buildObsidian() {
  const m = materials();
  const jet = new THREE.Group();
  const shell = new THREE.MeshPhysicalMaterial({
    color: '#2e2352', metalness: 0.55, roughness: 0.22, clearcoat: 1, clearcoatRoughness: 0.08,
    envMapIntensity: 1.7, flatShading: true, side: THREE.DoubleSide,
  });
  const inner = new THREE.MeshStandardMaterial({ color: '#4d4366', metalness: 0.9, roughness: 0.34, side: THREE.DoubleSide });
  const light = m.danger;
  const core = new THREE.MeshBasicMaterial({ color: '#ffd9ec', toneMapped: false });
  const faceted = (options) => mesh(loft({ n: () => 1.15, centerY: () => 0, steps: 16, around: 8, ...options }), shell);

  jet.add(faceted({
    from: 3.4, to: -8.6,
    width: curve([[3.4, 1.3], [0, 2.1], [-4, 1.9], [-8.6, 0.5]]),
    top: curve([[3.4, 0.7], [0, 1.5], [-4, 1.35], [-8.6, 0.3]]),
    bottom: curve([[3.4, 0.6], [0, 1.15], [-4, 1], [-8.6, 0.3]]),
  }));
  for (const side of [1, -1]) {
    // The two prongs with the lance between them.
    jet.add(faceted({
      from: 12.4, to: -1,
      width: curve([[12.4, 0.02], [9, 0.34], [4, 0.62], [-1, 0.5]]),
      top: curve([[12.4, 0.02], [9, 0.42], [4, 0.85], [-1, 0.6]]),
      bottom: curve([[12.4, 0.02], [9, 0.36], [4, 0.72], [-1, 0.6]]),
      centerZ: curve([[12.4, side * 0.95], [8, side * 1.35], [3, side * 1.5], [-1, side * 1.1]]),
      centerY: curve([[12.4, -0.25], [6, 0], [-1, 0]]),
    }));
    const rail = new THREE.Mesh(new THREE.BoxGeometry(6.6, 0.1, 0.08), light);
    rail.position.set(7.2, 0.02, side * 0.86);
    rail.rotation.y = side * 0.05;
    jet.add(rail);

    // Large blades that sweep forwards, with burning edges.
    const lead = (s) => 0.6 + s * 0.62;
    const trail = (s) => -5 + s * 1.12;
    surface(jet, { span: 7.6, side, lead, trail, thick: (s) => 0.26 - 0.03 * s, steps: 12, chord: 6 }, shell, [0, 0.1, side * 1.7], side * 0.12);
    surface(jet, { span: 7.4, side, lead: (s) => trail(s) + 0.26, trail: (s) => trail(s) - 0.06, thick: () => 0.07 }, light, [0, 0.1, side * 1.7], side * 0.12);
    // Fins above and below, like a claw.
    surface(jet, { span: 4.8, side, lead: (s) => -2.6 - s * 0.5, trail: (s) => -7.4 - s * 0.15, thick: (s) => 0.2 - 0.03 * s, steps: 12, chord: 6 }, shell, [0, 0.8, side * 1.1], -side * (Math.PI / 2 - 0.5));
    surface(jet, { span: 4.6, side, lead: (s) => -7.1 - s * 0.16, trail: (s) => -7.42 - s * 0.15, thick: () => 0.06 }, light, [0, 0.8, side * 1.1], -side * (Math.PI / 2 - 0.5));
    surface(jet, { span: 3, side, lead: (s) => -2.4 - s * 0.7, trail: (s) => -6 - s * 0.3, thick: (s) => 0.16 - 0.03 * s, steps: 12, chord: 6 }, shell, [0, -0.6, side * 1], side * (Math.PI / 2 - 0.7));
    engine(jet, { ...m, plain: inner, flame: light }, { x: -7.8, y: 0.05, z: side * 0.95, radius: 0.72, length: 2.2 });

    // Ribs that hold the reactor.
    for (const x of [1.6, 2.6, 3.6]) {
      const rib = mesh(new THREE.BoxGeometry(0.2, 0.9, 1), inner);
      rib.position.set(x, 0.1, side * 0.95);
      rib.rotation.x = side * 0.5;
      jet.add(rib);
    }
    const seam = new THREE.Mesh(new THREE.BoxGeometry(5.4, 0.08, 0.08), light);
    seam.position.set(-2.4, 1.02, side * 0.95);
    seam.rotation.z = 0.05;
    jet.add(seam);
  }
  const reactor = new THREE.Mesh(new THREE.SphereGeometry(0.72, 32, 24), core);
  reactor.position.set(3.4, 0.25, 0);
  jet.add(reactor);
  for (const [radius, x, thick] of [[1.18, 3.4, 0.09], [1, 4.2, 0.06], [0.8, 5, 0.05]]) {
    const hoop = new THREE.Mesh(new THREE.TorusGeometry(radius, thick, 12, 48), light);
    hoop.position.set(x, 0.2, 0);
    hoop.rotation.y = Math.PI / 2;
    jet.add(hoop);
  }
  const visor = canopy(m, 1.6, -2.4, 0.62, 0.62, 1.2);
  visor.material = new THREE.MeshPhysicalMaterial({ color: '#ff5fae', emissive: '#8a1450', metalness: 0.4, roughness: 0.05, clearcoat: 1, envMapIntensity: 2 });
  jet.add(visor);
  jet.userData.anchors = {
    nozzle: new THREE.Vector3(-8.7, 0.05, 0),
    nose: new THREE.Vector3(12.4, -0.25, 0),
    core: new THREE.Vector3(3.4, 0.25, 0),
    'gun-near': new THREE.Vector3(5.2, 0.9, 9),
    'gun-far': new THREE.Vector3(5.2, 0.9, -9),
  };
  return jet;
}

export const BOSS_MODELS = { ironclad: buildIronclad, obsidian: buildObsidian };
