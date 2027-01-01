/* ==========================================================================
   Sakura & Glass — Cinematic Daylight Three.js Director.
   One continuous sunlit WebGL world synchronized with scroll via ScrollTrigger.
   ========================================================================== */
import * as THREE from "three";
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { RenderPass } from "three/addons/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/addons/postprocessing/UnrealBloomPass.js";
import { OutputPass } from "three/addons/postprocessing/OutputPass.js";
import { buildOdyssey } from "./chapters.js";
import { disposeTextures, makeAtriumEnvTexture } from "./textures.js";

const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const damp = (dt, k) => 1 - Math.exp(-k * dt);

/* Camera stops framed so every chapter's 3D subject shines cleanly inside the OPEN RIGHT viewport */
const CAM_STOPS = [
  { id: "top",          p: 0.0,  pos: V3(-2.6, 1.5, 22.0),   look: V3(-0.2, 4.6, -26),   fov: 52, fog: 0x8fd2ee },
  { id: "about",        p: 0.12, pos: V3(-1.5, 3.2, -10.0),  look: V3(4.5, 2.0, -34),    fov: 50, fog: 0x99d7f0 },
  { id: "journey",      p: 0.25, pos: V3(-2.5, 4.8, -48),    look: V3(6.5, 2.2, -80),    fov: 52, fog: 0xa0dbf2 },
  { id: "skills",       p: 0.40, pos: V3(-2.0, 5.4, -124),   look: V3(6.8, 2.6, -158),   fov: 54, fog: 0xa6dff4 },
  { id: "projects",     p: 0.56, pos: V3(-2.0, 4.6, -214),   look: V3(6.2, 2.6, -242),   fov: 50, fog: 0x9ad4ee },
  { id: "achievements", p: 0.72, pos: V3(-2.5, 4.2, -310),   look: V3(6.0, 1.8, -342),   fov: 52, fog: 0xbad9ea },
  { id: "ai",           p: 0.85, pos: V3(-2.0, 4.0, -388),   look: V3(6.2, 2.8, -418),   fov: 52, fog: 0xc2dced },
  { id: "contact",      p: 1.0,  pos: V3(-24.0, 42.0, -472), look: V3(8.0, 0.0, -240),   fov: 54, fog: 0x9fd6ef },
];

export async function createOdyssey({ host, reduce = false, onProgress, onReady } = {}) {
  const coarse = matchMedia("(pointer: coarse)").matches;
  const small = Math.min(screen.width, screen.height) < 760;
  const lite = coarse && small;

  const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance", stencil: false });
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.06;
  renderer.shadowMap.enabled = !lite;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  const maxDpr = Math.min(devicePixelRatio || 1, lite ? 1.25 : 1.75);
  renderer.setPixelRatio(maxDpr);
  host.appendChild(renderer.domElement);
  renderer.domElement.setAttribute("aria-hidden", "true");

  const scene = new THREE.Scene();
  const fogCol = new THREE.Color("#8fd2ee");
  scene.background = fogCol.clone();
  scene.fog = new THREE.FogExp2("#8fd2ee", 0.0042);

  // Real architectural PMREM environment reflections (sky, clouds, mullions & cherry blossoms)
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envTex = makeAtriumEnvTexture();
  const envRT = pmrem.fromEquirectangular(envTex);
  scene.environment = envRT.texture;
  pmrem.dispose();

  const camera = new THREE.PerspectiveCamera(52, 1, 0.3, 1200);

  // Crisp luminous daylight lighting rig + soft sakura-rose bounce
  const hemi = new THREE.HemisphereLight(0xc8eeff, 0xf2dbe4, 1.35);
  const sun = new THREE.DirectionalLight(0xffffff, 2.2);
  sun.position.set(22, 42, 28);
  if (!lite) {
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    sun.shadow.camera.near = 5;
    sun.shadow.camera.far = 160;
    const d = 48;
    sun.shadow.camera.left = -d;
    sun.shadow.camera.right = d;
    sun.shadow.camera.top = d;
    sun.shadow.camera.bottom = -d;
    sun.shadow.bias = -0.0004;
    sun.shadow.normalBias = 0.03;
  }
  const blossomBounce = new THREE.DirectionalLight(0xffb8d0, 0.9);
  blossomBounce.position.set(-22, 14, 12);
  const skyFill = new THREE.DirectionalLight(0x76c9ec, 0.95);
  skyFill.position.set(0, 18, -36);
  scene.add(hemi, sun, sun.target, blossomBounce, skyFill);

  onProgress?.(0.08);
  const maxAnisotropy = renderer.capabilities.getMaxAnisotropy();
  const world = buildOdyssey({ lite, maxAnisotropy, onProgress });
  scene.add(world.root);

  // Multisampled composer keeps thin glass mullions crisp with subtle specular bloom
  let composer = null;
  let bloomPass = null;
  if (!lite) {
    const maxSamples = renderer.capabilities.isWebGL2 ? Math.min(4, renderer.capabilities.maxSamples || 4) : 0;
    const composerRT = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: maxSamples });
    composer = new EffectComposer(renderer, composerRT);
    composer.addPass(new RenderPass(scene, camera));
    bloomPass = new UnrealBloomPass(new THREE.Vector2(512, 512), 0.16, 0.45, 0.88);
    composer.addPass(bloomPass);
    composer.addPass(new OutputPass());
  }

  const posCurve = new THREE.CatmullRomCurve3(CAM_STOPS.map((s) => s.pos), false, "centripetal");
  const lookCurve = new THREE.CatmullRomCurve3(CAM_STOPS.map((s) => s.look), false, "centripetal");

  let dpr = maxDpr;
  function resize() {
    const w = host.clientWidth || innerWidth;
    const h = host.clientHeight || innerHeight;
    renderer.setPixelRatio(dpr);
    renderer.setSize(w, h, false);
    if (composer) {
      composer.setPixelRatio(dpr);
      composer.setSize(w, h);
    }
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  }
  addEventListener("resize", resize);
  resize();

  let targetP = 0, curP = 0;
  let mx = 0, my = 0, sx = 0, sy = 0;
  const camPos = CAM_STOPS[0].pos.clone(), camLook = CAM_STOPS[0].look.clone();
  const tmpP = V3(), tmpL = V3(), tmpFog = new THREE.Color();

  function sampleStop(u) {
    let i = 0;
    while (i < CAM_STOPS.length - 2 && CAM_STOPS[i + 1].p <= u) i++;
    const a = CAM_STOPS[i], b = CAM_STOPS[i + 1];
    const t = clamp((u - a.p) / Math.max(0.001, b.p - a.p), 0, 1);
    return { uCurve: (i + t) / (CAM_STOPS.length - 1), fov: a.fov + (b.fov - a.fov) * t, fogA: a.fog, fogB: b.fog, t };
  }

  let time = 0, raf = 0, last = 0, disposed = false;
  let avgFrameMs = 16.7, slowSec = 0, qualityStep = 0;
  const stats = { calls: 0, triangles: 0, frames: 0, qualityStep: 0 };
  window.__worldStats = stats;

  function adaptQuality(dt) {
    if (lite || !dt) return;
    avgFrameMs += (dt * 1000 - avgFrameMs) * 0.06;
    slowSec = avgFrameMs > 30 ? slowSec + dt : 0;
    if (slowSec > 1.6) {
      slowSec = 0;
      qualityStep++;
      stats.qualityStep = qualityStep;
      if (qualityStep === 1 && bloomPass) {
        bloomPass.enabled = false;
      } else if (qualityStep === 2 && sun.castShadow) {
        sun.castShadow = false;
        renderer.shadowMap.enabled = false;
        scene.traverse((o) => { if (o.material) o.material.needsUpdate = true; });
      } else if (qualityStep >= 3 && dpr > 0.85) {
        dpr = Math.max(0.85, dpr * 0.82);
        const w = host.clientWidth || innerWidth;
        const h = host.clientHeight || innerHeight;
        renderer.setPixelRatio(dpr);
        renderer.setSize(w, h, false);
        if (composer) { composer.setPixelRatio(dpr); composer.setSize(w, h); }
      }
    }
  }

  function renderFrame(dt) {
    if (disposed) return;
    time += reduce ? 0 : dt;
    curP += (targetP - curP) * (reduce ? 1 : damp(dt, 4.5));

    const { uCurve, fov, fogA, fogB, t } = sampleStop(curP);
    posCurve.getPoint(clamp(uCurve, 0, 1), tmpP);
    lookCurve.getPoint(clamp(uCurve, 0, 1), tmpL);

    const k = reduce ? 1 : damp(dt, 6.0);
    camPos.lerp(tmpP, k);
    camLook.lerp(tmpL, k);
    camera.fov += (fov - camera.fov) * k;

    sx += (mx * 2.0 - sx) * (reduce ? 1 : damp(dt, 3.0));
    sy += (-my * 1.0 - sy) * (reduce ? 1 : damp(dt, 3.0));
    const narrow = (host.clientWidth || innerWidth) < 900;
    camera.position.set(camPos.x + (narrow ? 0 : sx), camPos.y + (narrow ? 0 : sy), camPos.z);
    camera.lookAt(camLook);
    camera.updateProjectionMatrix();

    // Keep sky dome centered and shadow frustum tight around active chapter view
    world.skyDome.position.set(camera.position.x, camera.position.y - 6, camera.position.z);
    if (!lite) {
      sun.position.set(camLook.x + 22, camLook.y + 42, camLook.z + 28);
      sun.target.position.copy(camLook);
    }

    // Subtle sunlit sky haze shift across chapters (NEVER dark black!)
    tmpFog.setHex(fogA).lerp(new THREE.Color(fogB), t);
    scene.fog.color.lerp(tmpFog, reduce ? 1 : damp(dt, 3.0));
    scene.background.copy(scene.fog.color);
    const targetFog = curP > 0.88 ? 0.0018 : 0.0038;
    scene.fog.density += (targetFog - scene.fog.density) * (reduce ? 1 : damp(dt, 2.5));

    world.update(time, reduce);

    renderer.info.reset();
    if (composer) composer.render();
    else renderer.render(scene, camera);
    stats.calls = renderer.info.render.calls;
    stats.triangles = renderer.info.render.triangles;
    stats.frames++;
    window.__worldFrames = stats.frames;
    adaptQuality(dt);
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
    focusJourneyStage: (i) => world.setActiveStage(i),
    focusSkillZone: (i) => world.setActiveZone(i),
    focusProject: (i) => world.setActiveProject(i),
    focusAchievement: (i) => world.setActiveAchievement(i),
    focusAiStep: (i) => world.setActiveAiStep(i),
    lite,
    dispose() {
      disposed = true;
      stop();
      removeEventListener("resize", resize);
      world.dispose();
      envRT.dispose();
      disposeTextures();
      if (composer) composer.dispose();
      renderer.dispose();
      renderer.domElement.remove();
    },
  };
}
