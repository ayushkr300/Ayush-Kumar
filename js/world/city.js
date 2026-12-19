/* ==========================================================================
   The city (Projects): instanced towers, six landmarks for the six projects,
   their beacons, and traffic on the streets.
   ========================================================================== */
import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { buildUniform, buildDepth } from "./materials.js";
import { Parts, rbox, xf, structureMaterials, pulseMaterial } from "./models.js";

const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const TAU = Math.PI * 2;
function rng(seed) { let s = seed >>> 0; return () => { s = (s + 0x6d2b79f5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const lathe = (pts, seg = 48, phi = 0) => new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), seg, phi);

export const CITY = { z0: -100, z1: -320, avenue: 13 };
export const LANDMARKS = [0, 1, 2, 3, 4, 5].map((i) => ({ at: V3((i % 2 ? -1 : 1) * 19, 0, -118 - i * 33), h: [48, 60, 52, 42, 66, 74][i] }));

/* Unit-height archetypes; instances scale them. Windows stay true-size thanks to the world-space facade shader. */
function archetypes() {
  const A = [];
  { const p = new Parts(); p.add("f", rbox(1, 0.56, 1, 0.015), [0, 0.28, 0]); p.add("f", rbox(0.82, 0.3, 0.82, 0.015), [0, 0.7, 0]); p.add("f", rbox(0.62, 0.16, 0.62, 0.015), [0, 0.93, 0]); p.add("f", rbox(0.2, 0.05, 0.2, 0.01), [0.1, 1.02, 0]); A.push(p.merged("f")); }
  { const p = new Parts(); p.add("f", rbox(1, 1, 0.56, 0.012), [0, 0.5, 0]); p.add("f", rbox(0.4, 0.04, 0.3, 0.01), [-0.2, 1.02, 0]); A.push(p.merged("f")); }
  { const p = new Parts(); p.add("f", new THREE.CylinderGeometry(0.5, 0.52, 1, 28), [0, 0.5, 0]); p.add("f", new THREE.CylinderGeometry(0.38, 0.38, 0.05, 28), [0, 1.025, 0]); A.push(p.merged("f")); }
  { const p = new Parts(); p.add("f", lathe([[0.56, 0], [0.56, 0.82], [0.4, 1.0], [0, 1.0]], 8, Math.PI / 8), [0, 0, 0], [0, 0, 0], [1, 1, 1], { flat: true }); A.push(p.merged("f")); }
  return A;
}

export function buildCity(kit, S, { lite = false } = {}) {
  const group = new THREE.Group();
  const build = buildUniform(THREE);
  const facade = kit.facade({ cell: [1.5, 3.5], frame: [0.07, 0.12], lit: 0.24, litStrength: 1.5, glass: "#0a1013", frameColor: "#1f2428" }, { build, groundAO: 0.35 });
  const rand = rng(7);
  const reserved = LANDMARKS.map((l) => ({ x: l.at.x, z: l.at.z, r: 22 }));
  const lots = [[], [], [], []];
  const BX = 24, BZ = 26;
  for (let bx = -6; bx <= 6; bx++) for (let bz = 0; bz < 9; bz++) {
    const cx = bx * BX + (bx > 0 ? 6 : bx < 0 ? -6 : 0), cz = CITY.z0 - 14 - bz * BZ;
    if (Math.abs(cx) < CITY.avenue + 7) continue;
    const per = 1 + Math.floor(rand() * 3);
    for (let i = 0; i < per; i++) {
      const w = 6 + rand() * 7, d = 6 + rand() * 7;
      const x = cx + (rand() - 0.5) * (BX - 6 - w), z = cz + (rand() - 0.5) * (BZ - 6 - d);
      if (reserved.some((r) => Math.hypot(r.x - x, r.z - z) < r.r)) continue;
      if (Math.abs(x) - w / 2 < CITY.avenue + 2) continue;
      const centre = 1 - Math.min(1, Math.abs(x) / 160);
      const far = Math.min(1, (CITY.z0 - z) / 220);
      const h = 14 + Math.pow(rand(), 2.2) * 62 * (0.5 + centre * 0.7) * (0.75 + far * 0.5) + (rand() > 0.96 ? 40 : 0);
      lots[Math.floor(rand() * 4)].push({ x, z, w, d, h, r: Math.floor(rand() * 4) * Math.PI / 2 + (rand() - 0.5) * 0.08 });
    }
  }
  // the far skyline toward the horizon: lower, sparser
  if (!lite) for (let i = 0; i < 160; i++) {
    const x = (rand() - 0.5) * 560, z = -330 - rand() * 280;
    if (Math.abs(x) < 40 && z > -420) continue;
    const w = 8 + rand() * 12;
    lots[Math.floor(rand() * 4)].push({ x, z, w, d: w * (0.6 + rand() * 0.6), h: 10 + Math.pow(rand(), 2) * 55, r: rand() * 0.3 });
  }
  const geos = archetypes();
  const dummy = new THREE.Object3D();
  const depth = buildDepth(THREE, build);
  const roofs = [];
  lots.forEach((list, a) => {
    if (!list.length) return;
    const im = new THREE.InstancedMesh(geos[a], facade, list.length);
    list.forEach((l, i) => {
      dummy.position.set(l.x, 0, l.z); dummy.rotation.set(0, l.r, 0); dummy.scale.set(l.w, l.h, l.d); dummy.updateMatrix();
      im.setMatrixAt(i, dummy.matrix);
      if (l.h > 46) roofs.push(V3(l.x, l.h + 1.2, l.z));
    });
    im.castShadow = true; im.receiveShadow = true; im.customDepthMaterial = depth;
    group.add(im);
  });
  // aviation lights on the tall roofs
  const red = kit.emissive("#ff5a4e", 3.2, { build, blink: true });
  const lights = new THREE.InstancedMesh(new THREE.SphereGeometry(0.22, 10, 8), red, Math.max(1, roofs.length));
  roofs.forEach((p, i) => { dummy.position.copy(p); dummy.rotation.set(0, 0, 0); dummy.scale.setScalar(1); dummy.updateMatrix(); lights.setMatrixAt(i, dummy.matrix); });
  lights.count = roofs.length;
  group.add(lights);

  // street level: kerbs along the avenue and light poles
  const M = structureMaterials(kit, build);
  const st = new Parts();
  for (const s of [-1, 1]) {
    st.add("stone", rbox(1.2, 0.18, 230, 0.03), [s * (CITY.avenue - 1.5), 0.09, CITY.z0 - 115]);
    for (let z = CITY.z0 - 6; z > CITY.z0 - 226; z -= 18) {
      st.add("darkSteel", new THREE.CylinderGeometry(0.06, 0.08, 6, 10), [s * (CITY.avenue - 1.6), 3, z]);
      st.add("darkSteel", rbox(1.6, 0.1, 0.22, 0.03), [s * (CITY.avenue - 2.3), 6, z]);
      st.add("warm", rbox(1.1, 0.03, 0.12, 0.01), [s * (CITY.avenue - 2.4), 5.94, z]);
    }
  }
  st.meshes(M, { build, cast: false }).forEach((m) => group.add(m));

  const lm = buildLandmarks(kit, S);
  group.add(lm.group);
  const traffic = buildTraffic(S, lite ? 360 : 760);
  group.add(traffic.mesh);
  return { group, build, landmarks: lm, traffic, facade };
}

/* ---------- Six landmarks ---------- */
function buildLandmarks(kit, S) {
  const group = new THREE.Group();
  const items = [];
  const fac = (o) => ({ cell: [1.5, 3.5], frame: [0.06, 0.12], lit: 0.3, litStrength: 1.6, glass: "#0a1114", frameColor: "#262c31", ...o });
  const pulse = pulseMaterial(S, { speed: 0.4, base: 0.06, lanes: 1 });
  LANDMARKS.forEach((L, i) => {
    const build = buildUniform(THREE);
    const M = { ...structureMaterials(kit, build), facade: kit.facade(fac(i === 1 ? { cell: [1.2, 3.2], lit: 0.4 } : i === 2 ? { cell: [1.7, 3.5], lit: 0.22 } : {}), { build, groundAO: 0.4 }) };
    const p = new Parts();
    const H = L.h;
    const lines = [];
    p.add("stone", rbox(22, 0.5, 22, 0.08), [0, 0.25, 0]);
    if (i === 0) { // Welding data platform: heavy frame, glowing seams like weld beads
      p.add("stone", rbox(16, 5, 16, 0.1), [0, 2.5, 0]);
      p.add("facade", rbox(11, H - 5, 11, 0.05), [0, 5 + (H - 5) / 2, 0]);
      for (const [x, z] of [[-5.9, -5.9], [5.9, -5.9], [-5.9, 5.9], [5.9, 5.9]]) p.add("graphite", rbox(0.9, H + 1, 0.9, 0.08), [x, (H + 1) / 2, z]);
      for (let y = 9; y < H; y += 6) { p.add("darkSteel", rbox(12.2, 0.5, 12.2, 0.06), [0, y, 0]); p.add("teal", rbox(12.24, 0.05, 12.24, 0.02), [0, y + 0.12, 0]); }
      p.add("graphite", rbox(8, 3, 8, 0.1), [0, H + 1.5, 0]);
    } else if (i === 1) { // AI assistant: a glass cylinder with a floating ring
      p.add("stone", lathe([[0, 0], [10, 0], [10, 1.2], [8.6, 2.2], [0, 2.2]], 64), [0, 0, 0]);
      p.add("facade", new THREE.CylinderGeometry(6.2, 6.6, H, 64), [0, H / 2, 0]);
      for (let y = 6; y < H; y += 7) p.add("darkSteel", new THREE.TorusGeometry(6.55 - y * 0.006, 0.14, 8, 96), [0, y, 0], [Math.PI / 2, 0, 0]);
      p.add("graphite", new THREE.CylinderGeometry(4.2, 6.2, 3, 64), [0, H + 1.5, 0]);
      p.add("teal", new THREE.TorusGeometry(7.6, 0.16, 12, 160), [0, H + 7, 0], [Math.PI / 2, 0, 0]);
      p.add("graphite", new THREE.TorusGeometry(7.6, 0.32, 12, 160), [0, H + 6.6, 0], [Math.PI / 2, 0, 0]);
      for (let k = 0; k < 6; k++) { const a = k * TAU / 6; p.add("steel", new THREE.CylinderGeometry(0.06, 0.06, 4.6, 8), [Math.sin(a) * 5.9, H + 4.5, Math.cos(a) * 5.9], [0.35 * Math.cos(a), 0, -0.35 * Math.sin(a)]); }
    } else if (i === 2) { // Telemetry: slab with level-meter strips and an antenna array
      p.add("facade", rbox(14, H, 8, 0.06), [0, H / 2, 0]);
      for (let k = 0; k < 7; k++) p.add("graphite", rbox(0.6, H, 0.7, 0.05), [-6 + k * 2, H / 2, 4.2]);
      p.add("graphite", rbox(14.6, 1.2, 8.6, 0.06), [0, H + 0.6, 0]);
      for (let k = 0; k < 5; k++) p.add("steel", new THREE.CylinderGeometry(0.05, 0.1, 7 + k * 1.6, 10), [-4 + k * 2, H + 4 + k * 0.8, -1.5]);
      p.add("darkSteel", lathe([[0, 0], [2.4, 0.9], [2.45, 1.0], [0, 0.25]], 40), [3.2, H + 2.6, 1.5], [-0.7, 0.4, 0]);
    } else if (i === 3) { // Assessment portal: stacked plates, offset like a pile of forms
      for (let k = 0; k < 9; k++) {
        const y = 0.5 + k * 4.5, ox = (k % 2 ? 1 : -1) * 1.3, a = (k % 3 - 1) * 0.06;
        p.add("facade", rbox(12, 3.9, 9.5, 0.05), [ox, y + 1.95, 0], [0, a, 0]);
        p.add("graphite", rbox(12.4, 0.6, 9.9, 0.06), [ox, y + 4.2, 0], [0, a, 0]);
      }
    } else if (i === 4) { // Workflow automation: three towers handing off across sky bridges
      const T = [[-6, H, 0], [5, H * 0.76, -4], [4, H * 0.6, 7]];
      for (const [x, h, z] of T) { p.add("facade", rbox(7, h, 7, 0.05), [x, h / 2, z]); p.add("graphite", rbox(7.4, 0.8, 7.4, 0.05), [x, h + 0.4, z]); }
      const br = (a, b, y) => { const A = V3(T[a][0], y, T[a][2]), B = V3(T[b][0], y, T[b][2]); const d = B.clone().sub(A), len = d.length(); const mid = A.clone().add(B).multiplyScalar(0.5);
        p.add("glass", rbox(len - 6.5, 2.2, 2.6, 0.2), [mid.x, y, mid.z], [0, Math.atan2(d.x, d.z) + Math.PI / 2, 0]);
        p.add("graphite", rbox(len - 6.5, 0.3, 2.8, 0.05), [mid.x, y - 1.2, mid.z], [0, Math.atan2(d.x, d.z) + Math.PI / 2, 0]);
        lines.push([V3(A.x, y - 0.9, A.z), V3(B.x, y - 0.9, B.z)]); };
      br(0, 1, H * 0.5); br(1, 2, H * 0.38);
    } else { // MCP server: an octagonal hub with stays out to anchor masts
      p.add("facade", lathe([[6.4, 0], [6.2, H * 0.8], [4.6, H], [0, H]], 8, Math.PI / 8), [0, 0, 0], [0, 0, 0], [1, 1, 1], { flat: true });
      p.add("steel", new THREE.CylinderGeometry(0.08, 0.6, 14, 12), [0, H + 7, 0]);
      for (let k = 0; k < 4; k++) {
        const a = k * TAU / 4 + Math.PI / 4, ax = Math.sin(a) * 15, az = Math.cos(a) * 15;
        p.add("darkSteel", new THREE.CylinderGeometry(0.3, 0.5, 12, 12), [ax, 6, az]);
        p.add("graphite", rbox(1.6, 0.6, 1.6, 0.08), [ax, 12.3, az]);
        const A = V3(Math.sin(a) * 5.8, H * 0.7, Math.cos(a) * 5.8), B = V3(ax, 12.5, az);
        const d = B.clone().sub(A), len = d.length();
        const g = new THREE.CylinderGeometry(0.09, 0.09, len, 8); g.translate(0, len / 2, 0);
        const q = new THREE.Quaternion().setFromUnitVectors(V3(0, 1, 0), d.normalize());
        const e = new THREE.Euler().setFromQuaternion(q);
        p.add("steel", g, [A.x, A.y, A.z], [e.x, e.y, e.z]);
        lines.push([A, B]);
      }
    }
    const g = new THREE.Group();
    p.meshes(M, { build }).forEach((m) => g.add(m));
    // data lines along bridges and stays
    if (lines.length) {
      const lg = lines.map(([A, B]) => {
        const t = new THREE.TubeGeometry(new THREE.LineCurve3(A, B), 24, 0.05, 6, false).toNonIndexed();
        const len = A.distanceTo(B), uv = t.attributes.uv;
        for (let k = 0; k < uv.count; k++) uv.setX(k, uv.getX(k) * len / 6);
        t.setAttribute("aLane", new THREE.Float32BufferAttribute(new Float32Array(uv.count), 1));
        return t;
      });
      g.add(new THREE.Mesh(mergeGeometries(lg, false), pulse));
    }
    g.position.copy(L.at);
    g.rotation.y = L.at.x > 0 ? -0.12 : 0.12;
    group.add(g);
    items.push({ group: g, build, h: H, at: L.at });
  });

  // beacons: a soft shaft of light that marks the project in focus
  const beaconMat = new THREE.ShaderMaterial({
    uniforms: { uOn: { value: new Array(6).fill(0) }, uColor: { value: new THREE.Color("#8ff2e6") } },
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    vertexShader: /* glsl */ `attribute float aId; varying float vId; varying vec2 vUv; varying vec3 vN; varying vec3 vV;
      void main(){ vId = aId; vUv = uv; vec4 mv = modelViewMatrix * vec4(position, 1.0); vN = normalize(normalMatrix * normal); vV = normalize(-mv.xyz); gl_Position = projectionMatrix * mv; }`,
    fragmentShader: /* glsl */ `uniform float uOn[6]; uniform vec3 uColor; varying float vId; varying vec2 vUv; varying vec3 vN; varying vec3 vV;
      void main(){ float on = 0.0; for (int i = 0; i < 6; i++) if (abs(float(i) - vId) < 0.5) on = uOn[i];
        float edge = pow(abs(dot(vN, vV)), 1.6);
        float a = on * edge * pow(1.0 - vUv.y, 1.4) * 0.5;
        gl_FragColor = vec4(uColor * a, 1.0); }`,
  });
  const bg = items.map((it, i) => {
    const c = new THREE.CylinderGeometry(1.2, 0.5, 160, 24, 1, true).toNonIndexed();
    c.translate(0, 80, 0);
    c.translate(it.at.x, it.h + 10, it.at.z);
    c.setAttribute("aId", new THREE.Float32BufferAttribute(new Float32Array(c.attributes.position.count).fill(i), 1));
    return c;
  });
  const beacons = new THREE.Mesh(mergeGeometries(bg, false), beaconMat);
  beacons.frustumCulled = false;
  group.add(beacons);
  return { group, items, beaconMat };
}

/* ---------- Traffic: streaks of head and tail lights moving in the shader ---------- */
function buildTraffic(S, count) {
  const rand = rng(31);
  const geo = new THREE.InstancedBufferGeometry();
  const base = new THREE.BoxGeometry(1, 1, 1);
  geo.index = base.index; geo.attributes.position = base.attributes.position;
  const a0 = new Float32Array(count * 4), a1 = new Float32Array(count * 4), col = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    const r = rand();
    let sx, sz, dx, dz, len;
    if (r < 0.45) { const lane = [-7.5, -4.5, 4.5, 7.5][Math.floor(rand() * 4)]; sx = lane; sz = CITY.z0 + 10; dx = 0; dz = -1; len = 240; if (lane > 0) { sz = CITY.z0 - 230; dz = 1; } }
    else if (r < 0.75) { const z = CITY.z0 - 14 - Math.floor(rand() * 9) * 26 + 13 + (rand() > 0.5 ? 1.5 : -1.5); sx = -170; sz = z; dx = 1; dz = 0; len = 340; if (rand() > 0.5) { sx = 170; dx = -1; } }
    else { const xs = [-1, 1][Math.floor(rand() * 2)] * (Math.floor(rand() * 6) + 1) * 24 + (rand() > 0.5 ? 1.5 : -1.5); sx = xs; sz = CITY.z0 + 4; dx = 0; dz = -1; len = 230; if (rand() > 0.5) { sz = CITY.z0 - 226; dz = 1; } }
    a0.set([sx, sz, dx, dz], i * 4);
    a1.set([len, 6 + rand() * 10, rand() * len, 0.9 + rand() * 1.4], i * 4);
    // moving away from the camera you see tail lights, coming toward it headlights
    if (dz < 0 || dx > 0) col.set([1.0, 0.16, 0.1], i * 3); else col.set([1.0, 0.86, 0.68], i * 3);
  }
  geo.setAttribute("aA", new THREE.InstancedBufferAttribute(a0, 4));
  geo.setAttribute("aB", new THREE.InstancedBufferAttribute(a1, 4));
  geo.setAttribute("aC", new THREE.InstancedBufferAttribute(col, 3));
  geo.instanceCount = count;
  const mat = new THREE.ShaderMaterial({
    uniforms: { uTime: S.uTime, uOn: { value: 0 } },
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: /* glsl */ `attribute vec4 aA; attribute vec4 aB; attribute vec3 aC; uniform float uTime; varying vec3 vC; varying float vT; varying float vD;
      void main(){
        float s = mod(aB.z + uTime * aB.y, aB.x);
        vec2 dir = aA.zw; vec2 p = aA.xy + dir * s;
        vec3 lp = position * vec3(abs(dir.y) > 0.5 ? 0.12 : aB.w * 2.2, 0.06, abs(dir.y) > 0.5 ? aB.w * 2.2 : 0.12);
        vT = abs(dir.y) > 0.5 ? (position.z * sign(dir.y) + 0.5) : (position.x * sign(dir.x) + 0.5);
        vec4 mv = viewMatrix * vec4(p.x + lp.x, 0.35 + lp.y, p.y + lp.z, 1.0);
        vD = -mv.z; vC = aC;
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */ `uniform float uOn; varying vec3 vC; varying float vT; varying float vD;
      void main(){ float a = uOn * (0.25 + 0.75 * vT) * exp(-vD * 0.006); gl_FragColor = vec4(vC * a * 2.4, 1.0); }`,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.frustumCulled = false;
  return { mesh, mat };
}
