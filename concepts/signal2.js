// Concept · Signal 2 — telemetry terrain you can pulse, a skills spectrum analyzer,
// a project route tracer, a message composer with a live waveform, and a Ctrl/⌘K palette.
import { PERSON, SKILLS, PROJECTS, avg, esc, hasWebGL, reducedMotion } from './data.js';
import { renderCommon, smoothScroll, loop } from './common.js';

renderCommon();
const reduce = reducedMotion();
const $ = (id) => document.getElementById(id);
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const isMac = /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent);
$('cmd-kbd').textContent = isMac ? '⌘K' : 'Ctrl K';

// ---------- Hero readout: real counts, one tick per unit ----------
$('ro-list').innerHTML = PERSON.facts.map(([n, label], i) => {
  const count = parseInt(n, 10) || 0;
  return `<div><dt>${esc(label)}</dt><dd>${esc(n)}</dd>
    <span class="ro-dots" aria-hidden="true">${Array.from({ length: count }, (_, k) => `<i style="animation-delay:${300 + i * 120 + k * 45}ms"></i>`).join('')}</span></div>`;
}).join('');

// ---------- Skills: spectrum analyzer ----------
const spectrum = $('spectrum');
const analyzer = spectrum.closest('.analyzer');
const read = $('an-read');
const BARS = [];
spectrum.innerHTML = SKILLS.map((g, gi) => `
  <div class="band" data-g="${gi}">
    <div class="bars">${g.items.map(([n, v]) => {
      const i = BARS.push({ gi, n, v }) - 1;
      return `<button class="bar" type="button" data-i="${i}" tabindex="${i === 0 ? 0 : -1}" style="--v:${v}" aria-label="${esc(n)}, ${v}%, ${esc(g.group)}">
        <span class="fill"></span><span class="peak"></span><span class="val">${v}</span></button>`;
    }).join('')}</div>
    <button class="band-btn" type="button" data-g="${gi}" aria-pressed="false">${esc(g.group)}<small>avg ${avg(g)}%</small></button>
  </div>`).join('');
$('sr-skills').innerHTML = SKILLS.map((g) => `<li>${esc(g.group)}: ${g.items.map(([n, v]) => `${esc(n)} ${v}%`).join(', ')}</li>`).join('');
const barEls = [...spectrum.querySelectorAll('.bar')];
const fills = barEls.map((b) => b.querySelector('.fill'));
let activeBar = -1, band = -1;

const defaultRead = () => (band < 0
  ? `Strongest: <strong>ERPNext</strong> <b>90%</b>, <strong>Frappe</strong> <b>88%</b>, <strong>Python</strong> <b>88%</b>`
  : `<strong>${esc(SKILLS[band].group)}</strong> averages <b>${avg(SKILLS[band])}%</b> across ${SKILLS[band].items.map(([n]) => esc(n)).join(', ')}`);
function setBar(i) {
  activeBar = i;
  barEls.forEach((b, k) => b.classList.toggle('active', k === i));
  if (i < 0) { read.innerHTML = defaultRead(); return; }
  const b = BARS[i];
  read.innerHTML = `<strong>${esc(b.n)}</strong> <b>${b.v}%</b> · ${esc(SKILLS[b.gi].group)}`;
}
function setBand(g) {
  band = band === g ? -1 : g;
  spectrum.classList.toggle('filtered', band >= 0);
  spectrum.querySelectorAll('.band').forEach((el) => el.classList.toggle('on', +el.dataset.g === band));
  spectrum.querySelectorAll('.band-btn').forEach((el) => el.setAttribute('aria-pressed', String(+el.dataset.g === band)));
  setBar(-1);
}
spectrum.addEventListener('click', (e) => {
  const bb = e.target.closest('.band-btn'); if (bb) return setBand(+bb.dataset.g);
  const bar = e.target.closest('.bar'); if (bar) setBar(+bar.dataset.i);
});
spectrum.addEventListener('pointerover', (e) => { const bar = e.target.closest('.bar'); if (bar) setBar(+bar.dataset.i); });
spectrum.addEventListener('pointerleave', () => { if (!spectrum.contains(document.activeElement)) setBar(-1); });
spectrum.addEventListener('focusin', (e) => { const bar = e.target.closest('.bar'); if (bar) setBar(+bar.dataset.i); });
spectrum.addEventListener('focusout', (e) => { if (!spectrum.contains(e.relatedTarget)) setBar(-1); });
spectrum.addEventListener('keydown', (e) => {
  const bar = e.target.closest('.bar'); if (!bar) return;
  const i = +bar.dataset.i;
  const next = { ArrowRight: i + 1, ArrowUp: i + 1, ArrowLeft: i - 1, ArrowDown: i - 1, Home: 0, End: BARS.length - 1 }[e.key];
  if (next === undefined) return;
  e.preventDefault();
  const n = (next + BARS.length) % BARS.length;
  barEls[i].tabIndex = -1; barEls[n].tabIndex = 0; barEls[n].focus(); setBar(n);
});
setBar(-1);

// bars rise once when the analyzer is first seen; afterwards they shimmer just below their marker
let anOn = false, anStart = 0;
new IntersectionObserver(([e]) => {
  if (e.isIntersecting && !anOn) { anOn = true; anStart = performance.now(); analyzer.classList.add('live'); }
}, { threshold: 0.25 }).observe(analyzer);
function drawBars(now) {
  if (!anOn) return;
  const el = (now - anStart) / 1000;
  BARS.forEach((b, i) => {
    let g = reduce ? 1 : clamp((el - (i % 4) * 0.05 - b.gi * 0.06) / 0.9, 0, 1);
    g = 1 - Math.pow(1 - g, 3);
    const shimmer = reduce ? 0 : (0.5 + 0.5 * Math.sin(now / 1000 * (1.6 + (i % 5) * 0.37) + i * 1.7)) * 3.5 * g;
    fills[i].style.transform = `scaleY(${(((b.v - shimmer) / 100) * g).toFixed(4)})`;
  });
}

// ---------- Work: route tracer ----------
const ptabs = $('ptabs'), pbody = $('pbody'), nodesEl = $('nodes'), svg = $('pipe-svg'), ppanel = $('ppanel');
ptabs.innerHTML = PROJECTS.map((p, i) => `<button class="ptab" type="button" role="tab" id="pt-${i}" aria-controls="ppanel" aria-selected="${i === 0}" tabindex="${i === 0 ? 0 : -1}">
  <b>${esc(p.title)}</b><small>${esc(p.metric)}</small></button>`).join('');
const tabEls = [...ptabs.children];
let proj = -1, pipe = null;
const NS = 'http://www.w3.org/2000/svg';
function renderProject(i) {
  const p = PROJECTS[i];
  pbody.innerHTML = `<p class="pmetric">${esc(p.metric)}</p><h3>${esc(p.title)}</h3>
    <div class="pgrid"><div><h4>Problem</h4><p>${esc(p.problem)}</p></div><div><h4>Solution</h4><p>${esc(p.solution)}</p></div></div>`;
  nodesEl.innerHTML = p.route.map((r, k) => `<li class="node" data-k="${k}">${esc(r)}</li>`).join('');
  let note = ppanel.querySelector('.pipe-note');
  if (!note) { note = document.createElement('p'); note.className = 'pipe-note'; note.setAttribute('aria-live', 'polite'); $('pipe').after(note); }
  note.textContent = `${p.route.length} steps, from ${p.route[0]} to ${p.route[p.route.length - 1]}. Hover a step to inspect it.`;
  buildPipe();
}
function selectProject(i, focus = false) {
  if (i === proj) return;
  const first = proj < 0;
  proj = i;
  tabEls.forEach((t, k) => { t.setAttribute('aria-selected', String(k === i)); t.tabIndex = k === i ? 0 : -1; });
  ppanel.setAttribute('aria-labelledby', `pt-${i}`);
  if (focus) tabEls[i].focus();
  if (first || reduce) { renderProject(i); return; }
  pbody.classList.add('swap');
  setTimeout(() => { renderProject(i); pbody.classList.remove('swap'); }, 180);
}
ptabs.addEventListener('click', (e) => { const t = e.target.closest('.ptab'); if (t) selectProject(tabEls.indexOf(t)); });
ptabs.addEventListener('keydown', (e) => {
  const map = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 };
  let n;
  if (e.key in map) n = (proj + map[e.key] + PROJECTS.length) % PROJECTS.length;
  else if (e.key === 'Home') n = 0;
  else if (e.key === 'End') n = PROJECTS.length - 1;
  else return;
  e.preventDefault(); selectProject(n, true);
});
nodesEl.addEventListener('pointerover', (e) => { const n = e.target.closest('.node'); nodesEl.querySelectorAll('.node').forEach((x) => x.classList.toggle('hover', x === n)); });
nodesEl.addEventListener('pointerleave', () => nodesEl.querySelectorAll('.node').forEach((x) => x.classList.remove('hover')));

// a polyline through the node centres, with packets travelling along it
function buildPipe() {
  const nodes = [...nodesEl.children];
  const box = svg.getBoundingClientRect();
  const column = getComputedStyle(nodesEl).flexDirection === 'column';
  const pts = nodes.map((n) => {
    const r = n.getBoundingClientRect();
    return [column ? r.left - box.left + 16 : r.left - box.left + r.width / 2, r.top - box.top + r.height / 2];
  });
  const lens = [0];
  for (let k = 1; k < pts.length; k++) lens.push(lens[k - 1] + Math.hypot(pts[k][0] - pts[k - 1][0], pts[k][1] - pts[k - 1][1]));
  svg.innerHTML = '';
  const track = document.createElementNS(NS, 'polyline');
  track.setAttribute('class', 'track'); track.setAttribute('points', pts.map((p) => p.join(',')).join(' '));
  svg.append(track);
  const packets = [0, 1, 2].map(() => {
    const glow = document.createElementNS(NS, 'circle'); glow.setAttribute('r', 9); glow.setAttribute('class', 'packet-glow');
    const dot = document.createElementNS(NS, 'circle'); dot.setAttribute('r', 3.5); dot.setAttribute('class', 'packet');
    svg.append(glow, dot); return { glow, dot };
  });
  pipe = { nodes, pts, lens, total: lens[lens.length - 1] || 1, packets };
}
function drawPipe(now) {
  if (!pipe) return;
  const { pts, lens, total, packets, nodes } = pipe;
  const speed = 120; // px per second
  const hits = new Set();
  packets.forEach((pk, j) => {
    const d = reduce ? (total * j) / 3 : ((now / 1000) * speed + (total * j) / 3) % total;
    let k = 1; while (k < lens.length - 1 && lens[k] < d) k++;
    const seg = lens[k] - lens[k - 1] || 1, f = (d - lens[k - 1]) / seg;
    const x = pts[k - 1][0] + (pts[k][0] - pts[k - 1][0]) * f, y = pts[k - 1][1] + (pts[k][1] - pts[k - 1][1]) * f;
    for (const el of [pk.glow, pk.dot]) { el.setAttribute('cx', x.toFixed(1)); el.setAttribute('cy', y.toFixed(1)); }
    lens.forEach((L, n) => { if (Math.abs(L - d) < 18) hits.add(n); });
  });
  nodes.forEach((n, k) => n.classList.toggle('hit', hits.has(k)));
}
addEventListener('resize', () => { if (proj >= 0) buildPipe(); });
document.fonts?.ready.then(() => { if (proj >= 0) buildPipe(); });
selectProject(0);

// ---------- Contact: links + composer with a typing waveform ----------
const ARROW = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 17 17 7M8 7h9v9"/></svg>';
$('links').innerHTML = [
  ['Email', PERSON.email, `mailto:${PERSON.email}`],
  ['LinkedIn', PERSON.linkedin.replace('https://', ''), PERSON.linkedin],
  ['GitHub', PERSON.github.replace('https://', ''), PERSON.github],
  ['Schedule a call', 'Calendly', PERSON.calendly],
].map(([label, sub, href]) => `<li><a href="${href}"${href.startsWith('http') ? ' target="_blank" rel="noopener"' : ''}>
  <span class="left"><b>${esc(label)}</b><span>${esc(sub)}</span></span>${ARROW}</a></li>`).join('');

const form = $('composer'), nameEl = $('c-name'), msgEl = $('c-msg'), errEl = $('c-err');
const wave = $('wave'), wctx = wave.getContext('2d');
let energy = 0;
form.addEventListener('input', () => { energy = Math.min(1, energy + 0.35); if (msgEl.value.trim()) { msgEl.removeAttribute('aria-invalid'); errEl.hidden = true; } });
form.addEventListener('submit', (e) => {
  e.preventDefault();
  const msg = msgEl.value.trim();
  if (!msg) { msgEl.setAttribute('aria-invalid', 'true'); errEl.hidden = false; msgEl.focus(); return; }
  const name = nameEl.value.trim();
  const subject = name ? `Portfolio enquiry from ${name}` : 'Portfolio enquiry';
  energy = 1;
  location.href = `mailto:${PERSON.email}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(msg + (name ? `\n\n— ${name}` : ''))}`;
});
function drawWave(now) {
  const dpr = Math.min(devicePixelRatio, 2), w = wave.clientWidth, h = wave.clientHeight;
  if (wave.width !== Math.round(w * dpr)) { wave.width = Math.round(w * dpr); wave.height = Math.round(h * dpr); }
  wctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  wctx.clearRect(0, 0, w, h);
  const t = reduce ? 0 : now / 1000;
  const a = 2 + energy * (h * 0.38);
  const draw = (alpha, phase, k) => {
    wctx.beginPath();
    for (let x = 0; x <= w; x += 3) {
      const u = x / w, env = Math.sin(u * Math.PI);
      const y = h / 2 + Math.sin(u * 26 + t * 5 + phase) * a * env * k + Math.sin(u * 61 - t * 8) * a * 0.25 * env * energy;
      x ? wctx.lineTo(x, y) : wctx.moveTo(x, y);
    }
    wctx.strokeStyle = `rgba(255,122,61,${alpha})`; wctx.lineWidth = 1.5; wctx.stroke();
  };
  draw(0.25, 1.2, 0.6); draw(0.9, 0, 1);
  energy *= reduce ? 0 : 0.965;
}

// ---------- Command palette ----------
const cmd = $('cmd'), cmdInput = $('cmd-input'), cmdList = $('cmd-list');
const COMMANDS = [
  ['Skills', 'Section', () => go('#skills')], ['Work', 'Section', () => go('#work')], ['Contact', 'Section', () => go('#contact')], ['Top', 'Section', () => go('#top')],
  ...PROJECTS.map((p, i) => [p.title, 'Project', () => { go('#work'); selectProject(i); }]),
  ['Email Ayush', 'Link', () => { location.href = `mailto:${PERSON.email}`; }],
  ['LinkedIn', 'Link', () => open(PERSON.linkedin, '_blank', 'noopener')],
  ['GitHub', 'Link', () => open(PERSON.github, '_blank', 'noopener')],
  ['Schedule a call', 'Link', () => open(PERSON.calendly, '_blank', 'noopener')],
  ['Download resume', 'File', () => { const a = document.createElement('a'); a.href = PERSON.resume; a.download = 'Ayush_Kumar_Resume.pdf'; a.click(); }],
];
let results = COMMANDS, sel = 0, lastFocus = null;
function go(hash) { document.querySelector(hash).scrollIntoView({ behavior: reduce ? 'auto' : 'smooth' }); }
function renderCmd() {
  const q = cmdInput.value.trim().toLowerCase();
  results = COMMANDS.filter(([label, kind]) => `${label} ${kind}`.toLowerCase().includes(q));
  sel = clamp(sel, 0, Math.max(0, results.length - 1));
  cmdList.innerHTML = results.length
    ? results.map(([label, kind], i) => `<li role="option" id="co-${i}" aria-selected="${i === sel}" data-i="${i}"><span>${esc(label)}</span><small>${kind}</small></li>`).join('')
    : '<li class="empty" role="option" aria-disabled="true">No matches</li>';
  cmdInput.setAttribute('aria-activedescendant', results.length ? `co-${sel}` : '');
  cmdList.querySelector('[aria-selected="true"]')?.scrollIntoView({ block: 'nearest' });
}
function openCmd() { lastFocus = document.activeElement; cmdInput.value = ''; sel = 0; renderCmd(); cmd.showModal(); cmdInput.focus(); }
function run(i) { const c = results[i]; if (!c) return; cmd.close(); c[2](); }
$('cmd-open').addEventListener('click', openCmd);
addEventListener('keydown', (e) => { if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); cmd.open ? cmd.close() : openCmd(); } });
cmdInput.addEventListener('input', () => { sel = 0; renderCmd(); });
cmdInput.addEventListener('keydown', (e) => {
  if (e.key === 'ArrowDown') { e.preventDefault(); sel = (sel + 1) % Math.max(1, results.length); renderCmd(); }
  else if (e.key === 'ArrowUp') { e.preventDefault(); sel = (sel - 1 + results.length) % Math.max(1, results.length); renderCmd(); }
  else if (e.key === 'Enter') { e.preventDefault(); run(sel); }
});
cmdList.addEventListener('click', (e) => { const li = e.target.closest('[data-i]'); if (li) run(+li.dataset.i); });
cmd.addEventListener('click', (e) => { if (e.target === cmd) cmd.close(); });
cmd.addEventListener('close', () => { if (lastFocus && document.contains(lastFocus)) lastFocus.focus?.(); });

// ---------- UI loop ----------
const workSec = $('work'), contactSec = $('contact');
const vis = { work: false, contact: false };
new IntersectionObserver((es) => es.forEach((e) => { vis[e.target.id] = e.isIntersecting; }), { rootMargin: '100px' }).observe(workSec);
new IntersectionObserver((es) => es.forEach((e) => { vis[e.target.id] = e.isIntersecting; }), { rootMargin: '100px' }).observe(contactSec);
loop(() => {
  const now = performance.now();
  drawBars(now);
  if (vis.work) drawPipe(now);
  if (vis.contact) drawWave(now);
});

// ---------- 3D terrain with pulses, pointer light and a scan band ----------
const host = $('bg3d');
if (hasWebGL() && !navigator.connection?.saveData) {
  const idle = window.requestIdleCallback || ((f) => setTimeout(f, 200));
  idle(() => import('../vendor/three.module.min.js').then(startTerrain));
}

function startTerrain(THREE) {
  const renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.75));
  renderer.setClearColor('#0c0e11');
  host.appendChild(renderer.domElement);
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(42, 1, 0.1, 100);

  const X0 = -22, X1 = 22, Z0 = -38, Z1 = 5, COLS = 220, ROWS = 120, NR = 6;
  const uniforms = {
    uTravel: { value: 0 }, uTime: { value: 0 }, uAmp: { value: 1 }, uDim: { value: 1 },
    uRip: { value: Array.from({ length: NR }, () => new THREE.Vector4(0, 0, -100, 0)) },
    uPtr: { value: new THREE.Vector3(0, 0, -100) }, uScan: { value: -100 },
    uLine: { value: new THREE.Color('#7f8b97') }, uHot: { value: new THREE.Color('#ff7a3d') }, uBg: { value: new THREE.Color('#0c0e11') },
  };
  const HEIGHT = /* glsl */`
    uniform float uTravel, uTime, uAmp; uniform vec4 uRip[${NR}];
    float ripple(vec2 p){
      float r = 0.0;
      for (int i = 0; i < ${NR}; i++) {
        float age = uTime - uRip[i].z;
        if (age < 0.0 || age > 4.0) continue;
        float d = distance(p, uRip[i].xy);
        float front = age * 7.0;
        r += exp(-pow(d - front, 2.0) * 1.4) * exp(-age * 0.9) * uRip[i].w;
      }
      return r;
    }
    float height(vec2 p){
      float z = p.y - uTravel;
      float h = sin(p.x * 0.33 + z * 0.24) * 0.6 + sin(p.x * 0.92 - z * 0.52 + 1.3) * 0.32
              + sin(p.x * 2.1 + z * 1.27) * 0.11 + sin(z * 0.77 + p.x * 0.14) * 0.36;
      float env = exp(-p.x * p.x / 46.0) * 1.35 + 0.18;
      float spike = pow(max(0.0, sin(z * 0.41 + p.x * 0.09)), 18.0) * exp(-p.x * p.x / 10.0) * 1.6;
      return (max(h, -0.5) * env + spike) * uAmp + ripple(p) * 0.9;
    }`;

  const surfGeo = new THREE.PlaneGeometry(X1 - X0, Z1 - Z0, COLS, ROWS);
  surfGeo.rotateX(-Math.PI / 2); surfGeo.translate((X0 + X1) / 2, 0, (Z0 + Z1) / 2);
  const surf = new THREE.Mesh(surfGeo, new THREE.ShaderMaterial({
    uniforms, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1,
    vertexShader: HEIGHT + `void main(){ vec3 p = position; p.y = height(p.xz); gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0); }`,
    fragmentShader: `uniform vec3 uBg; void main(){ gl_FragColor = vec4(uBg, 1.0);\n#include <colorspace_fragment>\n}`,
  }));
  scene.add(surf);

  const pts = [];
  for (let r = 0; r <= ROWS; r++) {
    const z = Z0 + ((Z1 - Z0) * r) / ROWS;
    for (let c = 0; c < COLS; c++) pts.push(X0 + ((X1 - X0) * c) / COLS, 0, z, X0 + ((X1 - X0) * (c + 1)) / COLS, 0, z);
  }
  const lineGeo = new THREE.BufferGeometry();
  lineGeo.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
  const lines = new THREE.LineSegments(lineGeo, new THREE.ShaderMaterial({
    uniforms, transparent: true,
    vertexShader: HEIGHT + `
      varying float vH; varying float vZ; varying float vRip; varying vec2 vXZ;
      void main(){ vec3 p = position; vRip = ripple(p.xz); p.y = height(p.xz) + 0.004; vH = p.y - vRip * 0.9; vZ = p.z; vXZ = p.xz;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0); }`,
    fragmentShader: `
      uniform vec3 uLine, uHot, uBg, uPtr; uniform float uDim, uScan;
      varying float vH; varying float vZ; varying float vRip; varying vec2 vXZ;
      void main(){
        float fade = smoothstep(-38.0, -12.0, vZ) * (1.0 - smoothstep(1.5, 4.5, vZ));
        float hot = smoothstep(1.15, 1.75, vH) * (0.35 + 0.65 * uDim);
        float light = exp(-dot(vXZ - uPtr.xz, vXZ - uPtr.xz) / 10.0) * uPtr.y;      // pointer as a soft lamp
        float scan = exp(-pow(vZ - uScan, 2.0) * 0.9) * 0.55;                       // slow sweeping band
        float rip = clamp(vRip, 0.0, 1.0);
        vec3 col = mix(uLine, uHot, clamp(hot + rip * 0.9, 0.0, 1.0));
        col += vec3(0.35, 0.38, 0.42) * light + uHot * scan * 0.5;
        float k = fade * (uDim * (0.6 + hot * 0.4) + light * 0.8 + scan * 0.35 + rip * 0.8);
        gl_FragColor = vec4(mix(uBg, col, clamp(k, 0.0, 1.0)), 1.0);
        #include <colorspace_fragment>
      }`,
  }));
  lines.frustumCulled = surf.frustumCulled = false;
  scene.add(lines);

  const resize = () => { renderer.setSize(innerWidth, innerHeight, false); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); };
  addEventListener('resize', resize); resize();

  // pointer → point on the ground plane
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2(), plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), hit = new THREE.Vector3();
  const ptr = { x: 0, tx: 0, has: false, light: 0, cx: 0, cy: 0 };
  const groundAt = (cx, cy) => { ndc.set((cx / innerWidth) * 2 - 1, -(cy / innerHeight) * 2 + 1); ray.setFromCamera(ndc, camera); return ray.ray.intersectPlane(plane, hit); };
  addEventListener('pointermove', (e) => { ptr.tx = e.clientX / innerWidth - 0.5; ptr.cx = e.clientX; ptr.cy = e.clientY; ptr.has = e.pointerType === 'mouse'; }, { passive: true });
  document.addEventListener('pointerleave', () => { ptr.has = false; });

  let time = 0, ri = 0;
  const INTERACTIVE = 'a, button, input, textarea, label, dialog, .panel, .ptabs, h1, h2, h3, p, li, kbd';
  addEventListener('pointerdown', (e) => {
    if (reduce || e.button > 0 || e.target.closest(INTERACTIVE)) return;
    if (!groundAt(e.clientX, e.clientY)) return;
    uniforms.uRip.value[ri % NR].set(hit.x, hit.z, time, 1.1);
    ri++;
  });

  const scroll = smoothScroll(reduce ? 1000 : 5);
  loop((dt) => {
    if (!reduce) time += dt;
    uniforms.uTime.value = time;
    const y = scroll.step(dt);
    const p = y / Math.max(1, document.documentElement.scrollHeight - innerHeight);
    uniforms.uTravel.value = y * 0.007 + time * 0.3;
    uniforms.uAmp.value = 0.9 + Math.sin(p * Math.PI) * 0.35;
    uniforms.uDim.value = 1 - Math.min(1, y / innerHeight) * 0.62;
    uniforms.uScan.value = reduce ? -100 : -38 + ((time * 4.5) % 48);
    ptr.x += (ptr.tx - ptr.x) * (1 - Math.exp(-2.5 * dt));
    camera.position.set(ptr.x * 1.2, 3.1 - p * 1.1, 6);
    camera.lookAt(ptr.x * 0.4, -0.4 + p * 0.5, -14);
    camera.updateMatrixWorld();
    ptr.light += ((ptr.has ? 1 : 0) - ptr.light) * (1 - Math.exp(-4 * dt));
    if (ptr.has && groundAt(ptr.cx, ptr.cy)) uniforms.uPtr.value.set(hit.x, ptr.light, hit.z);
    else uniforms.uPtr.value.y = ptr.light;
    renderer.render(scene, camera);
  });
}
