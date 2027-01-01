/* ==========================================================================
   Ayush Kumar — Digital Odyssey
   Orchestrates the Three.js 3D universe via GSAP ScrollTrigger, plus all
   real portfolio content modals, skill clusters, assistant demo, and form.
   ========================================================================== */
const $ = (s, root = document) => root.querySelector(s);
const $$ = (s, root = document) => [...root.querySelectorAll(s)];
const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
const { gsap, ScrollTrigger } = window;
if (gsap && ScrollTrigger) gsap.registerPlugin(ScrollTrigger);

/* ---------- Loading screen helper ---------- */
const loader = $("#loader");
const loaderBar = $("#loader-bar");
const loaderPct = $("#loader-pct");
function setLoad(p) {
  const v = Math.min(1, Math.max(0, p));
  if (loaderBar) loaderBar.style.transform = `scaleX(${v.toFixed(3)})`;
  if (loaderPct) loaderPct.textContent = `${Math.round(v * 100)}%`;
}
function hideLoader() {
  setLoad(1);
  setTimeout(() => loader?.classList.add("is-done"), 180);
}

/* ---------- Boot 3D Digital Odyssey ---------- */
let odyssey = null;
function canUseWebGL() {
  if (navigator.connection?.saveData) return false;
  try {
    const c = document.createElement("canvas");
    return !!(c.getContext("webgl2") || c.getContext("webgl"));
  } catch (e) { return false; }
}

if (canUseWebGL()) {
  import("./odyssey/engine.js").then(({ createOdyssey }) =>
    createOdyssey({
      host: $("#stage"),
      reduce,
      onProgress: (p) => setLoad(p),
      onReady: hideLoader,
    }).then((inst) => {
      odyssey = inst;
      const syncStops = () => {
        const max = Math.max(1, document.documentElement.scrollHeight - innerHeight);
        const stops = chapters.map((ch) => ({
          id: ch.id,
          p: ch.id === "top" ? 0 : ch.id === "contact" ? 1 : Math.min(1, Math.max(0, ch.offsetTop / max)),
        }));
        odyssey.setSectionStops(stops);
      };
      const onScroll = () => {
        const max = Math.max(1, document.documentElement.scrollHeight - innerHeight);
        odyssey.setProgress(scrollY / max);
      };
      syncStops();
      addEventListener("resize", syncStops, { passive: true });
      addEventListener("load", syncStops);
      if (ScrollTrigger) {
        ScrollTrigger.create({
          trigger: document.body,
          start: "top top",
          end: "bottom bottom",
          scrub: true,
          onUpdate: (self) => odyssey.setProgress(self.progress),
        });
      } else {
        addEventListener("scroll", onScroll, { passive: true });
      }
      onScroll();

      if (!reduce && matchMedia("(hover: hover) and (pointer: fine)").matches) {
        addEventListener("pointermove", (e) => {
          odyssey.setMouse((e.clientX / Math.max(1, innerWidth) - 0.5) * 2, (e.clientY / Math.max(1, innerHeight) - 0.5) * 2);
        }, { passive: true });
      }
      window.__odyssey = odyssey;
    })
  ).catch((err) => {
    console.warn("WebGL scene unavailable; using atmospheric fallback.", err);
    hideLoader();
  });
} else {
  hideLoader();
}
// Failsafe so loader never blocks content
setTimeout(hideLoader, 6000);

/* ---------- Chrome: Scroll progress, nav state, active link ---------- */
const progress = $("#progress");
const nav = $("#nav");
const scrollHint = $("#scroll-hint");
const navLinks = $$(".nav-links a");
const spineLinks = $$("#spine a");
const chapters = $$("main .chapter");

/* Smooth JS anchor scrolling (keeps ScrollTrigger scrub free of CSS scroll-behavior conflict) */
document.addEventListener("click", (e) => {
  const a = e.target.closest('a[href^="#"]');
  if (!a) return;
  const id = a.getAttribute("href");
  if (!id || id === "#") return;
  const target = $(id);
  if (!target) return;
  e.preventDefault();
  target.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "start" });
  history.replaceState(null, "", id);
});

function syncChrome() {
  const max = Math.max(1, document.documentElement.scrollHeight - innerHeight);
  progress.style.transform = `scaleX(${Math.min(1, Math.max(0, scrollY / max)).toFixed(4)})`;
  nav.classList.toggle("is-scrolled", scrollY > 12);
  scrollHint?.classList.toggle("is-hidden", scrollY > 80);

  let current = chapters[0]?.id;
  const mid = innerHeight * 0.45;
  for (const ch of chapters) if (ch.getBoundingClientRect().top <= mid) current = ch.id;
  if (scrollY + innerHeight >= document.documentElement.scrollHeight - 24) current = chapters[chapters.length - 1]?.id;
  navLinks.forEach((a) => a.classList.toggle("is-active", a.getAttribute("href") === `#${current}`));
  spineLinks.forEach((a) => (a.dataset.ch === current ? a.setAttribute("aria-current", "true") : a.removeAttribute("aria-current")));
  if (typeof syncHudForChapter === "function") syncHudForChapter(current);
}
addEventListener("scroll", syncChrome, { passive: true });
addEventListener("resize", syncChrome, { passive: true });

/* ---------- Mobile menu ---------- */
const menuBtn = $("#menu-btn");
const mobileMenu = $("#mobile-menu");
function setMenu(open) {
  menuBtn.setAttribute("aria-expanded", String(open));
  menuBtn.setAttribute("aria-label", open ? "Close menu" : "Open menu");
  mobileMenu.hidden = !open;
}
menuBtn.addEventListener("click", () => setMenu(menuBtn.getAttribute("aria-expanded") !== "true"));
mobileMenu.addEventListener("click", (e) => { if (e.target.closest("a")) setMenu(false); });
document.addEventListener("keydown", (e) => { if (e.key === "Escape" && !mobileMenu.hidden) { setMenu(false); menuBtn.focus(); } });
matchMedia("(min-width: 821px)").addEventListener("change", (e) => e.matches && setMenu(false));

/* ---------- Live 3D View Callout HUD (links every text detail directly to its 3D model) ---------- */
const sceneHud = $("#scene-hud");
const hudTag = $("#hud-tag");
const hudTitle = $("#hud-title");
const hudSub = $("#hud-sub");
function setHud(tag, title, sub, show = true) {
  if (!sceneHud) return;
  hudTag.textContent = tag;
  hudTitle.textContent = title;
  hudSub.textContent = sub;
  sceneHud.classList.toggle("is-hidden", !show);
}

const STAGE_META = [
  ["Stage 01 · Foundation", "Learning & Experimentation", "Python, JavaScript, PHP, SQL fundamentals and early web builds."],
  ["Stage 02 · 2023", "Web Developer Intern · Keepsake", "Laravel apps, ERPNext/Frappe onboarding, first live module."],
  ["Stage 03 · 2024", "Junior Software Developer", "WeldDB on AWS, React UI, assessment portal, workflow automation."],
  ["Stage 04 · 2024–Present", "ERPNext, Cloud & AI Systems", "8+ custom Frappe apps, MCP AI Assistant, RAG & AWS ops."],
];
const ZONE_META = [
  ["Zone 01 · Frontend", "React.js & Interfaces", "React.js, JavaScript, HTML/CSS, Jinja print & portal views."],
  ["Zone 02 · Backend", "Frappe & Server APIs", "Python, PHP, Laravel, Frappe, ERPNext, Node.js, REST APIs."],
  ["Zone 03 · Databases", "Relational & Cache Layer", "SQL, MySQL, MariaDB, PostgreSQL, Redis."],
  ["Zone 04 · Cloud & DevOps", "AWS & Infrastructure", "AWS Lambda, S3, SNS, CloudWatch, Docker, Linux, Git."],
  ["Zone 05 · AI & Agents", "Intelligent Automation", "OpenAI API, Gemini, MCP Protocol, RAG Systems, AI Agents."],
];
const PROJ_META = [
  ["Pavilion 01 · ERPNext", "Enterprise HQ Modules", "8+ upgrade-safe Frappe apps · 100% paperless · 3 hrs/day saved."],
  ["Pavilion 02 · AI & MCP", "Twin-Tower Skybridge", "120+ typed MCP tool actions · live permission-checked assistant."],
  ["Pavilion 03 · WeldDB", "Robotics Telemetry Pavilion", "40% faster QA · 99.2% uptime · KUKA → Lambda → S3 → MySQL."],
  ["Pavilion 04 · AI RAG", "Mirrored Knowledge Cube", "Semantic chunks, vector retrieval & grounded LLM responses."],
];
const ACH_META = [
  ["Monolith 01 · 120+", "AI Tool Categories", "Typed MCP tool actions live inside ERPNext."],
  ["Monolith 02 · 8+", "Custom ERP Modules", "Upgrade-safe Frappe apps in production."],
  ["Monolith 03 · 3", "Production Platforms", "ERPNext suite, WeldDB telemetry & AI Assistant."],
  ["Monolith 04 · 99.2%", "System Uptime", "Monitored via CloudWatch across 3 shifts."],
  ["Monolith 05 · 40%", "Faster QA Review", "Automated KUKA welding analytics in WeldDB."],
  ["Monolith 06 · 60%", "Faster Reporting", "Natural-language ERP queries replacing manual filters."],
  ["Monolith 07 · 100%", "Paperless HR Flow", "Employee Assessment Portal replacing paper forms."],
  ["Monolith 08 · 3 hrs/day", "Overhead Saved", "Automated approvals and daily operational alerts."],
];
const AI_META = [
  ["Layer 01 · User Intent", "Natural-Language Prompt", "Plain English question from HR, Sales, Accounts or Ops."],
  ["Layer 02 · Agent & LLM", "Intent & Entity Parsing", "Classifies action type and extracts dates, amounts & DocTypes."],
  ["Layer 03 · MCP Router", "120+ Typed Tool Actions", "Enforces Frappe session permissions with zero raw SQL exposure."],
  ["Layer 04 · RAG Knowledge", "Verified Document Context", "Semantic chunks retrieved from SOPs, manuals & ERP records."],
  ["Layer 05 · Action Output", "ERP / IoT Execution", "Formats clean answers or safely triggers live ERPNext updates."],
];

let lastChapterId = "top";
function syncHudForChapter(id) {
  lastChapterId = id;
  if (id === "top" || id === "contact") return setHud("", "", "", false);
  if (id === "about") return setHud("Identity · Ahmedabad", "Sakura Terrace & Code Prism", "Full-Stack Developer · Keepsake Automation, B.Tech SE.");
  if (id === "journey") return setHud(...STAGE_META[Math.max(0, activeStage)]);
  if (id === "skills") return setHud(...ZONE_META[Math.max(0, activeZone)]);
  if (id === "projects") return setHud(...PROJ_META[Math.max(0, activeProj)]);
  if (id === "achievements") return setHud(...ACH_META[Math.max(0, activeAch)]);
  if (id === "ai") return setHud(...AI_META[Math.max(0, activeAi)]);
}

/* ---------- Chapter 02: Interactive Journey Stages ---------- */
const stageItems = $$("[data-stage]");
let activeStage = 0;
function focusStage(i) {
  activeStage = i;
  stageItems.forEach((el, idx) => el.classList.toggle("is-on", idx === i));
  odyssey?.focusJourneyStage(i);
  if (lastChapterId === "journey") setHud(...STAGE_META[i]);
}
stageItems.forEach((el) => {
  const i = +el.dataset.stage;
  el.addEventListener("pointerenter", () => focusStage(i));
  el.addEventListener("click", () => focusStage(i));
  el.addEventListener("focus", () => focusStage(i));
});
focusStage(0);

/* ---------- Chapter 03: Interactive Technical Universe Zones ---------- */
const zoneBtns = $$(".zone-btn");
const zoneCards = $$(".zone");
const zonesGrid = $("#zones-grid");
let activeZone = -1;
function selectZone(i, lock = true) {
  if (lock) activeZone = activeZone === i ? -1 : i;
  const shown = lock ? activeZone : i;
  zoneBtns.forEach((b, bi) => b.setAttribute("aria-pressed", String(bi === activeZone)));
  zonesGrid.classList.toggle("is-filtered", shown >= 0);
  zoneCards.forEach((c, ci) => c.classList.toggle("is-on", ci === shown));
  odyssey?.focusSkillZone(shown);
  if (lastChapterId === "skills") setHud(...ZONE_META[shown >= 0 ? shown : 4]);
}
zoneBtns.forEach((b) => {
  const i = +b.dataset.zone;
  b.addEventListener("click", () => selectZone(i, true));
  b.addEventListener("pointerenter", () => { if (activeZone < 0) selectZone(i, false); });
  b.addEventListener("pointerleave", () => { if (activeZone < 0) selectZone(-1, false); });
});
zoneCards.forEach((c) => {
  const i = +c.dataset.zone;
  c.addEventListener("click", () => selectZone(i, true));
  c.addEventListener("pointerenter", () => { if (activeZone < 0) selectZone(i, false); });
  c.addEventListener("pointerleave", () => { if (activeZone < 0) selectZone(-1, false); });
});

/* ---------- Chapter 04: Interactive Project Focus & Detail Modal ---------- */
const PROJECT_DETAILS = {
  erpnext: {
    meta: "ERPNext · Frappe · Enterprise Development",
    title: "ERPNext & Enterprise Development",
    challenge: "Off-the-shelf ERPNext did not match manufacturing approval chains, HR assessments, or compliance print requirements. Direct edits to ERPNext core make upgrades painful and fragile.",
    arch: "Developed 8+ upgrade-safe custom Frappe apps with bespoke DocTypes, lifecycle hooks, Jinja2 print formats, role-based permissions, the Employee Assessment Portal, and multi-department approval workflows with automated email/SMS triggers.",
    results: [
      "8+ custom modules deployed in production",
      "100% paperless HR employee assessment flow",
      "3 hrs/day manual overhead saved via automated workflows",
      "Zero custom-core modifications — fully upgrade-safe",
    ],
    tech: ["ERPNext", "Frappe Framework", "Python", "Jinja2", "JavaScript", "MariaDB"],
  },
  mcp: {
    meta: "AI · Model Context Protocol · Live in Production",
    title: "AI Assistant & MCP Integration",
    challenge: "Non-technical ERP users needed instant answers about sales invoices, purchase orders, stock levels, and HR leave without writing Frappe filters or waiting for custom developer reports.",
    arch: "Built a production AI chatbot powered by the Model Context Protocol (MCP). An IntentClassifier, EntityExtractor, IntentRouter, and ResponseFormatter map natural language to 120+ typed ERPNext tool actions—enforcing Frappe session permissions before every database read or write.",
    results: [
      "120+ distinct MCP tool actions supported securely",
      "60% reduction in report generation time",
      "Live in production with daily active users across HR, Sales, Accounts & Operations",
      "Zero raw SQL exposure to the LLM",
    ],
    tech: ["Python", "MCP Protocol", "OpenAI / Gemini", "ERPNext", "Frappe Realtime", "REST API"],
  },
  welddb: {
    meta: "Industrial IoT · AWS · Real-Time Telemetry",
    title: "Welding Data Management System (WeldDB)",
    challenge: "KUKA welding robots generated rich telemetry (arc voltage, weld time, wire feed speed), but it was locked inside proprietary machine logs—making QA reviews slow and defect traceability manual.",
    arch: "Built an idempotent, checkpointed pipeline: KUKA FTP exports → AWS Lambda ingestion → S3 raw archive → normalized MySQL database → React dashboard with real-time charts and CloudWatch anomaly alerts across 3 shifts.",
    results: [
      "40% reduction in QA review time",
      "99.2% system uptime and 1.2s average latency",
      "8K+ weld events captured daily with zero manual entry",
      "Live monitoring across all 3 production shifts",
    ],
    tech: ["KUKA Robots", "Python", "AWS Lambda", "AWS S3", "SNS", "CloudWatch", "MySQL", "React", "Docker", "Node.js"],
  },
  rag: {
    meta: "AI · RAG · Knowledge Retrieval",
    title: "AI RAG Application",
    challenge: "Enterprise teams rely on unstructured manuals, operational SOPs, and internal documents that standard LLM prompts cannot query reliably without hallucinating details.",
    arch: "Structured retrieval-augmented generation (RAG) pipelines ingest documents, chunk content semantically, store vector embeddings for fast retrieval, and supply verified context to OpenAI/Gemini models through modular Python services and MCP-compatible tool interfaces.",
    results: [
      "Grounds model answers in real operational documents",
      "Modular architecture integrated alongside MCP agent workflows",
      "Designed to respect user scope and source traceability",
    ],
    tech: ["Python", "RAG Systems", "OpenAI / Gemini", "MCP Protocol", "REST API", "Vector Embeddings"],
  },
};

const projModal = $("#proj-modal");
const pmBody = $("#pm-body");
function openProject(key) {
  const p = PROJECT_DETAILS[key];
  if (!p) return;
  pmBody.innerHTML = `
    <p class="modal-meta">${p.meta}</p>
    <h2 id="pm-title">${p.title}</h2>
    <h3>Challenge</h3><p>${p.challenge}</p>
    <h3>Architecture</h3><p>${p.arch}</p>
    <h3>Measured outcomes</h3><ul>${p.results.map((r) => `<li>${r}</li>`).join("")}</ul>
    <h3>Technologies</h3><p>${p.tech.join(" · ")}</p>
    <div class="modal-actions">
      <a href="https://github.com/ayushkr300" target="_blank" rel="noopener" class="btn btn-primary btn-sm">GitHub Profile</a>
      <a href="#contact" class="btn btn-ghost btn-sm" id="pm-contact">Discuss a similar project</a>
    </div>`;
  $("#pm-contact", pmBody)?.addEventListener("click", () => projModal.close());
  projModal.showModal();
}
$$("[data-open-proj]").forEach((b) => b.addEventListener("click", () => openProject(b.dataset.openProj)));
$("#pm-close").addEventListener("click", () => projModal.close());
projModal.addEventListener("click", (e) => { if (e.target === projModal) projModal.close(); });

const projCards = $$(".proj");
let activeProj = 0;
function focusProj(i) {
  activeProj = i;
  projCards.forEach((c, idx) => c.classList.toggle("is-on", idx === i));
  odyssey?.focusProject(i);
  if (lastChapterId === "projects") setHud(...PROJ_META[i]);
}
projCards.forEach((card) => {
  const i = +card.dataset.proj;
  card.addEventListener("pointerenter", () => focusProj(i));
  card.addEventListener("click", (e) => {
    focusProj(i);
    if (!e.target.closest("[data-open-proj]")) return;
  });
});
focusProj(0);

/* ---------- Chapter 05: Interactive Achievement Monoliths ---------- */
const achCards = $$("[data-ach]");
let activeAch = 0;
function focusAch(i) {
  activeAch = i;
  achCards.forEach((el, idx) => el.classList.toggle("is-on", idx === i));
  odyssey?.focusAchievement(i);
  if (lastChapterId === "achievements") setHud(...ACH_META[i]);
}
achCards.forEach((el) => {
  const i = +el.dataset.ach;
  el.addEventListener("pointerenter", () => focusAch(i));
  el.addEventListener("click", () => focusAch(i));
  el.addEventListener("focus", () => focusAch(i));
});
focusAch(0);

/* ---------- Chapter 06: Interactive 5-Layer AI Pipeline ---------- */
const aiBtns = $$("#ai-flow [data-ai]");
let activeAi = 2;
function focusAi(i) {
  activeAi = i;
  aiBtns.forEach((b, idx) => b.setAttribute("aria-pressed", String(idx === i)));
  odyssey?.focusAiStep(i);
  if (lastChapterId === "ai") setHud(...AI_META[i]);
}
aiBtns.forEach((b) => {
  const i = +b.dataset.ai;
  b.addEventListener("pointerenter", () => focusAi(i));
  b.addEventListener("click", () => focusAi(i));
});
focusAi(2);
syncChrome();

/* ---------- Chapter 05: Animated Counters ---------- */
const statsGrid = $("#stats-grid");
if (statsGrid && !reduce) {
  const counters = $$("[data-count]", statsGrid);
  const io = new IntersectionObserver(([e]) => {
    if (!e.isIntersecting) return;
    io.disconnect();
    const t0 = performance.now();
    const step = (now) => {
      const k = Math.min(1, (now - t0) / 1100);
      const ease = 1 - Math.pow(1 - k, 3);
      counters.forEach((c) => { c.textContent = (+c.dataset.count * ease).toFixed(+(c.dataset.dec || 0)); });
      if (k < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }, { threshold: 0.3 });
  io.observe(statsGrid);
}

/* ---------- Technical Articles Reader ---------- */
const ARTICLES = {
  "mcp-chatbot": {
    meta: "June 2025 · 7 min read · AI · MCP · ERPNext",
    title: "How I Built an AI Chatbot for ERPNext Using the Model Context Protocol",
    html: `<p>Most ERP AI demos bolt a chat widget onto the corner of the screen and wire it to a single API key. When building an assistant for Keepsake Automation’s ERPNext instance, I used the <strong>Model Context Protocol (MCP)</strong> so the model never gets raw SQL access.</p><h3>Architecture</h3><ul><li><strong>IntentClassifier</strong> — classifies lookup, report, or create actions.</li><li><strong>EntityExtractor</strong> — extracts dates, document types, amounts, and names.</li><li><strong>IntentRouter</strong> — routes requests to 120+ typed MCP tool categories.</li><li><strong>ResponseFormatter</strong> — formats clean answers and strips internal errors.</li></ul><p>Every tool call carries the requesting user’s Frappe session, enforcing role-based permissions before touching the database.</p>`,
  },
  "weld-iot": {
    meta: "May 2025 · 5 min read · Industrial · IoT · AWS",
    title: "Factory Floor to Cloud: Designing Real-Time IoT Data Pipelines for Manufacturing",
    html: `<p>KUKA welding robots emit arc voltage, weld time, and wire feed speed every shift. We replaced manual defect hunting with an automated, idempotent pipeline: <code>FTP → AWS Lambda → S3 → MySQL → React</code>.</p><h3>Key Outcome</h3><p>Checkpointed ingestion guarantees zero silent weld drops even during flaky transfers, cutting QA review time by roughly 40%.</p>`,
  },
  "erp-architecture": {
    meta: "April 2025 · 6 min read · ERPNext · Frappe · Architecture",
    title: "Why ERPNext Custom Apps Beat Monkey-Patching: An Upgrade-Safe Approach",
    html: `<p>After shipping 8+ custom modules to production, one rule sticks: never edit ERPNext core. Custom DocTypes, lifecycle hooks (<code>validate</code>, <code>on_submit</code>, <code>before_save</code>), and Jinja2 print formats keep every future <code>bench update</code> boring and predictable.</p>`,
  },
};
const artModal = $("#art-modal");
const amBody = $("#am-body");
$$("[data-post]").forEach((btn) => btn.addEventListener("click", () => {
  const a = ARTICLES[btn.dataset.post];
  if (!a) return;
  amBody.innerHTML = `<p class="modal-meta">${a.meta}</p><h2 id="am-title">${a.title}</h2>${a.html}`;
  artModal.showModal();
}));
$("#am-close").addEventListener("click", () => artModal.close());
artModal.addEventListener("click", (e) => { if (e.target === artModal) artModal.close(); });

/* ---------- ERP AI Assistant Demo ---------- */
const botFab = $("#bot-fab");
const bot = $("#bot");
const botLog = $("#bot-log");
const botSugg = $("#bot-sugg");
const initSuggs = botSugg.innerHTML;
const BOT_DATA = {
  "Show me all open POs this month": {
    tool: 'run_report("Purchase Order", filters={status: "Open", month: "current"})',
    text: "Found 14 open POs totalling ₹4.2L. Top supplier: Tata Steel (3 orders). 2 are overdue by >7 days.",
  },
  "What is the current stock level for Item A?": {
    tool: 'get_list("Bin", filters={item_code: "Item A", warehouse: "Stores - KA"})',
    text: "Item A: 450 units in stock. Reorder level: 500 units. Warehouse: Stores - KA. Last receipt: 3 days ago.",
  },
  "List overdue Sales Invoices above 1 Lakh": {
    tool: 'get_list("Sales Invoice", filters={status: "Overdue", grand_total: [">=", 100000]})',
    text: "Found 7 unpaid invoices totalling ₹12.4L. Oldest: INV-2025-0041 (34 days overdue, customer: Apex Industries).",
  },
  "Show employee leave balance for this quarter": {
    tool: 'get_leave_balance(employee="current_user", quarter="Q2-2025")',
    text: "You have 8 Casual Leaves remaining, 4 Sick Leaves, and 2 Privilege Leaves for Q2 2025.",
  },
  "Create a new ToDo for follow-up with client": {
    tool: 'create_doc("ToDo", {description: "Follow-up with client", priority: "Medium"})',
    text: "Created ToDo: 'Follow-up with client' assigned to you, due in 3 days. Priority: Medium.",
  },
};
let botCloseTimer = 0;
function setBot(open) {
  clearTimeout(botCloseTimer);
  botFab.setAttribute("aria-expanded", String(open));
  if (open) {
    bot.hidden = false;
    bot.classList.add("is-closed");
    requestAnimationFrame(() => requestAnimationFrame(() => bot.classList.remove("is-closed")));
    ($("button", botSugg) || $("#bot-close")).focus();
  } else {
    bot.classList.add("is-closed");
    botCloseTimer = setTimeout(() => { bot.hidden = true; }, 200);
    botFab.focus();
  }
}
botFab.addEventListener("click", () => setBot(true));
$("#open-bot-inline")?.addEventListener("click", () => setBot(true));
$("#bot-close").addEventListener("click", () => setBot(false));
bot.addEventListener("keydown", (e) => { if (e.key === "Escape") { e.stopPropagation(); setBot(false); } });
function appendMsg(text, who, tool = "") {
  const p = document.createElement("p");
  p.className = `msg ${who}`;
  if (tool) {
    const c = document.createElement("code");
    c.className = "msg-tool"; c.textContent = tool;
    p.append(c);
  }
  p.append(document.createTextNode(text));
  botLog.append(p);
  botLog.scrollTop = botLog.scrollHeight;
}
$("#bot-reset").addEventListener("click", () => {
  botLog.replaceChildren();
  appendMsg("Preview how a permission-aware MCP tool call turns a plain-English request into a safe ERPNext query — pick a prompt below.", "ai");
  botSugg.innerHTML = initSuggs;
});
botSugg.addEventListener("click", (e) => {
  const b = e.target.closest("button[data-q]");
  if (!b) return;
  const q = b.dataset.q;
  appendMsg(q, "user");
  b.remove();
  const ans = BOT_DATA[q];
  const typing = document.createElement("p");
  typing.className = "msg ai typing";
  typing.setAttribute("aria-label", "Thinking");
  typing.innerHTML = "<span></span><span></span><span></span>";
  botLog.append(typing);
  botLog.scrollTop = botLog.scrollHeight;
  setTimeout(() => {
    typing.remove();
    appendMsg(ans ? ans.text : "Sample response fetched.", "ai", ans?.tool || "");
  }, reduce ? 120 : 480);
});

/* ---------- Copy Email ---------- */
const copyBtn = $("#copy-email");
if (copyBtn) {
  let t = 0;
  copyBtn.addEventListener("click", async () => {
    try { await navigator.clipboard.writeText("kunalayush30@gmail.com"); }
    catch (e) {
      const ta = document.createElement("textarea");
      ta.value = "kunalayush30@gmail.com"; document.body.append(ta); ta.select(); document.execCommand("copy"); ta.remove();
    }
    copyBtn.classList.add("is-copied");
    clearTimeout(t);
    t = setTimeout(() => copyBtn.classList.remove("is-copied"), 2000);
  });
}

/* ---------- Contact Form (EmailJS) ---------- */
const EMAILJS = {
  src: "https://cdn.jsdelivr.net/npm/@emailjs/browser@4/dist/email.min.js",
  publicKey: "18uU9YrHdrW5VRbzX",
  service: "service_64j4on4",
  template: "template_8sqjxyo",
  to: "kunalayush30@gmail.com",
};
let ejsPromise = null;
function loadEJS() {
  if (ejsPromise) return ejsPromise;
  ejsPromise = new Promise((resolve, reject) => {
    if (window.emailjs) return resolve(window.emailjs);
    const s = document.createElement("script");
    s.src = EMAILJS.src; s.async = true;
    s.onload = () => { window.emailjs.init({ publicKey: EMAILJS.publicKey }); resolve(window.emailjs); };
    s.onerror = () => { ejsPromise = null; reject(new Error("EmailJS failed")); };
    document.head.append(s);
  });
  return ejsPromise;
}
const form = $("#contact-form");
form.addEventListener("focusin", () => loadEJS().catch(() => {}), { once: true });
const fields = {
  name: { el: $("#cf-name"), err: $("#err-name"), ok: (v) => v.trim().length > 0 },
  email: { el: $("#cf-email"), err: $("#err-email"), ok: (v) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.trim()) },
  msg: { el: $("#cf-msg"), err: $("#err-msg"), ok: (v) => v.trim().length > 0 },
};
function validateField(f) {
  const valid = f.ok(f.el.value);
  f.el.setAttribute("aria-invalid", String(!valid));
  f.err.hidden = valid;
  return valid;
}
Object.values(fields).forEach((f) => {
  f.el.addEventListener("blur", () => { if (f.el.value.length || f.el.hasAttribute("aria-invalid")) validateField(f); });
  f.el.addEventListener("input", () => { if (f.el.getAttribute("aria-invalid") === "true") validateField(f); });
});
form.addEventListener("submit", async (e) => {
  e.preventDefault();
  $("#form-error").hidden = true;
  if (Object.values(fields).map(validateField).includes(false)) {
    Object.values(fields).find((f) => f.el.getAttribute("aria-invalid") === "true")?.el.focus();
    return;
  }
  const btn = $('button[type="submit"]', form);
  const label = $(".btn-label", btn);
  btn.disabled = true; label.textContent = "Sending…";
  try {
    const emailjs = await loadEJS();
    await emailjs.send(EMAILJS.service, EMAILJS.template, {
      to_email: EMAILJS.to,
      from_name: fields.name.el.value,
      from_email: fields.email.el.value,
      enquiry_type: $("#cf-type").value,
      message: fields.msg.el.value,
      reply_to: fields.email.el.value,
    });
    form.reset(); form.hidden = true;
    const ok = $("#form-success"); ok.hidden = false; $("h3", ok).focus();
  } catch (err) {
    $("#form-error").hidden = false;
  } finally {
    btn.disabled = false; label.textContent = "Send message";
  }
});
$("#send-another")?.addEventListener("click", () => {
  $("#form-success").hidden = true;
  form.hidden = false;
  fields.name.el.focus();
});

/* ---------- Command Palette (instant, keyboard-first) ---------- */
const cmd = $("#cmd");
const cmdInput = $("#cmd-input");
const cmdResults = $("#cmd-results");
const isMac = /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent);
if ($("#cmd-kbd")) $("#cmd-kbd").textContent = isMac ? "⌘K" : "Ctrl K";
const CMDS = [
  { cat: "Chapters", label: "The Beginning", hint: "01", href: "#top" },
  { cat: "Chapters", label: "About", hint: "Ahmedabad", href: "#about" },
  { cat: "Chapters", label: "My Journey", hint: "02", href: "#journey" },
  { cat: "Chapters", label: "Technical Universe", hint: "03", href: "#skills" },
  { cat: "Chapters", label: "What I’ve Built", hint: "04", href: "#projects" },
  { cat: "Chapters", label: "Achievements", hint: "05", href: "#achievements" },
  { cat: "Chapters", label: "The AI Evolution", hint: "06", href: "#ai" },
  { cat: "Chapters", label: "The Next Chapter / Contact", hint: "07", href: "#contact" },
  { cat: "Projects", label: "ERPNext & Enterprise Development", hint: "8+ modules", proj: "erpnext" },
  { cat: "Projects", label: "AI Assistant & MCP Integration", hint: "120+ tools", proj: "mcp" },
  { cat: "Projects", label: "Welding Data Management System (WeldDB)", hint: "IoT · AWS", proj: "welddb" },
  { cat: "Projects", label: "AI RAG Application", hint: "Vector search", proj: "rag" },
  { cat: "Actions", label: "Try ERP AI Assistant Demo", hint: "MCP", action: "bot" },
  { cat: "Actions", label: "Download Resume", hint: "PDF", action: "resume" },
  { cat: "Links", label: "GitHub", hint: "ayushkr300", ext: "https://github.com/ayushkr300" },
  { cat: "Links", label: "LinkedIn", hint: "Profile", ext: "https://linkedin.com/in/ayush-kumar-07669930b" },
  { cat: "Links", label: "Email", hint: "kunalayush30@gmail.com", ext: "mailto:kunalayush30@gmail.com" },
];
let cmdList = [], cmdIdx = 0;
function renderCmd(q) {
  const s = q.trim().toLowerCase();
  cmdList = s ? CMDS.filter((c) => `${c.label} ${c.hint} ${c.cat}`.toLowerCase().includes(s)) : CMDS;
  cmdResults.replaceChildren();
  cmdIdx = 0;
  if (!cmdList.length) {
    cmdResults.innerHTML = `<p class="cmd-empty">No matches found. Try “ERP”, “AI”, or “WeldDB”.</p>`;
    return;
  }
  let lastCat = "";
  cmdList.forEach((c, i) => {
    if (c.cat !== lastCat) {
      const h = document.createElement("div");
      h.className = "cmd-cat"; h.textContent = c.cat;
      cmdResults.append(h); lastCat = c.cat;
    }
    const row = document.createElement("div");
    row.className = "cmd-item"; row.setAttribute("role", "option");
    row.innerHTML = `<span>${c.label}</span><small>${c.hint}</small>`;
    row.addEventListener("click", () => runCmd(c));
    row.addEventListener("pointermove", () => setCmdIdx(i));
    cmdResults.append(row);
  });
  setCmdIdx(0);
}
function setCmdIdx(i) {
  cmdIdx = i;
  $$(".cmd-item", cmdResults).forEach((el, j) => {
    el.setAttribute("aria-selected", String(j === i));
    if (j === i) el.scrollIntoView({ block: "nearest" });
  });
}
function runCmd(c) {
  cmd.close();
  if (c.href) $(c.href)?.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "start" });
  else if (c.proj) openProject(c.proj);
  else if (c.action === "bot") setBot(true);
  else if (c.action === "resume") {
    const a = document.createElement("a"); a.href = "Ayush_Kumar_Resume.pdf"; a.download = "Ayush_Kumar_Resume.pdf";
    document.body.append(a); a.click(); a.remove();
  } else if (c.ext) {
    if (c.ext.startsWith("mailto:")) location.href = c.ext;
    else window.open(c.ext, "_blank", "noopener");
  }
}
function openCmd() {
  if (cmd.open) return;
  cmdInput.value = ""; renderCmd(""); cmd.showModal(); cmdInput.focus();
}
$("#open-cmd")?.addEventListener("click", openCmd);
cmdInput?.addEventListener("input", () => renderCmd(cmdInput.value));
cmdInput?.addEventListener("keydown", (e) => {
  if (!cmdList.length) return;
  if (e.key === "ArrowDown") { e.preventDefault(); setCmdIdx((cmdIdx + 1) % cmdList.length); }
  if (e.key === "ArrowUp") { e.preventDefault(); setCmdIdx((cmdIdx - 1 + cmdList.length) % cmdList.length); }
  if (e.key === "Enter") { e.preventDefault(); runCmd(cmdList[cmdIdx]); }
});
cmd?.addEventListener("click", (e) => { if (e.target === cmd) cmd.close(); });
document.addEventListener("keydown", (e) => {
  if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") { e.preventDefault(); cmd.open ? cmd.close() : openCmd(); }
});

$("#year").textContent = String(new Date().getFullYear());
