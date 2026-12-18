/* ==========================================================================
   Page behaviour. Plain modules, no framework.
   ========================================================================== */
const $ = (s, root = document) => root.querySelector(s);
const $$ = (s, root = document) => [...root.querySelectorAll(s)];
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
const fine = matchMedia("(hover: hover) and (pointer: fine)").matches;
const behavior = reduce ? "auto" : "smooth";

const RESUME = { href: "Ayush_Kumar%202.pdf", name: "Ayush_Kumar_Resume.pdf" };
const LINKS = {
  email: "mailto:kunalayush30@gmail.com",
  linkedin: "https://linkedin.com/in/ayush-kumar-07669930b",
  github: "https://github.com/ayushkr300",
  calendly: "https://calendly.com/ayushkumar",
};

let terrain = null;

/* ---------- Theme (dark is the Signal default) ---------- */
const themeBtn = $("#theme-toggle");
function syncTheme() {
  const dark = document.documentElement.dataset.theme !== "light";
  themeBtn.setAttribute("aria-label", dark ? "Switch to light theme" : "Switch to dark theme");
  $('meta[name="theme-color"]').content = dark ? "#0c0e11" : "#eceeec";
}
themeBtn.addEventListener("click", () => {
  const next = document.documentElement.dataset.theme === "light" ? "dark" : "light";
  document.documentElement.dataset.theme = next;
  try { localStorage.setItem("theme", next); } catch (e) { /* private mode */ }
  syncTheme();
  readWaveColor();
  terrain?.setTheme();
});
syncTheme();

/* ---------- Nav: background once scrolled, current section, mobile menu ---------- */
const nav = $("#nav");
const navLinks = $$(".nav-links a");
const sectionObserver = new IntersectionObserver((entries) => {
  for (const e of entries) {
    if (!e.isIntersecting) continue;
    for (const a of navLinks) {
      if (a.getAttribute("href") === `#${e.target.id}`) a.setAttribute("aria-current", "true");
      else a.removeAttribute("aria-current");
    }
  }
}, { rootMargin: "-45% 0px -50% 0px" });
navLinks.forEach((a) => { const el = $(a.getAttribute("href")); if (el) sectionObserver.observe(el); });

const menuBtn = $("#menu-btn");
const mobileMenu = $("#mobile-menu");
function setMenu(open) {
  menuBtn.setAttribute("aria-expanded", String(open));
  menuBtn.setAttribute("aria-label", open ? "Close menu" : "Open menu");
  mobileMenu.hidden = !open;
  nav.classList.toggle("is-open", open);
}
menuBtn.addEventListener("click", () => setMenu(menuBtn.getAttribute("aria-expanded") !== "true"));
mobileMenu.addEventListener("click", (e) => { if (e.target.closest("a")) setMenu(false); });
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && !mobileMenu.hidden) { setMenu(false); menuBtn.focus(); }
});
matchMedia("(min-width: 1081px)").addEventListener("change", (e) => e.matches && setMenu(false));

/* ---------- Reveals: short, once ---------- */
const revealer = new IntersectionObserver((entries) => {
  for (const e of entries) {
    if (!e.isIntersecting) continue;
    e.target.classList.add("in");
    revealer.unobserve(e.target);
  }
}, { rootMargin: "0px 0px -8% 0px" });
$$(".rv").forEach((el) => {
  const sibs = [...el.parentElement.children].filter((c) => c.classList.contains("rv"));
  const delay = Math.min(sibs.indexOf(el), 5) * 55;
  el.style.transitionDelay = `${delay}ms`;
  el.style.setProperty("--d", `${delay + 120}ms`);
  revealer.observe(el);
});
// Rows inside one revealed list: the signal sweeps down them one after another.
$$(".rows").forEach((ul) => [...ul.children].forEach((li, i) => li.style.setProperty("--d", `${180 + i * 70}ms`)));

/* ---------- Hero read-out: one tick per unit of each real count ---------- */
$$("#facts > div").forEach((row, i) => {
  const n = parseInt($("[data-count]", row).dataset.count, 10) || 0;
  const ticks = $(".ro-ticks", row);
  for (let k = 0; k < n; k++) {
    const t = document.createElement("i");
    t.style.transitionDelay = `${300 + i * 120 + k * 45}ms`;
    ticks.append(t);
  }
});

/* ---------- Hero numbers count up once ---------- */
if (!reduce) {
  const counters = $$("[data-count]");
  const io = new IntersectionObserver(([e]) => {
    if (!e.isIntersecting) return;
    io.disconnect();
    const t0 = performance.now();
    const run = (now) => {
      const k = clamp((now - t0) / 1100, 0, 1);
      const ease = 1 - Math.pow(1 - k, 3);
      counters.forEach((c) => { c.textContent = String(Math.round(+c.dataset.count * ease)); });
      if (k < 1) requestAnimationFrame(run);
    };
    counters.forEach((c) => { c.textContent = "0"; });
    requestAnimationFrame(run);
  }, { threshold: 0.6 });
  if (counters.length) io.observe(counters[0].closest("dl"));
}

/* ==========================================================================
   Work rail: pinned while the cards slide past in 3D
   ========================================================================== */
const rail = $("#work");
const track = $("#track");
const cards = $$(".card", track);
const railBar = $("#rail-bar");
const railNow = $("#rail-now");
const flatQuery = matchMedia("(max-height: 520px)");
const railState = { p: 0, v: 0, travel: 0, flat: false };

function sizeRail() {
  railState.flat = flatQuery.matches;
  rail.classList.toggle("is-flat", railState.flat);
  if (railState.flat) { rail.style.height = ""; railState.travel = 0; return; }
  railState.travel = Math.max(0, track.scrollWidth - innerWidth);
  rail.style.height = `${innerHeight + railState.travel}px`;
}
addEventListener("resize", sizeRail);
flatQuery.addEventListener("change", sizeRail);
document.fonts?.ready.then(sizeRail);
sizeRail();

let lastRailP = 0;
function drawRail(dt) {
  if (railState.flat) { railState.p = 0; railState.v = 0; return; }
  const r = rail.getBoundingClientRect();
  const p = clamp(-r.top / Math.max(1, r.height - innerHeight), 0, 1);
  railState.v += ((dt > 0 ? (p - lastRailP) / dt : 0) * 2 - railState.v) * 0.15;
  lastRailP = p;
  railState.p = p;
  track.style.transform = `translate3d(${(-p * railState.travel).toFixed(1)}px,0,0)`;
  railBar.style.transform = `scaleX(${p.toFixed(4)})`;
  railNow.textContent = String(Math.min(cards.length, Math.round(p * (cards.length - 1)) + 1));
  if (r.bottom < 0 || r.top > innerHeight) return;
  const narrow = innerWidth < 700;
  let front = null, best = 1;
  for (const c of cards) {
    const b = c.getBoundingClientRect();
    const d = clamp((b.left + b.width / 2 - innerWidth / 2) / innerWidth, -1, 1);
    c.style.transform = reduce ? "" : `rotateY(${(-d * (narrow ? 12 : 20)).toFixed(2)}deg) translateZ(${(-Math.abs(d) * 120).toFixed(1)}px)`;
    c.style.opacity = (1 - Math.abs(d) * (narrow ? 0.7 : 0.45)).toFixed(3);
    c.style.zIndex = String(100 - Math.round(Math.abs(d) * 100)); // the card in front is the one in the middle
    if (Math.abs(d) < best) { best = Math.abs(d); front = c; }
  }
  hopRoute(best < 0.2 ? front : null);
}

// A signal hops node to node along the route of the card in front: the same signal as on the terrain.
let hopCard = null, hopT = 0;
function hopRoute(card) {
  if (card !== hopCard) {
    if (hopCard) $$(".route li", hopCard).forEach((li) => li.classList.toggle("hit", false));
    hopCard = card;
    hopT = performance.now();
  }
  if (!card || reduce) return;
  const hops = $$(".route li", card);
  const k = Math.floor((performance.now() - hopT) / 520) % (hops.length + 2); // two beats of rest at the end
  hops.forEach((li, i) => li.classList.toggle("hit", i === k));
}

// Scroll the page so a given card sits in the middle of the rail.
function scrollToCard(i) {
  if (railState.flat) { cards[i].scrollIntoView({ behavior, block: "center", inline: "center" }); return; }
  const top = rail.getBoundingClientRect().top + scrollY;
  scrollTo({ top: top + (i / (cards.length - 1)) * (rail.offsetHeight - innerHeight), behavior });
}
// Tabbing into a card moves the rail to it.
cards.forEach((c, i) => c.addEventListener("focusin", () => { if (!railState.flat) scrollToCard(i); }));

/* ==========================================================================
   Skills: a spectrum analyzer built from the plain list in #skill-data
   ========================================================================== */
const GROUPS = $$("#skill-data .skill-group").map((g) => ({
  group: $("h3", g).textContent,
  items: $$("li", g).map((li) => [$("span", li).textContent, parseInt($("b", li).textContent, 10)]),
}));
const avg = (g) => Math.round(g.items.reduce((s, [, v]) => s + v, 0) / g.items.length);
const escapeHtml = (s) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const analyzer = $("#analyzer");
const spectrum = $("#spectrum");
const anRead = $("#an-read");
const BARS = [];
spectrum.innerHTML = GROUPS.map((g, gi) => `
  <div class="band" data-g="${gi}">
    <div class="bars">${g.items.map(([n, v]) => {
      const i = BARS.push({ gi, n, v }) - 1;
      return `<button class="bar" type="button" data-i="${i}" tabindex="${i === 0 ? 0 : -1}" style="--v:${v}" aria-label="${escapeHtml(n)}, ${v}%, ${escapeHtml(g.group)}">
        <span class="fill"></span><span class="peak"></span><span class="val">${v}</span></button>`;
    }).join("")}</div>
    <button class="band-btn" type="button" data-g="${gi}" aria-pressed="false">${escapeHtml(g.group)}<small>avg ${avg(g)}%</small></button>
  </div>`).join("");
const barEls = $$(".bar", spectrum);
const fills = barEls.map((b) => $(".fill", b));
let band = -1;

function defaultRead() {
  if (band < 0) {
    const top = [...BARS].sort((a, b) => b.v - a.v).slice(0, 3);
    return `Strongest: ${top.map((t) => `<strong>${escapeHtml(t.n)}</strong> <b>${t.v}%</b>`).join(", ")}`;
  }
  const g = GROUPS[band];
  return `<strong>${escapeHtml(g.group)}</strong> averages <b>${avg(g)}%</b> across ${g.items.map(([n]) => escapeHtml(n)).join(", ")}`;
}
function setBar(i) {
  barEls.forEach((b, k) => b.classList.toggle("active", k === i));
  if (i < 0) { anRead.innerHTML = defaultRead(); return; }
  const b = BARS[i];
  anRead.innerHTML = `<strong>${escapeHtml(b.n)}</strong> <b>${b.v}%</b> · ${escapeHtml(GROUPS[b.gi].group)}`;
}
function setBand(g, toggle = true) {
  band = toggle && band === g ? -1 : g;
  spectrum.classList.toggle("filtered", band >= 0);
  $$(".band", spectrum).forEach((el) => el.classList.toggle("on", +el.dataset.g === band));
  $$(".band-btn", spectrum).forEach((el) => el.setAttribute("aria-pressed", String(+el.dataset.g === band)));
  setBar(-1);
}
spectrum.addEventListener("click", (e) => {
  const bb = e.target.closest(".band-btn");
  if (bb) return setBand(+bb.dataset.g);
  const bar = e.target.closest(".bar");
  if (bar) setBar(+bar.dataset.i);
});
spectrum.addEventListener("pointerover", (e) => { const bar = e.target.closest(".bar"); if (bar) setBar(+bar.dataset.i); });
spectrum.addEventListener("pointerleave", () => { if (!spectrum.contains(document.activeElement)) setBar(-1); });
spectrum.addEventListener("focusin", (e) => { const bar = e.target.closest(".bar"); if (bar) setBar(+bar.dataset.i); });
spectrum.addEventListener("focusout", (e) => { if (!spectrum.contains(e.relatedTarget)) setBar(-1); });
spectrum.addEventListener("keydown", (e) => {
  const bar = e.target.closest(".bar");
  if (!bar) return;
  const i = +bar.dataset.i;
  const next = { ArrowRight: i + 1, ArrowUp: i + 1, ArrowLeft: i - 1, ArrowDown: i - 1, Home: 0, End: BARS.length - 1 }[e.key];
  if (next === undefined) return;
  e.preventDefault();
  const n = (next + BARS.length) % BARS.length;
  barEls[i].tabIndex = -1;
  barEls[n].tabIndex = 0;
  barEls[n].focus();
  setBar(n);
});
setBar(-1);

// Bars rise once when the analyzer is first seen; afterwards they shimmer just under their marker.
let anOn = false, anStart = 0, anVisible = false;
new IntersectionObserver(([e]) => {
  anVisible = e.isIntersecting;
  if (e.isIntersecting && !anOn && e.intersectionRatio > 0.2) { anOn = true; anStart = performance.now(); analyzer.classList.add("live"); }
}, { threshold: [0, 0.25] }).observe(analyzer);
function drawBars(now) {
  if (!anOn || !anVisible) return;
  const el = (now - anStart) / 1000;
  BARS.forEach((b, i) => {
    let g = reduce ? 1 : clamp((el - (i % 4) * 0.05 - b.gi * 0.06) / 0.9, 0, 1);
    g = 1 - Math.pow(1 - g, 3);
    const shimmer = reduce ? 0 : (0.5 + 0.5 * Math.sin((now / 1000) * (1.6 + (i % 5) * 0.37) + i * 1.7)) * 3.5 * g;
    fills[i].style.transform = `scaleY(${(((b.v - shimmer) / 100) * g).toFixed(4)})`;
  });
}

/* ==========================================================================
   Case studies: vertical tabs (WAI-ARIA, arrow keys) beside the open case
   ========================================================================== */
const tabs = $$(".ctab");
const tabList = $(".ctabs");
function selectTab(tab, { focus = false } = {}) {
  for (const t of tabs) {
    const on = t === tab;
    t.setAttribute("aria-selected", String(on));
    t.tabIndex = on ? 0 : -1;
    const panel = document.getElementById(t.getAttribute("aria-controls"));
    if (on && panel.hidden) {
      panel.hidden = false;
      if (!reduce) { panel.classList.toggle("is-entering", false); void panel.offsetWidth; panel.classList.add("is-entering"); }
      $$(".scope", panel).forEach((sc) => sc._scope?.build());
    } else if (!on) panel.hidden = true;
  }
  // On phones the tabs are a sideways strip: bring the chosen one into view.
  if (tabList.scrollWidth > tabList.clientWidth) tabList.scrollTo({ left: tab.offsetLeft - 20, behavior });
  if (focus) tab.focus();
}
tabs.forEach((tab, i) => {
  tab.addEventListener("click", () => selectTab(tab));
  tab.addEventListener("keydown", (e) => {
    const step = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[e.key];
    let next = null;
    if (step) next = tabs[(i + step + tabs.length) % tabs.length];
    if (e.key === "Home") next = tabs[0];
    if (e.key === "End") next = tabs[tabs.length - 1];
    if (next) { e.preventDefault(); selectTab(next, { focus: true }); }
  });
});

function openCase(id) {
  const tab = document.getElementById(`tab-${id}`);
  if (!tab) return;
  selectTab(tab);
  $("#cases").scrollIntoView({ behavior });
  history.replaceState(null, "", `#case-${id}`);
}
$$("[data-case]").forEach((a) => a.addEventListener("click", (e) => { e.preventDefault(); openCase(a.dataset.case); }));
if (location.hash.startsWith("#case-")) {
  const tab = document.getElementById(`tab-${location.hash.slice(6)}`);
  if (tab) selectTab(tab);
}

/* ==========================================================================
   Scopes: the readings each instrument shows, drawn as a signal trace
   with a packet running along it. The floor scope scrolls live.
   ========================================================================== */
const NS = "http://www.w3.org/2000/svg";
const svgEl = (tag, attrs) => {
  const el = document.createElementNS(NS, tag);
  for (const k in attrs) el.setAttribute(k, attrs[k]);
  return el;
};
const SCOPES = $$(".scope").map((host) => {
  const vals = host.dataset.values.split(",").map(Number);
  const live = host.hasAttribute("data-live");
  const svg = svgEl("svg", { "aria-hidden": "true" });
  const area = svgEl("path", { class: "area" });
  const trace = svgEl("path", { class: "trace" });
  const glow = svgEl("circle", { class: "packet-glow", r: 9 });
  const dot = svgEl("circle", { class: "packet", r: 3.5 });
  svg.append(area, trace);
  const pts = live ? [] : vals.map(() => svgEl("circle", { class: "pt", r: 3 }));
  svg.append(...pts, glow, dot);
  host.append(svg);
  const lo = Math.min(...vals) - 15, hi = 100;
  // Smooth (cosine) interpolation between readings; live scopes wrap around.
  const at = (u) => {
    const n = vals.length, f = live ? ((u % n) + n) % n : clamp(u, 0, n - 1);
    const k = Math.floor(f), t = f - k;
    const a = vals[k % n], b = vals[live ? (k + 1) % n : Math.min(k + 1, n - 1)];
    const m = (1 - Math.cos(t * Math.PI)) / 2;
    return a + (b - a) * m;
  };
  const s = {
    host, live, w: 0, h: 0, visible: false,
    y(v) { return this.h - 6 - ((v - lo) / (hi - lo)) * (this.h - 18); },
    build() {
      this.w = host.clientWidth; this.h = host.clientHeight;
      if (!this.w) return;
      svg.setAttribute("viewBox", `0 0 ${this.w} ${this.h}`);
      if (!live) {
        this.path(0);
        pts.forEach((c, i) => { c.setAttribute("cx", ((i / (vals.length - 1)) * this.w).toFixed(1)); c.setAttribute("cy", this.y(vals[i]).toFixed(1)); });
      }
    },
    path(offset) {
      const n = vals.length, span = live ? 8 : n - 1, steps = 64;
      let d = "";
      for (let j = 0; j <= steps; j++) {
        const x = (j / steps) * this.w;
        const u = (live ? offset : 0) + (j / steps) * span;
        let v = at(u);
        if (live && !reduce) v += Math.sin(u * 5.3 + offset * 0.7) * 1.6; // a little sensor noise
        d += `${j ? "L" : "M"}${x.toFixed(1)},${this.y(v).toFixed(1)}`;
      }
      trace.setAttribute("d", d);
      area.setAttribute("d", `${d}L${this.w},${this.h}L0,${this.h}Z`);
    },
    draw(now) {
      if (!this.visible || !this.w) return;
      const t = now / 1000;
      if (live) this.path(reduce ? 0 : t * 0.9);
      // the packet: rides the trace left to right, then rests a beat
      const cycle = 3.2, k = reduce ? 1 : ((t % cycle) / cycle) * 1.15;
      const u = clamp(k, 0, 1);
      const x = u * this.w;
      let y;
      if (live) {
        const span = 8, uu = (reduce ? 0 : t * 0.9) + u * span;
        y = this.y(at(uu) + (reduce ? 0 : Math.sin(uu * 5.3 + t * 0.9 * 0.7) * 1.6));
      } else y = this.y(at(u * (vals.length - 1)));
      const show = k <= 1 ? "1" : "0";
      for (const c of [glow, dot]) { c.setAttribute("cx", x.toFixed(1)); c.setAttribute("cy", y.toFixed(1)); c.style.opacity = show; }
    },
  };
  host._scope = s;
  new IntersectionObserver(([e]) => { s.visible = e.isIntersecting; if (s.visible && !s.w) s.build(); }).observe(host);
  return s;
});
const rebuildScopes = () => SCOPES.forEach((s) => s.build());
addEventListener("resize", rebuildScopes);
document.fonts?.ready.then(rebuildScopes);
const drawScopes = (now) => SCOPES.forEach((s) => s.draw(now));

/* ==========================================================================
   AI agent map: wires drawn between the real node boxes, packets on the wires
   ========================================================================== */
const agentMap = $("#agent-map");
const wires = $("#agent-wires");
const N = Object.fromEntries($$(".node", agentMap).map((n) => [n.dataset.n, n]));
let agent = null, agentVisible = false;
function buildAgent() {
  const box = agentMap.getBoundingClientRect();
  if (!box.width) return;
  const r = (k) => {
    const b = N[k].getBoundingClientRect();
    return { l: b.left - box.left, r: b.right - box.left, t: b.top - box.top, b: b.bottom - box.top, cx: b.left - box.left + b.width / 2, cy: b.top - box.top + b.height / 2 };
  };
  const q = r("q"), llm = r("llm"), mcp = r("mcp"), router = r("router"), out = r("out");
  const src = ["erp", "iot", "docs"].map(r);
  const j1 = { x: (q.r + llm.l) / 2, y: q.cy };
  const j2 = { x: (mcp.r + router.l) / 2, y: mcp.cy };
  const mid1 = (mcp.b + src[0].t) / 2, mid2 = (src[0].b + out.t) / 2;
  // Each wire: [path, node it lights when a packet arrives, seconds offset]
  const defs = [
    [`M${q.r},${q.cy}H${llm.l}`, "llm", 0],
    [`M${j1.x},${j1.y}V${j2.y - 1}`, "mcp", 0.5],
    [`M${router.l},${router.cy}H${mcp.r}`, "mcp", 1.4],
    [`M${mcp.r},${mcp.cy}H${router.l}`, "router", 0.9],
    ...src.map((sr, i) => [`M${j2.x},${mcp.b}V${mid1}H${sr.cx}V${sr.t}`, ["erp", "iot", "docs"][i], 1.3 + i * 0.15]),
    ...src.map((sr, i) => [`M${sr.cx},${sr.b}V${mid2}H${out.cx}V${out.t}`, "out", 2.1 + i * 0.15]),
  ];
  wires.replaceChildren();
  wires.setAttribute("viewBox", `0 0 ${box.width} ${box.height}`);
  agent = defs.map(([d, hit, off]) => {
    const path = svgEl("path", { class: "wire", d });
    const glow = svgEl("circle", { class: "packet-glow", r: 7 });
    const dot = svgEl("circle", { class: "packet", r: 3 });
    glow.style.opacity = dot.style.opacity = "0"; // hidden until the loop places them (never, with reduced motion)
    wires.append(path, glow, dot);
    return { path, glow, dot, len: path.getTotalLength(), hit: N[hit], off };
  });
}
new IntersectionObserver(([e]) => { agentVisible = e.isIntersecting; if (agentVisible && !agent) buildAgent(); }).observe(agentMap);
addEventListener("resize", () => { if (agent) buildAgent(); });
document.fonts?.ready.then(() => { if (agent) buildAgent(); });
function drawAgent(now) {
  if (!agent || !agentVisible || reduce) return;
  const cycle = 3.2, t = now / 1000, lit = new Set();
  for (const w of agent) {
    const k = ((t - w.off) % cycle + cycle) % cycle / 0.75; // each hop takes 0.75s, then the wire rests
    const on = k <= 1;
    if (on) {
      const p = w.path.getPointAtLength(w.len * k);
      for (const c of [w.glow, w.dot]) { c.setAttribute("cx", p.x.toFixed(1)); c.setAttribute("cy", p.y.toFixed(1)); }
      if (k > 0.85) lit.add(w.hit);
    }
    w.glow.style.opacity = w.dot.style.opacity = on ? "1" : "0";
  }
  Object.values(N).forEach((n) => n.classList.toggle("hit", lit.has(n)));
}

/* ==========================================================================
   Contact: the message field has a waveform that answers your typing
   ========================================================================== */
const wave = $("#wave");
const wctx = wave.getContext("2d");
let waveEnergy = 0, waveVisible = false, waveColor = "#ff7a3d";
const readWaveColor = () => { waveColor = getComputedStyle(document.documentElement).getPropertyValue("--accent").trim() || waveColor; };
readWaveColor();
new IntersectionObserver(([e]) => { waveVisible = e.isIntersecting; }).observe(wave);
function drawWave(now) {
  if (!waveVisible) return;
  const dpr = Math.min(devicePixelRatio, 2), w = wave.clientWidth, h = wave.clientHeight;
  if (!w) return;
  if (wave.width !== Math.round(w * dpr)) { wave.width = Math.round(w * dpr); wave.height = Math.round(h * dpr); }
  wctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  wctx.clearRect(0, 0, w, h);
  const t = reduce ? 0 : now / 1000;
  const a = 2 + waveEnergy * (h * 0.38);
  const line = (alpha, phase, k) => {
    wctx.beginPath();
    for (let x = 0; x <= w; x += 3) {
      const u = x / w, env = Math.sin(u * Math.PI);
      const y = h / 2 + Math.sin(u * 26 + t * 5 + phase) * a * env * k + Math.sin(u * 61 - t * 8) * a * 0.25 * env * waveEnergy;
      if (x) wctx.lineTo(x, y); else wctx.moveTo(x, y);
    }
    wctx.globalAlpha = alpha;
    wctx.strokeStyle = waveColor;
    wctx.lineWidth = 1.5;
    wctx.stroke();
  };
  line(0.25, 1.2, 0.6);
  line(0.9, 0, 1);
  wctx.globalAlpha = 1;
  waveEnergy *= reduce ? 0 : 0.965;
}

/* ---------- Page progress, timeline fill, back to top ---------- */
const progress = $("#progress");
const tl = $("#tl");
const tlItems = $$(":scope > li", tl);
const backTop = $("#back-top");
function drawChrome() {
  const max = Math.max(1, document.documentElement.scrollHeight - innerHeight);
  progress.style.transform = `scaleX(${(scrollY / max).toFixed(4)})`;
  nav.classList.toggle("is-scrolled", scrollY > 8);
  backTop.classList.toggle("is-visible", scrollY > innerHeight * 1.2);
  const r = tl.getBoundingClientRect();
  const k = clamp((innerHeight * 0.6 - r.top) / r.height, 0, 1);
  tl.style.setProperty("--tl", k.toFixed(3));
  tlItems.forEach((li) => li.classList.toggle("is-past", li.offsetTop <= k * r.height + 12));
}

/* ---------- One loop for page-side motion; it idles while the tab is hidden ---------- */
{
  let raf = 0, last = 0;
  const tick = (now) => {
    const dt = Math.min(0.05, Math.max(0, (now - last) / 1000));
    last = now;
    drawRail(dt);
    drawBars(now);
    drawScopes(now);
    drawAgent(now);
    drawWave(now);
    drawChrome();
    raf = requestAnimationFrame(tick);
  };
  const start = () => { if (!raf) { last = performance.now(); raf = requestAnimationFrame(tick); } };
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) { cancelAnimationFrame(raf); raf = 0; } else start();
  });
  start();
}

/* ==========================================================================
   Command palette — instant, keyboard-first
   ========================================================================== */
const cmd = $("#cmd");
const cmdInput = $("#cmd-input");
const cmdResults = $("#cmd-results");
const isMac = /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent);
$("#cmd-kbd").textContent = isMac ? "⌘K" : "Ctrl K";

const COMMANDS = [
  { label: "About", hint: "Top", cat: "Navigation", href: "#top" },
  { label: "Work — what I’ve built", cat: "Navigation", href: "#work" },
  { label: "Case studies", cat: "Navigation", href: "#cases" },
  { label: "Tech stack", cat: "Navigation", href: "#stack" },
  { label: "AI engineering", cat: "Navigation", href: "#ai" },
  { label: "ERP / Frappe", cat: "Navigation", href: "#erp" },
  { label: "Industrial automation", cat: "Navigation", href: "#industrial" },
  { label: "Journey / timeline", cat: "Navigation", href: "#timeline" },
  { label: "Why hire me", cat: "Navigation", href: "#why" },
  { label: "Contact", cat: "Navigation", href: "#contact" },
  ...cards.map((c, i) => ({ label: $("h3", c).textContent, hint: $(".metric", c).textContent, cat: "Projects", card: i })),
  ...GROUPS.map((g, i) => ({ label: g.group, hint: `avg ${avg(g)}%`, cat: "Skills", group: i })),
  { label: "Download resume", cat: "Actions", action: "resume" },
  { label: "Switch theme", cat: "Actions", action: "theme" },
  { label: "Schedule a call", hint: "Calendly", cat: "Actions", href: LINKS.calendly, ext: true },
  { label: "Email", hint: "kunalayush30@gmail.com", cat: "Links", href: LINKS.email, ext: true },
  { label: "GitHub", hint: "ayushkr300", cat: "Links", href: LINKS.github, ext: true },
  { label: "LinkedIn", cat: "Links", href: LINKS.linkedin, ext: true },
];
let cmdItems = [];
let cmdIndex = 0;

function renderCmds(q) {
  const query = q.trim().toLowerCase();
  const list = query ? COMMANDS.filter((c) => `${c.label} ${c.hint || ""} ${c.cat}`.toLowerCase().includes(query)) : COMMANDS;
  cmdResults.replaceChildren();
  cmdItems = [];
  cmdIndex = 0;
  if (!list.length) {
    const p = document.createElement("p");
    p.className = "cmd-empty";
    p.textContent = `Nothing matches “${q}”. Try “ERP”, “AI” or “contact”.`;
    cmdResults.append(p);
    cmdInput.removeAttribute("aria-activedescendant");
    return;
  }
  let lastCat = "";
  list.forEach((c, i) => {
    if (c.cat !== lastCat) {
      const h = document.createElement("div");
      h.className = "cmd-section";
      h.setAttribute("role", "presentation");
      h.textContent = c.cat;
      cmdResults.append(h);
      lastCat = c.cat;
    }
    const item = document.createElement("div");
    item.className = "cmd-item";
    item.id = `cmd-opt-${i}`;
    item.setAttribute("role", "option");
    item.textContent = c.label;
    if (c.hint) { const s = document.createElement("small"); s.textContent = c.hint; item.append(s); }
    item.addEventListener("click", () => runCmd(c));
    item.addEventListener("pointermove", () => highlight(i));
    cmdResults.append(item);
    cmdItems.push({ el: item, c });
  });
  highlight(0);
}
function highlight(i) {
  cmdIndex = i;
  cmdItems.forEach((it, j) => it.el.setAttribute("aria-selected", String(j === i)));
  const el = cmdItems[i]?.el;
  if (el) { cmdInput.setAttribute("aria-activedescendant", el.id); el.scrollIntoView({ block: "nearest" }); }
}
function runCmd(c) {
  cmd.close();
  if (c.action === "resume") return downloadResume();
  if (c.action === "theme") return themeBtn.click();
  if (c.ext) return c.href.startsWith("mailto:") ? (location.href = c.href) : window.open(c.href, "_blank", "noopener");
  if (c.card !== undefined) return scrollToCard(c.card);
  if (c.group !== undefined) { setBand(c.group, false); $("#stack").scrollIntoView({ behavior }); return; }
  $(c.href)?.scrollIntoView({ behavior });
}
function openCmd() {
  if (cmd.open) return;
  cmdInput.value = "";
  renderCmds("");
  cmd.showModal();
  cmdInput.focus();
}
$("#open-cmd").addEventListener("click", openCmd);
cmdInput.addEventListener("input", () => renderCmds(cmdInput.value));
cmdInput.addEventListener("keydown", (e) => {
  if (!cmdItems.length) return;
  if (e.key === "ArrowDown") { e.preventDefault(); highlight((cmdIndex + 1) % cmdItems.length); }
  if (e.key === "ArrowUp") { e.preventDefault(); highlight((cmdIndex - 1 + cmdItems.length) % cmdItems.length); }
  if (e.key === "Enter") { e.preventDefault(); runCmd(cmdItems[cmdIndex].c); }
});
cmd.addEventListener("click", (e) => { if (e.target === cmd) cmd.close(); });
document.addEventListener("keydown", (e) => {
  if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
    e.preventDefault();
    cmd.open ? cmd.close() : openCmd();
  }
});

function downloadResume() {
  const a = document.createElement("a");
  a.href = RESUME.href;
  a.download = RESUME.name;
  document.body.append(a);
  a.click();
  a.remove();
}

/* ==========================================================================
   Contact form — EmailJS, loaded only when someone starts writing
   ========================================================================== */
const EMAILJS = {
  src: "https://cdn.jsdelivr.net/npm/@emailjs/browser@4/dist/email.min.js",
  publicKey: "18uU9YrHdrW5VRbzX",
  service: "service_64j4on4",
  template: "template_8sqjxyo",
  to: "kunalayush30@gmail.com",
};
let emailjsReady = null;
function loadEmailJS() {
  if (emailjsReady) return emailjsReady;
  emailjsReady = new Promise((resolve, reject) => {
    if (window.emailjs) return resolve(window.emailjs);
    const s = document.createElement("script");
    s.src = EMAILJS.src;
    s.async = true;
    s.onload = () => { window.emailjs.init({ publicKey: EMAILJS.publicKey }); resolve(window.emailjs); };
    s.onerror = () => { emailjsReady = null; reject(new Error("EmailJS failed to load")); };
    document.head.append(s);
  });
  return emailjsReady;
}

const form = $("#contact-form");
form.addEventListener("focusin", () => loadEmailJS().catch(() => {}), { once: true });
form.addEventListener("input", () => { waveEnergy = Math.min(1, waveEnergy + 0.35); });
const fields = {
  name: { el: $("#cf-name"), err: $("#err-name"), ok: (v) => v.trim().length > 0 },
  email: { el: $("#cf-email"), err: $("#err-email"), ok: (v) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.trim()) },
  msg: { el: $("#cf-msg"), err: $("#err-msg"), ok: (v) => v.trim().length > 0 },
};
function check(f) {
  const valid = f.ok(f.el.value);
  f.el.setAttribute("aria-invalid", String(!valid));
  f.err.hidden = valid;
  return valid;
}
// Validate after the first blur, then live — never while someone is mid-typing a fresh field.
Object.values(fields).forEach((f) => {
  f.el.addEventListener("blur", () => { if (f.el.value) check(f); });
  f.el.addEventListener("input", () => { if (f.el.getAttribute("aria-invalid") === "true") check(f); });
});
form.addEventListener("submit", async (e) => {
  e.preventDefault();
  $("#form-error").hidden = true;
  const results = Object.values(fields).map(check);
  if (results.includes(false)) {
    Object.values(fields).find((f) => f.el.getAttribute("aria-invalid") === "true")?.el.focus();
    return;
  }
  const btn = $('button[type="submit"]', form);
  const label = $(".btn-label", btn);
  btn.disabled = true;
  label.textContent = "Sending…";
  try {
    const emailjs = await loadEmailJS();
    await emailjs.send(EMAILJS.service, EMAILJS.template, {
      to_email: EMAILJS.to,
      from_name: fields.name.el.value,
      from_email: fields.email.el.value,
      enquiry_type: $("#cf-type").value,
      message: fields.msg.el.value,
      reply_to: fields.email.el.value,
    });
    // The ground answers: a wide pulse from below the form.
    const r = btn.getBoundingClientRect();
    terrain?.pulse(r.left + r.width / 2, innerHeight * 0.85, 1.6);
    waveEnergy = 1;
    form.reset();
    form.hidden = true;
    const success = $("#form-success");
    success.hidden = false;
    $("h3", success).focus();
  } catch (err) {
    console.error("Email error:", err);
    $("#form-error").hidden = false;
  } finally {
    btn.disabled = false;
    label.textContent = "Send message";
  }
});

/* ==========================================================================
   Terrain: loaded after first paint, never on Save-Data or without WebGL
   ========================================================================== */
function canUseWebGL() {
  if (navigator.connection?.saveData) return false;
  try { const c = document.createElement("canvas"); return !!(c.getContext("webgl2") || c.getContext("webgl")); }
  catch (e) { return false; }
}
if (canUseWebGL()) {
  const idle = window.requestIdleCallback || ((f) => setTimeout(f, 150));
  idle(async () => {
    try {
      const [THREE, { createTerrain }] = await Promise.all([import("../vendor/three.module.min.js"), import("./terrain.js")]);
      terrain = createTerrain(THREE, $("#terrain"), { reduce, getRail: () => railState });
      if (!reduce) {
        const hint = $("#hero-hint");
        $("#hero-hint-text").textContent = fine
          ? "Scroll to fly over the signal. Click the ground to send a pulse."
          : "Scroll to fly over the signal. Tap the ground to send a pulse.";
        hint.hidden = false;
      }
    } catch (err) {
      console.warn("Terrain fell back to the flat background:", err);
    }
  }, { timeout: 1200 });
}
