/* ==========================================================================
   Digital Odyssey — Cinematic Three.js Director.
   One continuous WebGL scene synchronized with scroll via GSAP ScrollTrigger.
   ========================================================================== */
import * as THREE from "three";
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { RenderPass } from "three/addons/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/addons/postprocessing/UnrealBloomPass.js";
import { OutputPass } from "three/addons/postprocessing/OutputPass.js";
import { buildOdyssey } from "./chapters.js";
import { disposeTextures } from "./textures.js";

const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const damp = (dt, k) => 1 - Math.exp(-k * dt);

/* Camera stops keyed by section id (or fallback p [0..1]) */
const CAM_STOPS = [
  { id: "top",          p: 0.0,  pos: V3(-5.5, 4.5, 22),     look: V3(7.5, 4.2, -16),    fov: 48, light: 0x377dff },
  { id: "about",        p: 0.12, pos: V3(-3.0, 6.5, -2.0),   look: V3(11.0, 7.5, -26),   fov: 48, light: 0x00d4ff },
  { id: "journey",      p: 0.25, pos: V3(-4.0, 5.2, -46),    look: V3(4.0, 1.8, -80),    fov: 50, light: 0x377dff },
  { id: "skills",       p: 0.40, pos: V3(-4.0, 12.0, -116),  look: V3(0.0, 2.5, -158),   fov: 54, light: 0x00d4ff },
  { id: "projects",     p: 0.56, pos: V3(-3.5, 6.8, -196),   look: V3(-4.0, 2.5, -242),  fov: 50, light: 0x377dff },
  { id: "achievements", p: 0.72, pos: V3(-6.0, 10.0, -306),  look: V3(0.0, 2.0, -342),   fov: 52, light: 0x00d4ff },
  { id: "ai",           p: 0.85, pos: V3(-5.0, 7.5, -378),   look: V3(4.0, 2.5, -418),   fov: 52, light: 0x8557ff },
  { id: "contact",      p: 1.0,  pos: V3(-28.0, 52.0, -476), look: V3(16.0, -2.0, -210), fov: 54, light: 0x377dff },
];

export async function createOdyssey({ host, reduce = false, onProgress, onReady } = {}) {
  const coarse = matchMedia("(pointer: coarse)").matches;
  const small = Math.min(screen.width, screen.height) < 760;
  const lite = coarse && small;

  const renderer = new THREE.WebGLRenderer({ antialias: !lite, powerPreference: "high-performance", stencil: false });
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.15;
  const maxDpr = Math.min(devicePixelRatio || 1, lite ? 1.25 : 1.75);
  renderer.setPixelRatio(maxDpr);
  host.appendChild(renderer.domElement);
  renderer.domElement.setAttribute("aria-hidden", "true");

  const scene = new THREE.Scene();
  scene.background = new THREE.Color("#070910");
  scene.fog = new THREE.FogExp2("#070910", 0.0085);

  const camera = new THREE.PerspectiveCamera(48, 1, 0.3, 950);

  // Cinematic blue / cyan / purple lighting rig
  const hemi = new THREE.HemisphereLight(0x6ea6ff, 0x0b0f22, 0.85);
  const key = new THREE.DirectionalLight(0x00d4ff, 1.85);
  key.position.set(18, 28, 24);
  const rim = new THREE.DirectionalLight(0x8557ff, 1.65);
  rim.position.set(-22, 16, -24);
  const followLight = new THREE.PointLight(0x377dff, 22, 70, 1.4);
  scene.add(hemi, key, rim, followLight);

  onProgress?.(0.08);
  const world = buildOdyssey({ lite, onProgress });
  scene.add(world.root);

  // Optional selective bloom on desktop high tier
  let composer = null;
  if (!lite) {
    composer = new EffectComposer(renderer);
    composer.addPass(new RenderPass(scene, camera));
    const bloom = new UnrealBloomPass(new THREE.Vector2(512, 512), 0.48, 0.65, 0.58);
    composer.addPass(bloom);
    composer.addPass(new OutputPass());
  }

  const posCurve = new THREE.CatmullRomCurve3(CAM_STOPS.map((s) => s.pos), false, "centripetal");
  const lookCurve = new THREE.CatmullRomCurve3(CAM_STOPS.map((s) => s.look), false, "centripetal");

  function resize() {
    const w = host.clientWidth || innerWidth;
    const h = host.clientHeight || innerHeight;
    renderer.setPixelRatio(maxDpr);
    renderer.setSize(w, h, false);
    if (composer) composer.setSize(w, h);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  }
  addEventListener("resize", resize);
  resize();

  let targetP = 0, curP = 0;
  let mx = 0, my = 0, sx = 0, sy = 0;
  const camPos = CAM_STOPS[0].pos.clone(), camLook = CAM_STOPS[0].look.clone();
  const tmpP = V3(), tmpL = V3(), lightGoal = new THREE.Color(CAM_STOPS[0].light);

  function sampleStop(u) {
    let i = 0;
    while (i < CAM_STOPS.length - 2 && CAM_STOPS[i + 1].p <= u) i++;
    const a = CAM_STOPS[i], b = CAM_STOPS[i + 1];
    const t = clamp((u - a.p) / Math.max(0.001, b.p - a.p), 0, 1);
    return { uCurve: (i + t) / (CAM_STOPS.length - 1), fov: a.fov + (b.fov - a.fov) * t, colA: a.light, colB: b.light, t };
  }

  let time = 0, raf = 0, last = 0, disposed = false;
  const stats = { calls: 0, triangles: 0, frames: 0 };
  window.__worldStats = stats;

  function renderFrame(dt) {
    if (disposed) return;
    time += reduce ? 0 : dt;
    curP += (targetP - curP) * (reduce ? 1 : damp(dt, 4.5));

    const { uCurve, fov, colA, colB, t } = sampleStop(curP);
    posCurve.getPoint(clamp(uCurve, 0, 1), tmpP);
    lookCurve.getPoint(clamp(uCurve, 0, 1), tmpL);

    const k = reduce ? 1 : damp(dt, 6.0);
    camPos.lerp(tmpP, k);
    camLook.lerp(tmpL, k);
    camera.fov += (fov - camera.fov) * k;

    sx += (mx * 2.2 - sx) * (reduce ? 1 : damp(dt, 3.0));
    sy += (-my * 1.15 - sy) * (reduce ? 1 : damp(dt, 3.0));
    const narrow = (host.clientWidth || innerWidth) < 900;
    camera.position.set(camPos.x + (narrow ? 0 : sx), camPos.y + (narrow ? 0 : sy), camPos.z);
    camera.lookAt(camLook);
    camera.updateProjectionMatrix();

    // Dynamic chapter lighting shift
    lightGoal.setHex(colA).lerp(new THREE.Color(colB), t);
    followLight.color.lerp(lightGoal, reduce ? 1 : damp(dt, 4.0));
    followLight.position.set(camLook.x, camLook.y + 8, camLook.z + 10);

    // Subtle atmospheric thinning in Ch 07 cosmic pullback so entire universe sparkles
    const targetFog = curP > 0.88 ? 0.0022 : 0.0072;
    scene.fog.density += (targetFog - scene.fog.density) * (reduce ? 1 : damp(dt, 2.5));

    world.update(time, reduce);

    renderer.info.reset();
    if (composer) composer.render();
    else renderer.render(scene, camera);
    stats.calls = renderer.info.render.calls;
    stats.triangles = renderer.info.render.triangles;
    stats.frames++;
    window.__worldFrames = stats.frames;
  }

  const tick = (now) => {
    const dt = Math.min(0.05, Math.max(0, (now - last) / 1000));
    last = now;
    renderFrame(dt);
    raf = requestAnimationFrame(tick);
  };
  const start = () => { if (!raf && !disposed) { last = performance.now(); raf = requestAnimationFrame(tick); } };
  const stop = () => { cancelAnimationFrame(raf); raf = 0; };
  document.addEventListener("visibilitychange", () => (document.hidden ? stop() : start()));

  renderFrame(0);
  start();
  requestAnimationFrame(() => { host.classList.add("is-live"); onReady?.(); });

  return {
    setProgress: (p) => { targetP = clamp(p, 0, 1); },
    setSectionStops: (stops) => {
      stops.forEach(({ id, p }) => {
        const s = CAM_STOPS.find((c) => c.id === id);
        if (s) s.p = clamp(p, 0, 1);
      });
      CAM_STOPS.sort((a, b) => a.p - b.p);
    },
    setMouse: (nx, ny) => { mx = nx; my = ny; },
    focusSkillZone: (i) => world.setActiveZone(i),
    focusProject: (i) => world.setActiveProject(i),
    lite,
    dispose() {
      disposed = true;
      stop();
      removeEventListener("resize", resize);
      world.dispose();
      disposeTextures();
      if (composer) composer.dispose();
      renderer.dispose();
      renderer.domElement.remove();
    },
  };
}
