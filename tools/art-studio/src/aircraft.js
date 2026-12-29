import * as THREE from 'three';
import { curve, loft, wing } from './geometry.js';
import { LIVERY, skin } from './paint.js';

/*
 * "Kestrel", an original fighter. It is not based on a real aircraft type.
 * Axes: +x is the nose, +y is up, +z is the right wing. One unit is one metre.
 */

export const mesh = (geometry, material) => {
  const m = new THREE.Mesh(geometry, material);
  m.castShadow = true;
  m.receiveShadow = true;
  return m;
};

function materials() {
  const { light, mid, navy, blue, orange } = LIVERY;
  const band = (ctx, points, style) => {
    ctx.fillStyle = style;
    ctx.beginPath();
    points.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
    ctx.closePath();
    ctx.fill();
  };

  const body = skin(4096, 2048, 7, {
    base: light,
    columns: [0.035, 0.105, 0.17, 0.235, 0.3, 0.36, 0.43, 0.5, 0.565, 0.63, 0.7, 0.78, 0.86, 0.93],
    rows: [0.07, 0.15, 0.21, 0.28, 0.35, 0.41, 0.46, 0.54, 0.59, 0.65, 0.72, 0.79, 0.85, 0.93],
    art: (ctx, w, h) => {
      // Darker underside with a soft edge.
      const g = ctx.createLinearGradient(0, 0, 0, h);
      g.addColorStop(0, mid);
      g.addColorStop(0.17, mid);
      g.addColorStop(0.24, light);
      g.addColorStop(0.76, light);
      g.addColorStop(0.83, mid);
      g.addColorStop(1, mid);
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);
      // Navy spine that widens to the tail, edged in orange.
      const spine = (grow) => [
        [w * 0.02, h * (0.5 - 0.004 - grow)],
        [w * 0.17, h * (0.44 - grow)],
        [w * 0.42, h * (0.425 - grow)],
        [w * 0.62, h * (0.385 - grow)],
        [w, h * (0.33 - grow)],
        [w, h * (0.67 + grow)],
        [w * 0.62, h * (0.615 + grow)],
        [w * 0.42, h * (0.575 + grow)],
        [w * 0.17, h * (0.56 + grow)],
        [w * 0.02, h * (0.504 + grow)],
      ];
      band(ctx, spine(0.011), orange);
      band(ctx, spine(0), navy);
      // Radome.
      ctx.fillStyle = '#3a4a60';
      ctx.fillRect(0, 0, w * 0.1, h);
      band(ctx, [[w * 0.1, 0], [w * 0.106, 0], [w * 0.106, h], [w * 0.1, h]], orange);
      // Markings on both sides.
      ctx.fillStyle = navy;
      ctx.font = `700 ${h * 0.075}px Bahnschrift, sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      for (const [v, turn] of [[0.31, Math.PI], [0.69, 0]]) {
        ctx.save();
        ctx.translate(w * 0.235, h * v);
        // The texture runs nose to tail, so the right side is painted upside down.
        ctx.rotate(turn);
        ctx.fillText('07', 0, 0);
        ctx.restore();
      }
    },
  });

  const shoulder = skin(2048, 2048, 21, {
    base: light,
    columns: [0.12, 0.22, 0.33, 0.45, 0.55, 0.68, 0.8, 0.9],
    rows: [0.08, 0.17, 0.25, 0.33, 0.39, 0.45, 0.55, 0.61, 0.67, 0.75, 0.83, 0.92],
    art: (ctx, w, h) => {
      ctx.fillStyle = mid;
      ctx.fillRect(0, 0, w, h * 0.2);
      ctx.fillRect(0, h * 0.8, w, h * 0.2);
    },
  });

  const wingSkin = skin(2048, 2048, 33, {
    base: light,
    columns: [0.2, 0.33, 0.46, 0.58, 0.7, 0.8],
    rows: [0.12, 0.26, 0.4, 0.55, 0.7, 0.86],
    streaks: 160,
    art: (ctx, w, h) => {
      // u runs from the trailing edge (0) to the leading edge (1), v along the span.
      band(ctx, [[0, h * 0.8], [w, h * 0.62], [w, h * 0.665], [0, h * 0.845]], orange);
      band(ctx, [[0, h * 0.862], [w, h * 0.682], [w, h], [0, h]], navy);
      // Flap and aileron hinge lines.
      ctx.strokeStyle = 'rgba(16,28,46,0.85)';
      ctx.lineWidth = 7;
      ctx.beginPath();
      ctx.moveTo(w * 0.17, h * 0.03);
      ctx.lineTo(w * 0.13, h * 0.5);
      ctx.lineTo(w * 0.1, h * 0.9);
      ctx.moveTo(0, h * 0.5);
      ctx.lineTo(w * 0.13, h * 0.5);
      ctx.stroke();
      // Unit badge: a swept chevron, not a real air force insignia.
      ctx.save();
      ctx.translate(w * 0.47, h * 0.42);
      band(ctx, [[150, 0], [-70, 105], [-20, 0], [-70, -105]], navy);
      band(ctx, [[95, 0], [-28, 58], [4, 0], [-28, -58]], blue);
      ctx.restore();
    },
  });

  const tailSkin = skin(1024, 1024, 55, {
    base: navy,
    columns: [0.2, 0.42, 0.62, 0.82],
    rows: [0.2, 0.45, 0.7],
    streaks: 60,
    art: (ctx, w, h) => {
      band(ctx, [[0, h * 0.62], [w, h * 0.52], [w, h * 0.57], [0, h * 0.67]], light);
      band(ctx, [[0, h * 0.7], [w, h * 0.6], [w, h * 0.8], [0, h * 0.9]], orange);
      ctx.strokeStyle = 'rgba(200,215,235,0.4)';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(w * 0.26, 0);
      ctx.lineTo(w * 0.12, h * 0.85);
      ctx.stroke();
    },
  });

  const stabSkin = skin(1024, 1024, 77, { base: light, columns: [0.3, 0.6], rows: [0.35, 0.7], streaks: 60 });

  const metal = new THREE.MeshStandardMaterial({ color: '#4b4f57', metalness: 0.95, roughness: 0.36, side: THREE.DoubleSide });
  const metalDark = new THREE.MeshStandardMaterial({ color: '#2a2d33', metalness: 0.9, roughness: 0.5, side: THREE.DoubleSide });
  const black = new THREE.MeshStandardMaterial({ color: '#07090d', metalness: 0.1, roughness: 0.9, side: THREE.DoubleSide });
  const glass = new THREE.MeshPhysicalMaterial({
    color: '#16273f',
    metalness: 0.15,
    roughness: 0.03,
    clearcoat: 1,
    clearcoatRoughness: 0.02,
    envMapIntensity: 2.4,
    transparent: true,
    opacity: 0.86,
    specularIntensity: 1,
  });
  const white = new THREE.MeshStandardMaterial({ color: '#eef2f5', metalness: 0.1, roughness: 0.45 });
  const orangePaint = new THREE.MeshStandardMaterial({ color: orange, metalness: 0.1, roughness: 0.5 });
  // Bright deep inside the nozzle, fading to hot metal at the lip.
  const flame = new THREE.ShaderMaterial({
    side: THREE.DoubleSide,
    vertexShader: 'varying float x; void main(){ x = position.x; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
    fragmentShader: `
      varying float x;
      void main(){
        float t = clamp((x + 9.05) / 0.95, 0.0, 1.0);
        vec3 c = mix(vec3(0.42,0.10,0.03), vec3(1.0,0.50,0.16), smoothstep(0.0,0.35,t));
        c = mix(c, vec3(1.0,0.90,0.72), smoothstep(0.35,0.95,t));
        gl_FragColor = vec4(c,1.0);
      }`,
  });
  const core = new THREE.MeshBasicMaterial({ color: '#fff1d6', side: THREE.DoubleSide, toneMapped: false });
  return { body, shoulder, wingSkin, tailSkin, stabSkin, metal, metalDark, black, glass, white, orangePaint, flame, core };
}

export function tube(profile, material, around = 48) {
  // Spins [x, radius] pairs around the x axis.
  const points = profile.map(([x, r]) => new THREE.Vector2(r, x));
  const geometry = new THREE.LatheGeometry(points, around);
  geometry.rotateZ(-Math.PI / 2);
  return mesh(geometry, material);
}

export function missile(m) {
  const group = new THREE.Group();
  group.add(tube([[1.75, 0.001], [1.62, 0.05], [1.42, 0.085], [1.2, 0.095]], m.metalDark, 24));
  group.add(tube([[1.2, 0.095], [-1.4, 0.095], [-1.45, 0.07]], m.white, 24));
  group.add(tube([[0.72, 0.099], [0.6, 0.099]], m.orangePaint, 24));
  for (let i = 0; i < 4; i++) {
    const [front, back] = [0.95, -0.95].map((x, k) => {
      const shape = new THREE.Shape();
      const s = k ? 1.35 : 0.9;
      shape.moveTo(0.16 * s, 0.08);
      shape.lineTo(-0.1 * s, 0.32 * s);
      shape.lineTo(-0.22 * s, 0.32 * s);
      shape.lineTo(-0.22 * s, 0.08);
      const fin = mesh(new THREE.ExtrudeGeometry(shape, { depth: 0.018, bevelEnabled: false }), m.white);
      fin.position.x = x;
      return fin;
    });
    const pivot = new THREE.Group();
    pivot.add(front, back);
    pivot.rotation.x = Math.PI / 4 + (i * Math.PI) / 2;
    group.add(pivot);
  }
  return group;
}

export function buildAircraft() {
  const m = materials();
  const jet = new THREE.Group();

  // Main fuselage.
  const spineTop = curve([[10.6, 0.015], [10.2, 0.09], [9.4, 0.23], [8, 0.4], [6.6, 0.52], [5, 0.62], [3.4, 0.84], [1.6, 0.98], [-1, 0.86], [-3.5, 0.6], [-6, 0.36], [-7.6, 0.12]]);
  const centerY = curve([[10.6, -0.2], [8, -0.06], [5, 0.04], [0, 0.08], [-7.6, 0.12]]);
  const halfWidth = curve([[10.6, 0.015], [10.2, 0.1], [9.4, 0.27], [8, 0.5], [6.4, 0.72], [4.5, 0.86], [2, 0.96], [-2, 0.92], [-5, 0.62], [-7.6, 0.16]]);
  jet.add(
    mesh(
      loft({
        from: 10.6,
        to: -7.6,
        width: halfWidth,
        top: spineTop,
        bottom: curve([[10.6, 0.015], [10.2, 0.08], [9.4, 0.21], [8, 0.4], [6, 0.58], [3, 0.72], [0, 0.72], [-4, 0.6], [-7.6, 0.12]]),
        centerY,
        n: curve([[10.6, 2], [8, 2.05], [5, 2.35], [0, 2.6], [-7.6, 2.4]]),
        steps: 220,
        around: 96,
      }),
      m.body,
    ),
  );

  // Blended centre body that carries the wings and engines.
  jet.add(
    mesh(
      loft({
        from: 5.2,
        to: -7.2,
        width: curve([[5.2, 0.7], [4, 1.18], [2.4, 1.78], [0.5, 2.02], [-3, 2], [-5.6, 1.84], [-7.2, 1.62]]),
        top: curve([[5.2, 0.05], [4, 0.2], [2, 0.42], [-1, 0.52], [-4, 0.5], [-6, 0.42], [-7.2, 0.3]]),
        bottom: curve([[5.2, 0.05], [4, 0.12], [2, 0.5], [0, 0.74], [-4, 0.72], [-6.2, 0.6], [-7.2, 0.42]]),
        centerY: () => 0,
        n: curve([[5.2, 2.2], [2, 2.9], [-7.2, 3.2]]),
        steps: 160,
        around: 96,
      }),
      m.shoulder,
    ),
  );

  for (const side of [1, -1]) {
    // Air intake: outer shell, dark duct and a thin metal lip.
    const rake = (x, y, z) => {
      const near = Math.max(0, Math.min(1, (x - 1.2) / 2.6));
      return near * (0.95 * (y + 0.3) - 0.42 * (Math.abs(z) - 1.4));
    };
    const box = (w, h, from, to) =>
      loft({
        from,
        to,
        width: () => w,
        top: () => h,
        bottom: () => h,
        centerY: () => -0.3,
        centerZ: curve([[3.8, side * 1.46], [0, side * 1.36], [-2, side * 1.3]]),
        n: () => 6,
        shear: rake,
        steps: 50,
        around: 64,
      });
    jet.add(mesh(box(0.5, 0.56, 3.8, -2), m.shoulder));
    jet.add(mesh(box(0.44, 0.5, 3.79, 0.4), m.black));
    jet.add(mesh(box(0.485, 0.545, 3.84, 3.76), m.metal));
    const face = mesh(new THREE.CircleGeometry(0.4, 32), m.black);
    face.rotation.y = Math.PI / 2;
    face.position.set(1.5, -0.3, side * 1.42);
    jet.add(face);

    // Engine housing and nozzle.
    const z = side * 0.98;
    const engine = new THREE.Group();
    engine.position.set(0, -0.02, z);
    engine.add(tube([[-2, 0.5], [-4, 0.8], [-6, 0.83], [-7.3, 0.79], [-7.75, 0.75]], m.shoulder, 64));
    engine.add(tube([[-7.75, 0.75], [-7.8, 0.7], [-8.0, 0.715], [-8.05, 0.7]], m.metalDark, 64));
    for (let i = 0; i < 22; i++) {
      // Separate petals give the nozzle its ribbed look.
      const a = (i / 22) * Math.PI * 2;
      const petal = mesh(new THREE.BoxGeometry(1.12, 0.045, 0.19), i % 2 ? m.metal : m.metalDark);
      const holder = new THREE.Group();
      petal.position.set(-8.55, 0.625, 0);
      petal.rotation.z = 0.15;
      holder.add(petal);
      holder.rotation.x = a;
      engine.add(holder);
    }
    engine.add(tube([[-8.0, 0.66], [-9.05, 0.52]], m.metalDark, 64));
    const glow = tube([[-7.95, 0.645], [-9.04, 0.505]], m.flame, 48);
    glow.castShadow = false;
    engine.add(glow);
    const disc = new THREE.Mesh(new THREE.CircleGeometry(0.6, 48), m.core);
    disc.rotation.y = -Math.PI / 2;
    disc.position.x = -7.95;
    engine.add(disc);
    jet.add(engine);

    // Wing with a leading edge root extension.
    const panel = (parts, material, place) => {
      const group = new THREE.Group();
      for (const g of parts) group.add(mesh(g, material));
      place?.(group);
      jet.add(group);
    };
    const span = 5.4;
    panel(
      wing({
        span,
        side,
        lead: (s) => 2.6 - s * 1.08,
        trail: (s) => -4.7 + s * 0.13,
        thick: (s) => 0.19 - 0.145 * (s / span),
      }),
      m.wingSkin,
      (g) => {
        g.position.set(0, 0.06, side * 1.5);
        g.rotation.x = side * 0.035;
      },
    );
    const root = curve([[0, 7.1], [0.25, 6.2], [0.6, 5.0], [1, 3.7], [1.4, 2.3]]);
    panel(
      wing({ span: 1.4, side, lead: root, trail: () => -0.5, thick: (s) => 0.085 - 0.03 * (s / 1.4) }),
      m.stabSkin,
      (g) => g.position.set(0, 0.06, side * 0.52),
    );

    // Tailplane.
    panel(
      wing({ span: 2.9, side, lead: (s) => -5.5 - s * 0.9, trail: (s) => -8.5 - s * 0.24, thick: (s) => 0.085 - 0.02 * s }),
      m.stabSkin,
      (g) => {
        g.position.set(0, -0.04, side * 1.62);
        g.rotation.x = side * 0.05;
      },
    );

    // Outward-leaning fin.
    panel(
      wing({ span: 3.1, side, lead: (s) => -3.5 - s * 0.98, trail: (s) => -7.35 - s * 0.36, thick: (s) => 0.12 - 0.028 * s }),
      m.tailSkin,
      (g) => {
        g.position.set(0, 0.3, side * 1.5);
        g.rotation.x = -side * (Math.PI / 2 - 0.42);
      },
    );

    // Wingtip rail and stores.
    const tip = missile(m);
    tip.position.set(-3.4, -0.12, side * 6.98);
    jet.add(tip);
    for (const [px, pz] of [[-0.9, 3.4], [-2.1, 4.9]]) {
      const store = missile(m);
      store.position.set(px, -0.62, side * pz);
      const pylon = mesh(new THREE.BoxGeometry(1.5, 0.42, 0.07), m.stabSkin);
      pylon.position.set(px - 0.05, -0.32, side * pz);
      jet.add(store, pylon);
    }
  }

  // Cockpit: sill, seat and pilot below the glass.
  const sill = (x) => centerY(x) + spineTop(x) * 0.52;
  const canopyWidth = curve([[7.7, 0.02], [7.2, 0.26], [6.4, 0.45], [5.4, 0.52], [4.2, 0.47], [3.2, 0.3], [2.5, 0.05]]);
  const canopyHeight = curve([[7.7, 0.02], [7.2, 0.32], [6.4, 0.68], [5.5, 0.88], [4.4, 0.86], [3.3, 0.62], [2.5, 0.3]]);
  const canopy = (grow, from, to, steps = 70) =>
    loft({
      from,
      to,
      width: (x) => canopyWidth(x) * grow,
      top: (x) => canopyHeight(x) * grow,
      bottom: () => 0.02,
      centerY: sill,
      n: () => 2.1,
      steps,
      around: 72,
    });
  const helmet = mesh(new THREE.SphereGeometry(0.17, 24, 18), m.white);
  helmet.position.set(5.55, sill(5.5) + 0.42, 0);
  const visor = mesh(new THREE.SphereGeometry(0.155, 24, 18), m.black);
  visor.position.set(5.62, sill(5.5) + 0.43, 0);
  const seat = mesh(new THREE.BoxGeometry(0.22, 0.7, 0.42), m.black);
  seat.position.set(5.22, sill(5.2) + 0.2, 0);
  seat.rotation.z = 0.25;
  const floor = mesh(canopy(0.96, 7.3, 2.9), m.black);
  floor.scale.y = 0.42;
  floor.position.y = sill(5) * 0.58;
  jet.add(helmet, visor, seat, floor);
  jet.add(mesh(canopy(1.025, 6.52, 6.4, 4), m.body), mesh(canopy(1.025, 3.95, 3.83, 4), m.body));
  const glass = mesh(canopy(1, 7.7, 2.5), m.glass);
  glass.castShadow = false;
  jet.add(glass);

  // Small details: air data probe and antennas.
  const probe = tube([[11.7, 0.006], [11.6, 0.02], [10.4, 0.04]], m.metal, 12);
  probe.position.y = -0.2;
  jet.add(probe);
  for (const [x, h] of [[1.2, 0.34], [-2.2, 0.26]]) {
    const shape = new THREE.Shape();
    shape.moveTo(0.2, 0);
    shape.lineTo(-0.08, h);
    shape.lineTo(-0.2, h);
    shape.lineTo(-0.24, 0);
    const blade = mesh(new THREE.ExtrudeGeometry(shape, { depth: 0.03, bevelEnabled: false }), m.metalDark);
    blade.position.set(x, centerY(x) + spineTop(x) - 0.03, -0.015);
    jet.add(blade);
  }

  // Points the game needs to attach engine effects, measured in model space.
  jet.userData.anchors = {
    nozzleRight: new THREE.Vector3(-9.05, -0.02, 0.98),
    nozzleLeft: new THREE.Vector3(-9.05, -0.02, -0.98),
    exhaustEnd: new THREE.Vector3(-19, -0.02, 0),
    tipRight: new THREE.Vector3(-4.9, -0.05, 6.95),
    tipLeft: new THREE.Vector3(-4.9, -0.05, -6.95),
    nose: new THREE.Vector3(10.6, -0.2, 0),
  };
  return jet;
}
