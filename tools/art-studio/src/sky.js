import { CIRRUS, CLOUD, MOUNTAINS } from './shaders.js';

const SUN = [0.52, 0.74, -0.43];

/**
 * Runs a slow shader in small tiles with pauses in between, so an ordinary laptop
 * GPU never locks up, then shrinks the result for smooth edges.
 */
export async function render(source, { width, height, uniforms, supersample = 1, tile = 128, fade = 0 }) {
  const canvas = document.createElement('canvas');
  canvas.width = width * supersample;
  canvas.height = height * supersample;
  const gl = canvas.getContext('webgl', { alpha: true, premultipliedAlpha: true, preserveDrawingBuffer: true });
  const program = gl.createProgram();
  for (const [type, text] of [
    [gl.VERTEX_SHADER, 'attribute vec2 p; void main(){ gl_Position = vec4(p,0.0,1.0); }'],
    [gl.FRAGMENT_SHADER, source],
  ]) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, text);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(shader));
    gl.attachShader(program, shader);
  }
  gl.linkProgram(program);
  gl.useProgram(program);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.bindAttribLocation(program, 0, 'p');
  gl.vertexAttribPointer(gl.getAttribLocation(program, 'p'), 2, gl.FLOAT, false, 0, 0);

  const length = Math.hypot(...SUN);
  gl.uniform2f(gl.getUniformLocation(program, 'size'), canvas.width, canvas.height);
  gl.uniform3f(gl.getUniformLocation(program, 'sun'), ...SUN.map((v) => v / length));
  for (const [name, value] of Object.entries(uniforms)) {
    const at = gl.getUniformLocation(program, name);
    if (name === 'kind') gl.uniform1i(at, value);
    else gl.uniform1f(at, value);
  }
  gl.viewport(0, 0, canvas.width, canvas.height);
  gl.enable(gl.SCISSOR_TEST);
  const pixel = new Uint8Array(4);
  for (let y = 0; y < canvas.height; y += tile) {
    for (let x = 0; x < canvas.width; x += tile) {
      gl.scissor(x, y, tile, tile);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      gl.readPixels(x, y, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel); // Wait for the GPU.
    }
    await new Promise((resolve) => setTimeout(resolve));
  }
  const out = document.createElement('canvas');
  out.width = width;
  out.height = height;
  const ctx = out.getContext('2d');
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(canvas, 0, 0, width, height);
  if (fade) {
    // Dissolves the bottom, for layers whose lower edge can be seen in the game.
    const mask = ctx.createLinearGradient(0, height * (1 - fade), 0, height);
    for (let i = 0; i <= 8; i++) {
      const t = i / 8;
      mask.addColorStop(t, `rgb(0 0 0 / ${1 - t * t * (3 - 2 * t)})`);
    }
    ctx.globalCompositeOperation = 'destination-in';
    ctx.fillStyle = mask;
    ctx.fillRect(0, 0, width, height);
  }
  gl.getExtension('WEBGL_lose_context')?.loseContext();
  return out;
}

export const SKY_ART = {
  'cloud-1': [CLOUD, { width: 1024, height: 512, uniforms: { kind: 0, seed: 1.3, period: 64 } }],
  'cloud-2': [CLOUD, { width: 1024, height: 512, uniforms: { kind: 0, seed: 4.8, period: 64 } }],
  'cloud-3': [CLOUD, { width: 768, height: 384, uniforms: { kind: 0, seed: 9.2, period: 64 } }],
  'cloudbank-far': [CLOUD, { width: 2048, height: 384, fade: 0.45, uniforms: { kind: 1, seed: 2.0, period: 12 } }],
  'cloudbank-near': [CLOUD, { width: 2048, height: 640, fade: 0.35, uniforms: { kind: 1, seed: 6.0, period: 8 } }],
  cirrus: [CIRRUS, { width: 2048, height: 512, fade: 0.55, uniforms: { kind: 0, seed: 3.0, period: 6 } }],
  'mountains-far': [MOUNTAINS, { width: 2048, height: 512, fade: 0.35, supersample: 1.5, uniforms: { seed: 3.0, period: 6, haze: 0.30, heightScale: 0.46 } }],
  'mountains-near': [MOUNTAINS, { width: 2048, height: 640, supersample: 1.5, uniforms: { seed: 8.0, period: 4, haze: 0.06, heightScale: 0.46 } }],
};

/** Renders one piece, optionally smaller for a quick look. */
export function renderSky(name, scale = 1, override = {}) {
  const [source, options] = SKY_ART[name];
  return render(source, {
    ...options,
    supersample: scale < 1 ? 1 : options.supersample,
    width: Math.round(options.width * scale),
    height: Math.round(options.height * scale),
    uniforms: { ...options.uniforms, ...override },
  });
}
