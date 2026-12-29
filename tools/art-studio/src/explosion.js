import { NOISE } from './shaders.js';
import { render } from './sky.js';

/**
 * One moment of a fireball. `t` runs from 0 (flash) to 1 (last thin smoke). Hot gas
 * glows by itself, cooled gas turns into smoke that is lit by the sun.
 */
const EXPLOSION = `${NOISE}
uniform vec2 size; uniform float seed; uniform vec3 sun; uniform float t;
float radius(){ return 0.26 + 0.60*(1.0-exp(-6.0*t)) + 0.08*t; }
float density(vec3 p, int detail){
  float R = radius();
  vec3 q = p/R;
  float r = length(q);
  vec3 flowing = q*1.55 + vec3(seed+20.0, seed*2.3-t*0.7, seed*1.7+t*0.5);
  float n = fbm(flowing, 512.0, detail);
  float billow = 1.0-abs(2.0*fbm(flowing*2.1+5.0, 512.0, detail > 3 ? 4 : 2)-1.0);
  float hollow = smoothstep(0.15,0.8,t)*smoothstep(0.75,0.0,r)*0.55;
  float edge = smoothstep(1.32,0.95,r);
  return clamp((1.0-r)*1.7 + (n-0.5)*3.1 + (billow-0.62)*0.95 - hollow - t*t*1.25 + 0.16, 0.0, 1.0)*edge;
}
vec3 fire(float h){
  vec3 c = mix(vec3(0.0), vec3(0.75,0.09,0.01), smoothstep(0.04,0.3,h));
  c = mix(c, vec3(1.35,0.42,0.05), smoothstep(0.25,0.55,h));
  c = mix(c, vec3(1.7,1.0,0.32), smoothstep(0.5,0.8,h));
  return mix(c, vec3(2.0,1.75,1.25), smoothstep(0.78,1.0,h));
}
void main(){
  vec2 uv = (gl_FragCoord.xy/size*2.0-1.0)*1.08;
  const int STEPS = 72;
  float dt = 2.3/float(STEPS), trans = 1.0;
  vec3 light = vec3(0.0);
  float jitter = hash(vec3(gl_FragCoord.xy, seed));
  for (int i=0;i<STEPS;i++){
    vec3 p = vec3(uv, 1.15-(float(i)+jitter)*dt);
    float d = density(p, 6);
    if (d > 0.01) {
      float r = length(p)/radius();
      float n = fbm(p/radius()*2.6+vec3(seed+40.0,-t*1.5,seed), 512.0, 4);
      float heat = clamp(1.36 - t*2.05 + (n-0.5)*1.7 - r*0.42 + d*0.12, 0.0, 1.0);
      float shade = 0.0;
      for (int j=1;j<=4;j++) shade += density(p+sun*0.09*float(j), 3);
      vec3 smoke = mix(vec3(0.10,0.085,0.08), vec3(0.62,0.56,0.52), exp(-shade*0.75));
      smoke = mix(smoke*0.7, smoke, smoothstep(0.1,0.6,t));
      float a = 1.0-exp(-d*dt*mix(20.0,9.0,t));
      light += trans*a*(smoke + fire(heat)*1.25);
      trans *= 1.0-a;
      if (trans < 0.01) break;
    }
  }
  float alpha = (1.0-trans)*(1.0-smoothstep(0.72,1.0,t));
  light = light*(1.0-smoothstep(0.72,1.0,t));
  light = 1.0-exp(-light*1.35);
  gl_FragColor = vec4(min(light, vec3(alpha)), alpha);
}`;

/** All frames of the fireball, ready to be combined into one sheet. */
export async function renderExplosion({ frames = 25, size = 200, seed = 2.4 } = {}) {
  const list = [];
  for (let i = 0; i < frames; i++) {
    list.push(await render(EXPLOSION, { width: size, height: size, supersample: 1.5, tile: 300, uniforms: { t: i / (frames - 1), seed } }));
  }
  return list;
}
