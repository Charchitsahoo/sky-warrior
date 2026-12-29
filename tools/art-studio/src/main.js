import * as THREE from 'three';
import { buildAircraft } from './aircraft.js';
import { BOSS_MODELS } from './bosses.js';
import { MODELS } from './enemies.js';
import { renderExplosion } from './explosion.js';
import { POWER_UP_MODELS, POWER_UPS } from './powerups.js';
import { renderSky, SKY_ART } from './sky.js';

const rad = THREE.MathUtils.degToRad;
const stage = document.getElementById('stage');

const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
renderer.setPixelRatio(1);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.02;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
stage.append(renderer.domElement);

const SUN = new THREE.Vector3(0.35, 0.82, -0.42).normalize();

/** A simple sky for reflections: blue above, bright clouds below, one hot sun. */
function skyEnvironment() {
  const scene = new THREE.Scene();
  const material = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    uniforms: { sun: { value: SUN } },
    vertexShader: 'varying vec3 d; void main(){ d = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
    fragmentShader: `
      varying vec3 d; uniform vec3 sun;
      void main(){
        vec3 v = normalize(d);
        vec3 up = mix(vec3(0.62,0.8,0.95), vec3(0.06,0.19,0.46), pow(clamp(v.y,0.0,1.0),0.55));
        vec3 down = mix(vec3(0.78,0.85,0.92), vec3(0.42,0.52,0.64), clamp(-v.y*1.3,0.0,1.0));
        vec3 c = v.y > 0.0 ? up : down;
        c = mix(c, vec3(1.0,0.97,0.92), smoothstep(0.10,0.0,abs(v.y)) * 0.6);
        float s = max(dot(v,sun),0.0);
        c += vec3(1.0,0.82,0.58) * (pow(s,900.0)*30.0 + pow(s,24.0)*0.7);
        gl_FragColor = vec4(c,1.0);
      }`,
  });
  scene.add(new THREE.Mesh(new THREE.SphereGeometry(10, 48, 32), material));
  const pmrem = new THREE.PMREMGenerator(renderer);
  const target = pmrem.fromScene(scene, 0.01);
  return target.texture;
}

const scene = new THREE.Scene();
scene.environment = skyEnvironment();
scene.environmentIntensity = 0.78;
const key = new THREE.DirectionalLight('#ffe9c8', 3.1);
key.position.copy(SUN).multiplyScalar(30);
key.castShadow = true;
key.shadow.mapSize.set(4096, 4096);
Object.assign(key.shadow.camera, { left: -13, right: 13, top: 13, bottom: -13, near: 5, far: 60 });
key.shadow.bias = -0.0004;
key.shadow.normalBias = 0.025;
key.shadow.radius = 2.5;
scene.add(key);
const rim = new THREE.DirectionalLight('#ffb877', 1.5);
rim.position.set(20, 5, -14);
scene.add(rim);

const kestrel = buildAircraft();
let jet = kestrel;
// roll > yaw > pitch order, so banking always happens around the fuselage.
const attitude = new THREE.Group();
attitude.add(jet);
scene.add(attitude);

/** Puts another aircraft on the stage. Each one is built when it is first needed. */
const built = { kestrel };
function use(name = 'kestrel') {
  built[name] ??= (MODELS[name] ?? BOSS_MODELS[name] ?? POWER_UP_MODELS[name])();
  if (jet === built[name]) return;
  attitude.remove(jet);
  jet = built[name];
  attitude.add(jet);
}

/** Named viewpoints. `heading` turns the nose towards (+) or away from (-) us. */
export const VIEWS = {
  hero: { heading: 30, elevation: 14, pitch: 5, roll: 20, distance: 34, fov: 24, width: 1400, height: 760 },
  chase: { heading: -40, elevation: 14, pitch: 9, roll: 17, distance: 34, fov: 24, width: 1400, height: 760 },
  // Used while playing. Climbing banks away and shows the belly, diving shows the wings.
  flight: { heading: 14, elevation: 13, pitch: 0, roll: 12, distance: 40, fov: 24, width: 1400, height: 620 },
  // Enemies fly towards the player, so they face the other way.
  scout: { model: 'scout', heading: 166, elevation: 13, pitch: 0, roll: -12, distance: 30, fov: 24, width: 1400, height: 700 },
  interceptor: { model: 'interceptor', heading: 166, elevation: 13, pitch: 0, roll: -12, distance: 40, fov: 24, width: 1400, height: 700 },
  bomber: { model: 'bomber', heading: 163, elevation: 11, pitch: 0, roll: -6, distance: 60, fov: 24, width: 1400, height: 760 },
  kamikaze: { model: 'kamikaze', heading: 160, elevation: 12, pitch: 0, roll: -10, distance: 28, fov: 24, width: 1400, height: 760 },
  elite: { model: 'elite', heading: 164, elevation: 15, pitch: 0, roll: -14, distance: 42, fov: 24, width: 1400, height: 700 },
  ironclad: { model: 'ironclad', heading: 162, elevation: 9, pitch: 0, roll: -5, distance: 66, fov: 24, width: 1500, height: 900 },
  obsidian: { model: 'obsidian', heading: 160, elevation: 13, pitch: 0, roll: -14, distance: 62, fov: 24, width: 1500, height: 900 },
  rocket: { model: 'rocket', heading: 10, elevation: 10, pitch: 0, roll: 0, distance: 10, fov: 24, width: 1200, height: 420 },
  missile: { model: 'missile', heading: 10, elevation: 10, pitch: 0, roll: 0, distance: 10, fov: 24, width: 1200, height: 420 },
  ...Object.fromEntries([0, 1, 2, 3].map((i) => [`debris-${i}`, { model: `debris-${i}`, heading: 0, elevation: 15, pitch: 0, roll: 0, distance: 9, fov: 24, width: 700, height: 700 }])),
  ...Object.fromEntries(Object.keys(POWER_UP_MODELS).map((model) => [model, { model, heading: 0, elevation: 6, pitch: 0, roll: 0, distance: 8, fov: 24, width: 600, height: 600 }])),
};

const camera = new THREE.PerspectiveCamera(24, 1, 1, 200);

export function renderView(name, rollOffset = 0, scale = 1, overrides = {}) {
  const v = { ...VIEWS[name], ...overrides };
  use(v.model);
  const quality = 2;
  renderer.setSize(v.width * quality * scale, v.height * quality * scale, false);
  camera.fov = v.fov;
  camera.aspect = v.width / v.height;
  const e = rad(v.elevation);
  camera.position.set(0, Math.sin(e) * v.distance, Math.cos(e) * v.distance);
  camera.lookAt(0, v.lookY ?? 0, 0);
  camera.updateProjectionMatrix();
  attitude.rotation.set(0, 0, 0);
  attitude.rotation.order = 'YZX';
  // Heading positive: nose swings towards the camera (+z).
  attitude.rotation.set(rad(v.roll + rollOffset), rad(-v.heading), rad(v.pitch));
  attitude.updateMatrixWorld(true);
  if (v.focus) camera.lookAt(new THREE.Vector3(...v.focus).applyMatrix4(jet.matrixWorld));
  camera.updateMatrixWorld(true);
  renderer.render(scene, camera);

  const out = document.createElement('canvas');
  out.width = Math.round(v.width * scale);
  out.height = Math.round(v.height * scale);
  const ctx = out.getContext('2d');
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(renderer.domElement, 0, 0, out.width, out.height);
  const anchors = {};
  for (const [key, point] of Object.entries(jet.userData.anchors)) {
    const p = point.clone().applyMatrix4(jet.matrixWorld).project(camera);
    anchors[key] = [Math.round((p.x * 0.5 + 0.5) * out.width), Math.round((0.5 - p.y * 0.5) * out.height)];
  }
  return { canvas: out, anchors };
}

/** The smallest box that holds the visible part of every shot. */
function boundsOf(shots, margin) {
  let box = [Infinity, Infinity, 0, 0];
  for (const { canvas } of shots) {
    const { data } = canvas.getContext('2d').getImageData(0, 0, canvas.width, canvas.height);
    for (let y = 0; y < canvas.height; y++) {
      for (let x = 0; x < canvas.width; x++) {
        if (data[(y * canvas.width + x) * 4 + 3] > 6) {
          box = [Math.min(box[0], x), Math.min(box[1], y), Math.max(box[2], x), Math.max(box[3], y)];
        }
      }
    }
  }
  const [x0, y0] = [box[0] - margin, box[1] - margin];
  return [x0, y0, box[2] + margin - x0, box[3] + margin - y0];
}

/** Renders one viewpoint at several bank angles, cropped to the same box, and saves it. */
export async function exportAircraft(name, { rolls, width, quality = 0.84, margin = 10 }) {
  const shots = rolls.map((roll) => renderView(name, roll, 1.25));
  const [x0, y0, w, h] = boundsOf(shots, margin);
  const k = width / w;
  const height = Math.round(h * k);
  let bytes = 0;
  const frames = [];
  for (let i = 0; i < shots.length; i++) {
    const out = document.createElement('canvas');
    out.width = width;
    out.height = height;
    const ctx = out.getContext('2d');
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(shots[i].canvas, x0, y0, w, h, 0, 0, width, height);
    const anchors = {};
    for (const [key, [x, y]] of Object.entries(shots[i].anchors)) {
      // Stored as fractions of the image, so the game can draw it at any size.
      anchors[key] = [Number((((x - x0) * k) / width).toFixed(4)), Number((((y - y0) * k) / height).toFixed(4))];
    }
    frames.push({ roll: rolls[i], anchors });
    bytes += await save(`kestrel-${name}-${i}.webp`, out, quality);
  }
  await fetch(`/save?name=kestrel-${name}.json`, { method: 'POST', body: JSON.stringify({ width, height, frames }) });
  return { width, height, kilobytes: Math.round(bytes / 1024) };
}

/** Combines equally large pictures into one file and describes where each one is. */
async function saveSheet(name, frames, columns, quality) {
  const [{ width, height }] = frames;
  const sheet = document.createElement('canvas');
  sheet.width = width * columns;
  sheet.height = height * Math.ceil(frames.length / columns);
  const ctx = sheet.getContext('2d');
  frames.forEach((frame, i) => ctx.drawImage(frame, (i % columns) * width, Math.floor(i / columns) * height));
  await save(`${name}.webp`, sheet, quality, 'combat');
  return { width, height, columns, count: frames.length };
}

/** Renders several viewpoints or bank angles into one sheet for the game. */
async function sheet(name, shots, { width, columns = shots.length, quality = 0.86, margin = 8, square = false }) {
  const list = shots.map(({ view, roll = 0, ...overrides }) => renderView(view, roll, 1, overrides));
  const frames = list.map((shot, i) => {
    // Pieces of debris are cropped one by one, everything else to a common box.
    const [x0, y0, w, h] = boundsOf(square ? [shot] : list, margin);
    const k = square ? width / Math.max(w, h) : width / w;
    const out = document.createElement('canvas');
    out.width = width;
    out.height = square ? width : Math.round(h * k);
    const ctx = out.getContext('2d');
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(shot.canvas, x0, y0, w, h, (out.width - w * k) / 2, (out.height - h * k) / 2, w * k, h * k);
    out.anchors = Object.fromEntries(
      Object.entries(shot.anchors).map(([key, [x, y]]) => [
        key,
        [Number((((x - x0) * k) / out.width).toFixed(4)), Number((((y - y0) * k) / out.height).toFixed(4))],
      ]),
    );
    out.roll = shots[i].roll ?? 0;
    return out;
  });
  const data = await saveSheet(name, frames, columns, quality);
  return { ...data, rolls: frames.map((f) => f.roll), anchors: frames.map((f) => f.anchors) };
}

/** One row per power-up. The columns turn from left to right. */
function powerUpShots() {
  const headings = [-39, -26, -13, 0, 13, 26, 39];
  return POWER_UPS.flatMap((kind) => headings.map((heading) => ({ view: `power-${kind}`, heading })));
}

/** Renders everything in `assets/combat`: enemies, bosses, missiles, debris, power-ups and fireball. */
export async function exportCombat() {
  const rolls = [-24, -18, -12, -6, 0, 6, 12, 18, 24];
  const banked = (view) => rolls.map((roll) => ({ view, roll }));
  const sheets = {
    scout: await sheet('scout', banked('scout'), { width: 240, columns: 3 }),
    interceptor: await sheet('interceptor', banked('interceptor'), { width: 330, columns: 3 }),
    bomber: await sheet('bomber', banked('bomber'), { width: 480, columns: 3 }),
    kamikaze: await sheet('kamikaze', banked('kamikaze'), { width: 210, columns: 3 }),
    elite: await sheet('elite', banked('elite'), { width: 360, columns: 3 }),
    // The first boss is far too heavy to bank as much as the others.
    ironclad: await sheet('ironclad', [-8, -4, 0, 4, 8].map((roll) => ({ view: 'ironclad', roll })), { width: 900, columns: 2, quality: 0.84 }),
    obsidian: await sheet('obsidian', rolls.map((roll) => ({ view: 'obsidian', roll })), { width: 660, columns: 3, quality: 0.84 }),
    rocket: await sheet('rocket', [0, 22.5, 45, 67.5].map((roll) => ({ view: 'rocket', roll })), { width: 150, columns: 1 }),
    missile: await sheet('missile', [0, 22.5, 45, 67.5].map((roll) => ({ view: 'missile', roll })), { width: 150, columns: 1 }),
    debris: await sheet('debris', [0, 1, 2, 3].map((i) => ({ view: `debris-${i}` })), { width: 96, square: true }),
    powerups: await sheet('powerups', powerUpShots(), { width: 112, columns: 7 }),
    explosion: await saveSheet('explosion', await renderExplosion(), 5, 0.8),
  };
  await fetch('/save?folder=combat&name=sheets.json', { method: 'POST', body: JSON.stringify(sheets) });
  return sheets;
}

async function save(name, canvas, quality, folder = 'menu') {
  const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/webp', quality));
  const response = await fetch(`/save?folder=${folder}&name=${name}`, { method: 'POST', body: blob });
  if (!response.ok) throw new Error(`Could not save ${name}`);
  return blob.size;
}

/** Shows quick previews of the sky pieces, or saves them at full size. */
async function sky(names, { scale = 1, quality = 0, override } = {}) {
  document.querySelectorAll('.shot').forEach((n) => n.remove());
  const report = {};
  for (const name of names) {
    const started = performance.now();
    const canvas = await renderSky(name, scale, override);
    const seconds = Math.round((performance.now() - started) / 100) / 10;
    report[name] = quality ? `${Math.round((await save(`${name}.webp`, canvas, quality)) / 1024)} KB, ${seconds}s` : `${seconds}s`;
    canvas.className = 'shot';
    canvas.style.display = 'inline-block';
    document.body.append(canvas);
  }
  return report;
}

function show(list) {
  renderer.domElement.style.display = 'none';
  document.querySelectorAll('.shot').forEach((n) => n.remove());
  for (const [name, roll, overrides] of list) {
    const { canvas } = renderView(name, roll, 1, overrides);
    canvas.className = 'shot';
    canvas.style.width = `${100 / Math.min(list.length, 2)}vw`;
    canvas.style.display = 'inline-block';
    document.body.append(canvas);
  }
}
window.studio = { sky, SKY_ART, show, renderView, exportAircraft, exportCombat, renderExplosion, VIEWS, scene, key, renderer };
if (!location.hash) show([['chase', 0]]);
renderer.domElement.style.display = 'none';
