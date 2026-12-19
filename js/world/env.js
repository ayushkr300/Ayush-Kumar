/* ==========================================================================
   Environment: the studio the metal reflects, the sky and its horizon,
   the polished floor with its blurred mirror, and the lights.
   ========================================================================== */
import { patch } from "./materials.js";

/* A dark room with a few soft panels: what every metal and glass surface reflects. */
function studioScene(THREE, day) {
  const s = new THREE.Scene();
  const room = new THREE.Mesh(
    new THREE.SphereGeometry(60, 48, 24),
    new THREE.MeshBasicMaterial({ color: day ? "#8d9aa1" : "#07090a", side: THREE.BackSide })
  );
  s.add(room);
  const panel = (w, h, color, k, pos, look) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(k), side: THREE.DoubleSide }));
    m.position.set(...pos);
    m.lookAt(...look);
    s.add(m);
  };
  if (day) {
    panel(80, 40, "#f2f5f6", 2.2, [0, 40, 0], [0, 0, 0]);
    panel(120, 10, "#ffffff", 2.6, [0, 4, -40], [0, 4, 0]);
    panel(30, 30, "#ffe8cf", 1.4, [-30, 20, 20], [0, 0, 0]);
  } else {
    panel(26, 26, "#e9f1f2", 3.4, [0, 34, 4], [0, 0, 0]);            // overhead softbox: top highlights
    panel(110, 3.4, "#9ff3ea", 3.0, [0, 2.5, -42], [0, 2.5, 0]);      // the horizon strip: teal on every edge facing it
    panel(2.2, 30, "#dfe9ec", 2.4, [-36, 14, -6], [0, 10, 0]);        // vertical strips: crisp bevel lines
    panel(2.2, 30, "#dfe9ec", 1.8, [36, 14, -10], [0, 10, 0]);
    panel(40, 6, "#ffd8b0", 0.35, [0, 6, 40], [0, 4, 0]);             // faint warm fill from behind
  }
  return s;
}

export function makeEnvironments(THREE, renderer) {
  const pm = new THREE.PMREMGenerator(renderer);
  const night = pm.fromScene(studioScene(THREE, false), 0.035).texture;
  const day = pm.fromScene(studioScene(THREE, true), 0.035).texture;
  pm.dispose();
  return { night, day };
}

/* ---------- Sky dome: zenith to horizon, a lit band toward the horizon light, thin stratus ---------- */
export function makeSky(THREE, S) {
  const uniforms = {
    uZenith: { value: new THREE.Color("#050708") },
    uHorizon: { value: new THREE.Color("#0d1214") },
    uGround: { value: new THREE.Color("#07090a") },
    uCloud: { value: 0.55 },
    uHorizonColor: S.uHorizonColor, uHorizonDir: S.uHorizonDir, uHorizonGlow: S.uHorizonGlow, uTime: S.uTime,
  };
  const mat = new THREE.ShaderMaterial({
    uniforms, depthWrite: false, depthTest: false, side: THREE.BackSide, fog: false,
    vertexShader: /* glsl */ `
      varying vec3 vDir;
      void main(){
        vec4 w = modelMatrix * vec4(position, 1.0);
        vDir = w.xyz - cameraPosition;
        gl_Position = projectionMatrix * viewMatrix * w;
      }`,
    fragmentShader: /* glsl */ `
      uniform vec3 uZenith, uHorizon, uGround, uHorizonColor, uHorizonDir;
      uniform float uHorizonGlow, uCloud, uTime;
      varying vec3 vDir;
      float h21(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
      float n2(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f);
        return mix(mix(h21(i), h21(i+vec2(1,0)), f.x), mix(h21(i+vec2(0,1)), h21(i+vec2(1,1)), f.x), f.y); }
      float fbm(vec2 p){ float a = 0.5, s = 0.0; for (int i = 0; i < 5; i++){ s += a * n2(p); p = p * 2.03 + 11.7; a *= 0.5; } return s; }
      void main(){
        vec3 d = normalize(vDir);
        float y = d.y;
        vec3 col = mix(uHorizon, uZenith, pow(smoothstep(-0.01, 0.55, y), 0.65));
        vec2 hd = normalize(uHorizonDir.xz);
        float az = max(dot(normalize(d.xz + 1e-5), hd), 0.0);
        float above = smoothstep(-0.03, 0.0, y);
        float band = exp(-max(y, 0.0) * 22.0) * above;
        float wide = exp(-max(y, 0.0) * 5.0) * above;
        col += uHorizonColor * uHorizonGlow * (band * (0.18 + 1.5 * pow(az, 7.0)) + wide * 0.22 * pow(az, 2.5));
        col += uHorizonColor * uHorizonGlow * pow(az, 900.0) * exp(-abs(y) * 90.0) * 6.0;   // the light itself, on the line
        // thin stratus catching the horizon light
        vec2 cp = d.xz / max(y + 0.06, 0.03);
        float n = fbm(cp * 0.11 + vec2(uTime * 0.0035, 0.0));
        float cl = smoothstep(0.52, 0.86, n) * smoothstep(0.01, 0.1, y) * (1.0 - smoothstep(0.2, 0.5, y));
        vec3 clc = uHorizon * 1.25 + uHorizonColor * uHorizonGlow * (0.06 + 0.5 * pow(az, 4.0));
        col = mix(col, clc, cl * uCloud);
        col = mix(col, uGround, smoothstep(0.0, -0.04, y));
        col += (h21(gl_FragCoord.xy + fract(uTime) * 17.0) - 0.5) / 400.0;
        gl_FragColor = vec4(col, 1.0);
      }`,
  });
  const sky = new THREE.Mesh(new THREE.SphereGeometry(1400, 48, 24), mat);
  sky.renderOrder = -10;
  sky.frustumCulled = false;
  sky.userData.noReflect = false;
  return { sky, uniforms };
}

/* ---------- Floor + planar reflection (blurred by mip level) ---------- */
export function makeFloor(THREE, S, { reflect }) {
  const refl = reflect ? {
    rt: new THREE.WebGLRenderTarget(4, 4, {
      type: THREE.HalfFloatType, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter,
      generateMipmaps: true, depthBuffer: true,
    }),
    matrix: { value: new THREE.Matrix4() },
    strength: { value: 0.9 },
    cam: new THREE.PerspectiveCamera(),
  } : null;
  if (refl) refl.texture = { value: refl.rt.texture };

  const mat = patch(THREE, new THREE.MeshStandardMaterial({ color: "#121518", roughness: 0.2, metalness: 0.0, envMapIntensity: reflect ? 0.35 : 0.9 }), S, {
    floor: { tile: 4.0, reflect: refl ? { texture: refl.texture, matrix: refl.matrix, strength: refl.strength } : null },
  });
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(4000, 4000), mat);
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  floor.frustumCulled = false;

  const v = { view: new THREE.Vector3(), target: new THREE.Vector3(), look: new THREE.Vector3(), q: new THREE.Vector4(), plane: new THREE.Plane(), clip: new THREE.Vector4(), rot: new THREE.Matrix4(), cp: new THREE.Vector3() };
  const N = new THREE.Vector3(0, 1, 0);

  function update(renderer, scene, camera, hide = []) {
    if (!refl) return;
    camera.updateMatrixWorld();
    v.cp.setFromMatrixPosition(camera.matrixWorld);
    if (v.cp.y <= 0.01) return;
    v.view.copy(v.cp); v.view.y = -v.view.y;
    v.rot.extractRotation(camera.matrixWorld);
    v.look.set(0, 0, -1).applyMatrix4(v.rot).add(v.cp);
    v.target.copy(v.look); v.target.y = -v.target.y;
    const c = refl.cam;
    c.position.copy(v.view);
    c.up.set(0, 1, 0).applyMatrix4(v.rot).reflect(N);
    c.lookAt(v.target);
    c.far = camera.far;
    c.updateMatrixWorld();
    c.projectionMatrix.copy(camera.projectionMatrix);
    refl.matrix.value.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1)
      .multiply(c.projectionMatrix).multiply(c.matrixWorldInverse);
    // Oblique near plane: nothing below the floor ends up in the mirror.
    v.plane.setFromNormalAndCoplanarPoint(N, new THREE.Vector3(0, 0, 0)).applyMatrix4(c.matrixWorldInverse);
    v.clip.set(v.plane.normal.x, v.plane.normal.y, v.plane.normal.z, v.plane.constant);
    const e = c.projectionMatrix.elements;
    v.q.set((Math.sign(v.clip.x) + e[8]) / e[0], (Math.sign(v.clip.y) + e[9]) / e[5], -1, (1 + e[10]) / e[14]);
    v.clip.multiplyScalar(2 / v.clip.dot(v.q));
    e[2] = v.clip.x; e[6] = v.clip.y; e[10] = v.clip.z + 1 - 0.003; e[14] = v.clip.w;

    floor.visible = false;
    hide.forEach((o) => { o.visible = false; });
    const prevTarget = renderer.getRenderTarget();
    const prevAuto = renderer.shadowMap.autoUpdate;
    renderer.shadowMap.autoUpdate = false;
    renderer.setRenderTarget(refl.rt);
    renderer.clear();
    renderer.render(scene, c);
    renderer.setRenderTarget(prevTarget);
    renderer.shadowMap.autoUpdate = prevAuto;
    hide.forEach((o) => { o.visible = true; });
    floor.visible = true;
  }
  const setSize = (w, h, k = 0.5) => { if (refl) refl.rt.setSize(Math.max(2, Math.round(w * k)), Math.max(2, Math.round(h * k))); };
  return { floor, update, setSize, refl };
}

/* ---------- Lights ---------- */
export function makeLights(THREE, { shadowSize }) {
  const key = new THREE.DirectionalLight("#dfe9ee", 1.6);
  key.castShadow = shadowSize > 0;
  if (key.castShadow) {
    key.shadow.mapSize.set(shadowSize, shadowSize);
    const sc = key.shadow.camera;
    sc.left = -34; sc.right = 34; sc.top = 34; sc.bottom = -34; sc.near = 1; sc.far = 220;
    key.shadow.bias = -0.0004;
    key.shadow.normalBias = (68 / shadowSize) * 1.4;   // about one and a half shadow texels: no acne on grazing walls
    key.shadow.radius = 3;
  }
  const keyDir = new THREE.Vector3(-0.55, 0.78, 0.3).normalize();
  const hemi = new THREE.HemisphereLight("#26353b", "#050606", 0.5);
  const rim = new THREE.DirectionalLight("#8ff2e6", 0.0);      // rim from the horizon side; rises toward the end
  rim.position.set(0, 12, -100);
  const texel = new THREE.Vector3();
  function follow(focus) {
    // Keep the shadow box around what the camera looks at; snap to texels so edges never crawl.
    const step = 68 / Math.max(1, shadowSize || 1024);
    texel.set(Math.round(focus.x / step) * step, 0, Math.round(focus.z / step) * step);
    key.target.position.copy(texel);
    key.position.copy(texel).addScaledVector(keyDir, 110);
    key.target.updateMatrixWorld();
  }
  return { key, hemi, rim, follow };
}
