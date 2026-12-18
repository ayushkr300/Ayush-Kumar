// Concept · Jelly — page behaviour. The gel itself lives in jelly-gl.js.
import { SKILLS, PROJECTS, avg, esc, hasWebGL, reducedMotion } from './data.js';
import { renderCommon, reveal, loop } from './common.js';

renderCommon();
const reduce = reducedMotion();
const fine = matchMedia('(hover: hover) and (pointer: fine)').matches;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const $ = (id) => document.getElementById(id);
function spring(v = 0, k = 200, c = 12) {
  return { v, vel: 0, target: v, k, c, step(dt) { this.vel += (-this.k * (this.v - this.target) - this.c * this.vel) * dt; this.v += this.vel * dt; return this.v; } };
}

// Section colours: [background, jelly, ink]
const THEMES = [
  ['#ffab6e', '#ff5c1a', '#3a1505'], // apricot
  ['#86dcc2', '#0f9f7c', '#053a2c'], // mint
  ['#a9cdfd', '#2f6fe6', '#0b2350'], // sky
  ['#ffbcc6', '#ec4565', '#4a0b19'], // blush
  ['#ffdc73', '#eea000', '#3b2a00'], // butter
  ['#cbe97e', '#62a80f', '#1f3700'], // lime
  ['#ffab6e', '#ff5c1a', '#3a1505'], // apricot again for contact
];
const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const THEME_RGB = THEMES.map((t) => t.map(hex));

const ROLES = [
  { tab: 'ERP', word: 'ERP', shape: 'stack', title: 'ERPNext / Frappe',
    text: 'Deep expertise in the entire Frappe stack — from DocType design to portal development and workflow automation.',
    items: ['Custom Apps', 'Custom DocTypes', 'Portal Development', 'API Integration', 'Workflow Automation', 'Permission Systems', 'Print Formats', 'Reports & Dashboards'] },
  { tab: 'AI', word: 'AI', shape: 'chat', title: 'Building with AI',
    text: 'I don’t just use AI tools — I build the layer that connects them to real business systems.',
    items: ['MCP Protocol', 'AI Agents', 'OpenAI / Gemini', 'RAG Systems', 'Prompt Engineering', 'Tool Calling', 'Agent Orchestration', 'ERP AI Integration'] },
  { tab: 'Factory', word: 'Factory', shape: 'gear', title: 'Factory floor to cloud',
    text: 'Building the bridge between physical manufacturing systems and modern software infrastructure.',
    items: ['KUKA Welding Robot Integration', 'Telemetry Data Collection Pipelines', 'Production Monitoring Dashboards', 'Real-Time Anomaly Alerting', 'IoT → AWS Cloud Pipelines', 'Automated Shift Reports', 'FTP/SFTP Data Transfer Systems'] },
  { tab: 'Cloud', word: 'Cloud', shape: 'cloud', title: 'Cloud-native mindset',
    text: 'AWS isn’t just a hosting layer to me — I design for Lambda, S3, SNS, and CloudWatch from the start, not as a migration afterthought.',
    items: ['AWS', 'Lambda', 'S3', 'SNS', 'CloudWatch', 'Docker'] },
];
const GROUP_COLORS = ['#ff6a2b', '#f5b22e', '#17b28f', '#4f86f0', '#ef5f86', '#8cc63a'];

// ---------- Squish: every pressable thing is gel ----------
const SQUISH = '.gbtn, .chip, .jl, .role-tabs button, .facts div, .why-grid .dot';
const wob = (a) => [
  { transform: `scale(${1 + a}, ${1 - a})` }, { transform: `scale(${1 - a * 0.8}, ${1 + a * 0.8})` },
  { transform: `scale(${1 + a * 0.4}, ${1 - a * 0.4})` }, { transform: `scale(${1 - a * 0.15}, ${1 + a * 0.15})` }, { transform: 'scale(1, 1)' },
];
const wobble = (el, a = 0.08, ms = 640) => { if (!reduce) el.animate(wob(a), { duration: ms, easing: 'cubic-bezier(0.23, 1, 0.32, 1)' }); };
document.addEventListener('pointerdown', (e) => {
  const el = e.target.closest(SQUISH); if (!el || reduce) return;
  const press = el.animate([{ transform: 'scale(1, 1)' }, { transform: 'scale(1.08, 0.88)' }], { duration: 110, easing: 'cubic-bezier(0.23, 1, 0.32, 1)', fill: 'forwards' });
  const up = () => { press.cancel(); wobble(el, 0.08, 720); el.removeEventListener('pointerup', up); el.removeEventListener('pointerleave', up); };
  el.addEventListener('pointerup', up); el.addEventListener('pointerleave', up);
});
if (fine) document.addEventListener('pointerover', (e) => { const el = e.target.closest(SQUISH); if (el && !el.contains(e.relatedTarget)) wobble(el, 0.045, 560); });

// ---------- Big puffy word behind the jelly ----------
const word = $('bigword-text');
let wordNow = null;
const wordY = spring(0.55, 60, 12);
function setWord(text, y) {
  if (y != null) wordY.target = y;
  if (text === wordNow) return;
  wordNow = text;
  if (!text) { word.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 180, fill: 'forwards' }); return; }
  word.innerHTML = [...text].map((c) => `<i>${esc(c)}</i>`).join('');
  word.style.fontSize = '100px';
  const w = word.scrollWidth || 1;
  const size = Math.min(((innerWidth * 0.92) / w) * 100, innerHeight * 0.4, 420);
  word.style.fontSize = `${size.toFixed(0)}px`;
  word.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 160, fill: 'forwards' });
  if (!reduce) [...word.children].forEach((ch, i) => ch.animate([
    { transform: 'translateY(30%) scale(0.6, 1.3)', opacity: 0 },
    { transform: 'translateY(-4%) scale(1.12, 0.88)', opacity: 1, offset: 0.45 },
    { transform: 'scale(0.96, 1.04)', offset: 0.72 }, { transform: 'none', opacity: 1 },
  ], { duration: 760, delay: i * 45, easing: 'cubic-bezier(0.23, 1, 0.32, 1)', fill: 'backwards' }));
}
addEventListener('resize', () => { const t = wordNow; wordNow = null; setWord(t); });

// ---------- Roles ----------
const rolesEl = $('roles');
const tabs = $('role-tabs');
const card = $('role-card');
tabs.innerHTML = ROLES.map((r, i) => `<button type="button" role="tab" id="role-tab-${i}" aria-controls="role-card" aria-selected="false" tabindex="-1">${esc(r.tab)}</button>`).join('');
let role = -1;
function showRole(i) {
  if (i === role) return;
  const first = role < 0; role = i;
  [...tabs.children].forEach((b, k) => { b.setAttribute('aria-selected', String(k === i)); b.tabIndex = k === i ? 0 : -1; });
  card.setAttribute('aria-labelledby', `role-tab-${i}`);
  const r = ROLES[i];
  const html = `<h3>${esc(r.title)}</h3><p>${esc(r.text)}</p><ul>${r.items.map((t) => `<li>${esc(t)}</li>`).join('')}</ul>`;
  if (first || reduce) { card.innerHTML = html; return; }
  card.classList.add('swap');
  setTimeout(() => { card.innerHTML = html; card.classList.remove('swap'); }, 170);
}
const scrollToRole = (i) => {
  const top = rolesEl.getBoundingClientRect().top + scrollY, span = rolesEl.offsetHeight - innerHeight;
  scrollTo({ top: top + span * ((i + 0.5) / ROLES.length), behavior: reduce ? 'auto' : 'smooth' });
};
tabs.addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) scrollToRole([...tabs.children].indexOf(b)); });
tabs.addEventListener('keydown', (e) => {
  const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (!d) return;
  e.preventDefault(); const n = (role + d + ROLES.length) % ROLES.length; showRole(n); tabs.children[n].focus(); scrollToRole(n);
});
showRole(0);

// ---------- Skills: chips, bars, bubble pit ----------
const chipsEl = $('chips');
const bars = $('bars');
$('sr-skills').innerHTML = SKILLS.map((g) => `<li>${esc(g.group)}: ${g.items.map(([n, v]) => `${esc(n)} ${v}%`).join(', ')}</li>`).join('');
chipsEl.innerHTML = `<button class="chip" type="button" data-g="-1" aria-pressed="true"><i style="--c:conic-gradient(${GROUP_COLORS.join(',')})"></i>All</button>` +
  SKILLS.map((g, i) => `<button class="chip" type="button" data-g="${i}" aria-pressed="false" style="--c:${GROUP_COLORS[i]}"><i></i>${esc(g.group)}</button>`).join('');
let focus = -1;
const pit = { items: [], W: 0, H: 0, running: false };
function setFocus(g) {
  focus = g;
  [...chipsEl.children].forEach((c) => c.setAttribute('aria-pressed', String(+c.dataset.g === g)));
  const rows = g < 0 ? SKILLS.map((s, i) => [s.group, avg(s), GROUP_COLORS[i], 'avg ']) : SKILLS[g].items.map(([n, v]) => [n, v, GROUP_COLORS[g], '']);
  bars.innerHTML = rows.map(([n, v, c, pre], i) => `<div class="bar" style="--c:${c}"><header><span>${esc(n)}</span><b>${pre}${v}%</b></header><div class="track"><div class="fill" style="--w:${v};animation-delay:${i * 60}ms"></div></div></div>`).join('');
  pit.items.forEach((it) => { it.vy -= 160 + Math.random() * 140; it.w.vel += 2; });
}
chipsEl.addEventListener('click', (e) => { const b = e.target.closest('.chip'); if (b) setFocus(+b.dataset.g); });

const pitEl = $('pit'), gooEl = $('pit-goo'), labEl = $('pit-labels');
SKILLS.forEach((g, gi) => g.items.forEach(([name, v]) => {
  const c = GROUP_COLORS[gi];
  const blob = document.createElement('div'); blob.className = 'blob';
  blob.style.background = `radial-gradient(circle at 36% 30%, color-mix(in oklab, ${c} 55%, #fff), ${c} 52%, color-mix(in oklab, ${c} 78%, #000))`;
  const lab = document.createElement('div'); lab.className = 'lab';
  lab.innerHTML = `<span>${esc(name)}<small>${v}%</small></span>`;
  gooEl.append(blob); labEl.append(lab);
  pit.items.push({ gi, v, blob, lab, x: 0, y: 0, vx: 0, vy: 0, r0: 0, r: 0, rs: spring(1, 160, 10), w: spring(0, 320, 7) });
}));
function sizePit() {
  pit.W = pitEl.clientWidth; pit.H = pitEl.clientHeight;
  const base = pit.items.map((it) => 20 + (it.v - 60) * 1.6);
  const k = Math.sqrt(((pit.W < 600 ? 0.56 : 0.42) * pit.W * pit.H) / (Math.PI * base.reduce((s, b) => s + b * b, 0)));
  pit.items.forEach((it, i) => {
    it.r0 = base[i] * k; const d = `${(it.r0 * 2).toFixed(1)}px`;
    for (const el of [it.blob, it.lab]) { el.style.width = d; el.style.height = d; }
    it.lab.querySelector('span').style.fontSize = `${clamp(it.r0 * 0.27, 10.5, 19).toFixed(1)}px`;
  });
}
sizePit();
pit.items.forEach((it, i) => { it.x = it.r0 + Math.random() * (pit.W - it.r0 * 2); it.y = -it.r0 - (i % 8) * 60 - Math.random() * 200; it.vx = (Math.random() - 0.5) * 80; });
addEventListener('resize', () => { const oldW = pit.W; sizePit(); pit.items.forEach((it) => { it.x *= pit.W / (oldW || pit.W); }); });
let pdrag = null;
labEl.addEventListener('pointerdown', (e) => {
  const lab = e.target.closest('.lab'); if (!lab || pdrag) return;
  const it = pit.items.find((t) => t.lab === lab), r = pitEl.getBoundingClientRect();
  pdrag = { it, id: e.pointerId, x: e.clientX - r.left, y: e.clientY - r.top };
  lab.setPointerCapture(e.pointerId); lab.classList.add('drag'); it.w.vel += 3;
});
labEl.addEventListener('pointermove', (e) => { if (!pdrag || e.pointerId !== pdrag.id) return; const r = pitEl.getBoundingClientRect(); pdrag.x = e.clientX - r.left; pdrag.y = e.clientY - r.top; });
const endP = (e) => { if (pdrag && e.pointerId === pdrag.id) { pdrag.it.lab.classList.remove('drag'); pdrag = null; } };
labEl.addEventListener('pointerup', endP); labEl.addEventListener('pointercancel', endP);
function stepPit(dt) {
  const { items, W, H } = pit, cx = W / 2, cy = H * 0.42;
  for (const it of items) {
    const f = focus >= 0 && it.gi === focus;
    it.rs.target = focus < 0 ? 1 : f ? 1.18 : 0.82; it.r = it.r0 * it.rs.step(dt);
    if (pdrag && pdrag.it === it) { it.vx = (pdrag.x - it.x) * 16; it.vy = (pdrag.y - it.y) * 16; }
    else if (f) { it.vx += (cx - it.x) * 6 * dt; it.vy += (cy - it.y) * 6 * dt; }
    else it.vy += 1300 * dt;
    const damp = Math.exp(-(f ? 3 : 0.9) * dt); it.vx *= damp; it.vy *= damp;
    it.x += it.vx * dt; it.y += it.vy * dt;
  }
  for (let i = 0; i < items.length; i++) for (let j = i + 1; j < items.length; j++) {
    const a = items[i], b = items[j], dx = b.x - a.x, dy = b.y - a.y, min = a.r + b.r - 6, d2 = dx * dx + dy * dy;
    if (d2 >= min * min || d2 === 0) continue;
    const d = Math.sqrt(d2), nx = dx / d, ny = dy / d, over = (min - d) / 2;
    a.x -= nx * over; a.y -= ny * over; b.x += nx * over; b.y += ny * over;
    const rel = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny;
    if (rel < 0) { const imp = -rel * 0.65; a.vx -= nx * imp; a.vy -= ny * imp; b.vx += nx * imp; b.vy += ny * imp; if (-rel > 90) { a.w.vel += -rel * 0.004; b.w.vel += -rel * 0.004; } }
  }
  for (const it of items) {
    if (it.x < it.r) { it.x = it.r; if (it.vx < 0) { it.w.vel += -it.vx * 0.004; it.vx *= -0.4; } }
    if (it.x > W - it.r) { it.x = W - it.r; if (it.vx > 0) { it.w.vel += it.vx * 0.004; it.vx *= -0.4; } }
    if (it.y > H - it.r) { it.y = H - it.r; if (it.vy > 0) { it.w.vel += it.vy * 0.005; it.vy *= -0.3; } }
    if (it.y < it.r && it.y > -10 && it.vy < 0 && !(pdrag && pdrag.it === it)) { it.y = it.r; it.vy *= -0.4; }
    it.w.step(dt);
  }
}
function drawPit() {
  for (const it of pit.items) {
    const st = clamp(Math.hypot(it.vx, it.vy) / 4500, 0, 0.12) + clamp(it.w.v, -0.18, 0.18);
    const ang = Math.atan2(it.vy, it.vx) * 57.2958, sc = it.r / it.r0;
    const tr = (k) => `translate(${(it.x - it.r0).toFixed(1)}px, ${(it.y - it.r0).toFixed(1)}px) rotate(${ang.toFixed(1)}deg) scale(${(sc * (1 + st * k)).toFixed(3)}, ${(sc * (1 - st * k)).toFixed(3)}) rotate(${(-ang).toFixed(1)}deg)`;
    it.blob.style.transform = tr(1); it.lab.style.transform = tr(0.5);
    it.lab.style.opacity = focus < 0 || it.gi === focus ? 1 : 0.55;
  }
}
new IntersectionObserver(([e]) => { pit.running = e.isIntersecting; }, { rootMargin: '200px' }).observe(pitEl);
if (reduce) for (let i = 0; i < 900; i++) stepPit(1 / 120);
setFocus(-1);

// ---------- Cards: pop in, tilt toward the pointer, lag behind fast scrolling ----------
$('cards').innerHTML = PROJECTS.map((p) => `
  <article class="jcard pcard">
    <p class="metric">${esc(p.metric)}</p>
    <h3>${esc(p.title)}</h3>
    <p><strong>Problem.</strong> ${esc(p.problem)}</p>
    <p><strong>Solution.</strong> ${esc(p.solution)}</p>
    <ul class="route" aria-label="Data route">${p.route.map((r) => `<li>${esc(r)}</li>`).join('')}</ul>
  </article>`).join('');
// cards animate themselves, so they skip the generic reveal
document.querySelectorAll('.why-grid .jcard').forEach((el) => el.classList.remove('rv'));
const cards = [...document.querySelectorAll('.pcard, .why-grid .jcard, .tl .jcard')].map((el, i) => ({ el, i, rx: spring(0, 180, 9), ry: spring(0, 180, 9), s: spring(reduce ? 1 : 0.88, 200, 11), o: reduce ? 1 : 0, seen: reduce }));
const cardIO = new IntersectionObserver((es) => es.forEach((e) => {
  const c = cards.find((k) => k.el === e.target);
  if (e.isIntersecting && !c.seen) { c.seen = true; setTimeout(() => { c.s.target = 1; }, (c.i % 3) * 90); cardIO.unobserve(e.target); }
}), { rootMargin: '0px 0px -8% 0px' });
cards.forEach((c) => {
  if (c.el.closest('.rv')) c.o = 1; // the timeline row fades itself in
  c.el.style.opacity = c.o;
  cardIO.observe(c.el);
  if (fine && !reduce) {
    c.el.addEventListener('pointermove', (e) => {
      const r = c.el.getBoundingClientRect();
      c.ry.target = ((e.clientX - r.left) / r.width - 0.5) * 10; c.rx.target = -((e.clientY - r.top) / r.height - 0.5) * 8; c.s.target = 1.015;
    });
    c.el.addEventListener('pointerleave', () => { c.rx.target = 0; c.ry.target = 0; c.s.target = 1; });
  }
});

// ---------- Copy email + toast ----------
const toast = $('toast');
function say(msg) { toast.textContent = msg; toast.classList.remove('show'); void toast.offsetWidth; toast.classList.add('show'); }
$('copy').addEventListener('click', async () => {
  try { await navigator.clipboard.writeText('kunalayush30@gmail.com'); say('Email copied'); jelly?.poke(); }
  catch { location.href = 'mailto:kunalayush30@gmail.com'; }
});

// ---------- Cursor ----------
const cursor = $('cursor');
const cur = { x: spring(0, 300, 22), y: spring(0, 300, 22), on: false };
if (fine && !reduce) addEventListener('pointermove', (e) => {
  cur.x.target = e.clientX; cur.y.target = e.clientY;
  if (!cur.on) { cur.x.v = e.clientX; cur.y.v = e.clientY; cur.on = true; cursor.classList.add('on'); }
  cursor.classList.toggle('big', !!e.target.closest('a, button, .lab'));
}, { passive: true });

document.querySelectorAll('#facts div').forEach((d) => d.classList.add('jl'));
reveal();

// ---------- Scroll → section colour, jelly pose and shape ----------
const sections = [...document.querySelectorAll('main > section')];
const navLinks = [...document.querySelectorAll('.nav-links a')];
let jelly = null, SHAPE_IDS = { blob: 0, stack: 1, chat: 2, gear: 3, cloud: 4 }, lastY = scrollY, vel = 0;
const parsePose = (s) => (s || '').split(',').map(Number);
const absTop = (el) => el.getBoundingClientRect().top + scrollY;

loop((dt) => {
  const H = innerHeight, mid = scrollY + H * 0.5;
  let i = 0;
  while (i < sections.length - 1 && mid >= absTop(sections[i + 1])) i++;
  const sec = sections[i], next = sections[i + 1];
  // colours blend over the last third of a viewport before the next section
  let f = next ? clamp((mid - (absTop(next) - H * 0.35)) / (H * 0.35), 0, 1) : 0;
  f = f * f * (3 - 2 * f);
  const A = THEME_RGB[+sec.dataset.theme], B = next ? THEME_RGB[+next.dataset.theme] : A;
  const mixc = (k) => A[k].map((v, j) => Math.round(v + (B[k][j] - v) * f));
  const bg = mixc(0), jl = mixc(1), ink = mixc(2);
  const root = document.documentElement.style;
  root.setProperty('--bg', `rgb(${bg})`); root.setProperty('--jelly', `rgb(${jl})`); root.setProperty('--ink', `rgb(${ink})`);

  if (sec === rolesEl) {
    const p = clamp((scrollY - absTop(rolesEl)) / (rolesEl.offsetHeight - H), 0, 0.999);
    showRole(Math.floor(p * ROLES.length));
  }
  const active = f > 0.5 && next ? next : sec;
  const narrow = innerWidth < 760;
  const pose = parsePose((narrow && active.dataset.poseNarrow) || active.dataset.pose);
  const shape = active.dataset.jelly === 'role' ? ROLES[role].shape : active.dataset.jelly;
  // the giant word only shows once its section has reached the top, so it never sits behind the previous section's content
  const wordOn = active.getBoundingClientRect().top <= H * 0.25;
  setWord(!wordOn ? '' : active.dataset.word === 'role' ? ROLES[role].word : active.dataset.word || '', +(active.dataset.wordY || 0.5));
  word.style.top = `${(wordY.step(dt) * H).toFixed(1)}px`;
  navLinks.forEach((a) => a.setAttribute('aria-current', String(a.getAttribute('href') === `#${active.id}`)));

  const v = (scrollY - lastY) / Math.max(dt, 1 / 120); lastY = scrollY; vel += (v - vel) * Math.min(1, dt * 8);
  if (jelly) {
    jelly.setColors(bg, jl, ink);
    jelly.setPose({ x: pose[0], y: pose[1], s: pose[2], shadow: pose[2] > 0.45 ? 1 : 0 });
    jelly.setShape(SHAPE_IDS[shape] ?? 0);
    jelly.setScrollVelocity(vel);
  }

  if (pit.running && !reduce) { stepPit(dt / 2); stepPit(dt / 2); }
  if (pit.running || reduce) drawPit();
  for (const c of cards) {
    if (!c.seen) continue;
    if (c.o < 1) { c.o = Math.min(1, c.o + dt * 4); c.el.style.opacity = c.o.toFixed(3); }
    const s = c.s.step(dt), rx = c.rx.step(dt), ry = c.ry.step(dt);
    const lag = reduce ? 0 : clamp(vel * 0.0012, -3, 3) * (0.6 + (c.i % 3) * 0.25);
    c.el.style.transform = `perspective(1000px) rotateX(${rx.toFixed(2)}deg) rotateY(${ry.toFixed(2)}deg) skewY(${lag.toFixed(2)}deg) scale(${s.toFixed(4)})`;
  }
  if (cur.on) {
    const x = cur.x.step(dt), y = cur.y.step(dt);
    const sp = Math.hypot(cur.x.vel, cur.y.vel), ang = Math.atan2(cur.y.vel, cur.x.vel) * 57.2958, st = clamp(sp / 3000, 0, 0.45);
    cursor.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) rotate(${ang.toFixed(1)}deg) scale(${(1 + st).toFixed(3)}, ${(1 - st * 0.6).toFixed(3)})`;
  }
});

// ---------- 3D gel ----------
if (hasWebGL() && !navigator.connection?.saveData) {
  Promise.all([import('../vendor/three.module.min.js'), import('./jelly-gl.js')]).then(([THREE, gl]) => {
    SHAPE_IDS = gl.SHAPES;
    jelly = gl.createJelly(THREE, $('gl'), { reduce });
  });
} else document.documentElement.classList.add('no3d');
