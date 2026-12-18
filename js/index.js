/* ==========================================================================
   Page behaviour. Plain modules, no framework.
   ========================================================================== */
const $ = (s, root = document) => root.querySelector(s);
const $$ = (s, root = document) => [...root.querySelectorAll(s)];
const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
const wide = matchMedia("(min-width: 900px)");

const RESUME = { href: "Ayush_Kumar%202.pdf", name: "Ayush_Kumar_Resume.pdf" };
const LINKS = {
  email: "mailto:kunalayush30@gmail.com",
  linkedin: "https://linkedin.com/in/ayush-kumar-07669930b",
  github: "https://github.com/ayushkr300",
  calendly: "https://calendly.com/ayushkumar",
};

/* ---------- Theme ---------- */
const themeBtn = $("#theme-toggle");
let map = null;
function syncThemeButton() {
  const dark = document.documentElement.dataset.theme === "dark";
  themeBtn.setAttribute("aria-label", dark ? "Switch to light theme" : "Switch to dark theme");
}
themeBtn.addEventListener("click", () => {
  const next = document.documentElement.dataset.theme === "dark" ? "light" : "dark";
  document.documentElement.dataset.theme = next;
  try { localStorage.setItem("theme", next); } catch (e) { /* private mode */ }
  syncThemeButton();
  map?.applyTheme();
});
syncThemeButton();

/* ---------- Nav: border on scroll, current section, mobile menu ---------- */
const nav = $("#nav");
const topSentinel = document.createElement("div");
topSentinel.style.cssText = "position:absolute;top:0;height:1px;width:1px";
document.body.prepend(topSentinel);
new IntersectionObserver(([e]) => nav.classList.toggle("is-scrolled", !e.isIntersecting)).observe(topSentinel);

const navLinks = $$(".nav-links a");
const sectionIds = navLinks.map((a) => a.getAttribute("href").slice(1));
const sectionObserver = new IntersectionObserver(
  (entries) => {
    for (const e of entries) {
      if (!e.isIntersecting) continue;
      for (const a of navLinks) {
        if (a.getAttribute("href") === `#${e.target.id}`) a.setAttribute("aria-current", "true");
        else a.removeAttribute("aria-current");
      }
    }
  },
  { rootMargin: "-45% 0px -50% 0px" },
);
sectionIds.forEach((id) => { const el = document.getElementById(id); if (el) sectionObserver.observe(el); });

const menuBtn = $("#menu-btn");
const mobileMenu = $("#mobile-menu");
function setMenu(open) {
  menuBtn.setAttribute("aria-expanded", String(open));
  menuBtn.setAttribute("aria-label", open ? "Close menu" : "Open menu");
  mobileMenu.hidden = !open;
}
menuBtn.addEventListener("click", () => setMenu(menuBtn.getAttribute("aria-expanded") !== "true"));
mobileMenu.addEventListener("click", (e) => { if (e.target.closest("a")) setMenu(false); });
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && !mobileMenu.hidden) { setMenu(false); menuBtn.focus(); }
});
matchMedia("(min-width: 1081px)").addEventListener("change", (e) => e.matches && setMenu(false));

/* ---------- Back to top ---------- */
const backTop = $("#back-top");
new IntersectionObserver(([e]) => backTop.classList.toggle("is-visible", !e.isIntersecting && e.boundingClientRect.top < 0))
  .observe($(".hero"));

/* ==========================================================================
   System map: one active project shared by the map, caption, chips and list
   ========================================================================== */
const stage = $("#stage");
const stage3d = $("#stage-3d");
const captionTitle = $("#stage-caption-title");
const captionRoute = $("#stage-caption-route");
const caption = $(".stage-caption");
const hint = $("#stage-hint");
const chips = $$("[data-select]");
const projects = $$(".project[data-project]");
const flatNodes = $$(".stage-flat [data-node]");
let ROUTES = null;
let NODES = null;
let activeId = null;

const OVERVIEW = {
  title: "The systems behind my work",
  route: "From the factory floor to the cloud. Pick a project to trace its route.",
};

function renderCaption(id) {
  const apply = () => {
    if (!id || !ROUTES) {
      const article = id && $(`.project[data-project="${id}"]`);
      captionTitle.textContent = article ? $("h3", article).textContent : OVERVIEW.title;
      captionRoute.textContent = article ? $(".route", article).textContent : OVERVIEW.route;
      return;
    }
    const r = ROUTES[id];
    captionTitle.textContent = r.title;
    captionRoute.replaceChildren();
    r.path.forEach((n, i) => {
      if (i) {
        const s = document.createElement("span");
        s.className = "sep";
        s.textContent = "→";
        s.setAttribute("aria-label", "to");
        captionRoute.append(" ", s, " ");
      }
      const h = document.createElement("span");
      h.className = "hop";
      h.textContent = NODES[n].label;
      captionRoute.append(h);
    });
    if (r.note) captionRoute.append(document.createTextNode(`. ${r.note}.`));
  };
  if (reducedMotion.matches) return apply();
  // Blur bridges the two states so the swap reads as one change.
  caption.classList.add("is-swapping");
  clearTimeout(renderCaption.t);
  renderCaption.t = setTimeout(() => { apply(); caption.classList.remove("is-swapping"); }, 160);
}

function routeNodes(id) {
  if (!id || !ROUTES) return new Set();
  const r = ROUTES[id];
  return new Set([...r.path, ...(r.extra || []).flat()]);
}

function setActive(id) {
  if (id === activeId) return;
  activeId = id;
  stage.dataset.state = id ? "route" : "overview";
  chips.forEach((c) => c.setAttribute("aria-pressed", String(c.dataset.select === id)));
  projects.forEach((p) => p.classList.toggle("is-active", p.dataset.project === id));
  const on = routeNodes(id);
  flatNodes.forEach((li) => li.classList.toggle("is-on", on.has(li.dataset.node)));
  map?.setActive(id);
  renderCaption(id);
}

/* Scrolling the list beside the pinned map drives the active project (desktop). */
const visibleProjects = new Map();
const projectObserver = new IntersectionObserver(
  (entries) => {
    if (!wide.matches) return;
    for (const e of entries) {
      if (e.isIntersecting) visibleProjects.set(e.target, e.target);
      else visibleProjects.delete(e.target);
    }
    const first = [...visibleProjects.keys()][0];
    if (first) setActive(first.dataset.project);
    else if (projects[0].getBoundingClientRect().top > innerHeight / 2) setActive(null);
  },
  { rootMargin: "-48% 0px -48% 0px" },
);
projects.forEach((p) => projectObserver.observe(p));

chips.forEach((chip) => {
  chip.addEventListener("click", (e) => {
    e.preventDefault();
    const id = chip.dataset.select;
    if (wide.matches) {
      // The map stays pinned; bring the project's write-up beside it.
      const target = document.getElementById(`p-${id}`);
      target.scrollIntoView({ behavior: reducedMotion.matches ? "auto" : "smooth", block: "center" });
      setActive(id);
    } else {
      setActive(activeId === id ? null : id);
    }
  });
  chip.addEventListener("keydown", (e) => {
    if (e.key === " ") { e.preventDefault(); chip.click(); }
  });
});

/* Load the 3D map after first paint, only near the screen, never on Save-Data. */
function shouldUse3D() {
  if (navigator.connection?.saveData) return false;
  const probe = document.createElement("canvas");
  return !!(probe.getContext("webgl2") || probe.getContext("webgl"));
}
async function mountMap() {
  try {
    const mod = await import("./system-map.js");
    ROUTES = mod.ROUTES;
    NODES = mod.NODES;
    map = mod.createSystemMap(stage3d, { reducedMotion: reducedMotion.matches });
    stage.classList.add("is-3d");
    if (matchMedia("(pointer: fine)").matches) hint.hidden = false;
    const current = activeId;
    activeId = undefined;
    setActive(current ?? null);
  } catch (err) {
    // The flat layered map stays: same information, no WebGL.
    console.warn("System map fell back to the flat view:", err);
  }
}
if (shouldUse3D()) {
  const start = () => {
    const io = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting) return;
      io.disconnect();
      mountMap();
    }, { rootMargin: "300px" });
    io.observe(stage);
  };
  if ("requestIdleCallback" in window) requestIdleCallback(start, { timeout: 1200 });
  else setTimeout(start, 200);
}

/* ==========================================================================
   Case study tabs (WAI-ARIA tabs, arrow keys, sliding indicator)
   ========================================================================== */
const tabs = $$(".tab");
const indicator = $(".tab-indicator");
const tabList = $(".tabs");

function moveIndicator(tab, instant) {
  if (!indicator || !tab) return;
  if (instant) indicator.style.transition = "none";
  indicator.style.width = `${tab.offsetWidth}px`;
  indicator.style.transform = `translateX(${tab.offsetLeft}px)`;
  if (instant) { indicator.offsetWidth; indicator.style.transition = ""; }
}

function selectTab(tab, { focus = false } = {}) {
  if (!tab) return;
  for (const t of tabs) {
    const on = t === tab;
    t.setAttribute("aria-selected", String(on));
    t.tabIndex = on ? 0 : -1;
    const panel = document.getElementById(t.getAttribute("aria-controls"));
    if (on && panel.hidden) {
      panel.hidden = false;
      if (!reducedMotion.matches) {
        panel.classList.remove("is-entering");
        void panel.offsetWidth;
        panel.classList.add("is-entering");
      }
      $$(".bars", panel).forEach((b) => revealObserver.observe(b));
    } else if (!on) {
      panel.hidden = true;
    }
  }
  moveIndicator(tab);
  tab.scrollIntoView({ block: "nearest", inline: "nearest" });
  if (focus) tab.focus();
}

tabs.forEach((tab, i) => {
  tab.addEventListener("click", () => selectTab(tab));
  tab.addEventListener("keydown", (e) => {
    let next = null;
    if (e.key === "ArrowRight") next = tabs[(i + 1) % tabs.length];
    if (e.key === "ArrowLeft") next = tabs[(i - 1 + tabs.length) % tabs.length];
    if (e.key === "Home") next = tabs[0];
    if (e.key === "End") next = tabs[tabs.length - 1];
    if (next) { e.preventDefault(); selectTab(next, { focus: true }); }
  });
});
new ResizeObserver(() => moveIndicator($('.tab[aria-selected="true"]'), true)).observe(tabList);
document.fonts?.ready.then(() => moveIndicator($('.tab[aria-selected="true"]'), true));

function openCase(id) {
  const tab = document.getElementById(`tab-${id}`);
  if (!tab) return;
  selectTab(tab);
  $("#cases").scrollIntoView({ behavior: reducedMotion.matches ? "auto" : "smooth" });
  history.replaceState(null, "", `#case-${id}`);
}
$$("[data-case]").forEach((a) => a.addEventListener("click", (e) => { e.preventDefault(); openCase(a.dataset.case); }));
if (location.hash.startsWith("#case-")) {
  const id = location.hash.slice(6);
  const tab = document.getElementById(`tab-${id}`);
  if (tab) selectTab(tab);
}

/* ==========================================================================
   One-time reveals for charts and skill bars (content is never hidden)
   ========================================================================== */
const revealObserver = new IntersectionObserver(
  (entries) => {
    for (const e of entries) {
      if (!e.isIntersecting) continue;
      e.target.classList.add("is-in");
      revealObserver.unobserve(e.target);
    }
  },
  { threshold: 0.25 },
);
$$(".bars, .skills").forEach((el) => revealObserver.observe(el));

/* ==========================================================================
   Tilt: case screens lean toward the pointer (fine pointers only)
   ========================================================================== */
if (matchMedia("(hover: hover) and (pointer: fine)").matches && !reducedMotion.matches) {
  $$("[data-tilt]").forEach((wrap) => {
    const screen = $(".screen", wrap);
    let raf = 0;
    const cur = { x: 0, y: 0 };
    const goal = { x: 0, y: 0 };
    const tick = () => {
      cur.x += (goal.x - cur.x) * 0.14;
      cur.y += (goal.y - cur.y) * 0.14;
      screen.style.transform = `rotateX(${cur.y.toFixed(2)}deg) rotateY(${cur.x.toFixed(2)}deg)`;
      raf = Math.abs(goal.x - cur.x) + Math.abs(goal.y - cur.y) > 0.01 ? requestAnimationFrame(tick) : 0;
    };
    wrap.addEventListener("pointermove", (e) => {
      const r = wrap.getBoundingClientRect();
      goal.x = ((e.clientX - r.left) / r.width - 0.5) * 7;
      goal.y = -((e.clientY - r.top) / r.height - 0.5) * 5;
      if (!raf) raf = requestAnimationFrame(tick);
    });
    wrap.addEventListener("pointerleave", () => {
      goal.x = 0; goal.y = 0;
      if (!raf) raf = requestAnimationFrame(tick);
    });
  });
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
  ...Object.entries({
    welddb: "Welding Data Management Platform",
    aiasst: "AI Assistant for ERPNext",
    dashboard: "Real-Time Telemetry Dashboard",
    assessment: "Employee Assessment Portal",
    workflow: "Manufacturing Workflow Automation",
    mcp: "MCP Server & Agent Integrations",
  }).map(([id, label]) => ({ label, cat: "Projects", project: id })),
  { label: "Download resume", cat: "Actions", action: "resume" },
  { label: "Schedule a call", hint: "Calendly", cat: "Actions", href: LINKS.calendly, ext: true },
  { label: "Email", hint: "kunalayush30@gmail.com", cat: "Links", href: LINKS.email, ext: true },
  { label: "GitHub", hint: "ayushkr300", cat: "Links", href: LINKS.github, ext: true },
  { label: "LinkedIn", cat: "Links", href: LINKS.linkedin, ext: true },
];
let cmdItems = [];
let cmdIndex = 0;

function renderCmds(q) {
  const query = q.trim().toLowerCase();
  const list = query
    ? COMMANDS.filter((c) => `${c.label} ${c.hint || ""} ${c.cat}`.toLowerCase().includes(query))
    : COMMANDS;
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
    if (c.hint) {
      const s = document.createElement("small");
      s.textContent = c.hint;
      item.append(s);
    }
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
  if (c.ext) return c.href.startsWith("mailto:") ? (location.href = c.href) : window.open(c.href, "_blank", "noopener");
  if (c.project) {
    const el = document.getElementById(`p-${c.project}`);
    el.scrollIntoView({ behavior: reducedMotion.matches ? "auto" : "smooth", block: "center" });
    setActive(c.project);
    return;
  }
  document.querySelector(c.href)?.scrollIntoView({ behavior: reducedMotion.matches ? "auto" : "smooth" });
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

/* ---------- Resume ---------- */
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
