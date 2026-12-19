/* ==========================================================================
   Page behaviour. Plain modules; GSAP ScrollTrigger pins the project rail and
   reveals content; the 3D world loads on its own and follows the scroll.
   ========================================================================== */
const $ = (s, root = document) => root.querySelector(s);
const $$ = (s, root = document) => [...root.querySelectorAll(s)];
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
const behavior = reduce ? "auto" : "smooth";
const { gsap, ScrollTrigger } = window;
if (gsap && ScrollTrigger) gsap.registerPlugin(ScrollTrigger);

const RESUME = { href: "Ayush_Kumar%202.pdf", name: "Ayush_Kumar_Resume.pdf" };
const LINKS = {
  email: "mailto:kunalayush30@gmail.com",
  linkedin: "https://linkedin.com/in/ayush-kumar-07669930b",
  github: "https://github.com/ayushkr300",
  calendly: "https://calendly.com/ayushkumar",
};

let world = null;

/* ---------- Theme (dark is the world's default) ---------- */
const themeBtn = $("#theme-toggle");
const theme = () => (document.documentElement.dataset.theme === "light" ? "light" : "dark");
function syncTheme() {
  const dark = theme() === "dark";
  themeBtn.setAttribute("aria-label", dark ? "Switch to light theme" : "Switch to dark theme");
  $('meta[name="theme-color"]').content = dark ? "#0a0c0e" : "#e6eaeb";
}
themeBtn.addEventListener("click", () => {
  const next = theme() === "light" ? "dark" : "light";
  document.documentElement.dataset.theme = next;
  try { localStorage.setItem("theme", next); } catch (e) { /* private mode */ }
  syncTheme();
  readWaveColor();
  world?.setTheme(next);
});
syncTheme();

/* ---------- Nav: background once scrolled, mobile menu ---------- */
const nav = $("#nav");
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
matchMedia("(min-width: 1180px)").addEventListener("change", (e) => e.matches && setMenu(false));

/* ---------- Chapter spine: which chapter you are in ---------- */
const chapters = $$("main [data-chapter]");
const spineLinks = $$("#spine a");
let chapterNow = "";
function drawSpine() {
  const mid = innerHeight * 0.5;
  let cur = chapters[0]?.dataset.chapter;
  for (const c of chapters) if (c.getBoundingClientRect().top <= mid) cur = c.dataset.chapter;
  if (cur === chapterNow) return;
  chapterNow = cur;
  spineLinks.forEach((a) => (a.dataset.chapter === cur ? a.setAttribute("aria-current", "true") : a.removeAttribute("aria-current")));
}

/* ---------- Reveals: short, once (ScrollTrigger batches what enters together) ---------- */
const reveal = (els) => els.forEach((el, i) => { el.style.transitionDelay = `${[0, 70, 130, 180, 220, 250][Math.min(i, 5)]}ms`; el.classList.add("in"); });
if (reduce) $$(".rv").forEach((el) => el.classList.add("in"));
else if (ScrollTrigger) ScrollTrigger.batch(".rv", { start: "top 90%", once: true, onEnter: reveal });
else {
  const io = new IntersectionObserver((entries) => entries.forEach((e) => { if (e.isIntersecting) { reveal([e.target]); io.unobserve(e.target); } }), { rootMargin: "0px 0px -10% 0px" });
  $$(".rv").forEach((el) => io.observe(el));
}

/* ---------- Figures count up once ---------- */
if (!reduce) {
  const counters = $$("[data-count]");
  const io = new IntersectionObserver(([e]) => {
    if (!e.isIntersecting) return;
    io.disconnect();
    const t0 = performance.now();
    const run = (now) => {
      const k = clamp((now - t0) / 1200, 0, 1);
      const ease = 1 - Math.pow(1 - k, 3);
      counters.forEach((c) => { c.textContent = (+c.dataset.count * ease).toFixed(+(c.dataset.decimals || 0)); });
      if (k < 1) requestAnimationFrame(run);
    };
    counters.forEach((c) => { c.textContent = "0"; });
    requestAnimationFrame(run);
  }, { threshold: 0.6 });
  if (counters.length) io.observe(counters[0].closest("dl"));
}

/* ==========================================================================
   Work rail: pinned with ScrollTrigger on wide screens. Each card is a stop on
   the camera's route through the city; on phones the cards simply stack.
   ========================================================================== */
const rail = $("#work");
const railPin = $(".rail-pin", rail);
const track = $("#track");
const cards = $$(".card", track);
const railBar = $("#rail-bar");
const railNow = $("#rail-now");
let railST = null;
let frontCard = null;
let hopT = 0; // when the card in front last changed

const railTravel = () => {
  if (cards.length < 2) return 0;
  return cards[cards.length - 1].offsetLeft - cards[0].offsetLeft;
};
function railProgress(p) {
  railBar.style.transform = `scaleX(${p.toFixed(4)})`;
  const i = clamp(Math.round(p * (cards.length - 1)), 0, cards.length - 1);
  railNow.textContent = String(i + 1);
  if (cards[i] !== frontCard) {
    frontCard?.classList.remove("is-front");
    frontCard = cards[i];
    frontCard.classList.add("is-front");
    hopT = performance.now();
  }
}
if (gsap && ScrollTrigger && !reduce) {
  const mm = gsap.matchMedia();
  mm.add("(min-width: 900px) and (min-height: 620px)", () => {
    rail.classList.add("is-pinned");
    const tween = gsap.to(track, {
      x: () => -railTravel(), ease: "none",
      scrollTrigger: {
        trigger: rail, pin: railPin, start: "top top", end: () => `+=${Math.max(innerHeight, railTravel() * 1.5)}`,
        scrub: 0.6, invalidateOnRefresh: true, onUpdate: (st) => railProgress(st.progress),
      },
    });
    railST = tween.scrollTrigger;
    railProgress(0);
    return () => { railST = null; rail.classList.remove("is-pinned"); frontCard?.classList.remove("is-front"); frontCard = null; };
  });
}
// a signal hops node to node along the route of the card in front
function drawRoute(now) {
  if (reduce) return;
  for (const c of cards) {
    const hops = $$(".route li", c);
    const on = c === frontCard || (!railST && c.getBoundingClientRect().top < innerHeight * 0.6 && c.getBoundingClientRect().bottom > innerHeight * 0.3);
    const k = on ? Math.floor((now - hopT) / 520) % (hops.length + 2) : -1;
    hops.forEach((li, i) => li.classList.toggle("hit", i === k));
  }
}
function scrollToCard(i) {
  if (!railST) { cards[i].scrollIntoView({ behavior, block: "center" }); return; }
  scrollTo({ top: railST.start + (i / (cards.length - 1)) * (railST.end - railST.start), behavior });
}
cards.forEach((c, i) => c.addEventListener("focusin", () => { if (railST) scrollToCard(i); }));

/* ==========================================================================
   Skills: six disciplines. A signal runs down one at a time; pick one to hold it.
   The rack for that discipline lights up in the world.
   ========================================================================== */
const escapeHtml = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const bay = $("#bay");
const bayCols = $("#bay-cols");
const bayRead = $("#bay-read");
const GROUPS = $$(".bay-col", bayCols).map((col) => ({ col, group: $(".bay-btn", col).textContent, items: $$("li", col) }));
let band = -1;
function readBay(gi = band) {
  if (gi < 0) { bayRead.innerHTML = `<strong>Six disciplines, twenty-four skills.</strong> Pick one to isolate it.`; return; }
  const g = GROUPS[gi];
  bayRead.innerHTML = `<strong>${escapeHtml(g.group)}</strong> · ${g.items.map((li) => escapeHtml(li.textContent)).join(", ")}`;
}
function setBand(g, toggle = true) {
  band = toggle && band === g ? -1 : g;
  bayCols.classList.toggle("filtered", band >= 0);
  GROUPS.forEach((G, i) => {
    G.col.classList.toggle("on", i === band);
    $(".bay-btn", G.col).setAttribute("aria-pressed", String(i === band));
  });
  bayT = performance.now();
  readBay();
  world?.setSkill(band);
}
bayCols.addEventListener("click", (e) => { const b = e.target.closest(".bay-btn"); if (b) setBand(+b.closest(".bay-col").dataset.g); });
bayCols.addEventListener("pointerover", (e) => { const col = e.target.closest(".bay-col"); if (col && band < 0) readBay(+col.dataset.g); });
bayCols.addEventListener("pointerleave", () => readBay());
readBay();
let bayVisible = false, bayT = 0, bayLit = -1;
new IntersectionObserver(([e]) => { bayVisible = e.isIntersecting; }).observe(bay);
function drawBay(now) {
  if (!bayVisible || reduce) return;
  const beat = Math.floor((now - bayT) / 420);
  const gi = band >= 0 ? band : Math.floor(beat / 5) % GROUPS.length;
  const k = beat % 5;
  GROUPS.forEach((G, i) => G.items.forEach((li, j) => li.classList.toggle("hit", i === gi && j === k)));
  if (gi !== bayLit) { bayLit = gi; world?.setCycle(gi); }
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
      if (!reduce) { panel.classList.remove("is-entering"); void panel.offsetWidth; panel.classList.add("is-entering"); }
      $$(".scope", panel).forEach((sc) => sc._scope?.build());
    } else if (!on) panel.hidden = true;
  }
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
   Scopes: each instrument's readings drawn as a trace with a packet running
   along it. The floor scope scrolls live.
   ========================================================================== */
const NS = "http://www.w3.org/2000/svg";
const svgEl = (tag, attrs) => { const el = document.createElementNS(NS, tag); for (const k in attrs) el.setAttribute(k, attrs[k]); return el; };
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
  const at = (u) => {
    const n = vals.length, f = live ? ((u % n) + n) % n : clamp(u, 0, n - 1);
    const k = Math.floor(f), t = f - k;
    const a = vals[k % n], b = vals[live ? (k + 1) % n : Math.min(k + 1, n - 1)];
    return a + (b - a) * (1 - Math.cos(t * Math.PI)) / 2;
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
        const x = (j / steps) * this.w, u = (live ? offset : 0) + (j / steps) * span;
        let v = at(u);
        if (live && !reduce) v += Math.sin(u * 5.3 + offset * 0.7) * 1.6;
        d += `${j ? "L" : "M"}${x.toFixed(1)},${this.y(v).toFixed(1)}`;
      }
      trace.setAttribute("d", d);
      area.setAttribute("d", `${d}L${this.w},${this.h}L0,${this.h}Z`);
    },
    draw(now) {
      if (!this.visible || !this.w) return;
      const t = now / 1000;
      if (live) this.path(reduce ? 0 : t * 0.9);
      const cycle = 3.2, k = reduce ? 1 : ((t % cycle) / cycle) * 1.15;
      const u = clamp(k, 0, 1), x = u * this.w;
      let y;
      if (live) { const uu = (reduce ? 0 : t * 0.9) + u * 8; y = this.y(at(uu) + (reduce ? 0 : Math.sin(uu * 5.3 + t * 0.63) * 1.6)); }
      else y = this.y(at(u * (vals.length - 1)));
      for (const c of [glow, dot]) { c.setAttribute("cx", x.toFixed(1)); c.setAttribute("cy", y.toFixed(1)); c.style.opacity = k <= 1 ? "1" : "0"; }
    },
  };
  host._scope = s;
  new IntersectionObserver(([e]) => { s.visible = e.isIntersecting; if (s.visible && !s.w) s.build(); }).observe(host);
  return s;
});
const rebuildScopes = () => SCOPES.forEach((s) => s.build());
addEventListener("resize", rebuildScopes);
document.fonts?.ready.then(rebuildScopes);

/* ==========================================================================
   AI agent map: wires between the real node boxes, packets on the wires
   ========================================================================== */
const agentMap = $("#agent-map");
const wires = $("#agent-wires");
const N = Object.fromEntries($$(".node", agentMap).map((n) => [n.dataset.n, n]));
let agent = null, agentVisible = false;
function buildAgent() {
  const box = agentMap.getBoundingClientRect();
  if (!box.width) return;
  const r = (k) => { const b = N[k].getBoundingClientRect(); return { l: b.left - box.left, r: b.right - box.left, t: b.top - box.top, b: b.bottom - box.top, cx: b.left - box.left + b.width / 2, cy: b.top - box.top + b.height / 2 }; };
  const q = r("q"), llm = r("llm"), mcp = r("mcp"), router = r("router"), out = r("out");
  const src = ["erp", "iot", "docs"].map(r);
  const j1 = { x: (q.r + llm.l) / 2, y: q.cy }, j2 = { x: (mcp.r + router.l) / 2, y: mcp.cy };
  const mid1 = (mcp.b + src[0].t) / 2, mid2 = (src[0].b + out.t) / 2;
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
    glow.style.opacity = dot.style.opacity = "0";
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
    const k = (((t - w.off) % cycle) + cycle) % cycle / 0.75;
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
let waveEnergy = 0, waveVisible = false, waveColor = "#3fd4c6";
function readWaveColor() { waveColor = getComputedStyle(document.documentElement).getPropertyValue("--accent").trim() || waveColor; }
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
    wctx.globalAlpha = alpha; wctx.strokeStyle = waveColor; wctx.lineWidth = 1.5; wctx.stroke();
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
  if (r.bottom > 0 && r.top < innerHeight) {
    tl.style.setProperty("--tl", clamp((innerHeight * 0.5 - r.top) / r.height, 0, 1).toFixed(3));
    tlItems.forEach((li) => { const b = li.getBoundingClientRect(); li.classList.toggle("is-past", b.top + b.height / 2 <= innerHeight * 0.5 + 2); });
  }
  drawSpine();
}

/* ---------- One loop for page-side motion; it idles while the tab is hidden ---------- */
{
  let raf = 0;
  const tick = (now) => {
    drawRoute(now); drawBay(now); SCOPES.forEach((s) => s.draw(now)); drawAgent(now); drawWave(now); drawChrome();
    raf = requestAnimationFrame(tick);
  };
  const start = () => { if (!raf) raf = requestAnimationFrame(tick); };
  document.addEventListener("visibilitychange", () => { if (document.hidden) { cancelAnimationFrame(raf); raf = 0; } else start(); });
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
  { label: "About me", cat: "Navigation", href: "#about" },
  { label: "Journey / timeline", cat: "Navigation", href: "#timeline" },
  { label: "Technical articles", hint: "Blog", cat: "Navigation", href: "#blog" },
  { label: "Why hire me", cat: "Navigation", href: "#why" },
  { label: "Contact", cat: "Navigation", href: "#contact" },
  ...cards.map((c, i) => ({ label: $("h3", c).textContent, hint: $(".metric", c).textContent, cat: "Projects", card: i })),
  ...GROUPS.map((g, i) => ({ label: g.group, hint: g.items.map((li) => li.textContent).join(", "), cat: "Skills", group: i })),
  ...$$("[data-post]").map((a) => ({ label: a.textContent, hint: a.closest(".post").querySelector("time").textContent, cat: "Articles", post: a.dataset.post })),
  { label: "Try the ERP assistant demo", cat: "Actions", action: "bot" },
  { label: "Download resume", cat: "Actions", action: "resume" },
  { label: "Switch theme", cat: "Actions", action: "theme" },
  { label: "Schedule a call", hint: "Calendly", cat: "Actions", href: LINKS.calendly, ext: true },
  { label: "Email", hint: "kunalayush30@gmail.com", cat: "Links", href: LINKS.email, ext: true },
  { label: "GitHub", hint: "ayushkr300", cat: "Links", href: LINKS.github, ext: true },
  { label: "LinkedIn", cat: "Links", href: LINKS.linkedin, ext: true },
];
let cmdItems = [], cmdIndex = 0;
function renderCmds(q) {
  const query = q.trim().toLowerCase();
  const list = query ? COMMANDS.filter((c) => `${c.label} ${c.hint || ""} ${c.cat}`.toLowerCase().includes(query)) : COMMANDS;
  cmdResults.replaceChildren();
  cmdItems = []; cmdIndex = 0;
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
      h.className = "cmd-section"; h.setAttribute("role", "presentation"); h.textContent = c.cat;
      cmdResults.append(h); lastCat = c.cat;
    }
    const item = document.createElement("div");
    item.className = "cmd-item"; item.id = `cmd-opt-${i}`; item.setAttribute("role", "option"); item.textContent = c.label;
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
  if (c.action === "bot") return setBot(true);
  if (c.post) return openArticle(c.post);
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
  if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") { e.preventDefault(); cmd.open ? cmd.close() : openCmd(); }
});
function downloadResume() {
  const a = document.createElement("a");
  a.href = RESUME.href; a.download = RESUME.name;
  document.body.append(a); a.click(); a.remove();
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
    s.src = EMAILJS.src; s.async = true;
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
Object.values(fields).forEach((f) => {
  f.el.addEventListener("blur", () => { if (f.el.value) check(f); });
  f.el.addEventListener("input", () => { if (f.el.getAttribute("aria-invalid") === "true") check(f); });
});
form.addEventListener("submit", async (e) => {
  e.preventDefault();
  $("#form-error").hidden = true;
  const results = Object.values(fields).map(check);
  if (results.includes(false)) { Object.values(fields).find((f) => f.el.getAttribute("aria-invalid") === "true")?.el.focus(); return; }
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
    waveEnergy = 1;
    world?.flare?.();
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
   The world: loaded right after first paint; never on Save-Data or without WebGL.
   The page tells it where each shot sits in the scroll.
   ========================================================================== */
function canUseWebGL() {
  if (navigator.connection?.saveData) return false;
  try { const c = document.createElement("canvas"); return !!c.getContext("webgl2"); }
  catch (e) { return false; }
}
function computeBeats() {
  if (!world) return;
  const maxY = Math.max(0, document.documentElement.scrollHeight - innerHeight);
  const list = $$("[data-shot]").map((el) => {
    let y;
    if (el.id === "top") y = 0;
    else if (railST && el.classList.contains("card")) y = railST.start + (cards.indexOf(el) / (cards.length - 1)) * (railST.end - railST.start);
    else { const r = el.getBoundingClientRect(); y = r.top + scrollY + r.height / 2 - innerHeight / 2; }
    return { shot: el.dataset.shot, y: clamp(y, 0, maxY) };
  }).sort((a, b) => a.y - b.y);
  for (let i = 1; i < list.length; i++) if (list[i].y <= list[i - 1].y) list[i].y = list[i - 1].y + 1;
  world.setBeats(list);
}
let beatTimer = 0;
const queueBeats = () => { clearTimeout(beatTimer); beatTimer = setTimeout(computeBeats, 120); };
addEventListener("resize", queueBeats);
document.fonts?.ready.then(queueBeats);
ScrollTrigger?.addEventListener("refresh", queueBeats);
addEventListener("load", queueBeats);

if (canUseWebGL()) {
  requestAnimationFrame(() => setTimeout(async () => {
    try {
      const { createWorld } = await import("./world/world.js");
      world = await createWorld({ host: $("#world"), reduce });
      // frosted panels cost a blur over a live canvas: only where the GPU has room
      if (world.tier === "high") document.documentElement.classList.add("fx-blur");
      world.setTheme(theme());
      world.setSkill(band);
      computeBeats();
      window.__world = world;
    } catch (err) {
      console.warn("The 3D world could not start; the still horizon stays.", err);
    }
  }, 0));
}

/* ==========================================================================
   Blog: each row opens its article in the reader (a native <dialog>).
   Likes are kept in this browser. Comments use Giscus once it is configured,
   otherwise a comment box that is also kept in this browser.
   ========================================================================== */
const GISCUS_CONFIG = {
  enabled: false, // flip to true once the fields below are filled in
  repo: "ayushkr300/REPLACE_WITH_REPO", // "username/repo" — must be public
  repoId: "",
  category: "Announcements",
  categoryId: "",
};

const ARTICLES = {
  "mcp-chatbot": {
    tag: "AI · MCP · ERPNext",
    read: "7 min read",
    date: "June 2025",
    title: "How I Built an AI Chatbot for ERPNext Using the Model Context Protocol",
    topics: ["Python", "MCP", "OpenAI", "Frappe"],
    body: `
      <p>Most "AI for your ERP" demos follow the same shape: bolt a chat widget onto the corner of the screen, wire it to a single API key, and call it done. It looks impressive in a five-minute demo and falls apart the moment a real user asks something the prompt wasn't written for — or worse, asks for something they don't have permission to see.</p>
      <p>When I set out to build an AI assistant for our ERPNext instance at Keepsake Automation, I wanted something closer to a real product: an assistant that could answer natural-language questions about live business data — purchase orders, stock levels, leave balances, sales figures — without ever being given a standing, unscoped door into the database.</p>
      <h3>Why not just give the LLM a database connection?</h3>
      <p>The tempting shortcut is to hand the model a SQL tool and let it write its own queries. I ruled this out almost immediately. ERPNext's permission model is woven through the framework — role-based access, user permissions, document-level restrictions — and none of that exists at the raw SQL layer. A model with direct database access would either ignore that model entirely or require me to reimplement it inside a prompt, which is exactly the kind of thing that breaks quietly in production.</p>
      <p>Instead, I built around the <strong>Model Context Protocol (MCP)</strong>, which gives the LLM a fixed set of typed tools rather than open-ended access. The model doesn't write queries — it calls <code>get_list("Sales Invoice", filters=...)</code> or <code>create_doc("ToDo", ...)</code>, and the server decides what that's allowed to mean for the logged-in user.</p>
      <h3>The architecture</h3>
      <p>The system has four single-responsibility pieces on the backend:</p>
      <ul>
        <li><strong>IntentClassifier</strong> — figures out what the user is actually asking for (a lookup, a report, a creation action) before any tool is touched.</li>
        <li><strong>EntityExtractor</strong> — pulls out the specifics: dates, document types, amounts, employee names.</li>
        <li><strong>IntentRouter</strong> — maps the classified intent to one of 120+ MCP tool categories and assembles the call.</li>
        <li><strong>ResponseFormatter</strong> — turns the raw Frappe response into something a non-technical user can read, and strips anything that looks like an internal stack trace or field name before it reaches the chat window.</li>
      </ul>
      <p>On the frontend, the widget talks to the backend over <code>frappe.realtime</code> (Socket.IO) rather than Server-Sent Events. That decision came out of a debugging session where the frontend and backend had quietly drifted apart — the UI was written assuming SSE, while the actual implementation streamed over the existing realtime layer that Frappe already runs for desk notifications. Once that mismatch was found, conversation state could live in two DocTypes, <code>Chatbot Conversation</code> and <code>Chatbot Message</code>, which made multi-turn context and per-user chat history straightforward to support.</p>
      <h3>Permission-awareness, not an afterthought</h3>
      <p>Every tool call carries the requesting user's session. If a Sales user asks for HR leave records, the MCP server's permission layer rejects the call before it ever reaches the database — the model never sees data it shouldn't, and it can't be prompted around that boundary because the boundary isn't implemented in the prompt.</p>
      <h3>What I'd do differently</h3>
      <p>I underestimated how much UX work sits on top of "the AI works." Role-aware quick actions, dark mode, voice input, dynamic autocomplete, and sanitizing raw error messages before they reach a non-technical end user all turned out to matter as much as the tool-routing logic itself. If I started over, I'd design the response-formatting layer first, not last.</p>
      <h3>Where it stands now</h3>
      <p>The assistant is live in production, used daily across HR, Sales, Accounts, Inventory, and Operations, and currently covers 120+ distinct tool categories. The next phase is expanding multi-turn reasoning so the assistant can chain several tool calls together for genuinely complex questions, rather than answering one lookup at a time.</p>
    `,
  },
  "weld-iot": {
    tag: "Industrial · IoT · AWS",
    read: "5 min read",
    date: "May 2025",
    title: "Factory Floor to Cloud: Designing Real-Time IoT Data Pipelines for Manufacturing",
    topics: ["AWS Lambda", "S3", "React", "IoT"],
    body: `
      <p>Our KUKA welding robots generate a steady stream of operational data — weld time, arc voltage, wire feed speed — every single shift. Before this project, that data lived in proprietary machine logs that nobody looked at unless something had already gone wrong. Quality review meant manually tracing a defect back through hours of unstructured exports. That's slow, and it's the kind of process that only catches problems after they've already shipped.</p>
      <h3>The brief</h3>
      <p>Build a pipeline that ingests robot telemetry continuously, normalizes it into something queryable, and makes it visible in close to real time — without ever losing a weld event, because a missing data point is indistinguishable from a quality issue if nobody can tell the difference later.</p>
      <h3>The pipeline</h3>
      <p>The machines export over FTP on a schedule. From there:</p>
      <ul>
        <li><strong>Ingestion</strong> — an AWS Lambda function watches for new exports and parses them as they land.</li>
        <li><strong>Raw storage</strong> — every parsed file is written to S3 untouched, so there's always a source of truth to replay from if a downstream step needs fixing.</li>
        <li><strong>Normalized store</strong> — a structured MySQL schema holds the cleaned, query-ready version: one row per weld event, joined against robot and shift metadata.</li>
        <li><strong>Dashboard</strong> — a React frontend reads from a lightweight API and renders live charts, with CloudWatch handling alerting when a reading falls outside spec.</li>
      </ul>
      <h3>The part that actually mattered: not losing data</h3>
      <p>The interesting engineering problem wasn't the happy path — it was making sure a flaky FTP transfer or a Lambda cold-start timeout couldn't silently drop a weld event. Every ingestion run is idempotent and checkpointed, so a retried run never double-counts and a failed run never disappears without a trace in CloudWatch.</p>
      <h3>Results</h3>
      <p>Quality review time dropped by roughly 40% once reviewers could query structured data instead of reading raw exports, and we get real-time alerts the moment a reading drifts out of spec — instead of finding out at the next scheduled audit.</p>
      <h3>What's next</h3>
      <p>The current dashboard is reactive — it shows you what happened. The next iteration aims to be predictive: flagging a robot trending toward an out-of-spec weld before it produces one, using the same normalized history this pipeline already collects.</p>
    `,
  },
  "erp-architecture": {
    tag: "ERPNext · Frappe · Architecture",
    read: "6 min read",
    date: "April 2025",
    title: "Why ERPNext Custom Apps Beat Monkey-Patching: An Upgrade-Safe Approach",
    topics: ["ERPNext", "Frappe", "Python", "Architecture"],
    body: `
      <p>After deploying 8+ custom modules to production ERPNext instances, I've settled on one rule that I don't break: never touch ERPNext core. It's tempting in the moment — a quick edit to a core file feels faster than scaffolding a whole new app — and it is faster, right up until the next <code>bench update</code> silently reverts your change or breaks in a way that takes an afternoon to trace back to a two-line edit from six months ago.</p>
      <h3>The alternative: proper Frappe apps</h3>
      <p>Frappe is built to be extended without modification, and the tooling reflects that:</p>
      <ul>
        <li><strong>Custom DocTypes</strong> — new data models that live alongside core ones, versioned in your own app, fully respecting the framework's permission and workflow systems.</li>
        <li><strong>Server scripts and hooks</strong> — instead of editing a core controller, you hook into the lifecycle events it already exposes (<code>validate</code>, <code>on_submit</code>, <code>before_save</code>) from your own namespace.</li>
        <li><strong>Custom print formats via Jinja</strong> — industry-specific document layouts without touching the rendering engine itself.</li>
      </ul>
      <p>Every customization for a manufacturing client — approval chains across four departments, bespoke print formats matching compliance requirements, email/SMS triggers on workflow transitions — was built this way, inside the <code>addon</code> app namespace, with zero edits to ERPNext's own source.</p>
      <h3>Why this matters more than it seems to</h3>
      <p>The benefit isn't visible on day one. It shows up a year later, when an upgrade that would otherwise be a multi-day merge-conflict exercise becomes a non-event, because nothing you built was ever in the part of the codebase that changed. Clients who've been burned by a previous vendor's monkey-patches tend to understand this instantly once you explain it; the ones who haven't yet usually do after their first painful upgrade.</p>
      <h3>The trade-off</h3>
      <p>It is occasionally slower up front. Building a proper DocType and hook structure takes more scaffolding than editing three lines in a core file. I've made peace with that trade — the slower path is the one that's still standing after the framework's next major release.</p>
      <h3>A rule of thumb</h3>
      <p>If a customization can't be expressed as a new app, a hook, a server script, or a client script, it usually means the requirement needs to be reshaped — not that core needs to be opened up. In every project so far, that's held.</p>
    `,
  },
};

const reader = $("#reader");
const readerBody = $("#reader-body");
const readerScroll = $("#reader-scroll");
const readerProgress = $("#reader-progress");
const readStore = (key) => { try { return JSON.parse(localStorage.getItem(key) || "{}"); } catch (e) { return {}; } };
const writeStore = (key, v) => { try { localStorage.setItem(key, JSON.stringify(v)); } catch (e) { /* private mode */ } };
const HEART = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M19 14c1.5-1.5 3-3.2 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.8 0-3 .5-4.5 2-1.5-1.5-2.7-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4 3 5.5l7 7Z"/></svg>';
let readerReturn = null;

function openArticle(slug, { push = true } = {}) {
  const a = ARTICLES[slug];
  if (!a) return;
  readerReturn = document.activeElement;
  readerBody.innerHTML = `
    <p class="reader-tag">${escapeHtml(a.tag)}</p>
    <h2 id="reader-title">${escapeHtml(a.title)}</h2>
    <p class="reader-meta"><span>${escapeHtml(a.date)}</span><span>${escapeHtml(a.read)}</span></p>
    <div class="prose-long">${a.body}</div>
    <ul class="inline-list" aria-label="Topics" style="margin-top:28px">${a.topics.map((t) => `<li>${escapeHtml(t)}</li>`).join("")}</ul>
    <div class="reader-foot">
      <button class="like" id="like" type="button" aria-pressed="false">${HEART}<span id="like-count">0</span><span class="sr">likes</span></button>
      <span class="like-note">Likes are saved in this browser</span>
    </div>
    <section class="comments" id="comments" aria-labelledby="comments-title"></section>`;
  setupLike(slug);
  setupComments(slug);
  if (!reader.open) reader.showModal();
  readerScroll.scrollTop = 0;
  readerProgress.style.transform = "scaleX(0)";
  $("#reader-close").focus();
  if (push) history.replaceState(null, "", `#post-${slug}`);
}
function closeArticle() { if (reader.open) reader.close(); }
reader.addEventListener("close", () => {
  if (location.hash.startsWith("#post-")) history.replaceState(null, "", "#blog");
  if (readerReturn && document.contains(readerReturn)) readerReturn.focus();
  readerReturn = null;
});
$("#reader-close").addEventListener("click", closeArticle);
reader.addEventListener("click", (e) => { if (e.target === reader) closeArticle(); });
readerScroll.addEventListener("scroll", () => {
  const max = Math.max(1, readerScroll.scrollHeight - readerScroll.clientHeight);
  readerProgress.style.transform = `scaleX(${(readerScroll.scrollTop / max).toFixed(4)})`;
}, { passive: true });
$$("[data-post]").forEach((link) => link.addEventListener("click", (e) => { e.preventDefault(); openArticle(link.dataset.post); }));
if (location.hash.startsWith("#post-")) openArticle(location.hash.slice(6), { push: false });

function setupLike(slug) {
  const btn = $("#like");
  const count = $("#like-count");
  const paint = () => {
    const e = readStore("blogLikes")[slug] || { count: 0, likedByMe: false };
    count.textContent = String(e.count);
    btn.setAttribute("aria-pressed", String(e.likedByMe));
  };
  paint();
  btn.addEventListener("click", () => {
    const store = readStore("blogLikes");
    const e = store[slug] || { count: 0, likedByMe: false };
    e.count = e.likedByMe ? Math.max(0, e.count - 1) : e.count + 1;
    e.likedByMe = !e.likedByMe;
    store[slug] = e;
    writeStore("blogLikes", store);
    paint();
  });
}

function setupComments(slug) {
  const mount = $("#comments");
  if (GISCUS_CONFIG.enabled && GISCUS_CONFIG.repo && GISCUS_CONFIG.repoId && GISCUS_CONFIG.categoryId) {
    mount.innerHTML = `<h3 id="comments-title">Discussion</h3><div class="giscus-mount"></div>`;
    const s = document.createElement("script");
    s.src = "https://giscus.app/client.js";
    const attrs = {
      "data-repo": GISCUS_CONFIG.repo, "data-repo-id": GISCUS_CONFIG.repoId,
      "data-category": GISCUS_CONFIG.category, "data-category-id": GISCUS_CONFIG.categoryId,
      "data-mapping": "specific", "data-term": slug, "data-strict": "1", "data-reactions-enabled": "1",
      "data-emit-metadata": "0", "data-input-position": "top",
      "data-theme": theme() === "light" ? "light" : "dark_dimmed",
      crossorigin: "anonymous",
    };
    for (const k in attrs) s.setAttribute(k, attrs[k]);
    s.async = true;
    $(".giscus-mount", mount).append(s);
    return;
  }
  mount.innerHTML = `
    <h3 id="comments-title">Comments</h3>
    <p class="comments-note">Comments are saved in your browser on this device — they won’t appear for other visitors yet.</p>
    <form class="comment-form" id="comment-form">
      <label class="sr" for="comment-name">Your name</label>
      <input type="text" id="comment-name" placeholder="Your name" autocomplete="name" required />
      <label class="sr" for="comment-text">Comment</label>
      <textarea id="comment-text" placeholder="Share a thought…" required></textarea>
      <button type="submit" class="btn btn-ghost btn-small">Post comment</button>
    </form>
    <ol class="comment-list" id="comment-list"></ol>`;
  const list = $("#comment-list");
  const render = () => {
    const items = readStore("blogComments")[slug] || [];
    list.innerHTML = items.length
      ? items.map((c) => `<li><b>${escapeHtml(c.name)}</b><time>${escapeHtml(c.date)}</time><p>${escapeHtml(c.text)}</p></li>`).join("")
      : `<li class="comment-empty">No comments yet — be the first to share a thought.</li>`;
  };
  render();
  $("#comment-form").addEventListener("submit", (e) => {
    e.preventDefault();
    const name = $("#comment-name").value.trim();
    const text = $("#comment-text").value.trim();
    if (!name || !text) return;
    const store = readStore("blogComments");
    (store[slug] ||= []).push({ name, text, date: new Date().toLocaleDateString(undefined, { year: "numeric", month: "short", day: "numeric" }) });
    writeStore("blogComments", store);
    e.target.reset();
    render();
  });
}

/* ==========================================================================
   Assistant demo: sample answers that show what the real ERP assistant does
   ========================================================================== */
const botFab = $("#bot-fab");
const bot = $("#bot");
const botLog = $("#bot-log");
const botSugg = $("#bot-sugg");
const BOT_ANSWERS = {
  "Show me all open POs this month":
    "Found 14 open POs totalling ₹4.2L. Top supplier: Tata Steel (3 orders). 2 are overdue by >7 days.",
  "What is the current stock level for Item A?":
    "Item A: 450 units in stock. Reorder level: 500 units. Warehouse: Stores - KA. Last receipt: 3 days ago.",
  "List overdue Sales Invoices above 1 Lakh":
    "Found 7 unpaid invoices totalling ₹12.4L. Oldest: INV-2025-0041 (34 days overdue, customer: Apex Industries).",
  "Show employee leave balance for this quarter":
    "You have 8 Casual Leaves remaining, 4 Sick Leaves, and 2 Privilege Leaves for Q2 2025.",
  "What are the top 5 selling items this year?":
    "1. Steel Plates — ₹28L\n2. Welding Rods — ₹19L\n3. Industrial Paint — ₹15L\n4. Fasteners — ₹12L\n5. Safety Helmets — ₹9L",
  "Create a new ToDo for follow-up with client":
    "Created ToDo: 'Follow-up with client' assigned to you, due in 3 days. Priority: Medium.",
};
function setBot(open) {
  botFab.setAttribute("aria-expanded", String(open));
  if (open) {
    bot.hidden = false;
    if (!reduce) { bot.classList.add("is-entering"); requestAnimationFrame(() => requestAnimationFrame(() => bot.classList.remove("is-entering"))); }
    ($("button", botSugg) || $("#bot-close")).focus();
  } else {
    bot.hidden = true;
    botFab.focus();
  }
}
botFab.addEventListener("click", () => setBot(true));
$("#bot-close").addEventListener("click", () => setBot(false));
bot.addEventListener("keydown", (e) => { if (e.key === "Escape") { e.stopPropagation(); setBot(false); } });
function say(text, who) {
  const p = document.createElement("p");
  p.className = `msg ${who}`;
  p.textContent = text;
  botLog.append(p);
  botLog.scrollTop = botLog.scrollHeight;
  return p;
}
botSugg.addEventListener("click", (e) => {
  const b = e.target.closest("button[data-query]");
  if (!b) return;
  const q = b.dataset.query;
  say(q, "user");
  b.remove();
  ($("button", botSugg) || $("#bot-close")).focus();
  const typing = say("", "ai typing");
  typing.innerHTML = "<i></i><i></i><i></i>";
  typing.setAttribute("aria-label", "Assistant is typing");
  setTimeout(() => {
    typing.remove();
    say(BOT_ANSWERS[q] || "Processing your request... Data fetched successfully from ERPNext.", "ai");
  }, reduce ? 300 : 1200);
});

/* ---------- Footer year ---------- */
$("#current-year").textContent = String(new Date().getFullYear());
