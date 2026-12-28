/* ==========================================================================
   Procedural Canvas2D textures for Digital Odyssey.
   Zero external asset dependencies — 100% crisp and GitHub Pages compatible.
   ========================================================================== */
import * as THREE from "three";

const cache = [];
function track(tex) { cache.push(tex); return tex; }
export function disposeTextures() {
  cache.forEach((t) => t.dispose());
  cache.length = 0;
}

/* Soft radial glow sprite for additive particles, neural nodes & sparks */
export function makeGlowTexture() {
  const c = document.createElement("canvas");
  c.width = c.height = 128;
  const ctx = c.getContext("2d");
  const g = ctx.createRadialGradient(64, 64, 2, 64, 64, 64);
  g.addColorStop(0.0, "rgba(255,255,255,1)");
  g.addColorStop(0.22, "rgba(255,255,255,0.75)");
  g.addColorStop(0.55, "rgba(255,255,255,0.18)");
  g.addColorStop(1.0, "rgba(255,255,255,0)");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  return track(new THREE.CanvasTexture(c));
}

/* Glowing 3D computer screen with stylized real code/dashboard graphics */
const SCREEN_CONTENT = {
  mcp: {
    title: "mcp_router.py",
    accent: "#8557FF",
    lines: [
      ["#8557FF", "async def route_tool(intent, session):"],
      ["#00D4FF", "  schema = TOOLS.get(intent.name)"],
      ["#A0A5B5", "  check_frappe_perm(session, schema)"],
      ["#377DFF", "  return await erp.call(schema, intent)"],
      ["#00D4FF", "# 120+ live ERPNext tool actions"],
      ["#FFFFFF", "status: OK  latency: 148ms"],
    ],
  },
  erp: {
    title: "ERPNext · Custom App",
    accent: "#377DFF",
    lines: [
      ["#377DFF", "class ManufacturingFlow(Document):"],
      ["#00D4FF", "  def on_submit(self):"],
      ["#FFFFFF", "    notify_qa_team(self.name)"],
      ["#8557FF", "    create_dispatch_entry(self)"],
      ["#A0A5B5", "  # upgrade-safe Frappe hook"],
      ["#00D4FF", "  modules_live: 8+   uptime: 99.2%"],
    ],
  },
  weld: {
    title: "WeldDB · Live Telemetry",
    accent: "#00D4FF",
    lines: [
      ["#00D4FF", "ROBOT: KUKA KR-16  CELL: A-02"],
      ["#FFFFFF", "ARC_V: 24.2V   PASS: 98.4%"],
      ["#377DFF", "RATE:  247 welds/hr  8K+/day"],
      ["#8557FF", "PIPE:  FTP → Lambda → S3 → MySQL"],
      ["#00D4FF", "ALERT: 0 anomalies this shift"],
      ["#A0A5B5", "LATENCY: 1.2s avg  SHIFT: 3/3"],
    ],
    chart: true,
  },
  rag: {
    title: "rag_pipeline.py",
    accent: "#8557FF",
    lines: [
      ["#8557FF", "docs = load_sources(erp, manuals)"],
      ["#00D4FF", "chunks = split_semantic(docs, 512)"],
      ["#377DFF", "vecs = embed_batch(chunks)"],
      ["#FFFFFF", "hits = vector_db.search(query, k=6)"],
      ["#8557FF", "return llm.answer(query, ctx=hits)"],
      ["#00D4FF", "grounding: verified  sources: 6"],
    ],
  },
  web: {
    title: "dashboard.jsx",
    accent: "#00D4FF",
    lines: [
      ["#00D4FF", "export function LivePanel({ feed }) {"],
      ["#377DFF", "  const { data } = useStream(feed);"],
      ["#8557FF", "  return <TelemetryChart data={data} />"],
      ["#FFFFFF", "}"],
      ["#A0A5B5", "// React + REST + WebSocket"],
      ["#00D4FF", "build: ready   bundle: 42kB"],
    ],
    chart: true,
  },
};

export function makeScreenTexture(kind = "mcp") {
  const cfg = SCREEN_CONTENT[kind] || SCREEN_CONTENT.mcp;
  const c = document.createElement("canvas");
  c.width = 512; c.height = 320;
  const ctx = c.getContext("2d");

  // Dark glass panel background
  ctx.fillStyle = "#080c18";
  ctx.fillRect(0, 0, 512, 320);

  // Subtle scan grid
  ctx.strokeStyle = "rgba(55,125,255,0.09)";
  ctx.lineWidth = 1;
  for (let y = 0; y < 320; y += 20) {
    ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(512, y); ctx.stroke();
  }

  // Border frame
  ctx.strokeStyle = cfg.accent;
  ctx.lineWidth = 3;
  ctx.strokeRect(4, 4, 504, 312);

  // Window header bar
  ctx.fillStyle = "rgba(255,255,255,0.05)";
  ctx.fillRect(6, 6, 500, 38);
  ["#ff5f56", "#ffbd2e", "#27c93f"].forEach((col, i) => {
    ctx.fillStyle = col;
    ctx.beginPath(); ctx.arc(26 + i * 18, 25, 5, 0, Math.PI * 2); ctx.fill();
  });
  ctx.fillStyle = "#cbd5e1";
  ctx.font = "600 15px ui-monospace, Menlo, monospace";
  ctx.fillText(cfg.title, 92, 30);

  // Code lines
  ctx.font = "500 15.5px ui-monospace, Menlo, monospace";
  cfg.lines.forEach(([color, text], i) => {
    ctx.fillStyle = color;
    ctx.fillText(text, 24, 78 + i * 28);
  });

  // Optional mini telemetry waveform bar at bottom
  if (cfg.chart) {
    ctx.strokeStyle = cfg.accent;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    for (let x = 24; x <= 488; x += 6) {
      const u = (x - 24) / 464;
      const y = 274 - Math.sin(u * 14) * 18 - Math.cos(u * 6.5) * 10;
      if (x === 24) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    ctx.stroke();
    ctx.fillStyle = "rgba(0,212,255,0.12)";
    ctx.lineTo(488, 298); ctx.lineTo(24, 298); ctx.closePath(); ctx.fill();
  } else {
    ctx.fillStyle = cfg.accent;
    ctx.globalAlpha = 0.25;
    ctx.fillRect(24, 260, 180, 8);
    ctx.fillRect(216, 260, 120, 8);
    ctx.fillRect(24, 278, 260, 8);
    ctx.globalAlpha = 1;
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return track(tex);
}

/* Floating programming symbol or tech label badge sprite texture */
export function makeBadgeTexture(text, accent = "#00D4FF", sub = false) {
  const c = document.createElement("canvas");
  c.width = sub ? 256 : 256;
  c.height = sub ? 96 : 128;
  const ctx = c.getContext("2d");
  ctx.clearRect(0, 0, c.width, c.height);

  if (sub) {
    // Crisp dark pill chip with thin luminous border
    const r = 18;
    ctx.fillStyle = "rgba(7, 10, 22, 0.88)";
    ctx.strokeStyle = accent;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.roundRect(8, 12, c.width - 16, c.height - 24, r);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = "#ffffff";
    ctx.font = "600 28px 'Public Sans', system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(text, c.width / 2, c.height / 2 + 1);
  } else {
    // Glowing monospace code symbol
    ctx.shadowColor = accent;
    ctx.shadowBlur = 18;
    ctx.fillStyle = accent;
    ctx.font = "600 62px ui-monospace, Menlo, monospace";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(text, c.width / 2, c.height / 2 + 2);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return track(tex);
}
