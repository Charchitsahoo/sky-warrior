/** Noise shared by the cloud and mountain shaders. `period` makes x repeat, so strips tile. */
export const NOISE = `
precision highp float;
float hash(vec3 p){ p = fract(p*vec3(0.1031,0.1030,0.0973)); p += dot(p,p.yxz+33.33); return fract((p.x+p.y)*p.z); }
float vnoise(vec3 p, float period){
  vec3 i = floor(p), f = fract(p); f = f*f*f*(f*(f*6.0-15.0)+10.0);
  float x0 = mod(i.x, period), x1 = mod(i.x+1.0, period);
  #define H(a,b,c) hash(vec3(a, i.y+b, i.z+c))
  return mix(mix(mix(H(x0,0.,0.),H(x1,0.,0.),f.x), mix(H(x0,1.,0.),H(x1,1.,0.),f.x), f.y),
             mix(mix(H(x0,0.,1.),H(x1,0.,1.),f.x), mix(H(x0,1.,1.),H(x1,1.,1.),f.x), f.y), f.z);
}
float fbm(vec3 p, float period, int octaves){
  float s = 0.0, a = 0.5;
  for (int i=0;i<8;i++){ if(i>=octaves) break; s += a*vnoise(p,period); p = p*2.0 + vec3(0.0,17.3,9.1); period *= 2.0; a *= 0.5; }
  return s;
}
`;

const HEAD = `${NOISE}
uniform vec2 size; uniform float seed; uniform vec3 sun; uniform int kind;
`;

/**
 * Ray-marched clouds lit by one sun. Output is colour with straight alpha.
 * kind 0: one free-standing cumulus. kind 1: a tiling bank with a solid base.
 */
export const CLOUD = `${HEAD}
uniform float period;
float density(vec3 p, int detail){
  vec3 q = p + vec3(0.0, seed*7.7, seed*3.1);
  float shape;
  if (kind == 0) {
    // Several round lobes standing on a flat base.
    float d = -1.0;
    for (int i=0;i<9;i++){
      float f = float(i);
      vec3 r = vec3(hash(vec3(f,seed,1.0)), hash(vec3(f,seed,2.0)), hash(vec3(f,seed,3.0)));
      float spread = (r.x-0.5)*3.3;
      vec3 c = vec3(spread, -0.42 + r.y*0.72*(1.0-abs(spread)/2.0), (r.z-0.5)*0.9);
      float radius = mix(0.78,0.36,abs(spread)/1.7) * (0.75+0.45*r.y);
      d = max(d, 1.0 - length((p-c)*vec3(0.86,1.12,1.0))/radius);
    }
    shape = d*0.9 - smoothstep(-0.38,-0.72,p.y)*1.1;
  } else {
    float hills = fbm(vec3(p.x*1.0, seed, p.z*1.25), period, 3);
    float top = -1.02 + hills*1.62;
    shape = (top - p.y)*0.95;
  }
  float n = fbm(q*vec3(2.0,2.2,2.2), period*2.0, detail);
  float billow = 1.0 - abs(2.0*fbm(q*vec3(4.0,4.4,4.4)+3.7, period*4.0, (detail > 4 ? 4 : 2)) - 1.0);
  return clamp(shape*1.5 + (n-0.5)*1.75 + (billow-0.7)*0.42, 0.0, 1.0);
}
void main(){
  vec2 uv = gl_FragCoord.xy/size;
  float aspect = size.x/size.y;
  float w = kind == 1 ? period : 4.6;
  vec3 ro = vec3(uv.x*w - (kind == 1 ? 0.0 : w*0.5), (uv.y-0.5)*w/aspect, 1.7);
  if (kind == 1) ro.y += 0.62;
  vec3 rd = normalize(vec3(0.0, kind == 1 ? -0.40 : -0.04, -1.0));
  const int STEPS = 96;
  float dt = (kind == 1 ? 4.6 : 3.4)/float(STEPS), trans = 1.0;
  vec3 light = vec3(0.0);
  float jitter = hash(vec3(gl_FragCoord.xy, seed));
  float mu = max(dot(rd, sun), 0.0);
  for (int i=0;i<STEPS;i++){
    vec3 p = ro + rd*(float(i)+jitter)*dt;
    float d = density(p, 6);
    if (d > 0.012) {
      float shade = 0.0;
      for (int j=1;j<=6;j++) shade += density(p + sun*0.085*float(j)*(1.0+0.22*float(j)), 4);
      if (kind == 1) shade *= 1.05;
      float beer = max(exp(-shade*0.62), exp(-shade*0.16)*0.34);
      float powder = 1.0 - exp(-d*5.0 - shade*0.5);
      vec3 direct = vec3(1.0,0.945,0.86) * (beer*1.36*mix(0.74,1.0,powder) + pow(mu,6.0)*beer*0.35);
      float up = clamp(p.y*0.55+0.62, 0.0, 1.0);
      vec3 ambient = mix(vec3(0.42,0.58,0.82), vec3(0.66,0.80,0.97), up)*0.64;
      float a = 1.0 - exp(-d*dt*17.0);
      light += trans*a*(kind == 1 ? direct*0.70 + ambient*0.92 : direct*0.78 + ambient);
      trans *= 1.0 - a;
      if (trans < 0.01) break;
    }
  }
  float alpha = 1.0 - trans;
  vec3 c = alpha > 0.001 ? light/alpha : vec3(0.0);
  c = c/(1.0+c*0.16);
  if (kind == 1) {
    // The bank fades into blue air at the bottom.
    c = mix(c, vec3(0.70,0.83,0.95), smoothstep(0.45,0.0,uv.y)*0.55);
    alpha *= smoothstep(1.0,0.90,uv.y);
  }
  if (kind == 0) {
    // Never let a cloud touch the edge of its image.
    vec2 e = smoothstep(vec2(0.0), vec2(0.06,0.10), uv)*smoothstep(vec2(0.0), vec2(0.06,0.08), 1.0-uv);
    alpha *= e.x*e.y;
  }
  gl_FragColor = vec4(clamp(c,0.0,1.0)*alpha, alpha);
}`;

/** Thin, wind-blown ice clouds. */
export const CIRRUS = `${HEAD}
uniform float period;
void main(){
  vec2 uv = gl_FragCoord.xy/size;
  float x = uv.x*period, y = uv.y*3.0;
  float bend = fbm(vec3(x*0.5, y*0.4, seed), period*0.5, 3)*2.4;
  float s = fbm(vec3(x*1.0, y*3.6 + bend*2.2, seed+4.0), period, 7);
  float fine = fbm(vec3(x*2.0, y*15.0 + bend*7.0, seed+9.0), period*2.0, 5);
  float mask = fbm(vec3(x*0.5, y*0.9, seed+20.0), period*0.5, 3);
  float a = smoothstep(0.46,0.82,s*0.72+fine*0.36)*smoothstep(0.36,0.62,mask);
  a *= smoothstep(0.0,0.25,uv.y)*smoothstep(1.0,0.7,uv.y)*0.85;
  gl_FragColor = vec4(vec3(1.0,0.985,0.96)*a, a);
}`;

/** A tiling mountain range seen from the air, with snow, rock and shadows. */
export const MOUNTAINS = `${HEAD}
uniform float period; uniform float haze; uniform float heightScale;
// Value noise with its slope, needed for the erosion effect below.
vec3 slopeNoise(vec2 p, float per){
  vec2 i = floor(p), f = fract(p);
  vec2 u = f*f*f*(f*(f*6.0-15.0)+10.0), du = 30.0*f*f*(f*(f-2.0)+1.0);
  float x0 = mod(i.x,per), x1 = mod(i.x+1.0,per);
  float a = hash(vec3(x0,i.y,seed)), b = hash(vec3(x1,i.y,seed)), c = hash(vec3(x0,i.y+1.0,seed)), d = hash(vec3(x1,i.y+1.0,seed));
  return vec3(a+(b-a)*u.x+(c-a)*u.y+(a-b-c+d)*u.x*u.y, du*(vec2(b-a,c-a)+(a-b-c+d)*u.yx));
}
// Steep places gain less detail, as if water had worn them. This makes long ridges.
float ground(vec2 p, int oct){
  float s = 0.0, a = 1.0, per = period; vec2 d = vec2(0.0);
  for (int i=0;i<11;i++){
    if (i>=oct) break;
    vec3 n = slopeNoise(p, per);
    d += n.yz; s += a*n.x/(1.0+dot(d,d)); a *= 0.5; p = p*2.0 + vec2(0.0,5.3); per *= 2.0;
  }
  return s*heightScale;
}
void main(){
  vec2 uv = gl_FragCoord.xy/size;
  float aspect = size.x/size.y;
  float tall = period/aspect;
  float reach = (tall*0.95 - heightScale*1.2)/0.24;
  vec3 rd = normalize(vec3(0.0,-0.24,-1.0));
  vec3 ro = vec3(uv.x*period, uv.y*tall, 0.0);
  // Start high enough that no ray begins inside a mountain.
  float t = -max(0.0, heightScale*1.7 - ro.y)/0.24; bool hit = false;
  for (int i=0;i<420;i++){
    vec3 p = ro + rd*t;
    float h = p.y - ground(p.xz, 7);
    if (h < 0.0015) { hit = true; break; }
    t += max(h*0.4, 0.003);
    if (t > reach) break;
  }
  if (!hit) { gl_FragColor = vec4(0.0); return; }
  vec3 p = ro + rd*t;
  float e = 0.006;
  float h0 = ground(p.xz, 10);
  vec3 n = normalize(vec3(h0-ground(p.xz+vec2(e,0.0),10), e, h0-ground(p.xz+vec2(0.0,e),10)));
  float lit = max(dot(n,sun),0.0);
  float shadow = 1.0;
  for (int i=1;i<=26;i++){
    vec3 q = p + sun*(0.02 + 0.045*float(i));
    shadow = min(shadow, clamp(0.5 + 16.0*(q.y - ground(q.xz,5))/float(i), 0.0, 1.0));
  }
  float altitude = p.y/heightScale;
  float grain = fbm(vec3(p.xz*13.0, seed), period*13.0, 4);
  float snow = smoothstep(0.42,0.66, altitude + (grain-0.5)*0.30 + (n.y-0.66)*0.85);
  vec3 rock = mix(vec3(0.17,0.20,0.26), vec3(0.34,0.35,0.38), grain);
  vec3 albedo = mix(rock, vec3(0.93,0.95,0.98), snow);
  vec3 c = albedo*(vec3(1.0,0.90,0.76)*lit*shadow*1.55 + vec3(0.28,0.42,0.64)*(0.42+0.38*n.y));
  // Distance and low altitude fade into the blue air.
  float air = clamp(haze + pow(clamp(t/reach,0.0,1.0),1.3)*0.55 + smoothstep(0.55,0.10,altitude)*0.62, 0.0, 0.96);
  c = mix(c, vec3(0.60,0.755,0.90), air);
  float alpha = smoothstep(0.0,0.16,uv.y);
  gl_FragColor = vec4(clamp(c,0.0,1.0)*alpha, alpha);
}`;
