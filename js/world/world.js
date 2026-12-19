/* ==========================================================================
   Building My Digital World — the director.

   One scene for the whole page. The page hands over "beats": positions in the
   scroll where a named shot should be fully in view. Between beats the camera
   travels a single Catmull-Rom path and every world value (what is built, fog,
   exposure, horizon light) is interpolated with it, so nothing ever restarts.
   ========================================================================== */
import * as THREE from "three";
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { RenderPass } from "three/addons/postprocessing/RenderPass.js";
import { ShaderPass } from "three/addons/postprocessing/ShaderPass.js";
import { UnrealBloomPass } from "three/addons/postprocessing/UnrealBloomPass.js";
import { OutputPass } from "three/addons/postprocessing/OutputPass.js";
import { installChunks, sharedUniforms, materialKit } from "./materials.js";
import { makeEnvironments, makeSky, makeFloor, makeLights } from "./env.js";
import { buildCore, buildSpire, buildPods, buildRobot, buildExperience, podPos, ROBOT_AT, EXP, POD_COUNT } from "./models.js";
import { buildCity, LANDMARKS } from "./city.js";

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const lerp = (a, b, t) => a + (b - a) * t;
const damp = (dt, k) => 1 - Math.exp(-k * dt);
const smoother = (t) => t * t * t * (t * (t * 6 - 15) + 10);
const V3 = (x, y, z) => new THREE.Vector3(x, y, z);

/* ---------- Screen-space ambient occlusion from the real depth buffer ---------- */
const AOShader = {
  uniforms: { tDiffuse: { value: null }, tDepth: { value: null }, uProj: { value: new THREE.Matrix4() }, uProjInv: { value: new THREE.Matrix4() },
    uRes: { value: new THREE.Vector2(1, 1) }, uRadius: { value: 1.4 }, uIntensity: { value: 1.1 }, uOn: { value: 1 } },
  vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse, tDepth; uniform mat4 uProj, uProjInv; uniform vec2 uRes; uniform float uRadius, uIntensity, uOn;
    varying vec2 vUv;
    vec3 vpos(vec2 uv){ float d = texture2D(tDepth, uv).x; vec4 c = vec4(uv * 2.0 - 1.0, d * 2.0 - 1.0, 1.0); vec4 v = uProjInv * c; return v.xyz / v.w; }
    float h(vec2 p){ return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715)))); }
    void main(){
      vec4 col = texture2D(tDiffuse, vUv);
      float d = texture2D(tDepth, vUv).x;
      if (uOn < 0.5 || d >= 0.99999) { gl_FragColor = col; return; }
      vec3 P = vpos(vUv);
      vec3 N = normalize(cross(dFdx(P), dFdy(P)));
      float rpx = clamp(uRadius * uProj[1][1] / -P.z * uRes.y * 0.5, 3.0, 80.0);
      float a0 = h(gl_FragCoord.xy) * 6.2831853;
      float occ = 0.0;
      for (int i = 0; i < 12; i++) {
        float t = (float(i) + 0.5) / 12.0;
        float a = a0 + float(i) * 2.3999632;
        vec3 S = vpos(vUv + vec2(cos(a), sin(a)) * rpx * t / uRes);
        vec3 v = S - P;
        float vv = dot(v, v);
        occ += max(0.0, dot(v, N) - 0.02 * -P.z * 0.05) / (vv + 0.02) * max(0.0, 1.0 - vv / (uRadius * uRadius * 4.0));
      }
      occ = clamp(occ * uIntensity / 12.0, 0.0, 0.85) * (1.0 - smoothstep(70.0, 160.0, -P.z));
      gl_FragColor = vec4(col.rgb * (1.0 - occ), col.a);
    }`,
};
/* ---------- Final grade: lens falloff, a whisper of chromatic fringe, film grain ---------- */
const GradeShader = {
  uniforms: { tDiffuse: { value: null }, uTime: { value: 0 }, uGrain: { value: 0.045 }, uVignette: { value: 0.42 }, uRes: { value: new THREE.Vector2(1, 1) } },
  vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse; uniform float uTime, uGrain, uVignette; uniform vec2 uRes; varying vec2 vUv;
    float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
    void main(){
      vec2 c = vUv - 0.5; float r2 = dot(c, c);
      vec2 off = c * r2 * 0.0045;
      vec3 col = vec3(texture2D(tDiffuse, vUv + off).r, texture2D(tDiffuse, vUv).g, texture2D(tDiffuse, vUv - off).b);
      col *= 1.0 - uVignette * smoothstep(0.08, 0.72, r2 * 1.55);
      float g = h(vUv * uRes + fract(uTime * 7.31) * 113.0) - 0.5;
      col += g * uGrain * (1.0 - dot(col, vec3(0.3333)) * 0.6);
      gl_FragColor = vec4(col, 1.0);
    }`,
};

/* ---------- Themes: night is the world; day is an overcast grade of the same world ---------- */
const THEMES = {
  dark: { fog: "#0a0d0f", zenith: "#040607", horizon: "#0d1315", ground: "#07090a", horizonColor: "#7fe9dd", floor: "#121518",
    hemi: 0.5, key: 1.6, keyColor: "#dfe9ee", exposure: 1, window: 1, core: 1, bloom: 1, fogK: 1, cloud: 0.55, grain: 0.045 },
  light: { fog: "#b7c1c5", zenith: "#7d919a", horizon: "#d3dbde", ground: "#a7b1b5", horizonColor: "#fff1dc", floor: "#8d969a",
    hemi: 1.9, key: 3.4, keyColor: "#fff5e8", exposure: 0.82, window: 0.1, core: 0.55, bloom: 0.45, fogK: 0.75, cloud: 0.9, grain: 0.03 },
};

export async function createWorld({ host, reduce = false, onReady } = {}) {
  installChunks(THREE);
  const params = new URLSearchParams(location.search);
  const forced = params.get("q");                       // ?q=high | ?q=low for testing
  const coarse = matchMedia("(pointer: coarse)").matches;
  const smallScreen = Math.min(screen.width, screen.height) < 760;
  let tier = forced || (coarse && smallScreen ? "low" : "high");
  const lite = tier === "low";

  const renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: "high-performance", stencil: false });
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.info.autoReset = false;                       // count a whole frame (mirror + shadows + post), not the last pass
  const stats = { calls: 0, triangles: 0, frames: 0 };
  window.__worldStats = stats;
  const maxDpr = Math.min(devicePixelRatio || 1, lite ? 1.3 : 1.6);
  let dpr = maxDpr;
  renderer.setPixelRatio(dpr);
  host.appendChild(renderer.domElement);
  renderer.domElement.setAttribute("aria-hidden", "true");

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(34, 1, 0.3, 3000);
  const S = sharedUniforms(THREE);
  scene.fog = new THREE.FogExp2("#0a0d0f", 0.04);
  const envs = makeEnvironments(THREE, renderer);
  scene.environment = envs.night;
  const kit = materialKit(THREE, S);

  /* ---------- Build the world ---------- */
  const { sky, uniforms: skyU } = makeSky(THREE, S);
  scene.add(sky);
  const floor = makeFloor(THREE, S, { reflect: !lite });
  scene.add(floor.floor);
  const lights = makeLights(THREE, { shadowSize: lite ? 1024 : 2048 });
  scene.add(lights.key, lights.key.target, lights.hemi, lights.rim);

  const core = buildCore(kit, S);
  scene.add(core.group);
  const spire = buildSpire(kit, S);
  scene.add(spire.group);
  const pods = buildPods(kit, S);
  scene.add(pods.group);
  const robot = buildRobot(kit, S);
  scene.add(robot.group, robot.sparks, robot.arc, robot.arcGlow);
  const exp = buildExperience(kit, S);
  exp.forEach((e) => scene.add(e.group));
  const city = buildCity(kit, S, { lite });
  scene.add(city.group);

  /* ---------- Post ---------- */
  const size = new THREE.Vector2();
  const makeTarget = () => {
    const t = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: lite ? 0 : 4 });
    t.depthTexture = new THREE.DepthTexture(4, 4);
    t.depthTexture.type = THREE.UnsignedIntType;
    return t;
  };
  const composer = new EffectComposer(renderer, makeTarget());
  composer.renderTarget2.dispose();
  composer.renderTarget2 = makeTarget();
  composer.writeBuffer = composer.renderTarget1; composer.readBuffer = composer.renderTarget2;
  composer.addPass(new RenderPass(scene, camera));
  const ao = new ShaderPass(AOShader);
  ao.uniforms.uOn.value = lite ? 0 : 1;
  const aoRender = ao.render.bind(ao);
  ao.render = (r, w, read, dt, m) => { ao.uniforms.tDepth.value = read.depthTexture; aoRender(r, w, read, dt, m); };
  composer.addPass(ao);
  const bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), 0.55, 0.6, 0.92);
  composer.addPass(bloom);
  composer.addPass(new OutputPass());
  const grade = new ShaderPass(GradeShader);
  composer.addPass(grade);

  /* ---------- Layout and size ---------- */
  let viewW = 1, viewH = 1, offsetK = 0.17, narrow = false;
  function resize() {
    viewW = host.clientWidth || innerWidth; viewH = host.clientHeight || innerHeight;
    narrow = viewW < 900;
    renderer.setPixelRatio(dpr);
    renderer.setSize(viewW, viewH, false);
    composer.setPixelRatio(dpr);
    composer.setSize(viewW, viewH);
    bloom.resolution.set(viewW * dpr * 0.5, viewH * dpr * 0.5);
    renderer.getDrawingBufferSize(size);
    floor.setSize(size.x, size.y, lite ? 0.35 : 0.5);
    ao.uniforms.uRes.value.copy(size);
    grade.uniforms.uRes.value.copy(size);
    camera.aspect = viewW / viewH;
    robot.setPx(dpr);
  }
  addEventListener("resize", resize);
  resize();

  /* ---------- Shots ---------- */
  const shot = (pos, look, fov, s = {}) => ({ pos: V3(...pos), look: V3(...look), fov, s });
  const podShot = (k) => {
    const P = podPos(k), out = P.clone().normalize(), tan = V3(out.z, 0, -out.x);
    return shot(P.clone().addScaledVector(out, 6.6).addScaledVector(tan, 2.4).setY(2.9).toArray(), P.clone().addScaledVector(out, -0.4).setY(1.5).toArray(), 38);
  };
  const expShot = (k) => {
    // always stand to the building's left, so it lands right of the text column
    const E = EXP[k], h = E.h;
    return shot([E.at.x - (12 + h * 0.2), 2.6 + h * 0.34, E.at.z + 12 + h * 0.62], [E.at.x - 1, h * 0.47, E.at.z], k === 3 ? 48 : 42);
  };
  const projShot = (i) => {
    const L = LANDMARKS[i], sx = Math.sign(L.at.x);
    return shot([L.at.x - sx * 34, L.h * 0.38 + 7, L.at.z + 30], [L.at.x - sx * 1, L.h * 0.56, L.at.z - 4], 40);
  };
  const DEF = { core: 1, coreY: 1.6, spire: 0, pods: 0, robot: 0, exp0: 0, exp1: 0, exp2: 0, exp3: 0, city: 0, lm0: 0, lm1: 0, lm2: 0, lm3: 0, lm4: 0, lm5: 0,
    fog: 0.05, glow: 0.14, exposure: 0.95, ox: 0.17, rim: 0, traffic: 0, focus: -1, weld: 0, beacon: -1 };
  const SHOTS = {
    hero: shot([0, 1.75, 8.6], [0, 1.5, 0], 32, { fog: 0.05 }),
    about: shot([15, 5.5, 36], [0, 10.5, 0], 40, { spire: 1, coreY: 9.2, fog: 0.032, glow: 0.2 }),
    stack: shot([24, 16, 25], [0, 2.4, -1], 40, { pods: 1, fog: 0.024, glow: 0.22, focus: -2 }),
    ai: { ...podShot(1), s: { focus: 1 } },
    erp: { ...podShot(0), s: { focus: 0 } },
    industrial: shot([21.8, 2.8, -6.2], [16.6, 1.15, -12.1], 36, { robot: 1, weld: 1, focus: -1, fog: 0.022 }),
    "exp-0": { ...expShot(0), s: { exp0: 1, fog: 0.02, glow: 0.26 } },
    "exp-1": { ...expShot(1), s: { exp1: 1, fog: 0.018 } },
    "exp-2": { ...expShot(2), s: { exp2: 1, fog: 0.016 } },
    "exp-3": { ...expShot(3), s: { exp3: 1, fog: 0.014, glow: 0.32 } },
    why: shot([0, 38, -6], [0, 9, -96], 46, { fog: 0.012, glow: 0.4, city: 0.32, traffic: 0.3 }),
    ...Object.fromEntries(LANDMARKS.map((_, i) => [`project-${i}`, { ...projShot(i), s: { city: 1, [`lm${i}`]: 1, beacon: i, traffic: 1, fog: 0.009, glow: 0.45, exposure: 1.0 } }])),
    cases: shot([-46, 80, -104], [0, 0, -196], 42, { fog: 0.007, glow: 0.5, beacon: -1, ox: 0.1 }),
    blog: shot([54, 58, -168], [0, 4, -246], 42, { fog: 0.007, glow: 0.6, ox: 0.1 }),
    contact: shot([0, 7.5, -318], [0, 9, -900], 40, { fog: 0.0055, glow: 1.25, exposure: 1.12, rim: 1, ox: 0.12, traffic: 0.6 }),
  };

  /* Beats come from the page: [{ shot, y }] where y is the scroll position at which the shot is fully in view. */
  let beats = [], keys = [], posCurve = null, lookCurve = null;
  function setBeats(list) {
    beats = list.filter((b) => SHOTS[b.shot]).sort((a, b) => a.y - b.y);
    if (beats.length < 2) return;
    // states accumulate: a beat keeps everything built before it
    let acc = { ...DEF };
    keys = beats.map((b) => { const s = SHOTS[b.shot]; acc = { ...acc, focus: -1, weld: 0, beacon: -1, ...s.s }; return { ...s, s: { ...acc } }; });
    posCurve = new THREE.CatmullRomCurve3(keys.map((k) => k.pos), false, "centripetal");
    lookCurve = new THREE.CatmullRomCurve3(keys.map((k) => k.look), false, "centripetal");
  }

  /* ---------- Theme ---------- */
  const T = { cur: { ...THEMES.dark }, goal: THEMES.dark, name: "dark" };
  const colKeys = ["fog", "zenith", "horizon", "ground", "horizonColor", "floor", "keyColor"];
  const C = Object.fromEntries(colKeys.map((k) => [k, new THREE.Color(THEMES.dark[k])]));
  const Cgoal = Object.fromEntries(colKeys.map((k) => [k, new THREE.Color(THEMES.dark[k])]));
  function setTheme(name) {
    T.name = name === "light" ? "light" : "dark";
    T.goal = THEMES[T.name];
    colKeys.forEach((k) => Cgoal[k].set(T.goal[k]));
    scene.environment = T.name === "light" ? envs.day : envs.night;
  }

  /* ---------- Live inputs from the page ---------- */
  const input = { skill: -1, cycle: -1 };
  const setSkill = (k) => { input.skill = k; };
  const setCycle = (k) => { input.cycle = k; };

  /* ---------- Frame ---------- */
  const state = { ...DEF };
  const camPos = V3(0, 1.75, 8.6), camLook = V3(0, 1.5, 0), tmpP = V3(0, 0, 0), tmpL = V3(0, 0, 0);
  let fov = 32, sy = scrollY, time = 0, ignite = reduce ? 1 : 0, u = 0, shownU = -1, podFocus = new Array(POD_COUNT).fill(0);
  let lastCut = -1;
  const setBuild = (b, v, height) => {
    b.value.x = v >= 0.999 ? 1e4 : -0.5 + v * (height + 1);
    b.value.y = smoothstep01(v * 40) * (1 - smoothstep01((v - 0.96) * 25));
  };
  function smoothstep01(x) { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); }

  function sample(y) {
    if (!keys.length) return { u: 0 };
    if (y <= beats[0].y) return { i: 0, t: 0 };
    const n = beats.length;
    if (y >= beats[n - 1].y) return { i: n - 2, t: 1 };
    let i = 0;
    while (i < n - 2 && beats[i + 1].y <= y) i++;
    const raw = (y - beats[i].y) / Math.max(1, beats[i + 1].y - beats[i].y);
    return { i, t: smoother(clamp((raw - 0.14) / 0.72, 0, 1)) };
  }

  function frame(dt) {
    time += reduce ? 0 : dt;
    S.uTime.value = time;
    grade.uniforms.uTime.value = time;
    if (!reduce) ignite = Math.min(1, ignite + dt / 2.8);

    // eased scroll; reduced motion cuts straight to the nearest beat
    sy += (scrollY - sy) * (reduce ? 1 : damp(dt, 5.5));
    let { i = 0, t = 0 } = sample(sy);
    if (reduce) { t = t > 0.5 ? 1 : 0; const cut = i + t; if (cut !== lastCut) { lastCut = cut; host.classList.remove("is-cut"); void host.offsetWidth; host.classList.add("is-cut"); } }
    u = i + t;

    // interpolate every world value between the two beats
    if (keys.length > 1) {
      const a = keys[i].s, b = keys[Math.min(i + 1, keys.length - 1)].s;
      for (const k in DEF) state[k] = (k === "focus" || k === "beacon") ? (t < 0.5 ? a[k] : b[k]) : lerp(a[k], b[k], t);
      const cu = u / (keys.length - 1);
      posCurve.getPoint(cu, tmpP); lookCurve.getPoint(cu, tmpL);
      const f = lerp(keys[i].fov, keys[Math.min(i + 1, keys.length - 1)].fov, t);
      const k = reduce ? 1 : damp(dt, 7);
      camPos.lerp(tmpP, k); camLook.lerp(tmpL, k); fov += (f - fov) * k;
    }

    // theme blend
    const tk = reduce ? 1 : damp(dt, 3);
    for (const k in T.cur) if (typeof T.cur[k] === "number") T.cur[k] += (T.goal[k] - T.cur[k]) * tk;
    colKeys.forEach((k) => C[k].lerp(Cgoal[k], tk));
    const th = T.cur;

    // camera, with the subject framed to the right of the text column on wide screens
    const drift = reduce ? 0 : Math.sin(time * 0.17) * 0.12;
    camera.position.copy(camPos).add(tmpP.set(drift, Math.sin(time * 0.23) * 0.06, 0));
    camera.fov = fov * (narrow && viewH > viewW ? 1.22 : 1);
    camera.lookAt(camLook);
    const ox = narrow ? 0 : state.ox;
    camera.setViewOffset(viewW, viewH, -viewW * ox, 0, viewW, viewH);
    camera.updateProjectionMatrix();
    sky.position.copy(camera.position);

    // atmosphere and light
    scene.fog.density = state.fog * th.fogK;
    scene.fog.color.copy(C.fog);
    S.uHorizonGlow.value = state.glow;
    S.uHorizonColor.value.copy(C.horizonColor);
    S.uWindow.value = th.window;
    skyU.uZenith.value.copy(C.zenith); skyU.uHorizon.value.copy(C.horizon); skyU.uGround.value.copy(C.ground); skyU.uCloud.value = th.cloud;
    floor.floor.material.color.copy(C.floor);
    renderer.toneMappingExposure = state.exposure * th.exposure;
    lights.hemi.intensity = th.hemi;
    lights.key.intensity = th.key;
    lights.key.color.copy(C.keyColor);
    lights.rim.intensity = state.rim * 1.4;
    lights.follow(camLook);
    bloom.strength = 0.55 * th.bloom;
    grade.uniforms.uGrain.value = th.grain;

    // the core: ignites once, then rides up into the tower
    const power = smoothstep01(ignite * 1.15) * state.core * th.core * (1 + state.rim * 0.4);
    core.group.position.y = state.coreY + (reduce ? 0 : Math.sin(time * 0.9) * 0.05);
    core.update(time, power, reduce ? 0 : 1);
    spire.line.uniforms.uOn.value = smoothstep01(state.spire * 3 - 1.5) * power;

    // construction
    setBuild(spire.build, state.spire, spire.height);
    setBuild(pods.build, state.pods, 4);
    setBuild(robot.build, state.robot, 3);
    exp.forEach((e, k) => setBuild(e.build, state[`exp${k}`], e.height + 14));
    setBuild(city.build, state.city, 120);
    city.landmarks.items.forEach((it, k) => setBuild(it.build, state[`lm${k}`], it.h + 18));
    // what has not started building is not drawn at all (the cut is a discard, so it would still cost vertices and shadows)
    const shown = (v) => v > 0.002;
    spire.group.visible = shown(state.spire);
    pods.group.visible = shown(state.pods);
    robot.group.visible = robot.arcGlow.visible = shown(state.robot);   // the arc light stays: hiding a light recompiles every material
    exp.forEach((e, k) => { e.group.visible = shown(state[`exp${k}`]); });
    city.landmarks.items.forEach((it, k) => { it.group.visible = shown(state[`lm${k}`]); });
    city.group.visible = shown(state.city) || city.landmarks.items.some((it) => it.group.visible);

    // skills: the picked discipline, else the one the page's signal is on, else the chapter's own
    const want = input.skill >= 0 ? input.skill : state.focus >= 0 ? state.focus : state.focus === -2 ? input.cycle : -1;
    for (let k = 0; k < POD_COUNT; k++) podFocus[k] += ((k === want ? 1 : 0) - podFocus[k]) * (reduce ? 1 : damp(dt, 5));
    pods.setFocus(podFocus);
    pods.pulse.uniforms.uOn.value = smoothstep01(state.pods * 2 - 0.6);
    robot.update(time, state.weld > 0.5 && !reduce && state.robot > 0.98);
    robot.sparks.visible = state.robot > 0.5 && state.weld > 0.01;

    // city: traffic and the beacon over the project in focus
    city.traffic.mat.uniforms.uOn.value = state.traffic * (T.name === "light" ? 0.35 : 1);
    const on = city.landmarks.beaconMat.uniforms.uOn.value;
    for (let k = 0; k < 6; k++) on[k] += ((k === state.beacon ? 1 : 0) - on[k]) * (reduce ? 1 : damp(dt, 3));

    // render: mirror first, then the frame through post
    ao.uniforms.uProj.value.copy(camera.projectionMatrix);
    ao.uniforms.uProjInv.value.copy(camera.projectionMatrixInverse);
    renderer.info.reset();
    if (floor.refl && floor.refl.strength.value > 0) floor.update(renderer, scene, camera, [robot.sparks]);
    composer.render(dt);
    stats.calls = renderer.info.render.calls; stats.triangles = renderer.info.render.triangles; stats.frames++;
    window.__worldFrames = stats.frames;
    adapt(dt);
  }

  /* ---------- Adaptive quality: step down when frames run long ---------- */
  let ft = 16, slow = 0, fast = 0, step = 0;
  function adapt(dt) {
    if (forced || !dt) return;
    ft += (dt * 1000 - ft) * 0.05;
    slow = ft > 26 ? slow + dt : 0;
    fast = ft < 12 ? fast + dt : 0;
    if (slow > 1.5) {
      slow = 0; step++;
      if (step === 1 && ao.uniforms.uOn.value) ao.uniforms.uOn.value = 0;
      else if (step <= 2 && floor.refl && floor.refl.strength.value > 0) { floor.refl.strength.value = 0; floor.floor.material.envMapIntensity = 0.9; }
      else if (dpr > 0.7) { dpr = Math.max(0.7, dpr * 0.82); resize(); }
    }
    if (fast > 5 && dpr < maxDpr) { fast = 0; dpr = Math.min(maxDpr, dpr * 1.12); resize(); }
  }

  /* ---------- Loop ---------- */
  let raf = 0, last = 0;
  const tick = (now) => { const dt = Math.min(0.05, Math.max(0, (now - last) / 1000)); last = now; frame(dt); raf = requestAnimationFrame(tick); };
  const start = () => { if (!raf) { last = performance.now(); raf = requestAnimationFrame(tick); } };
  const stop = () => { cancelAnimationFrame(raf); raf = 0; };
  document.addEventListener("visibilitychange", () => (document.hidden ? stop() : start()));

  // compile everything before the first visible frame so the first scroll never hitches
  if (renderer.compileAsync) await renderer.compileAsync(scene, camera);
  frame(0);
  start();
  requestAnimationFrame(() => { host.classList.add("is-live"); onReady?.(); });

  return { setBeats, setTheme, setSkill, setCycle, tier, renderer };
}
