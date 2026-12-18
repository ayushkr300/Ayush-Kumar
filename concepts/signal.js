// Concept 3 · Signal — a terrain of signal lines you glide over as you scroll,
// a drag-to-spin skill sphere, and a pinned rail that slides the projects past in 3D.
import { SKILLS, PROJECTS, avg, esc, hasWebGL, reducedMotion } from './data.js';
import { renderCommon, reveal, smoothScroll, loop } from './common.js';

renderCommon();
const reduce = reducedMotion();

// ---------- Skills: chips, detail, sphere ----------
const chips = document.getElementById('chips');
const detail = document.getElementById('detail');
const sphere = document.getElementById('sphere');
document.getElementById('sr-skills').innerHTML = SKILLS.map((g) => `<li>${esc(g.group)}: ${g.items.map(([n, v]) => `${esc(n)} ${v}%`).join(', ')}</li>`).join('');

chips.innerHTML = `<button class="chip" type="button" data-g="-1" aria-pressed="true">All</button>` +
  SKILLS.map((g, i) => `<button class="chip" type="button" data-g="${i}" aria-pressed="false">${esc(g.group)}</button>`).join('');

const ITEMS = [];
SKILLS.forEach((g, gi) => g.items.forEach(([name, v]) => ITEMS.push({ gi, name, v })));
// Spread each group's four skills next to each other on the sphere so a group can face the viewer
ITEMS.forEach((it, i) => {
  const k = i + 0.5, n = ITEMS.length;
  const phi = Math.acos(1 - (2 * k) / n), th = Math.PI * (1 + Math.sqrt(5)) * k;
  it.p = [Math.cos(th) * Math.sin(phi), Math.cos(phi), Math.sin(th) * Math.sin(phi)];
  const el = document.createElement('span');
  el.innerHTML = `${esc(it.name)}<small>${it.v}%</small>`;
  el.style.fontSize = `${(0.78 + ((it.v - 60) / 30) * 0.6).toFixed(2)}rem`;
  sphere.appendChild(el);
  it.el = el;
});

const rot = { ry: 0.4, rx: -0.25, vy: 0, vx: 0, target: null };
let focusGroup = -1;
function setGroup(g) {
  focusGroup = g;
  [...chips.children].forEach((c) => c.setAttribute('aria-pressed', String(+c.dataset.g === g)));
  ITEMS.forEach((it) => { it.el.classList.toggle('hot', g >= 0 && it.gi === g); it.el.classList.toggle('dim', g >= 0 && it.gi !== g); });
  if (g < 0) {
    const top = [...ITEMS].sort((a, b) => b.v - a.v).slice(0, 5);
    detail.innerHTML = `<h3>All disciplines</h3><p class="all" style="margin-top:12px">Strongest today: ${top.map((t) => `<strong>${esc(t.name)}</strong> ${t.v}%`).join(', ')}.</p>
      <p class="all" style="margin-top:12px">Technologies I work with daily: ERPNext, AWS, Docker, Python, React, MySQL, OpenAI, Node.js, PostgreSQL, Laravel, JavaScript, IoT.</p>`;
    rot.target = null;
    return;
  }
  const grp = SKILLS[g];
  detail.innerHTML = `<h3>${esc(grp.group)}<span>avg ${avg(grp)}%</span></h3>
    <ul>${grp.items.map(([n, v]) => `<li><span>${esc(n)}</span><i style="--w:${v}"></i><b>${v}%</b></li>`).join('')}</ul>`;
  // bring the group's centre to the front
  const c = [0, 0, 0];
  ITEMS.filter((it) => it.gi === g).forEach((it) => { c[0] += it.p[0]; c[1] += it.p[1]; c[2] += it.p[2]; });
  const ry = Math.atan2(-c[0], c[2]);
  const rx = Math.atan2(c[1], Math.hypot(c[0], c[2]));
  rot.target = { ry: rot.ry + wrap(ry - rot.ry), rx };
}
chips.addEventListener('click', (e) => { const b = e.target.closest('.chip'); if (b) setGroup(+b.dataset.g); });
setGroup(-1);

// drag with inertia
let drag = null;
sphere.addEventListener('pointerdown', (e) => {
  if (drag) return;
  drag = { id: e.pointerId, x: e.clientX, y: e.clientY, t: performance.now() };
  sphere.setPointerCapture(e.pointerId); sphere.classList.add('drag'); rot.target = null;
});
sphere.addEventListener('pointermove', (e) => {
  if (!drag || e.pointerId !== drag.id) return;
  const now = performance.now(), dt = Math.max(1, now - drag.t);
  const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
  rot.ry += dx * 0.008; rot.rx = clamp(rot.rx + dy * 0.008, -1.2, 1.2);
  rot.vy = (dx * 0.008) / (dt / 1000); rot.vx = (dy * 0.008) / (dt / 1000);
  Object.assign(drag, { x: e.clientX, y: e.clientY, t: now });
});
const end = (e) => { if (drag && e.pointerId === drag.id) { drag = null; sphere.classList.remove('drag'); } };
sphere.addEventListener('pointerup', end); sphere.addEventListener('pointercancel', end);

function drawSphere(dt) {
  if (rot.target) {
    const k = 1 - Math.exp(-6 * dt);
    rot.ry += (rot.target.ry - rot.ry) * k; rot.rx += (rot.target.rx - rot.rx) * k;
    rot.vx = rot.vy = 0;
  } else if (!drag) {
    rot.ry += rot.vy * dt; rot.rx = clamp(rot.rx + rot.vx * dt, -1.2, 1.2);
    const f = Math.exp(-3 * dt); rot.vy *= f; rot.vx *= f;
    if (!reduce && Math.abs(rot.vy) < 0.15) rot.ry += 0.15 * dt;
  }
  const R = sphere.clientWidth * 0.4;
  const cy = Math.cos(rot.ry), sy = Math.sin(rot.ry), cx = Math.cos(rot.rx), sx = Math.sin(rot.rx);
  for (const it of ITEMS) {
    const [x, y, z] = it.p;
    const x1 = x * cy + z * sy, z1 = -x * sy + z * cy;
    const y2 = y * cx - z1 * sx, z2 = y * sx + z1 * cx;
    const s = 0.62 + (z2 + 1) * 0.24;
    it.el.style.transform = `translate(-50%, -50%) translate3d(${(x1 * R).toFixed(1)}px, ${(-y2 * R).toFixed(1)}px, 0) scale(${s.toFixed(3)})`;
    it.el.style.opacity = (0.18 + (z2 + 1) * 0.41).toFixed(3);
    it.el.style.zIndex = Math.round((z2 + 1) * 100);
  }
}

// ---------- Work rail ----------
const rail = document.getElementById('work');
const track = document.getElementById('track');
const bar = document.getElementById('rail-bar');
track.innerHTML = PROJECTS.map((p) => `
  <article class="card">
    <p class="metric">${esc(p.metric)}</p>
    <h3>${esc(p.title)}</h3>
    <p><strong>Problem.</strong> ${esc(p.problem)}</p>
    <p><strong>Solution.</strong> ${esc(p.solution)}</p>
    <ul class="route" aria-label="Data route">${p.route.map((r) => `<li>${esc(r)}</li>`).join('')}</ul>
  </article>`).join('');
const cards = [...track.children];
let travel = 0;
const sizeRail = () => { travel = Math.max(0, track.scrollWidth - innerWidth); rail.style.height = `${innerHeight + travel}px`; };
addEventListener('resize', sizeRail); sizeRail();
document.fonts?.ready.then(sizeRail);

function drawRail() {
  const r = rail.getBoundingClientRect();
  const p = clamp(-r.top / Math.max(1, r.height - innerHeight), 0, 1);
  track.style.transform = `translate3d(${(-p * travel).toFixed(1)}px, 0, 0)`;
  bar.style.transform = `scaleX(${p.toFixed(4)})`;
  if (r.bottom < 0 || r.top > innerHeight) return;
  for (const c of cards) {
    const b = c.getBoundingClientRect();
    const d = clamp((b.left + b.width / 2 - innerWidth / 2) / innerWidth, -1, 1);
    c.style.transform = reduce ? '' : `rotateY(${(-d * 18).toFixed(2)}deg) translateZ(${(-Math.abs(d) * 110).toFixed(1)}px)`;
    c.style.opacity = (1 - Math.abs(d) * 0.4).toFixed(3);
  }
}

reveal();
loop((dt) => { drawSphere(dt); drawRail(); });

// ---------- 3D terrain ----------
const host = document.getElementById('bg3d');
if (hasWebGL() && !navigator.connection?.saveData) {
  const idle = window.requestIdleCallback || ((f) => setTimeout(f, 200));
  idle(() => import('../vendor/three.module.min.js').then(start));
}

function start(THREE) {
  const renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.75));
  renderer.setClearColor('#0c0e11');
  host.appendChild(renderer.domElement);
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(42, 1, 0.1, 100);

  const X0 = -22, X1 = 22, Z0 = -38, Z1 = 5, COLS = 220, ROWS = 120;
  const HEIGHT = /* glsl */`
    uniform float uTravel, uAmp;
    float height(vec2 p){
      float z = p.y - uTravel;
      float h = sin(p.x * 0.33 + z * 0.24) * 0.6
              + sin(p.x * 0.92 - z * 0.52 + 1.3) * 0.32
              + sin(p.x * 2.1 + z * 1.27) * 0.11
              + sin(z * 0.77 + p.x * 0.14) * 0.36;
      float env = exp(-p.x * p.x / 46.0) * 1.35 + 0.18;
      float spike = pow(max(0.0, sin(z * 0.41 + p.x * 0.09)), 18.0) * exp(-p.x * p.x / 10.0) * 1.6;
      return (max(h, -0.5) * env + spike) * uAmp;
    }`;
  const uniforms = {
    uTravel: { value: 0 }, uAmp: { value: 1 },
    uLine: { value: new THREE.Color('#7f8b97') }, uDim: { value: 1 }, uHot: { value: new THREE.Color('#ff7a3d') }, uBg: { value: new THREE.Color('#0c0e11') },
  };

  // Hidden-line terrain: an opaque surface in the background colour, lines drawn just above it
  const surfGeo = new THREE.PlaneGeometry(X1 - X0, Z1 - Z0, COLS, ROWS);
  surfGeo.rotateX(-Math.PI / 2); surfGeo.translate((X0 + X1) / 2, 0, (Z0 + Z1) / 2);
  const surf = new THREE.Mesh(surfGeo, new THREE.ShaderMaterial({
    uniforms, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1,
    vertexShader: HEIGHT + `void main(){ vec3 p = position; p.y = height(p.xz); gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0); }`,
    fragmentShader: `uniform vec3 uBg; void main(){ gl_FragColor = vec4(uBg, 1.0);
#include <colorspace_fragment>
}`,
  }));
  scene.add(surf);

  const pts = [];
  for (let r = 0; r <= ROWS; r++) {
    const z = Z0 + ((Z1 - Z0) * r) / ROWS;
    for (let c = 0; c < COLS; c++) {
      const xa = X0 + ((X1 - X0) * c) / COLS, xb = X0 + ((X1 - X0) * (c + 1)) / COLS;
      pts.push(xa, 0, z, xb, 0, z);
    }
  }
  const lineGeo = new THREE.BufferGeometry();
  lineGeo.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
  const lines = new THREE.LineSegments(lineGeo, new THREE.ShaderMaterial({
    uniforms, transparent: true,
    vertexShader: HEIGHT + `
      varying float vH; varying float vZ;
      void main(){ vec3 p = position; p.y = height(p.xz) + 0.004; vH = p.y; vZ = p.z;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0); }`,
    fragmentShader: `
      uniform vec3 uLine, uHot, uBg; uniform float uDim; varying float vH; varying float vZ;
      void main(){
        float fade = smoothstep(-38.0, -12.0, vZ) * (1.0 - smoothstep(1.5, 4.5, vZ));
        float hot = smoothstep(1.15, 1.75, vH);
        vec3 col = mix(uLine, uHot, hot);
        gl_FragColor = vec4(mix(uBg, col, fade * uDim * (0.6 + hot * 0.4)), 1.0);
        #include <colorspace_fragment>
      }`,
  }));
  lines.frustumCulled = surf.frustumCulled = false;
  scene.add(lines);

  const resize = () => { renderer.setSize(innerWidth, innerHeight, false); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); };
  addEventListener('resize', resize); resize();
  const scroll = smoothScroll(reduce ? 1000 : 5);
  const ptr = { x: 0, tx: 0 };
  addEventListener('pointermove', (e) => { ptr.tx = e.clientX / innerWidth - 0.5; }, { passive: true });
  let time = 0;

  loop((dt) => {
    if (!reduce) time += dt;
    const y = scroll.step(dt);
    const doc = Math.max(1, document.documentElement.scrollHeight - innerHeight);
    const p = y / doc; // 0..1 through the page
    uniforms.uTravel.value = y * 0.007 + time * 0.35;
    // calmer under the skills, taller ridges under the work rail, settled at contact
    uniforms.uAmp.value = 0.9 + Math.sin(p * Math.PI) * 0.35;
    // full strength over the hero, quieter behind reading sections
    uniforms.uDim.value = 1 - Math.min(1, y / innerHeight) * 0.45;
    ptr.x += (ptr.tx - ptr.x) * (1 - Math.exp(-2.5 * dt));
    // camera dips lower as you go deeper, like flying in
    const camY = 3.1 - p * 1.1;
    camera.position.set(ptr.x * 1.2, camY, 6);
    camera.lookAt(ptr.x * 0.4, -0.4 + p * 0.5, -14);
    renderer.render(scene, camera);
  });
}

function clamp(v, a, b) { return Math.min(b, Math.max(a, v)); }
function wrap(a) { return Math.atan2(Math.sin(a), Math.cos(a)); }
