// Ray-marched jelly. One full-screen shader draws a refracting gel body that morphs between
// shapes (blob, database stack, chat bubble, gear, cloud), wobbles on springs, and lets you
// pull drops off it that fly back and re-merge.
import { loop } from './common.js';

export const SHAPES = { blob: 0, stack: 1, chat: 2, gear: 3, cloud: 4 };

function spring(v = 0, k = 120, c = 10) {
  return { v, vel: 0, target: v, k, c,
    step(dt) { this.vel += (-this.k * (this.v - this.target) - this.c * this.vel) * dt; this.v += this.vel * dt; return this.v; } };
}
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

const FRAG = /* glsl */`
precision highp float;
uniform vec2 uRes; uniform float uTime;
uniform float uShapeA, uShapeB, uMix, uScale, uSquash, uYaw, uPitch, uHover, uShadow;
uniform vec3 uPos; uniform vec2 uJig; uniform vec3 uMouse;
uniform vec4 uDrops[4]; uniform float uDropK[4];
uniform vec4 uBound;
uniform vec3 uBg, uJelly, uInk;

mat2 rot(float a){ float c = cos(a), s = sin(a); return mat2(c, -s, s, c); }
float smin(float a, float b, float k){ float h = clamp(0.5 + 0.5 * (b - a) / k, 0.0, 1.0); return mix(b, a, h) - k * h * (1.0 - h); }
float sdRoundBox(vec3 p, vec3 b, float r){ vec3 q = abs(p) - b + r; return length(max(q, 0.0)) + min(max(q.x, max(q.y, q.z)), 0.0) - r; }
float sdCyl(vec3 p, float r, float h, float rr){ vec2 d = vec2(length(p.xz) - r + rr, abs(p.y) - h + rr); return min(max(d.x, d.y), 0.0) + length(max(d, 0.0)) - rr; }

float shBlob(vec3 p){
  float t = uTime;
  float d = length(p - vec3(sin(t * 0.7) * 0.07, cos(t * 0.6) * 0.05, 0.0)) - 0.6;
  d = smin(d, length(p - vec3(0.42 + sin(t * 0.9) * 0.07, 0.3 + cos(t * 0.8) * 0.05, 0.05)) - 0.34, 0.3);
  d = smin(d, length(p - vec3(-0.4 + cos(t * 0.7) * 0.06, -0.24, 0.12)) - 0.33, 0.3);
  d = smin(d, length(p - vec3(-0.08, 0.46 + sin(t * 1.1) * 0.04, -0.1)) - 0.27, 0.28);
  return d;
}
float shStack(vec3 p){ // ERP: a database of three soft discs
  p.yz = rot(0.5) * p.yz;
  float d = sdCyl(p - vec3(0.0, 0.37, 0.0), 0.56, 0.14, 0.11);
  d = smin(d, sdCyl(p, 0.56, 0.14, 0.11), 0.05);
  d = smin(d, sdCyl(p + vec3(0.0, 0.37, 0.0), 0.56, 0.14, 0.11), 0.05);
  return d;
}
float shChat(vec3 p){ // AI: a speech bubble with three pressed-in dots
  float d = sdRoundBox(p - vec3(0.0, 0.1, 0.0), vec3(0.7, 0.46, 0.24), 0.24);
  d = smin(d, length(p - vec3(-0.38, -0.46, 0.0)) - 0.12, 0.22);
  for (int i = 0; i < 3; i++) { float x = -0.27 + float(i) * 0.27; d = max(d, -(length(p - vec3(x, 0.1, 0.27)) - 0.09)); }
  return d;
}
float shGear(vec3 p){ // Factory: a soft cog that turns
  p.yz = rot(-0.3) * p.yz;
  p.xy = rot(uTime * 0.35) * p.xy;
  float a = atan(p.y, p.x), r = length(p.xy);
  float R = 0.52 + 0.11 * smoothstep(-0.3, 0.3, sin(a * 8.0));
  float d2 = max(r - R, -(r - 0.17)) * 0.75;
  vec2 w = vec2(d2, abs(p.z) - 0.15);
  return min(max(w.x, w.y), 0.0) + length(max(w, 0.0)) - 0.07;
}
float shCloud(vec3 p){ // Cloud: AWS
  float d = length(p - vec3(-0.44, -0.02, 0.0)) - 0.35;
  d = smin(d, length(p - vec3(0.0, 0.18, 0.0)) - 0.47, 0.18);
  d = smin(d, length(p - vec3(0.45, 0.02, 0.0)) - 0.37, 0.18);
  d = smin(d, sdRoundBox(p - vec3(0.0, -0.2, 0.0), vec3(0.74, 0.17, 0.3), 0.17), 0.2);
  return d;
}
float shape(float id, vec3 p){
  if (id < 0.5) return shBlob(p);
  if (id < 1.5) return shStack(p);
  if (id < 2.5) return shChat(p);
  if (id < 3.5) return shGear(p);
  return shCloud(p);
}

float map(vec3 pw){
  vec3 p = (pw - uPos) / uScale;
  p.y /= (1.0 - uSquash); p.xz /= (1.0 + uSquash * 0.5);
  p.xy -= uJig * (0.55 + 0.45 * p.y) * 0.45;
  p.xz = rot(uYaw) * p.xz; p.yz = rot(uPitch) * p.yz;
  float d = shape(uShapeA, p);
  if (uMix > 0.001) d = mix(d, shape(uShapeB, p), uMix);
  float wob = sin(p.x * 5.0 + uTime * 1.7) * sin(p.y * 4.3 + uTime * 1.3) * sin(p.z * 5.0 + uTime * 1.1);
  d += wob * (0.016 + 0.06 * sin(uMix * 3.14159));
  d *= uScale * 0.8;
  vec3 m = pw - uMouse;
  d -= uHover * 0.05 * uScale * exp(-dot(m, m) / (0.05 * uScale));
  for (int i = 0; i < 4; i++) if (uDrops[i].w > 0.001) d = smin(d, length(pw - uDrops[i].xyz) - uDrops[i].w, uDropK[i]);
  return d;
}
vec3 normalAt(vec3 p){
  const vec2 e = vec2(0.0015, -0.0015);
  return normalize(e.xyy * map(p + e.xyy) + e.yyx * map(p + e.yyx) + e.yxy * map(p + e.yxy) + e.xxx * map(p + e.xxx));
}

void main(){
  vec2 uv = (gl_FragCoord.xy - 0.5 * uRes) / uRes.y;
  vec3 ro = vec3(0.0, 0.0, 4.0), rd = normalize(vec3(uv, -2.0));
  vec2 w = uv * 2.0;
  // soft shadow on the "floor" under the jelly
  vec2 sp = vec2(uPos.x, uPos.y - uScale * 0.92);
  vec2 dq = (w - sp) / vec2(uScale * 0.9, uScale * 0.13);
  float alpha = exp(-dot(dq, dq)) * 0.2 * uShadow;
  vec3 col = uInk;

  // only march rays that can reach the jelly
  vec3 oc = ro - uBound.xyz; float b = dot(oc, rd), c = dot(oc, oc) - uBound.w * uBound.w, h = b * b - c;
  if (h > 0.0) {
    float t = max(0.0, -b - sqrt(h)), tEnd = -b + sqrt(h);
    bool hit = false; float mind = 1e9, tBest = t;
    for (int i = 0; i < 80; i++) {
      float d = map(ro + rd * t);
      if (d < mind) { mind = d; tBest = t; }
      if (d < 0.0012) { hit = true; break; }
      t += d; if (t > tEnd) break;
    }
    float edge = 3.0 / uRes.y;           // about 1.5 px in world units
    float cover = hit ? 1.0 : 1.0 - smoothstep(0.0, edge, mind);
    if (!hit && cover > 0.0) t = tBest;
    if (cover > 0.0) {
      vec3 p = ro + rd * t, n = normalAt(p), v = -rd;
      float ndv = clamp(dot(n, v), 0.0, 1.0), fres = pow(1.0 - ndv, 3.0);
      // how much gel the light passes through
      vec3 q = p - n * 0.004, dir = refract(rd, n, 0.75); float thick = 0.0;
      for (int i = 0; i < 22; i++) { float d = map(q); if (d > 0.0) break; float s = max(-d, 0.02); q += dir * s; thick += s; }
      vec3 L = normalize(vec3(-0.55, 0.75, 0.5));
      vec3 absorb = (1.0 - uJelly) * 1.7 + 0.02;
      vec3 behind = mix(uBg, vec3(1.0), 0.42 + 0.3 * dir.y);
      vec3 trans = behind * exp(-absorb * thick * 1.25);
      vec3 glow = uJelly * (1.0 - exp(-thick * 1.6)) * 0.22;
      // light focused through the gel lands on the far side (a soft caustic)
      vec3 caustic = mix(uJelly, vec3(1.0), 0.55) * pow(max(dot(n, -L), 0.0), 3.0) * 0.45 * exp(-thick * 0.6);
      vec3 r = reflect(rd, n);
      vec3 env = mix(uBg * 0.9, vec3(1.0), smoothstep(-0.25, 0.6, r.y));
      float s1 = pow(max(dot(r, L), 0.0), 110.0) * 2.2;
      float s2 = pow(max(dot(r, normalize(vec3(0.65, 0.35, 0.65))), 0.0), 24.0) * 0.35;
      float streak = smoothstep(0.975, 0.997, dot(r, normalize(vec3(-0.3, 0.92, 0.25)))) * 0.85;
      col = trans + glow + caustic + env * fres * 0.75 + vec3(s1 + s2 + streak);
      col *= 0.86 + 0.14 * smoothstep(-0.7, 0.4, n.y);
      alpha = max(alpha, cover);
    }
  }
  gl_FragColor = vec4(col, 1.0);
  #include <colorspace_fragment>
  gl_FragColor = vec4(gl_FragColor.rgb * alpha, alpha);
}`;

export function createJelly(THREE, host, { reduce = false } = {}) {
  const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: false, premultipliedAlpha: true, powerPreference: 'high-performance' });
  host.appendChild(renderer.domElement);
  const scene = new THREE.Scene();
  const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const U = {
    uRes: { value: new THREE.Vector2() }, uTime: { value: 0 },
    uShapeA: { value: 0 }, uShapeB: { value: 0 }, uMix: { value: 0 }, uScale: { value: 0.8 }, uSquash: { value: 0 },
    uYaw: { value: 0 }, uPitch: { value: 0 }, uHover: { value: 0 }, uShadow: { value: 1 },
    uPos: { value: new THREE.Vector3() }, uJig: { value: new THREE.Vector2() }, uMouse: { value: new THREE.Vector3(9, 9, 0) },
    uDrops: { value: [0, 1, 2, 3].map(() => new THREE.Vector4()) }, uDropK: { value: [0.1, 0.1, 0.1, 0.1] },
    uBound: { value: new THREE.Vector4() },
    uBg: { value: new THREE.Color('#ffa66b') }, uJelly: { value: new THREE.Color('#ff5a1f') }, uInk: { value: new THREE.Color('#3d1604') },
  };
  const mat = new THREE.ShaderMaterial({ uniforms: U, vertexShader: 'void main(){ gl_Position = vec4(position.xy, 0.0, 1.0); }', fragmentShader: FRAG, depthTest: false, depthWrite: false, blending: THREE.NoBlending });
  scene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat));

  // Lower internal resolution: the gel is soft, so it upscales cleanly and stays fast.
  // Adaptive quality: start sharp, step down if the device can't hold ~45 fps. ?q=0.4 forces a value.
  let aspect = 1;
  const forced = +new URLSearchParams(location.search).get('q') || 0;
  let quality = forced || (innerWidth < 700 ? 0.7 : 0.85);
  let frames = 0, acc = 0;
  const resize = () => {
    const q = quality;
    const pr = Math.min(devicePixelRatio, 2) * q;
    renderer.setPixelRatio(pr); renderer.setSize(innerWidth, innerHeight, false);
    U.uRes.value.set(innerWidth * pr, innerHeight * pr);
    aspect = innerWidth / innerHeight;
  };
  addEventListener('resize', resize); resize();

  // ---------- state ----------
  const S = {
    x: spring(0, 40, 7.5), y: spring(-0.1, 40, 7.5), s: spring(0.8, 50, 7), shadow: spring(1, 30, 9),
    yaw: spring(0, 30, 6), pitch: spring(0, 30, 6), squash: spring(0, 160, 5), jx: spring(0, 90, 4.5), jy: spring(0, 90, 4.5), hover: spring(0, 60, 10),
    shapeA: 0, shapeB: 0, mix: 1, mixVel: 0,
  };
  let target = { shape: 0 };
  const setShape = (id) => {
    if (id === S.shapeB) return;
    S.shapeA = S.mix > 0.5 ? S.shapeB : S.shapeA; S.shapeB = id; S.mix = 0;
    if (!reduce) { S.squash.vel += 1.1; S.jy.vel += 2; }
    if (reduce) S.mix = 1;
  };
  const setPose = ({ x, y, s, shadow = 1 }) => { S.x.target = x; S.y.target = y; S.s.target = s; S.shadow.target = shadow; };
  // colours arrive as [r, g, b] 0-255 in sRGB
  const setRGB = (c, [r, g, b]) => c.setRGB(r / 255, g / 255, b / 255, THREE.SRGBColorSpace);
  const setColors = (bg, jelly, ink) => { setRGB(U.uBg.value, bg); setRGB(U.uJelly.value, jelly); setRGB(U.uInk.value, ink); };
  let scrollVel = 0;
  const setScrollVelocity = (v) => { scrollVel = v; };

  // ---------- pointer: hover bulge, poke, pull a drop off ----------
  const ptr = { x: 0, y: 0, wx: 9, wy: 9, vx: 0, vy: 0, inside: false, t: 0 };
  const toWorld = (cx, cy) => [((cx - innerWidth / 2) / innerHeight) * 2, (-(cy - innerHeight / 2) / innerHeight) * 2];
  const blocked = (el) => el.closest?.('a, button, input, textarea, select, label, .pit, .jcard, .capsule, [data-nojelly]');
  const onJelly = (wx, wy) => Math.hypot(wx - S.x.v, wy - S.y.v) < S.s.v * 0.72;
  // drops: 0-1 orbit the body, 2-3 are the ones you pull off
  const drops = [0, 1, 2, 3].map((i) => ({ x: 0, y: 0, z: 0.2, r: 0, k: 0.12, vx: 0, vy: 0, state: i < 2 ? 'orbit' : 'none', life: 0 }));
  let drag = null;
  addEventListener('pointermove', (e) => {
    const [wx, wy] = toWorld(e.clientX, e.clientY);
    const now = performance.now(), dt = Math.max(8, now - ptr.t) / 1000;
    ptr.vx = (wx - ptr.wx) / dt; ptr.vy = (wy - ptr.wy) / dt; ptr.t = now;
    ptr.wx = wx; ptr.wy = wy; ptr.x = e.clientX; ptr.y = e.clientY;
    ptr.inside = !blocked(e.target) && onJelly(wx, wy);
    document.documentElement.classList.toggle('over-jelly', ptr.inside || !!drag);
  }, { passive: true });
  addEventListener('pointerdown', (e) => {
    if (blocked(e.target) || e.button > 0) return;
    const [wx, wy] = toWorld(e.clientX, e.clientY);
    if (!onJelly(wx, wy)) return;
    S.squash.vel += reduce ? 0 : 1.6; S.jx.vel += (wx - S.x.v) * 4; S.jy.vel += (wy - S.y.v) * 4;
    const d = drops.find((k, i) => i >= 2 && k.state === 'none');
    if (d && !reduce) { drag = { d, id: e.pointerId, sx: wx, sy: wy }; Object.assign(d, { state: 'drag', x: wx, y: wy, z: 0.25, r: 0.001, k: 0.4, life: 0 }); }
  });
  const release = (e) => {
    if (!drag || e.pointerId !== drag.id) return;
    const d = drag.d; drag = null;
    if (d.state === 'drag') {
      if (d.k > 0.1) { d.state = 'merge'; } // let go before it tore: it snaps back
      else { d.state = 'fly'; d.vx = clamp(ptr.vx, -6, 6); d.vy = clamp(ptr.vy, -6, 6); }
    }
    document.documentElement.classList.remove('over-jelly');
  };
  addEventListener('pointerup', release); addEventListener('pointercancel', release);

  // ---------- frame ----------
  let time = 0;
  loop((dt) => {
    if (!reduce) time += dt;
    U.uTime.value = time;
    if (!forced) {
      frames++; acc += dt;
      if (frames === 45) { if (acc / frames > 1 / 45 && quality > 0.45) { quality *= 0.85; resize(); } frames = 0; acc = 0; }
    }
    // pose springs (loose: the body overshoots and wobbles into place)
    const narrowK = clamp(aspect / 1.6, 0.36, 1);
    const x = S.x.step(dt), y = S.y.step(dt), s = S.s.step(dt);
    const px = x * narrowK;
    U.uPos.value.set(px, y, 0); U.uScale.value = s; U.uShadow.value = S.shadow.step(dt);
    // morph
    if (S.mix < 1) S.mix = Math.min(1, S.mix + dt / 0.75);
    const e = S.mix < 1 ? 1 - Math.pow(1 - S.mix, 3) : 1;
    U.uShapeA.value = S.shapeA; U.uShapeB.value = S.shapeB; U.uMix.value = e;
    if (e >= 1) { S.shapeA = S.shapeB; U.uShapeA.value = S.shapeB; U.uMix.value = 0; }
    // jiggle from movement and scrolling
    S.jx.target = reduce ? 0 : clamp(-S.x.vel * 0.25, -0.6, 0.6);
    S.jy.target = reduce ? 0 : clamp(-S.y.vel * 0.25 + scrollVel * 0.00025, -0.6, 0.6);
    S.squash.target = reduce ? 0 : clamp(Math.abs(scrollVel) * 0.00007, 0, 0.14);
    U.uJig.value.set(S.jx.step(dt), S.jy.step(dt));
    U.uSquash.value = clamp(S.squash.step(dt), -0.3, 0.3);
    // lean toward the pointer
    const sway = S.shapeB === 0 ? 0.25 : 0.1;
    S.yaw.target = reduce ? 0 : clamp((ptr.wx - px) * 0.25, -0.35, 0.35) + Math.sin(time * 0.5) * sway;
    S.pitch.target = reduce ? 0 : clamp(-(ptr.wy - y) * 0.3, -0.4, 0.4);
    U.uYaw.value = S.yaw.step(dt); U.uPitch.value = S.pitch.step(dt);
    S.hover.target = drag ? 1 : ptr.inside ? 0.6 : 0;
    U.uHover.value = S.hover.step(dt);
    U.uMouse.value.set(ptr.wx, ptr.wy, 0.3 * s);

    // drops
    let bound = s * 1.05;
    drops.forEach((d, i) => {
      if (d.state === 'orbit') {
        const a = time * (0.45 + i * 0.17) + i * 2.4;
        const rr = s * (0.95 + Math.sin(time * (0.6 + i * 0.2) + i) * 0.28);
        d.x = px + Math.cos(a) * rr; d.y = y + Math.sin(a) * rr * 0.62; d.z = Math.sin(a * 0.7) * 0.25 * s;
        d.r = s * (0.1 - i * 0.025); d.k = 0.12 * s;
      } else if (d.state === 'drag') {
        // follow the pointer; the bridge thins as you pull, then tears
        d.x += (ptr.wx - d.x) * Math.min(1, dt * 18); d.y += (ptr.wy - d.y) * Math.min(1, dt * 18);
        const dist = Math.hypot(d.x - px, d.y - y);
        d.r = Math.min(s * 0.16, d.r + dt * 0.8);
        const stretch = clamp((dist - s * 0.5) / (s * 0.9), 0, 1);
        d.k = stretch < 1 ? (0.42 - stretch * 0.32) * s : 0.02;
        if (stretch >= 1 && d.k <= 0.03) { d.torn = true; }
      } else if (d.state === 'fly' || (d.state === 'drag' && d.torn)) {
        d.life += dt;
        d.vx += (px - d.x) * 5 * dt; d.vy += (y - d.y) * 5 * dt - 0.5 * dt;
        const f = Math.exp(-1.4 * dt); d.vx *= f; d.vy *= f;
        d.x += d.vx * dt; d.y += d.vy * dt; d.k = 0.02;
        if (d.life > 0.6 && Math.hypot(d.x - px, d.y - y) < s * 0.9) d.state = 'merge';
      } else if (d.state === 'merge') {
        d.x += (px - d.x) * dt * 4; d.y += (y - d.y) * dt * 4; d.k = Math.min(0.4 * s, d.k + dt);
        d.r = Math.max(0, d.r - dt * 0.18);
        if (d.r <= 0.001) { d.state = 'none'; d.r = 0; d.torn = false; S.squash.vel += 0.6; }
      }
      if (d.state === 'none') d.r = 0;
      U.uDrops.value[i].set(d.x, d.y, d.z, d.r); U.uDropK.value[i] = Math.max(0.005, d.k);
      if (d.r > 0) bound = Math.max(bound, Math.hypot(d.x - px, d.y - y) + d.r + 0.1);
    });
    U.uBound.value.set(px, y, 0, bound + s * 0.25);
    renderer.render(scene, cam);
    window.__jellyFrames = (window.__jellyFrames || 0) + 1; window.__jellyPos = [U.uPos.value.x, U.uPos.value.y, U.uScale.value, U.uBound.value.w]; // for automated checks
  });

  return { setShape, setPose, setColors, setScrollVelocity, poke() { S.squash.vel += 1.4; S.jy.vel += 2.5; } };
}
