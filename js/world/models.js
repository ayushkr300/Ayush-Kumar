/* ==========================================================================
   Structures of the world, modelled in code.
   Every piece is merged per material so a structure costs a handful of draws.
   ========================================================================== */
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { buildUniform, buildDepth } from "./materials.js";

const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const TAU = Math.PI * 2;

/* ---------- Geometry helpers ---------- */
// fine bevels get a single chamfer: same highlight line at viewing distance, a third of the triangles
export const rbox = (w, h, d, r = 0.03, seg = r < 0.02 ? 1 : 2) => new RoundedBoxGeometry(w, h, d, seg, Math.min(r, w / 2.01, h / 2.01, d / 2.01));
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _s = new THREE.Vector3(), _p = new THREE.Vector3();
export function xf(geo, p = [0, 0, 0], r = [0, 0, 0], s = [1, 1, 1], { flat = false } = {}) {
  let g = geo.index ? geo.toNonIndexed() : geo.clone();
  if (flat) { g.deleteAttribute("normal"); g.computeVertexNormals(); }
  _q.setFromEuler(_e.set(r[0], r[1], r[2]));
  _m.compose(_p.set(p[0], p[1], p[2]), _q, _s.set(s[0], s[1], s[2]));
  g.applyMatrix4(_m);
  return g;
}
/* Buckets of geometry per material key, merged at the end. */
export class Parts {
  constructor() { this.b = new Map(); }
  add(key, geo, p, r, s, o) { if (!this.b.has(key)) this.b.set(key, []); this.b.get(key).push(xf(geo, p, r, s, o)); return this; }
  push(key, g) { if (!this.b.has(key)) this.b.set(key, []); this.b.get(key).push(g); return this; }
  merged(key) {
    const list = this.b.get(key);
    if (!list?.length) return null;
    for (const g of list) for (const n of Object.keys(g.attributes)) if (!["position", "normal", "uv", "aLane"].includes(n)) g.deleteAttribute(n);
    const m = mergeGeometries(list, false);
    list.forEach((g) => g.dispose());
    return m;
  }
  meshes(mats, { cast = true, receive = true, build = null } = {}) {
    const out = [];
    for (const [key] of this.b) {
      const mat = mats[key];
      if (!mat) continue;
      const geo = this.merged(key);
      if (!geo) continue;
      const mesh = new THREE.Mesh(geo, mat);
      mesh.castShadow = cast && !mat.transparent && !mat.userData.noShadow;
      mesh.receiveShadow = receive;
      if (build && mesh.castShadow) mesh.customDepthMaterial = buildDepth(THREE, build);
      out.push(mesh);
    }
    return out;
  }
}

/* Lathe profile helper: [[r, y], ...] */
const lathe = (pts, seg = 64, phi = 0) => new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), seg, phi);
/* A ring with a chamfered rectangular section, revolved around Y. */
function ringGeo(R, w, h, seg = 128, ch = 0.25) {
  const c = Math.min(w, h) * ch, a = R - w / 2, b = R + w / 2, y0 = -h / 2, y1 = h / 2;
  return lathe([[a + c, y0], [b - c, y0], [b, y0 + c], [b, y1 - c], [b - c, y1], [a + c, y1], [a, y1 - c], [a, y0 + c], [a + c, y0]], seg);
}
const tube = (pts, r, seg = 64, rs = 8, closed = false) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, closed, "centripetal"), seg, r, rs, closed);

/* ---------- Shared materials of the structures ---------- */
export function structureMaterials(kit, build) {
  const o = { build, groundAO: 0.45 };
  return {
    graphite: kit.graphite(o), steel: kit.steel(o), darkSteel: kit.darkSteel(o), paint: kit.paint(o), stone: kit.stone(o),
    glass: kit.glass({ build }), teal: kit.emissive("#7ff0e4", 2.4, { build }), tealSoft: kit.emissive("#5fd9cc", 0.8, { build }),
    warm: kit.emissive("#ffd6a6", 2.0, { build }), white: kit.emissive("#eef7f8", 3.0, { build }), red: kit.emissive("#ff5a4e", 3.0, { build, blink: true }),
  };
}

/* ---------- Data pulse material: packets running along tubes ---------- */
export function pulseMaterial(S, { color = "#7ff0e4", speed = 0.6, base = 0.05, lanes = 8 } = {}) {
  return new THREE.ShaderMaterial({
    uniforms: { uTime: S.uTime, uColor: { value: new THREE.Color(color) }, uSpeed: { value: speed }, uBase: { value: base }, uBoost: { value: new Array(lanes).fill(0) }, uOn: { value: 0 } },
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: /* glsl */ `
      attribute float aLane; varying vec2 vUv; varying float vLane; varying float vD;
      void main(){ vUv = uv; vLane = aLane; vec4 mv = modelViewMatrix * vec4(position, 1.0); vD = -mv.z; gl_Position = projectionMatrix * mv; }`,
    fragmentShader: /* glsl */ `
      uniform float uTime, uSpeed, uBase, uOn; uniform float uBoost[${lanes}]; uniform vec3 uColor;
      varying vec2 vUv; varying float vLane; varying float vD;
      void main(){
        float boost = 0.0;
        for (int i = 0; i < ${lanes}; i++) if (abs(float(i) - vLane) < 0.5) boost = uBoost[i];
        float x = vUv.x - uTime * uSpeed * (1.0 + boost * 1.5) + vLane * 0.37;
        float p = pow(1.0 - fract(x), 9.0);
        float a = (uBase + p * (0.9 + boost * 2.2)) * uOn * exp(-vD * 0.012);
        gl_FragColor = vec4(uColor * a, 1.0);
      }`,
  });
}
/* Stretch a tube's uv.x by its length so packets keep the same spacing, and tag its lane. */
function laneTube(pts, r, lane, spacing = 7, seg = 96, rs = 8) {
  const g = tube(pts, r, seg, rs).toNonIndexed();
  let len = 0; for (let i = 1; i < pts.length; i++) len += pts[i].distanceTo(pts[i - 1]);
  const uv = g.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setX(i, uv.getX(i) * len / spacing);
  g.setAttribute("aLane", new THREE.Float32BufferAttribute(new Float32Array(uv.count).fill(lane), 1));
  return g;
}

/* ==========================================================================
   The energy core: a plasma sphere in a glass shell, held by three gimbal rings
   ========================================================================== */
export function buildCore(kit, S) {
  const group = new THREE.Group();
  const plasma = new THREE.ShaderMaterial({
    uniforms: { uTime: S.uTime, uPower: { value: 0 }, uA: { value: new THREE.Color("#0c6f6a") }, uB: { value: new THREE.Color("#dffcf8") } },
    vertexShader: /* glsl */ `
      varying vec3 vP; varying vec3 vN; varying vec3 vV;
      void main(){ vP = position; vN = normalize(normalMatrix * normal); vec4 mv = modelViewMatrix * vec4(position, 1.0); vV = normalize(-mv.xyz); gl_Position = projectionMatrix * mv; }`,
    fragmentShader: /* glsl */ `
      uniform float uTime, uPower; uniform vec3 uA, uB; varying vec3 vP; varying vec3 vN; varying vec3 vV;
      float h3(vec3 p){ p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
      float n3(vec3 x){ vec3 i = floor(x), f = fract(x); f = f*f*(3.0-2.0*f);
        return mix(mix(mix(h3(i), h3(i+vec3(1,0,0)), f.x), mix(h3(i+vec3(0,1,0)), h3(i+vec3(1,1,0)), f.x), f.y),
                   mix(mix(h3(i+vec3(0,0,1)), h3(i+vec3(1,0,1)), f.x), mix(h3(i+vec3(0,1,1)), h3(i+vec3(1,1,1)), f.x), f.y), f.z); }
      void main(){
        // domain-warped noise: flowing filaments rather than the grid cells plain value noise shows
        vec3 p = vP * 5.0; float t = uTime;
        vec3 q = vec3(n3(p + vec3(0.0, t * 0.5, t * 0.2)), n3(p + vec3(5.2, 1.3, 2.8) - t * 0.4), n3(p + vec3(1.7, 9.2, 3.1) + t * 0.3));
        float n = n3(p * 1.7 + q * 2.2) * 0.55 + n3(p * 3.9 + q * 1.6 - t * 0.7) * 0.3 + n3(p * 8.3 + q + t) * 0.15;
        float fr = pow(1.0 - max(dot(vN, vV), 0.0), 2.2);
        vec3 c = mix(uA, uB, smoothstep(0.25, 0.85, n + fr * 0.4));
        gl_FragColor = vec4(c * (2.2 + fr * 5.0 + n * 2.0) * uPower, 1.0);
      }`,
  });
  const ball = new THREE.Mesh(new THREE.SphereGeometry(0.34, 64, 48), plasma);
  const shell = new THREE.Mesh(new THREE.SphereGeometry(0.44, 64, 48), kit.glass({}));
  group.add(ball, shell);

  const ringMat = kit.graphite({});
  const metal = kit.steel({});
  const grooveMat = kit.emissive("#7ff0e4", 1.6, {});
  const rings = [0.66, 0.86, 1.08].map((R, i) => {
    const g = new THREE.Group();
    const p = new Parts();
    p.add("ring", ringGeo(R, 0.085, 0.07, 160));
    p.add("groove", new THREE.TorusGeometry(R - 0.044, 0.0065, 6, 160), [0, 0, 0], [Math.PI / 2, 0, 0]);
    for (let k = 0; k < 4; k++) {
      const a = k * TAU / 4 + i * 0.4;
      p.add("metal", rbox(0.09, 0.11, 0.14, 0.02), [Math.sin(a) * (R + 0.04), 0, Math.cos(a) * (R + 0.04)], [0, a, 0]);
      p.add("metal", new THREE.CylinderGeometry(0.018, 0.018, 0.2, 12), [Math.sin(a) * (R + 0.1), 0, Math.cos(a) * (R + 0.1)], [0, a, Math.PI / 2]);
    }
    p.meshes({ ring: ringMat, groove: grooveMat, metal }, { cast: true }).forEach((m) => g.add(m));
    g.rotation.set(i === 0 ? Math.PI / 2 : i === 1 ? 0.5 : 0.15, i * 0.7, i === 1 ? Math.PI / 2 : 0);
    group.add(g);
    return g;
  });
  const light = new THREE.PointLight("#9ff6ec", 0, 38, 1.6);
  group.add(light);
  return {
    group, light, plasma,
    update(t, power, spin) {
      plasma.uniforms.uPower.value = power;
      light.intensity = power * 26;
      rings[0].rotation.z = t * 0.21 * spin;
      rings[1].rotation.x = 0.5 + t * -0.16 * spin;
      rings[2].rotation.y = t * 0.11 * spin;
      const s = 0.92 + 0.08 * Math.min(1, power);
      rings.forEach((r) => r.scale.setScalar(s));
    },
  };
}

/* ==========================================================================
   The lantern tower that grows around the core (About)
   ========================================================================== */
export const spireR = (y) => { const t = Math.min(1, Math.max(0, (y - 1) / 16.5)); return 2.55 + Math.sin(Math.min(t * 1.25, 1) * Math.PI) * 0.55 - t * t * 1.35; };
export function buildSpire(kit, S) {
  const build = buildUniform(THREE);
  const M = structureMaterials(kit, build);
  const p = new Parts();
  const ch = 0.05;
  // stepped octagonal plinth
  p.add("stone", lathe([[0, 0], [4.7, 0], [4.7, 0.28 - ch], [4.7 - ch, 0.28], [4.05, 0.28], [4.05, 0.56 - ch], [4.05 - ch, 0.56], [3.4, 0.56], [3.4, 0.86 - ch], [3.4 - ch, 0.86], [0, 0.86]], 8, Math.PI / 8), [0, 0, 0], [0, 0, 0], [1, 1, 1], { flat: true });
  p.add("teal", lathe([[3.42, 0.845], [3.425, 0.845], [3.425, 0.86], [3.42, 0.86]], 8, Math.PI / 8), [0, 0.0, 0], [0, 0, 0], [1, 1, 1], { flat: true });
  // ribs at the octagon's vertices
  for (let k = 0; k < 8; k++) {
    const a = k * TAU / 8;
    const pts = [];
    for (let y = 0.86; y <= 17.6; y += 0.6) { const r = spireR(y) + 0.07; pts.push(V3(Math.sin(a) * r, y, Math.cos(a) * r)); }
    p.add("graphite", tube(pts, 0.085, 72, 6));
    // rib feet
    p.add("steel", rbox(0.34, 0.3, 0.34, 0.04), [Math.sin(a) * (spireR(1) + 0.07), 1.0, Math.cos(a) * (spireR(1) + 0.07)], [0, a, 0]);
  }
  // floor rings, octagonal like the ribs
  for (let y = 2.2; y < 17; y += 1.8) {
    const r = spireR(y);
    p.add("graphite", lathe([[r - 0.02, y - 0.06], [r + 0.17, y - 0.06], [r + 0.17, y + 0.06], [r - 0.02, y + 0.06], [r - 0.02, y - 0.06]], 8), [0, 0, 0], [0, 0, 0], [1, 1, 1], { flat: true });
    p.add("steel", lathe([[r + 0.17, y + 0.035], [r + 0.18, y + 0.035], [r + 0.18, y + 0.05], [r + 0.17, y + 0.05]], 8), [0, 0, 0], [0, 0, 0], [1, 1, 1], { flat: true });
  }
  for (let y = 3.1; y < 17; y += 1.8) {
    const r = spireR(y);
    p.add("darkSteel", lathe([[r, y - 0.02], [r + 0.06, y - 0.02], [r + 0.06, y + 0.02], [r, y + 0.02], [r, y - 0.02]], 8), [0, 0, 0], [0, 0, 0], [1, 1, 1], { flat: true });
  }
  // faceted glass skin
  const skin = [];
  for (let y = 0.86; y <= 17.4; y += 0.3) skin.push([spireR(y) - 0.03, y]);
  p.add("glass", lathe(skin, 8), [0, 0, 0], [0, 0, 0], [1, 1, 1], { flat: true });
  // inner platforms
  for (const y of [5.4, 12.8]) {
    const r = spireR(y) - 0.12;
    p.add("graphite", lathe([[0.9, y - 0.1], [r, y - 0.1], [r, y + 0.1], [0.9, y + 0.1], [0.9, y - 0.1]], 8), [0, 0, 0], [0, 0, 0], [1, 1, 1], { flat: true });
    p.add("tealSoft", lathe([[0.9, y - 0.104], [0.93, y - 0.104], [0.93, y - 0.1], [0.9, y - 0.1]], 8));
  }
  // spine column from the plinth up to the core
  p.add("steel", new THREE.CylinderGeometry(0.13, 0.16, 7.4, 24), [0, 0.86 + 3.7, 0]);
  for (let y = 1.4; y < 8; y += 0.9) p.add("graphite", new THREE.CylinderGeometry(0.21, 0.21, 0.09, 24), [0, y, 0]);
  // crown and mast
  p.add("graphite", ringGeo(1.35, 0.22, 0.3, 64), [0, 17.6, 0]);
  p.add("steel", ringGeo(1.0, 0.12, 0.18, 64), [0, 18.3, 0]);
  p.add("steel", new THREE.CylinderGeometry(0.03, 0.14, 4.2, 16), [0, 19.6, 0]);
  p.add("red", new THREE.SphereGeometry(0.07, 16, 12), [0, 21.75, 0]);
  for (let k = 0; k < 8; k++) { const a = k * TAU / 8; p.add("graphite", tube([V3(Math.sin(a) * 1.3, 17.6, Math.cos(a) * 1.3), V3(Math.sin(a) * 0.9, 18.4, Math.cos(a) * 0.9), V3(Math.sin(a) * 0.14, 19.2, Math.cos(a) * 0.14)], 0.04, 16, 6)); }
  const group = new THREE.Group();
  p.meshes(M, { build }).forEach((m) => group.add(m));
  // energy line inside the column
  const lineMat = pulseMaterial(S, { speed: 0.35, base: 0.35, lanes: 1 });
  const lg = laneTube([V3(0, 0.9, 0), V3(0, 9.2, 0)], 0.035, 0, 2.2, 32, 8);
  const line = new THREE.Mesh(lg, lineMat);
  group.add(line);
  return { group, build, height: 22, line: lineMat };
}

/* ==========================================================================
   Skills: six racks on a ring, wired to the tower
   ========================================================================== */
export const POD_COUNT = 6;
export const podAngle = (k) => (k / POD_COUNT) * TAU + Math.PI / 6;
export const podPos = (k, R = 11.5) => V3(Math.sin(podAngle(k)) * R, 0, Math.cos(podAngle(k)) * R);
export function buildPods(kit, S) {
  const build = buildUniform(THREE);
  const M = structureMaterials(kit, build);
  const p = new Parts();
  // one rack, local +z faces outward
  p.add("stone", rbox(2.3, 0.3, 2.1, 0.04), [0, 0.15, 0]);
  p.add("graphite", rbox(1.42, 0.07, 1.2, 0.02), [0, 0.335, 0]);
  for (const [x, z] of [[-0.64, -0.54], [0.64, -0.54], [-0.64, 0.54], [0.64, 0.54]]) p.add("graphite", rbox(0.08, 2.6, 0.08, 0.015), [x, 1.67, z]);
  p.add("graphite", rbox(1.42, 0.1, 1.2, 0.025), [0, 3.0, 0]);
  for (const x of [-0.655, 0.655]) p.add("paint", rbox(0.03, 2.5, 1.02, 0.01), [x, 1.67, 0]);
  p.add("paint", rbox(1.24, 2.5, 0.03, 0.01), [0, 1.67, -0.555]);
  for (let i = 0; i < 12; i++) {
    const y = 0.52 + i * 0.2;
    p.add("darkSteel", rbox(1.18, 0.165, 0.98, 0.012), [0, y, -0.02]);
    p.add("graphite", rbox(1.18, 0.13, 0.025, 0.01), [0, y, 0.475]);
    for (let s = 0; s < 9; s++) p.add("paint", rbox(0.07, 0.07, 0.01, 0.004), [-0.2 + s * 0.085, y, 0.49]);   // vent slots
    p.add("steel", rbox(0.03, 0.09, 0.035, 0.008), [0.54, y, 0.49]);                                         // handle
  }
  // fans on the roof
  for (const x of [-0.32, 0.32]) {
    p.add("darkSteel", new THREE.TorusGeometry(0.22, 0.03, 10, 40), [x, 3.07, 0], [Math.PI / 2, 0, 0]);
    p.add("graphite", new THREE.CylinderGeometry(0.06, 0.06, 0.05, 20), [x, 3.07, 0]);
    for (let b = 0; b < 7; b++) p.add("graphite", rbox(0.16, 0.008, 0.05, 0.003), [x + Math.cos(b * TAU / 7) * 0.12, 3.07, Math.sin(b * TAU / 7) * 0.12], [0.35, -b * TAU / 7, 0]);
  }
  p.add("glass", rbox(1.24, 2.46, 0.02, 0.008), [0, 1.67, 0.6]);
  // cable loom from the roof down the back
  for (let c = 0; c < 3; c++) {
    const x = -0.2 + c * 0.2;
    p.add("paint", tube([V3(x, 3.05, -0.4), V3(x, 3.4, -0.7), V3(x, 2.8, -1.05), V3(x, 0.6, -1.12), V3(x, 0.12, -1.5)], 0.035, 40, 6));
  }
  const rack = new Map();
  for (const [key, list] of p.b) rack.set(key, mergeGeometries(list.map((g) => { for (const n of Object.keys(g.attributes)) if (!["position", "normal", "uv"].includes(n)) g.deleteAttribute(n); return g; }), false));

  const group = new THREE.Group();
  const dummy = new THREE.Object3D();
  const mats = [];
  for (let k = 0; k < POD_COUNT; k++) {
    const pos = podPos(k); dummy.position.copy(pos); dummy.rotation.set(0, podAngle(k), 0); dummy.updateMatrix(); mats.push(dummy.matrix.clone());
  }
  for (const [key, geo] of rack) {
    const mat = M[key];
    const im = new THREE.InstancedMesh(geo, mat, POD_COUNT);
    mats.forEach((m, i) => im.setMatrixAt(i, m));
    im.castShadow = !mat.transparent; im.receiveShadow = true;
    if (im.castShadow) im.customDepthMaterial = buildDepth(THREE, build);
    group.add(im);
  }
  // status LEDs on each blade: one InstancedMesh, blinking in the shader
  const ledMat = kit.emissive("#7ff0e4", 3.2, { build, blink: true });
  const leds = new THREE.InstancedMesh(new THREE.BoxGeometry(0.045, 0.014, 0.012), ledMat, POD_COUNT * 12 * 4);
  let n = 0;
  const lm = new THREE.Matrix4(), lp = new THREE.Matrix4();
  for (let k = 0; k < POD_COUNT; k++) for (let i = 0; i < 12; i++) for (let j = 0; j < 4; j++) {
    lp.makeTranslation(-0.5 + j * 0.06, 0.52 + i * 0.2 + 0.035, 0.494);
    lm.multiplyMatrices(mats[k], lp);
    leds.setMatrixAt(n++, lm);
  }
  group.add(leds);
  // status ring on the floor around each plinth; brightens when its discipline is picked
  const ringMat = new THREE.MeshBasicMaterial({ color: new THREE.Color("#7ff0e4"), transparent: true, opacity: 1, blending: THREE.AdditiveBlending, depthWrite: false });
  const ringG = new THREE.RingGeometry(1.75, 1.79, 96); ringG.rotateX(-Math.PI / 2);
  const rings = new THREE.InstancedMesh(ringG, ringMat, POD_COUNT);
  for (let k = 0; k < POD_COUNT; k++) { const q = podPos(k); lm.makeTranslation(q.x, 0.012, q.z); rings.setMatrixAt(k, lm); rings.setColorAt(k, new THREE.Color(0, 0, 0)); }
  group.add(rings);

  // conduits along the floor from every rack to the tower, with clamps and data packets
  const cp = new Parts();
  const pulse = pulseMaterial(S, { speed: 0.55, base: 0.04, lanes: POD_COUNT });
  const pulseGeos = [];
  for (let k = 0; k < POD_COUNT; k++) {
    const a = podAngle(k), out = V3(Math.sin(a), 0, Math.cos(a)), side = V3(Math.cos(a), 0, -Math.sin(a));
    const start = podPos(k).addScaledVector(out, -1.5);
    const end = out.clone().multiplyScalar(4.75);
    const mid = start.clone().lerp(end, 0.5).addScaledVector(side, 0.9 * (k % 2 ? 1 : -1));
    const pts = [start, mid, end].map((v) => v.setY(0.11));
    const curve = new THREE.CatmullRomCurve3(pts, false, "centripetal");
    const sp = curve.getPoints(40);
    cp.push("steel", xf(new THREE.TubeGeometry(curve, 80, 0.1, 10, false)));
    pulseGeos.push(laneTube(sp.map((v) => v.clone().setY(0.215)), 0.022, k, 3.5, 80, 6));
    const L = curve.getLength();
    for (let d = 0.6; d < L - 0.4; d += 1.4) {
      const u = d / L, pt = curve.getPointAt(u), tg = curve.getTangentAt(u);
      cp.add("graphite", rbox(0.16, 0.26, 0.3, 0.02), [pt.x, 0.13, pt.z], [0, Math.atan2(tg.x, tg.z), 0]);
    }
  }
  cp.meshes(M, { build }).forEach((m) => group.add(m));
  const pg = mergeGeometries(pulseGeos, false);
  group.add(new THREE.Mesh(pg, pulse));
  return {
    group, build, pulse, rings,
    setFocus(f) { // f: array of 0..1 per pod
      for (let k = 0; k < POD_COUNT; k++) {
        pulse.uniforms.uBoost.value[k] = f[k];
        const c = 0.18 + f[k] * 1.6;
        rings.setColorAt(k, new THREE.Color(0.5 * c, 0.94 * c, 0.89 * c));
      }
      rings.instanceColor.needsUpdate = true;
    },
  };
}

/* ==========================================================================
   Factory floor: a six-axis welding robot in its cell
   ========================================================================== */
export const ROBOT_AT = V3(15.5, 0, -13);
export function buildRobot(kit, S) {
  const build = buildUniform(THREE);
  const M = structureMaterials(kit, build);
  const root = new THREE.Group();
  root.position.copy(ROBOT_AT);
  root.rotation.y = -0.6;
  const add = (parent, parts) => { parts.meshes(M, { build }).forEach((m) => parent.add(m)); };

  // cell: floor plate, bollards, fixture table and the workpiece
  const cell = new Parts();
  cell.add("darkSteel", rbox(7.4, 0.08, 6.2, 0.02), [0.6, 0.04, 0]);
  cell.add("teal", rbox(7.42, 0.012, 6.22, 0.004), [0.6, 0.05, 0]);
  for (const [x, z] of [[-2.9, -2.9], [4.1, -2.9], [-2.9, 2.9], [4.1, 2.9]]) {
    cell.add("graphite", new THREE.CylinderGeometry(0.08, 0.09, 1.1, 20), [x, 0.6, z]);
    cell.add("tealSoft", new THREE.CylinderGeometry(0.083, 0.083, 0.05, 20), [x, 1.05, z]);
  }
  const T = [2.25, 0, 0];
  cell.add("graphite", rbox(1.9, 0.09, 1.1, 0.02), [T[0], 0.84, 0]);
  for (const [x, z] of [[-0.85, -0.45], [0.85, -0.45], [-0.85, 0.45], [0.85, 0.45]]) cell.add("darkSteel", rbox(0.07, 0.8, 0.07, 0.01), [T[0] + x, 0.4, z]);
  cell.add("steel", rbox(0.5, 0.025, 1.3, 0.005), [T[0], 0.9, 0]);
  cell.add("steel", rbox(0.025, 0.28, 1.3, 0.005), [T[0], 1.05, 0]);
  for (const z of [-0.55, 0, 0.55]) cell.add("paint", rbox(0.12, 0.2, 0.06, 0.01), [T[0] + 0.3, 0.98, z]);   // clamps
  add(root, cell);

  // the arm: base, turntable, shoulder, upper arm, elbow, forearm, wrist, torch
  const L1 = 1.3, L2 = 1.15, SH = 0.92;
  const base = new Parts();
  base.add("graphite", lathe([[0, 0], [0.5, 0], [0.5, 0.06], [0.46, 0.1], [0.4, 0.34], [0, 0.34]], 48));
  for (let k = 0; k < 8; k++) base.add("steel", new THREE.CylinderGeometry(0.025, 0.025, 0.04, 10), [Math.sin(k * TAU / 8) * 0.44, 0.08, Math.cos(k * TAU / 8) * 0.44]);
  add(root, base);
  const yaw = new THREE.Group(); yaw.position.y = 0.34; root.add(yaw);
  const tt = new Parts();
  tt.add("graphite", lathe([[0, 0], [0.4, 0], [0.4, 0.12], [0.34, 0.2], [0, 0.2]], 48));
  tt.add("graphite", rbox(0.56, 0.5, 0.6, 0.08), [-0.05, 0.42, 0]);
  tt.add("steel", new THREE.CylinderGeometry(0.24, 0.24, 0.66, 32), [0, SH - 0.34, 0], [Math.PI / 2, 0, 0]);
  tt.add("teal", new THREE.CylinderGeometry(0.245, 0.245, 0.02, 32), [0, SH - 0.34, 0.25], [Math.PI / 2, 0, 0]);
  tt.add("paint", rbox(0.3, 0.34, 0.3, 0.05), [-0.36, 0.5, 0]);   // motor pack
  add(yaw, tt);
  const sh = new THREE.Group(); sh.position.y = SH - 0.34; yaw.add(sh);
  const ua = new Parts();
  ua.add("graphite", rbox(0.3, L1 + 0.1, 0.32, 0.08), [0, L1 / 2, 0]);
  ua.add("darkSteel", rbox(0.05, L1 * 0.7, 0.34, 0.02), [0.16, L1 / 2, 0]);
  ua.add("steel", new THREE.CylinderGeometry(0.2, 0.2, 0.5, 32), [0, L1, 0], [Math.PI / 2, 0, 0]);
  ua.add("teal", new THREE.CylinderGeometry(0.205, 0.205, 0.02, 32), [0, L1, 0.2], [Math.PI / 2, 0, 0]);
  add(sh, ua);
  const el = new THREE.Group(); el.position.y = L1; sh.add(el);
  const fa = new Parts();
  fa.add("graphite", rbox(0.42, 0.36, 0.38, 0.08), [-0.08, 0, 0]);
  fa.add("graphite", new THREE.CylinderGeometry(0.11, 0.13, L2, 24), [L2 / 2, 0, 0], [0, 0, Math.PI / 2]);
  fa.add("paint", rbox(0.24, 0.22, 0.24, 0.04), [-0.32, 0.06, 0]);
  fa.add("steel", new THREE.CylinderGeometry(0.1, 0.1, 0.26, 24), [L2, 0, 0], [Math.PI / 2, 0, 0]);
  add(el, fa);
  const wr = new THREE.Group(); wr.position.x = L2; el.add(wr);
  const tool = new Parts();
  tool.add("darkSteel", new THREE.CylinderGeometry(0.075, 0.075, 0.16, 20), [0.09, 0, 0], [0, 0, Math.PI / 2]);
  tool.add("paint", tube([V3(0.16, 0, 0), V3(0.3, -0.02, 0), V3(0.36, -0.16, 0), V3(0.36, -0.34, 0)], 0.035, 24, 10));
  tool.add("steel", new THREE.CylinderGeometry(0.012, 0.03, 0.08, 16), [0.36, -0.38, 0]);
  tool.add("paint", tube([V3(-0.1, 0.08, 0), V3(-0.3, 0.35, 0.1), V3(-0.9, 0.42, 0.12), V3(-1.25, 0.2, 0.05)], 0.028, 32, 8));   // torch hose
  add(wr, tool);
  const tip = new THREE.Object3D(); tip.position.set(0.36, -0.43, 0); wr.add(tip);

  // sparks and the arc
  const NS = 160;
  const seeds = new Float32Array(NS * 4);
  for (let i = 0; i < NS * 4; i++) seeds[i] = Math.random();
  const sg = new THREE.BufferGeometry();
  sg.setAttribute("position", new THREE.Float32BufferAttribute(new Float32Array(NS * 3), 3));
  sg.setAttribute("aSeed", new THREE.Float32BufferAttribute(seeds, 4));
  const sparkMat = new THREE.ShaderMaterial({
    uniforms: { uTime: S.uTime, uOn: { value: 0 }, uTip: { value: V3() }, uPx: { value: 1 } },
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: /* glsl */ `
      attribute vec4 aSeed; uniform float uTime, uOn, uPx; uniform vec3 uTip; varying float vA;
      void main(){
        float life = fract(uTime * (0.9 + aSeed.w * 0.8) + aSeed.x);
        vec3 v = normalize(vec3(aSeed.y - 0.5, 0.25 + aSeed.z * 0.6, aSeed.w - 0.5)) * (1.6 + aSeed.x * 2.2);
        vec3 p = uTip + v * life * 0.55 + vec3(0.0, -4.9, 0.0) * life * life * 0.3;
        p.y = max(p.y, 0.92);
        vA = (1.0 - life) * uOn;
        vec4 mv = viewMatrix * vec4(p, 1.0);
        gl_PointSize = uPx * (2.2 + 2.0 * (1.0 - life)) * (10.0 / -mv.z);
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */ `
      varying float vA;
      void main(){ vec2 c = gl_PointCoord - 0.5; float d = 1.0 - smoothstep(0.1, 0.5, length(c));
        gl_FragColor = vec4(mix(vec3(1.0, 0.45, 0.12), vec3(1.0, 0.92, 0.75), vA) * d * vA * 3.0, 1.0); }`,
  });
  const sparks = new THREE.Points(sg, sparkMat);
  sparks.frustumCulled = false;
  const arc = new THREE.PointLight("#bfe8ff", 0, 6, 2);
  const arcGlow = new THREE.Mesh(new THREE.SphereGeometry(0.035, 12, 8), new THREE.MeshBasicMaterial({ color: new THREE.Color("#d9f2ff").multiplyScalar(0) }));

  // two-link inverse kinematics in the arm's plane
  const wp = new THREE.Vector3(), lp = new THREE.Vector3(), tmp = new THREE.Vector3();
  const seam = [V3(T[0] - 0.02, 0.96, -0.6), V3(T[0] - 0.02, 0.96, 0.6)];
  const home = V3(1.0, 1.9, -0.6);
  const ease = (x) => x * x * (3 - 2 * x);
  function reach(target) {
    yaw.rotation.y = Math.atan2(-target.z, target.x);
    const r = Math.hypot(target.x, target.z) - 0.36, h = target.y - SH + 0.43;
    const d = Math.min(L1 + L2 - 0.02, Math.hypot(r, h));
    const c3 = (d * d - L1 * L1 - L2 * L2) / (2 * L1 * L2);
    const q3 = -Math.acos(Math.max(-1, Math.min(1, c3)));            // elbow up
    const q2 = Math.atan2(h, r) - Math.atan2(L2 * Math.sin(q3), L1 + L2 * Math.cos(q3));
    sh.rotation.z = q2 - Math.PI / 2;
    el.rotation.z = q3 + Math.PI / 2;
    wr.rotation.z = -(sh.rotation.z + el.rotation.z);                  // keep the torch pointing down
  }
  return {
    group: root, build, sparks, arc, arcGlow,
    update(t, alive) {
      // cycle: approach 1.2s, weld 3.6s, retract 1.2s, rest 1s
      const C = 7, k = alive ? (t % C) : 3;
      let target, weld = 0;
      if (k < 1.2) target = tmp.copy(home).lerp(seam[0], ease(k / 1.2));
      else if (k < 4.8) { target = tmp.copy(seam[0]).lerp(seam[1], (k - 1.2) / 3.6); weld = 1; }
      else if (k < 6) target = tmp.copy(seam[1]).lerp(home, ease((k - 4.8) / 1.2));
      else target = tmp.copy(home);
      reach(target);
      root.updateMatrixWorld(true);
      tip.getWorldPosition(wp);
      const flick = weld && alive ? 0.65 + 0.35 * Math.sin(t * 71) * Math.sin(t * 23) : 0;
      sparkMat.uniforms.uTip.value.copy(wp);
      sparkMat.uniforms.uOn.value = weld && alive ? 1 : 0;
      arc.position.copy(wp); arc.intensity = flick * 3.2;
      arcGlow.position.copy(wp); arcGlow.material.color.setRGB(0.85, 0.95, 1).multiplyScalar(flick * 30);
      lp.copy(wp);
    },
    setPx(px) { sparkMat.uniforms.uPx.value = px; },
  };
}

/* ==========================================================================
   Experience: four buildings along the promenade, each more refined
   ========================================================================== */
export const EXP = [
  { at: V3(9, 0, -29), rot: -0.22, h: 4.2 },    // 2023 internship: a pavilion
  { at: V3(-11, 0, -44), rot: 0.18, h: 11.5 },  // 2024 junior developer: a stacked studio block
  { at: V3(12, 0, -61), rot: -0.1, h: 26 },     // 2024–2025: a twisting tower
  { at: V3(-13.5, 0, -82), rot: 0.0, h: 50 },   // 2025–present: a diagrid spire
];
export function buildExperience(kit, S) {
  const out = [];
  const facadeA = { cell: [1.3, 2.9], frame: [0.035, 0.03], lit: 0.5, litStrength: 0.75, glass: "#0d1519", frameColor: "#2c3136" };
  const facadeB = { cell: [1.15, 3.4], frame: [0.06, 0.14], lit: 0.42, litStrength: 0.95, glass: "#0b1216", frameColor: "#262b30" };
  const facadeC = { cell: [1.25, 1.12], frame: [0.05, 0.12], lit: 0.4, litStrength: 1.15, glass: "#0a1114", frameColor: "#22272b" };
  const facadeD = { cell: [1.4, 3.6], frame: [0.05, 0.1], lit: 0.3, litStrength: 1.2, glass: "#0a1013", frameColor: "#23282c" };

  // 1. pavilion
  {
    const build = buildUniform(THREE); const M = { ...structureMaterials(kit, build), facade: kit.facade(facadeA, { build, groundAO: 0.5 }) };
    const p = new Parts();
    p.add("stone", rbox(11, 0.28, 8, 0.05), [0, 0.14, 0]);
    p.add("stone", rbox(1.6, 0.14, 2.6, 0.03), [0, 0.07, 4.6]);
    for (const x of [-4.2, -1.4, 1.4, 4.2]) for (const z of [-2.8, 2.8]) p.add("steel", new THREE.CylinderGeometry(0.06, 0.06, 3.3, 16), [x, 1.93, z]);
    p.add("facade", rbox(5.6, 2.9, 3.6, 0.02), [-0.6, 1.73, 0]);
    p.add("graphite", rbox(11.6, 0.34, 8.4, 0.06), [0, 3.75, 0]);
    p.add("darkSteel", rbox(11.62, 0.06, 8.42, 0.02), [0, 3.55, 0]);
    for (const z of [-2.2, 0, 2.2]) p.add("warm", rbox(9.5, 0.02, 0.06, 0.008), [0, 3.56, z]);
    const g = new THREE.Group(); p.meshes(M, { build }).forEach((m) => g.add(m));
    out.push({ group: g, build });
  }
  // 2. stacked studio block with fins
  {
    const build = buildUniform(THREE); const M = { ...structureMaterials(kit, build), facade: kit.facade(facadeB, { build, groundAO: 0.5 }) };
    const p = new Parts();
    const vols = [[0, 1.75, 0, 11, 7.2], [1.8, 5.35, -0.9, 10.5, 7], [-1.3, 8.95, 0.7, 9.6, 6.6]];
    for (const [x, y, z, w, d] of vols) {
      p.add("facade", rbox(w, 3.4, d, 0.03), [x, y, z]);
      p.add("graphite", rbox(w + 0.25, 0.22, d + 0.25, 0.04), [x, y + 1.7, z]);
      for (let f = -w / 2 + 0.5; f <= w / 2 - 0.4; f += 0.72) p.add("steel", rbox(0.07, 3.2, 0.55, 0.015), [x + f, y, z + d / 2 + 0.3]);
    }
    p.add("graphite", rbox(11.4, 0.2, 7.6, 0.03), [0, 0.1, 0]);
    p.add("paint", rbox(2.2, 1.0, 1.6, 0.04), [-2.5, 11.3, 0.4]);
    p.add("paint", rbox(1.2, 0.7, 1.2, 0.04), [1.2, 11.15, 1.4]);
    for (let f = -4.5; f <= 4.5; f += 0.5) p.add("steel", new THREE.CylinderGeometry(0.02, 0.02, 1.0, 8), [-1.3 + f, 11.3, 0.7 + 3.4]);
    p.add("steel", rbox(9.6, 0.04, 0.04, 0.01), [-1.3, 11.8, 4.1]);
    const g = new THREE.Group(); p.meshes(M, { build }).forEach((m) => g.add(m));
    out.push({ group: g, build });
  }
  // 3. twisting tower
  {
    const build = buildUniform(THREE); const M = { ...structureMaterials(kit, build), facade: kit.facade(facadeC, { build, groundAO: 0.5 }) };
    const p = new Parts();
    p.add("stone", rbox(12, 1.4, 12, 0.06), [0, 0.7, 0]);
    p.add("facade", rbox(10, 1.0, 10, 0.03), [0, 1.9, 0]);
    const F = 20;
    for (let i = 0; i < F; i++) {
      const y = 1.5 + i * 1.12, a = i * 0.055;
      p.add("graphite", rbox(6.6, 0.16, 6.6, 0.05), [0, y, 0], [0, a, 0]);
      p.add("facade", rbox(6.1, 0.96, 6.1, 0.02), [0, y + 0.56, 0], [0, a, 0]);
    }
    const top = 1.5 + F * 1.12;
    p.add("graphite", rbox(6.8, 0.3, 6.8, 0.05), [0, top, 0], [0, F * 0.055, 0]);
    for (let k = 0; k < 18; k++) { const a = k * TAU / 18; p.add("steel", rbox(0.08, 2.6, 0.7, 0.02), [Math.sin(a) * 2.6, top + 1.4, Math.cos(a) * 2.6], [0, a, 0]); }
    p.add("white", new THREE.CylinderGeometry(2.45, 2.45, 0.04, 48), [0, top + 0.2, 0]);
    const g = new THREE.Group(); p.meshes(M, { build }).forEach((m) => g.add(m));
    out.push({ group: g, build });
  }
  // 4. diagrid spire
  {
    const build = buildUniform(THREE); const M = { ...structureMaterials(kit, build), facade: kit.facade(facadeD, { build, groundAO: 0.5 }) };
    const p = new Parts();
    const H = 46, r = (y) => 4.4 - 1.3 * Math.pow(y / H, 1.6);
    const prof = []; for (let y = 0; y <= H; y += 1) prof.push([r(y), y]);
    prof.push([0, H]);
    p.add("facade", lathe(prof, 48));
    p.add("stone", lathe([[0, 0], [7.5, 0], [7.5, 0.6], [6.8, 0.9], [0, 0.9]], 64));
    const turns = 0.85, N = 12;
    for (let k = 0; k < N; k++) for (const dir of [1, -1]) {
      const pts = [];
      for (let y = 0.9; y <= H; y += 1.0) { const a = k * TAU / N + dir * (y / H) * turns * TAU; const rr = r(y) + 0.32; pts.push(V3(Math.sin(a) * rr, y, Math.cos(a) * rr)); }
      p.add("graphite", tube(pts, 0.085, 140, 6));
    }
    for (let y = 4; y < H; y += 4.6) p.add("darkSteel", ringGeo(r(y) + 0.32, 0.24, 0.2, 64), [0, y, 0]);
    p.add("steel", new THREE.CylinderGeometry(0.06, 0.5, 12, 16), [0, H + 6, 0]);
    p.add("red", new THREE.SphereGeometry(0.16, 16, 12), [0, H + 12.2, 0]);
    p.add("white", ringGeo(r(H) + 0.1, 0.1, 0.12, 48), [0, H - 0.3, 0]);
    const g = new THREE.Group(); p.meshes(M, { build }).forEach((m) => g.add(m));
    out.push({ group: g, build });
  }
  out.forEach((o, i) => { o.group.position.copy(EXP[i].at); o.group.rotation.y = EXP[i].rot; o.height = EXP[i].h; });
  return out;
}
