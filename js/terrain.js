/* ==========================================================================
   Signal terrain — the background for the whole page.

   A hidden-line landscape of signal rows you fly over as you scroll.
   - Every section has its own scene (altitude, pitch, ridge height, canyon,
     grid, brightness). The camera blends from one to the next as you scroll.
   - Scroll speed feeds back: packets of light run faster and brighter, the
     lens widens and the camera dips.
   - The work rail strafes the camera sideways while the cards slide.
   - The pointer is a lamp; clicking or tapping empty space sends a ripple.
   - Quality adapts to the device: grid density by screen size, pixel ratio
     by measured frame time. Nothing runs while the tab is hidden.
   ========================================================================== */

const SCENES = {
  //            altitude  pitch      lens     ridges     peaks       valley       grid      brightness  drift       horizon     bank
  hero:       { camY: 3.2, lookY: -0.5, fov: 42, amp: 1.15, spike: 1.0, canyon: 0.0, grid: 0.0, dim: 1.0, speed: 0.35, glow: 1.0, roll: 0 },
  work:       { camY: 1.5, lookY: 0.35, fov: 50, amp: 1.05, spike: 0.6, canyon: 1.0, grid: 0.0, dim: 0.62, speed: 0.6, glow: 0.65, roll: 0 },
  cases:      { camY: 5.2, lookY: -2.4, fov: 44, amp: 0.7, spike: 0.35, canyon: 0.3, grid: 0.35, dim: 0.42, speed: 0.2, glow: 0.25, roll: 0 },
  stack:      { camY: 3.0, lookY: -1.0, fov: 46, amp: 0.42, spike: 0.15, canyon: 0.0, grid: 1.0, dim: 0.55, speed: 0.25, glow: 0.35, roll: 0 },
  ai:         { camY: 2.0, lookY: 0.0, fov: 44, amp: 1.25, spike: 1.9, canyon: 0.5, grid: 0.2, dim: 0.55, speed: 0.45, glow: 0.55, roll: -0.025 },
  erp:        { camY: 4.4, lookY: -1.9, fov: 44, amp: 0.5, spike: 0.2, canyon: 0.0, grid: 0.85, dim: 0.45, speed: 0.2, glow: 0.25, roll: 0 },
  industrial: { camY: 1.3, lookY: 0.25, fov: 52, amp: 1.35, spike: 1.25, canyon: 0.85, grid: 0.0, dim: 0.58, speed: 0.55, glow: 0.6, roll: 0.03 },
  timeline:   { camY: 3.6, lookY: -1.0, fov: 42, amp: 0.75, spike: 0.5, canyon: 0.2, grid: 0.3, dim: 0.45, speed: 0.3, glow: 0.35, roll: 0 },
  about:      { camY: 2.4, lookY: -0.3, fov: 46, amp: 1.0, spike: 0.6, canyon: 0.3, grid: 0.0, dim: 0.5, speed: 0.3, glow: 0.45, roll: 0.015 },
  blog:       { camY: 4.4, lookY: -1.8, fov: 44, amp: 0.6, spike: 0.3, canyon: 0.0, grid: 0.5, dim: 0.42, speed: 0.22, glow: 0.3, roll: 0 },
  why:        { camY: 2.6, lookY: -0.6, fov: 44, amp: 0.95, spike: 0.8, canyon: 0.4, grid: 0.1, dim: 0.48, speed: 0.35, glow: 0.4, roll: 0 },
  contact:    { camY: 4.0, lookY: -0.2, fov: 40, amp: 1.0, spike: 1.0, canyon: 0.0, grid: 0.0, dim: 0.7, speed: 0.3, glow: 1.35, roll: 0 },
};
const KEYS = Object.keys(SCENES.hero);
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const smooth = (a, b, t) => { const k = clamp((t - a) / (b - a), 0, 1); return k * k * (3 - 2 * k); };
const damp = (dt, lambda) => 1 - Math.exp(-lambda * dt);

export function createTerrain(THREE, host, { reduce = false, getRail = () => ({ p: 0, v: 0 }) } = {}) {
  const small = Math.min(innerWidth, innerHeight) < 700;
  const q = Number(new URLSearchParams(location.search).get("q")) || 0; // ?q=0.5 forces a pixel ratio (testing)
  const maxDpr = Math.min(devicePixelRatio || 1, small ? 1.5 : 1.75);
  let dpr = q || maxDpr;

  const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
  renderer.setPixelRatio(dpr);
  host.appendChild(renderer.domElement);
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(42, 1, 0.1, 120);

  const X0 = -24, X1 = 24, Z0 = -40, Z1 = 5;
  const COLS = small ? 150 : 230, ROWS = small ? 84 : 124, NR = 8, GRID_EVERY = small ? 5 : 4;

  const uniforms = {
    uTravel: { value: 0 }, uTime: { value: 0 }, uShift: { value: 0 },
    uAmp: { value: 1 }, uSpike: { value: 1 }, uCanyon: { value: 0 },
    uDim: { value: 1 }, uGrid: { value: 0 }, uBoost: { value: 0 }, uGlow: { value: 1 },
    uRip: { value: Array.from({ length: NR }, () => new THREE.Vector4(0, 0, -100, 0)) },
    uPtr: { value: new THREE.Vector3(0, 0, -100) },
    uLine: { value: new THREE.Color() }, uHot: { value: new THREE.Color() }, uBg: { value: new THREE.Color() }, uInk: { value: new THREE.Color() },
  };

  /* Height field shared by the opaque surface and both line sets. */
  const HEIGHT = /* glsl */ `
    uniform float uTravel, uTime, uShift, uAmp, uSpike, uCanyon;
    uniform vec4 uRip[${NR}];
    float ripple(vec2 p){
      float r = 0.0;
      for (int i = 0; i < ${NR}; i++) {
        float age = uTime - uRip[i].z;
        if (age < 0.0 || age > 4.5) continue;
        float d = distance(p, uRip[i].xy);
        r += exp(-pow(d - age * 7.0, 2.0) * 1.2) * exp(-age * 0.85) * uRip[i].w;
      }
      return r;
    }
    float height(vec2 p){
      float x = p.x + uShift;
      float z = p.y - uTravel;
      float h = sin(x * 0.33 + z * 0.24) * 0.6
              + sin(x * 0.92 - z * 0.52 + 1.3) * 0.32
              + sin(x * 2.1 + z * 1.27) * 0.11
              + sin(z * 0.77 + x * 0.14) * 0.36;
      float env = exp(-p.x * p.x / 46.0) * 1.35 + 0.18;
      float walls = 0.22 + smoothstep(2.5, 10.0, abs(p.x)) * 1.7;      // a valley down the middle keeps text clear
      env = mix(env, walls, uCanyon);
      float spike = pow(max(0.0, sin(z * 0.41 + x * 0.09)), 18.0) * exp(-p.x * p.x / 10.0) * 1.6 * uSpike;
      return (max(h, -0.5) * env + spike) * uAmp + ripple(p) * 0.9;
    }`;

  // Opaque surface in the background colour, so lines behind ridges are hidden.
  const surfGeo = new THREE.PlaneGeometry(X1 - X0, Z1 - Z0, COLS, ROWS);
  surfGeo.rotateX(-Math.PI / 2);
  surfGeo.translate((X0 + X1) / 2, 0, (Z0 + Z1) / 2);
  const surf = new THREE.Mesh(surfGeo, new THREE.ShaderMaterial({
    uniforms, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1,
    vertexShader: HEIGHT + `void main(){ vec3 p = position; p.y = height(p.xz); gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0); }`,
    fragmentShader: `uniform vec3 uBg; void main(){ gl_FragColor = vec4(uBg, 1.0);\n#include <colorspace_fragment>\n}`,
  }));
  scene.add(surf);

  // Rows run across the view; columns (the "grid") run into the distance and fade in for structured sections.
  const LINE_V = HEIGHT + /* glsl */ `
    attribute float aLine; uniform float uKind;
    varying float vH, vZ, vRip, vAlong, vId; varying vec2 vXZ;
    void main(){
      vec3 p = position; vRip = ripple(p.xz); p.y = height(p.xz) + 0.006;
      vH = p.y - vRip * 0.9; vZ = p.z; vXZ = p.xz; vId = aLine;
      vAlong = uKind < 0.5 ? p.x + uShift : p.z - uTravel;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
    }`;
  const LINE_F = /* glsl */ `
    uniform vec3 uLine, uHot, uBg, uInk, uPtr; uniform float uDim, uGrid, uBoost, uTime, uKind;
    varying float vH, vZ, vRip, vAlong, vId; varying vec2 vXZ;
    void main(){
      float fade = smoothstep(-40.0, -13.0, vZ) * (1.0 - smoothstep(1.5, 4.8, vZ));
      float hot = smoothstep(1.15, 1.8, vH) * (0.35 + 0.65 * uDim);
      float rip = clamp(vRip, 0.0, 1.0);
      // packets of signal travelling along a few lanes; longer and brighter when you scroll fast
      float h = fract(sin(vId * 12.9898 + uKind * 7.1) * 43758.5453);
      float lane = step(0.8, h);
      float ph = fract(vAlong / 26.0 - uTime * (0.18 + h * 0.22) * (1.0 + uBoost * 3.0) + h * 9.0);
      float len = 0.012 + uBoost * 0.05;
      float pkt = lane * smoothstep(0.0, len, ph) * (1.0 - smoothstep(len, len * 2.6, ph)) * (0.55 + uBoost * 0.9);
      float light = exp(-dot(vXZ - uPtr.xz, vXZ - uPtr.xz) / 11.0) * uPtr.y;
      vec3 col = mix(uLine, uHot, clamp(hot + rip * 0.9 + pkt, 0.0, 1.0));
      col = mix(col, uInk, light * 0.55);
      float base = uDim * (0.6 + hot * 0.4) * (1.0 + uBoost * 0.35);
      float k = fade * (base + light * 0.8 + rip * 0.8 + pkt * 1.2);
      if (uKind > 0.5) k *= uGrid * 0.75;
      gl_FragColor = vec4(mix(uBg, col, clamp(k, 0.0, 1.0)), 1.0);
      #include <colorspace_fragment>
    }`;

  function lineSet(kind) {
    const pos = [], ids = [];
    if (kind === 0) {
      for (let r = 0; r <= ROWS; r++) {
        const z = Z0 + ((Z1 - Z0) * r) / ROWS;
        for (let c = 0; c < COLS; c++) {
          pos.push(X0 + ((X1 - X0) * c) / COLS, 0, z, X0 + ((X1 - X0) * (c + 1)) / COLS, 0, z);
          ids.push(r, r);
        }
      }
    } else {
      for (let c = 0; c <= COLS; c += GRID_EVERY) {
        const x = X0 + ((X1 - X0) * c) / COLS;
        for (let r = 0; r < ROWS; r++) {
          pos.push(x, 0, Z0 + ((Z1 - Z0) * r) / ROWS, x, 0, Z0 + ((Z1 - Z0) * (r + 1)) / ROWS);
          ids.push(c, c);
        }
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute("aLine", new THREE.Float32BufferAttribute(ids, 1));
    const m = new THREE.LineSegments(g, new THREE.ShaderMaterial({
      uniforms: { ...uniforms, uKind: { value: kind } }, vertexShader: LINE_V, fragmentShader: LINE_F,
    }));
    m.frustumCulled = false;
    return m;
  }
  const rows = lineSet(0);
  const cols = lineSet(1);
  scene.add(rows, cols);

  // A horizon glow behind the far ridges, so the landscape reads as a silhouette.
  const sky = new THREE.Mesh(new THREE.PlaneGeometry(260, 60), new THREE.ShaderMaterial({
    uniforms, depthWrite: false,
    vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `
      uniform vec3 uBg, uHot; uniform float uGlow; varying vec2 vUv;
      void main(){
        float g = exp(-vUv.y * 13.0) * uGlow * 0.28 * (1.0 - pow(abs(vUv.x - 0.5) * 2.0, 2.0) * 0.6);
        gl_FragColor = vec4(mix(uBg, uHot, clamp(g, 0.0, 1.0)), 1.0);
        #include <colorspace_fragment>
      }`,
  }));
  sky.position.set(0, 27, Z0 - 2);
  sky.renderOrder = -1;
  surf.frustumCulled = sky.frustumCulled = false;
  scene.add(sky);

  /* ---------- Theme colours come from the CSS custom properties ---------- */
  function setTheme() {
    const cs = getComputedStyle(document.documentElement);
    const get = (n) => cs.getPropertyValue(n).trim();
    uniforms.uBg.value.set(get("--bg"));
    uniforms.uLine.value.set(get("--terrain-line"));
    uniforms.uHot.value.set(get("--accent"));
    uniforms.uInk.value.set(get("--ink"));
    renderer.setClearColor(uniforms.uBg.value);
  }
  setTheme();

  /* ---------- Size: wider lens on tall screens so the landscape still fills the view ---------- */
  let aspect = 1;
  const resize = () => {
    renderer.setSize(innerWidth, innerHeight, false);
    aspect = innerWidth / Math.max(1, innerHeight);
    camera.aspect = aspect;
  };
  addEventListener("resize", resize);
  resize();

  /* ---------- Sections drive the scene ---------- */
  const sections = [...document.querySelectorAll("[data-scene]")].filter((s) => SCENES[s.dataset.scene]);
  const cur = { ...SCENES.hero };
  const goal = { ...SCENES.hero };
  function sceneTarget() {
    const mid = innerHeight * 0.5;
    let i = 0;
    const rects = sections.map((s) => s.getBoundingClientRect());
    while (i < rects.length - 1 && rects[i + 1].top <= mid) i++;
    const a = SCENES[sections[i].dataset.scene];
    const b = SCENES[sections[Math.min(i + 1, sections.length - 1)].dataset.scene];
    const r = rects[i];
    // Hold a section's scene, then blend toward the next one over the last stretch before it arrives.
    const span = Math.min(r.height, innerHeight * 1.2);
    const k = smooth(0, 1, (mid - (r.bottom - span)) / span);
    for (const key of KEYS) goal[key] = a[key] + (b[key] - a[key]) * k;
  }

  /* ---------- Pointer: lamp, parallax, ripples ---------- */
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
  const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), hit = new THREE.Vector3();
  const ptr = { x: 0, y: 0, tx: 0, ty: 0, cx: 0, cy: 0, on: false, light: 0 };
  const groundAt = (cx, cy) => {
    ndc.set((cx / innerWidth) * 2 - 1, -(cy / innerHeight) * 2 + 1);
    ray.setFromCamera(ndc, camera);
    return ray.ray.intersectPlane(plane, hit);
  };
  addEventListener("pointermove", (e) => {
    ptr.tx = e.clientX / innerWidth - 0.5;
    ptr.ty = e.clientY / innerHeight - 0.5;
    ptr.cx = e.clientX; ptr.cy = e.clientY;
    ptr.on = e.pointerType === "mouse";
  }, { passive: true });
  document.documentElement.addEventListener("pointerleave", () => { ptr.on = false; });

  let time = 0, ri = 0, lastAuto = 0;
  function pulse(cx, cy, strength = 1.1) {
    if (reduce || !groundAt(cx, cy)) return false;
    uniforms.uRip.value[ri++ % NR].set(hit.x, hit.z, time, strength);
    return true;
  }
  const INTERACTIVE = "a, button, input, select, textarea, label, dialog, summary, [role=tab], .card, .panel, .sphere, .screen, .chip, h1, h2, h3, p, li, dt, dd, kbd, code";
  addEventListener("pointerdown", (e) => {
    if (e.button > 0 || e.target.closest(INTERACTIVE)) return;
    pulse(e.clientX, e.clientY);
  });

  /* ---------- Frame loop ---------- */
  let lastY = scrollY, sy = scrollY, vel = 0, boost = 0, frames = 0;
  let ft = 16, slowFor = 0, fastFor = 0;

  function frame(dt) {
    if (!reduce) time += dt;
    uniforms.uTime.value = time;

    // Scroll: eased position for the camera, velocity for the "speed" feel.
    const y = scrollY;
    sy += (y - sy) * (reduce ? 1 : damp(dt, 6));
    const dy = sy - lastY; lastY = sy;
    vel += ((dt > 0 ? dy / dt : 0) - vel) * damp(dt, 8);
    boost += (clamp(Math.abs(vel) / 2600, 0, 1) - boost) * damp(dt, 5);
    if (reduce) boost = 0;

    sceneTarget();
    const ease = reduce ? 1 : damp(dt, 2.6);
    for (const key of KEYS) cur[key] += (goal[key] - cur[key]) * ease;

    const rail = getRail();
    if (!reduce) uniforms.uTravel.value += dy * 0.0075 + dt * cur.speed;
    uniforms.uShift.value += ((reduce ? 0 : rail.p * 30) - uniforms.uShift.value) * damp(dt, 6);
    uniforms.uAmp.value = cur.amp;
    uniforms.uSpike.value = cur.spike;
    uniforms.uCanyon.value = cur.canyon;
    uniforms.uGrid.value = cur.grid;
    uniforms.uGlow.value = cur.glow;
    uniforms.uBoost.value = boost;
    uniforms.uDim.value = cur.dim;

    // Camera: scene pose + pointer parallax + a dip and wider lens at speed + a bank into the rail's slide.
    ptr.x += (ptr.tx - ptr.x) * damp(dt, 2.5);
    ptr.y += (ptr.ty - ptr.y) * damp(dt, 2.5);
    const px = reduce ? 0 : ptr.x, py = reduce ? 0 : ptr.y;
    const tall = clamp(1 - aspect, 0, 0.6); // portrait phones
    camera.fov = Math.min(78, (cur.fov + boost * 9) * (1 + tall * 0.55));
    camera.position.set(px * (small ? 0.6 : 1.3), cur.camY - boost * 0.45 - py * 0.35, 6);
    camera.lookAt(px * 0.45, cur.lookY + py * 0.25, -14);
    camera.rotateZ(cur.roll - px * 0.03 - clamp(rail.v, -1, 1) * 0.035);
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();

    // Lamp under the mouse.
    ptr.light += ((ptr.on && !reduce ? 1 : 0) - ptr.light) * damp(dt, 4);
    if (ptr.on && groundAt(ptr.cx, ptr.cy)) uniforms.uPtr.value.set(hit.x, ptr.light, hit.z);
    else uniforms.uPtr.value.y = ptr.light;

    // Over the hero and contact the ground breathes on its own now and then.
    if (!reduce && cur.glow > 0.9 && time - lastAuto > 3.2) {
      lastAuto = time;
      uniforms.uRip.value[ri++ % NR].set((Math.random() - 0.5) * 22, -8 - Math.random() * 18, time, 0.7);
    }

    renderer.render(scene, camera);
    frames++;
    window.__terrainFrames = frames;

    // Adaptive quality: step the pixel ratio down when frames run long, back up when there is headroom.
    if (!q && dt > 0) {
      ft += (dt * 1000 - ft) * 0.05;
      slowFor = ft > 24 ? slowFor + dt : 0;
      fastFor = ft < 13 ? fastFor + dt : 0;
      if (slowFor > 1.2 && dpr > 0.7) { dpr = Math.max(0.7, dpr * 0.8); renderer.setPixelRatio(dpr); resize(); slowFor = 0; }
      if (fastFor > 4 && dpr < maxDpr) { dpr = Math.min(maxDpr, dpr * 1.15); renderer.setPixelRatio(dpr); resize(); fastFor = 0; }
    }
  }

  let raf = 0, last = 0;
  const tick = (now) => {
    const dt = Math.min(0.05, Math.max(0, (now - last) / 1000));
    last = now;
    frame(dt);
    raf = requestAnimationFrame(tick);
  };
  const start = () => { if (!raf) { last = performance.now(); raf = requestAnimationFrame(tick); } };
  const stop = () => { cancelAnimationFrame(raf); raf = 0; };
  document.addEventListener("visibilitychange", () => (document.hidden ? stop() : start()));
  start();
  requestAnimationFrame(() => host.classList.add("is-live"));

  return { setTheme, pulse };
}
