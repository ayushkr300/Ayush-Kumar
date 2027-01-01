/* ==========================================================================
   Procedural photorealistic textures for Ayush Kumar — Sakura & Glass World.
   Zero external dependencies — 100% crisp and GitHub Pages compatible.
   ========================================================================== */
import * as THREE from "three";

const cache = [];
function track(tex) { cache.push(tex); return tex; }
export function disposeTextures() {
  cache.forEach((t) => t.dispose());
  cache.length = 0;
}

/* Full 360-degree equirectangular sunlit azure sky dome with billowing clouds & subtle solar haze */
export function makeSkyDomeTexture() {
  const w = 2048, h = 1024;
  const c = document.createElement("canvas");
  c.width = w; c.height = h;
  const ctx = c.getContext("2d");

  const g = ctx.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0.00, "#0b467a");
  g.addColorStop(0.18, "#1670ae");
  g.addColorStop(0.36, "#3ea8d8");
  g.addColorStop(0.47, "#9edcf5");
  g.addColorStop(0.51, "#e6f6fc");
  g.addColorStop(0.54, "#f3e9f0"); // delicate sakura-horizon warm bounce
  g.addColorStop(0.60, "#8ebcd4");
  g.addColorStop(0.75, "#2b5e80");
  g.addColorStop(1.00, "#122b40");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);

  // Soft painterly sunlit cloud banks circling the upper horizon
  const drawCloud = (cx, cy, rx, ry, alpha, tint = "255,255,255") => {
    const cg = ctx.createRadialGradient(cx, cy - ry * 0.25, rx * 0.06, cx, cy, rx);
    cg.addColorStop(0.0, `rgba(${tint},${alpha})`);
    cg.addColorStop(0.45, `rgba(232,246,255,${alpha * 0.68})`);
    cg.addColorStop(0.78, `rgba(182,222,246,${alpha * 0.26})`);
    cg.addColorStop(1.0, `rgba(160,210,242,0)`);
    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(1, ry / rx);
    ctx.fillStyle = cg;
    ctx.beginPath(); ctx.arc(0, 0, rx, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  };
  for (let i = 0; i < 68; i++) {
    const cx = (i * 139 + 40) % w;
    const band = i % 3;
    const cy = band === 0 ? 375 + Math.sin(i * 1.4) * 58 : band === 1 ? 265 + Math.cos(i * 1.7) * 65 : 445 + Math.sin(i * 2.1) * 32;
    const rx = band === 2 ? 150 + (i % 5) * 42 : 95 + (i % 5) * 36;
    const ry = rx * (0.34 + (i % 3) * 0.08);
    drawCloud(cx, cy, rx, ry, 0.26 + (i % 4) * 0.09);
  }
  // Subtle blush-tinted lower cloud wisps catching sakura reflection
  for (let i = 0; i < 16; i++) {
    drawCloud((i * 197 + 90) % w, 470 + Math.sin(i) * 18, 120 + (i % 3) * 38, 28, 0.22, "255,232,240");
  }

  // Soft high-daylight solar haze matching the directional key light (no midday moon)
  const sx = w * 0.62, sy = h * 0.24, sr = 190;
  const sunGlow = ctx.createRadialGradient(sx, sy, 8, sx, sy, sr);
  sunGlow.addColorStop(0.0, "rgba(255,253,246,0.58)");
  sunGlow.addColorStop(0.28, "rgba(240,249,255,0.28)");
  sunGlow.addColorStop(0.65, "rgba(182,226,252,0.08)");
  sunGlow.addColorStop(1.0, "rgba(160,218,250,0)");
  ctx.fillStyle = sunGlow;
  ctx.beginPath(); ctx.arc(sx, sy, sr, 0, Math.PI * 2); ctx.fill();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return track(tex);
}

/* High-contrast equirectangular reflection map for realistic architectural glass & mirror cubes */
export function makeAtriumEnvTexture() {
  const w = 1024, h = 512;
  const c = document.createElement("canvas");
  c.width = w; c.height = h;
  const ctx = c.getContext("2d");

  const sky = ctx.createLinearGradient(0, 0, 0, h);
  sky.addColorStop(0.0, "#05223e");
  sky.addColorStop(0.20, "#0f5f96");
  sky.addColorStop(0.38, "#47b1dc");
  sky.addColorStop(0.49, "#dff6fd");
  sky.addColorStop(0.52, "#b5c8d8");
  sky.addColorStop(0.58, "#0f3754");
  sky.addColorStop(1.0, "#071625");
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, w, h);

  // Crisp sunlit cloud highlights for sparkling specular reflections on glass
  for (let i = 0; i < 40; i++) {
    const cx = (i * 89) % w;
    const cy = 96 + Math.sin(i * 1.9) * 58 + (i % 3) * 24;
    const rx = 50 + (i % 5) * 24;
    const cg = ctx.createRadialGradient(cx, cy, 4, cx, cy, rx);
    cg.addColorStop(0, "rgba(255,255,255,0.72)");
    cg.addColorStop(0.5, "rgba(210,242,255,0.34)");
    cg.addColorStop(1, "rgba(170,224,248,0)");
    ctx.save(); ctx.translate(cx, cy); ctx.scale(1, 0.38);
    ctx.fillStyle = cg; ctx.beginPath(); ctx.arc(0, 0, rx, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }

  // Reflected dark-teal glass building ribs + glowing white interior light dots
  ctx.fillStyle = "rgba(6, 26, 46, 0.55)";
  for (let x = 0; x < w; x += 64) ctx.fillRect(x, h * 0.52, 4, h * 0.48);
  for (let y = h * 0.56; y < h * 0.72; y += 22) {
    for (let x = 16; x < w; x += 48) {
      ctx.fillStyle = "rgba(225,248,255,0.45)";
      ctx.fillRect(x, y, 10, 3);
    }
  }

  // Reflected sakura blossom horizon pockets
  const drawPatch = (cx, cy, r) => {
    for (let k = 0; k < 38; k++) {
      const a = k * 2.39996;
      const d = Math.sqrt(k / 38) * r;
      ctx.fillStyle = k % 3 === 0 ? "rgba(255,222,234,0.72)" : k % 3 === 1 ? "rgba(240,138,172,0.62)" : "rgba(182,78,118,0.48)";
      ctx.beginPath(); ctx.arc(cx + Math.cos(a) * d, cy + Math.sin(a) * d * 0.58, 3.2 + (k % 3) * 2.1, 0, Math.PI * 2); ctx.fill();
    }
  };
  drawPatch(w * 0.14, h * 0.49, 48);
  drawPatch(w * 0.31, h * 0.51, 36);
  drawPatch(w * 0.72, h * 0.48, 52);
  drawPatch(w * 0.89, h * 0.51, 40);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.mapping = THREE.EquirectangularReflectionMapping;
  return track(tex);
}

/* Realistic 1024x1024 teal-blue architectural glass curtain wall with crisp mullions & interior lights */
export function makeGlassCurtainTexture() {
  const w = 1024, h = 1024;
  const c = document.createElement("canvas");
  c.width = w; c.height = h;
  const ctx = c.getContext("2d");

  const cols = 4, rows = 4;
  const pw = w / cols, ph = h / rows;
  for (let r = 0; r < rows; r++) {
    for (let cl = 0; cl < cols; cl++) {
      const v = ((r * 3 + cl * 5) % 4) * 7;
      // Rich reflective teal-cobalt glazing with per-pane variation
      const pg = ctx.createLinearGradient(cl * pw, r * ph, (cl + 1) * pw, (r + 1) * ph);
      pg.addColorStop(0.0, `rgb(${12 + v}, ${76 + v * 1.4}, ${112 + v * 1.5})`);
      pg.addColorStop(0.48, `rgb(${8 + v}, ${50 + v * 1.1}, ${86 + v * 1.2})`);
      pg.addColorStop(1.0, `rgb(${24 + v}, ${106 + v * 1.4}, ${144 + v * 1.4})`);
      ctx.fillStyle = pg;
      ctx.fillRect(cl * pw, r * ph, pw, ph);

      // Reflected sky cloud & faint sakura blush sheen inside glazing
      const sg = ctx.createLinearGradient(cl * pw, r * ph, cl * pw + pw * 0.65, r * ph + ph);
      sg.addColorStop(0.0, "rgba(195, 242, 255, 0.22)");
      sg.addColorStop(0.45, "rgba(140, 218, 245, 0.05)");
      sg.addColorStop(0.85, "rgba(255, 192, 216, 0.14)");
      sg.addColorStop(1.0, "rgba(255, 192, 216, 0)");
      ctx.fillStyle = sg;
      ctx.beginPath();
      ctx.moveTo(cl * pw, r * ph);
      ctx.lineTo(cl * pw + pw * 0.65, r * ph);
      ctx.lineTo(cl * pw + pw * 0.24, r * ph + ph);
      ctx.lineTo(cl * pw, r * ph + ph);
      ctx.closePath();
      ctx.fill();

      // Subtle dark interior architectural slab shadow band across mid-pane
      ctx.fillStyle = "rgba(5, 18, 32, 0.24)";
      ctx.fillRect(cl * pw, r * ph + ph * 0.66, pw, ph * 0.16);
    }
  }

  // Crisp angled recessed white ceiling light strips visible inside the glass tower
  for (let r = 0; r < rows; r++) {
    const y = r * ph + ph * 0.22;
    for (let x = 26; x < w; x += 68) {
      const lg = ctx.createRadialGradient(x, y, 1, x, y, 10);
      lg.addColorStop(0, "rgba(235, 252, 255, 0.92)");
      lg.addColorStop(0.45, "rgba(140, 224, 255, 0.35)");
      lg.addColorStop(1, "rgba(80, 200, 248, 0)");
      ctx.fillStyle = lg;
      ctx.beginPath(); ctx.arc(x, y, 10, 0, Math.PI * 2); ctx.fill();
    }
  }

  // Razor-sharp dark anodized steel structural mullions
  ctx.fillStyle = "#06121d";
  for (let cl = 0; cl <= cols; cl++) ctx.fillRect(cl * pw - 4, 0, 8, h);
  for (let r = 0; r <= rows; r++) ctx.fillRect(0, r * ph - 4, w, 8);
  // Hairline metallic highlight bevel next to mullions
  ctx.fillStyle = "rgba(175, 232, 255, 0.22)";
  for (let cl = 0; cl < cols; cl++) ctx.fillRect(cl * pw + 4, 0, 2, h);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 2);
  return track(tex);
}

/* Photorealistic mirrored architectural glass-cube reflection faces (sky, clouds, branches & sakura) */
export function makeMirrorCubeTexture(variant = 0) {
  const s = 512;
  const c = document.createElement("canvas");
  c.width = c.height = s;
  const ctx = c.getContext("2d");

  const g = ctx.createLinearGradient(0, 0, 0, s);
  if (variant === 0) {
    g.addColorStop(0.0, "#08294e");
    g.addColorStop(0.28, "#1676b2");
    g.addColorStop(0.58, "#72cdef");
    g.addColorStop(0.84, "#dff4fc");
    g.addColorStop(1.0, "#1d4566");
  } else if (variant === 1) {
    g.addColorStop(0.0, "#0d365c");
    g.addColorStop(0.36, "#2c92ca");
    g.addColorStop(0.68, "#ace3f8");
    g.addColorStop(0.88, "#f0e6ee");
    g.addColorStop(1.0, "#14354e");
  } else {
    g.addColorStop(0.0, "#0b2e52");
    g.addColorStop(0.34, "#1e6e9e");
    g.addColorStop(0.62, "#8fd6f2");
    g.addColorStop(1.0, "#244762");
  }
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, s, s);

  // Crisp cloud reflections
  for (let i = 0; i < 18; i++) {
    const cx = (i * 79 + variant * 55) % s;
    const cy = 96 + Math.sin(i * 1.6 + variant) * 90;
    const rx = 46 + (i % 4) * 20;
    const cg = ctx.createRadialGradient(cx, cy, 4, cx, cy, rx);
    cg.addColorStop(0, "rgba(255,255,255,0.68)");
    cg.addColorStop(1, "rgba(205,238,255,0)");
    ctx.save(); ctx.translate(cx, cy); ctx.scale(1, 0.42);
    ctx.fillStyle = cg; ctx.beginPath(); ctx.arc(0, 0, rx, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }

  // Dark twisting sakura branches reflected in the mirror plane
  ctx.strokeStyle = "rgba(32, 18, 28, 0.78)";
  ctx.lineWidth = 6;
  ctx.beginPath();
  if (variant % 2 === 0) {
    ctx.moveTo(s * 0.16, s);
    ctx.quadraticCurveTo(s * 0.34, s * 0.62, s * 0.74, s * 0.36);
    ctx.moveTo(s * 0.44, s * 0.70);
    ctx.quadraticCurveTo(s * 0.60, s * 0.80, s * 0.88, s * 0.64);
    ctx.moveTo(s * 0.28, s * 0.56);
    ctx.quadraticCurveTo(s * 0.14, s * 0.42, s * 0.08, s * 0.28);
  } else {
    ctx.moveTo(s * 0.84, s);
    ctx.quadraticCurveTo(s * 0.62, s * 0.60, s * 0.22, s * 0.32);
    ctx.moveTo(s * 0.58, s * 0.68);
    ctx.quadraticCurveTo(s * 0.34, s * 0.72, s * 0.12, s * 0.52);
  }
  ctx.stroke();

  // Multi-tone cherry blossom clusters with shadow & sunlit highlight florets
  const bCols = ["#6e304c", "#c95f86", "#f08fb0", "#ffc8da", "#fff2f6"];
  for (let i = 0; i < 84; i++) {
    const u = i / 84;
    const bx = (variant % 2 === 0 ? 0.14 + u * 0.76 : 0.86 - u * 0.72) * s + Math.sin(i * 3.1) * 58;
    const by = (0.88 - u * 0.52) * s + Math.cos(i * 2.3) * 48;
    const r = 5 + (i % 5) * 3.4;
    ctx.fillStyle = bCols[i % bCols.length];
    ctx.beginPath(); ctx.arc(bx, by, r, 0, Math.PI * 2); ctx.fill();
  }

  // Razor-sharp diagonal Fresnel specular reflection slash + chamfered glass frame edge
  ctx.fillStyle = "rgba(255,255,255,0.18)";
  ctx.beginPath();
  ctx.moveTo(0, 0); ctx.lineTo(s * 0.42, 0); ctx.lineTo(0, s * 0.62); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = "rgba(235, 250, 255, 0.72)";
  ctx.lineWidth = 6;
  ctx.strokeRect(3, 3, s - 6, s - 6);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return track(tex);
}

/* Realistic sunlit stone-tiled courtyard plaza with subtle sky/blossom reflections & fallen petals */
export function makePlazaTileTexture() {
  const w = 1024, h = 1024;
  const c = document.createElement("canvas");
  c.width = w; c.height = h;
  const ctx = c.getContext("2d");

  ctx.fillStyle = "#5c6c7c";
  ctx.fillRect(0, 0, w, h);

  const n = 4, s = w / n;
  for (let r = 0; r < n; r++) {
    for (let cl = 0; cl < n; cl++) {
      const v = ((r * 7 + cl * 3) % 5) * 6;
      const tg = ctx.createLinearGradient(cl * s, r * s, (cl + 1) * s, (r + 1) * s);
      tg.addColorStop(0, `rgb(${128 + v}, ${142 + v}, ${158 + v})`);
      tg.addColorStop(0.55, `rgb(${102 + v}, ${118 + v}, ${136 + v})`);
      tg.addColorStop(1, `rgb(${116 + v}, ${112 + v}, ${126 + v})`); // faint rose-granite warmth
      ctx.fillStyle = tg;
      ctx.fillRect(cl * s + 3, r * s + 3, s - 6, s - 6);

      // Fine granite grain noise dots
      for (let k = 0; k < 24; k++) {
        const gx = cl * s + 8 + ((k * 73 + r * 31) % (s - 16));
        const gy = r * s + 8 + ((k * 59 + cl * 43) % (s - 16));
        ctx.fillStyle = k % 2 ? "rgba(255,255,255,0.08)" : "rgba(30,45,62,0.09)";
        ctx.fillRect(gx, gy, 3, 2);
      }
    }
  }
  // Sharp recessed mortar lines creating bold perspective runway lines
  ctx.strokeStyle = "rgba(26, 40, 56, 0.72)";
  ctx.lineWidth = 6;
  for (let i = 0; i <= n; i++) {
    ctx.beginPath(); ctx.moveTo(i * s, 0); ctx.lineTo(i * s, h); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(0, i * s); ctx.lineTo(w, i * s); ctx.stroke();
  }
  // Delicate fallen cherry blossom petals resting on the stone pavers
  for (let i = 0; i < 64; i++) {
    const px = (i * 157 + 23) % w;
    const py = (i * 211 + 41) % h;
    ctx.fillStyle = i % 3 === 0 ? "rgba(255,222,234,0.82)" : i % 3 === 1 ? "rgba(244,160,188,0.72)" : "rgba(220,122,158,0.62)";
    ctx.beginPath();
    ctx.ellipse(px, py, 4.5, 2.5, i * 0.9, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(6, 18);
  return track(tex);
}

/* Linear bump map matching the 4×4 stone plaza grid & recessed mortar joints */
export function makePlazaBumpTexture() {
  const w = 1024, h = 1024;
  const c = document.createElement("canvas");
  c.width = w; c.height = h;
  const ctx = c.getContext("2d");

  // Recessed dark mortar joints
  ctx.fillStyle = "#222222";
  ctx.fillRect(0, 0, w, h);

  const n = 4, s = w / n;
  for (let r = 0; r < n; r++) {
    for (let cl = 0; cl < n; cl++) {
      const v = 200 + ((r * 7 + cl * 3) % 5) * 8;
      ctx.fillStyle = `rgb(${v},${v},${v})`;
      ctx.fillRect(cl * s + 4, r * s + 4, s - 8, s - 8);

      // Subtle bevel edge highlight inside each paver
      ctx.strokeStyle = "rgba(155,155,155,0.65)";
      ctx.lineWidth = 4;
      ctx.strokeRect(cl * s + 6, r * s + 6, s - 12, s - 12);

      // Fine granite micro-relief
      for (let k = 0; k < 48; k++) {
        const gx = cl * s + 10 + ((k * 73 + r * 31) % (s - 20));
        const gy = r * s + 10 + ((k * 59 + cl * 43) % (s - 20));
        ctx.fillStyle = k % 2 ? "rgba(255,255,255,0.16)" : "rgba(120,120,120,0.22)";
        ctx.fillRect(gx, gy, 3, 2);
      }
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(6, 18);
  return track(tex);
}

/* Linear roughness map: smooth honed stone slabs vs. matte recessed mortar */
export function makePlazaRoughnessTexture() {
  const w = 1024, h = 1024;
  const c = document.createElement("canvas");
  c.width = w; c.height = h;
  const ctx = c.getContext("2d");

  // High roughness (matte) mortar lines
  ctx.fillStyle = "#e2e2e2";
  ctx.fillRect(0, 0, w, h);

  const n = 4, s = w / n;
  for (let r = 0; r < n; r++) {
    for (let cl = 0; cl < n; cl++) {
      // Honed stone roughness variation (0.28–0.44 range)
      const v = 72 + ((r * 5 + cl * 3) % 5) * 10;
      const rg = ctx.createLinearGradient(cl * s, r * s, (cl + 1) * s, (r + 1) * s);
      rg.addColorStop(0, `rgb(${v},${v},${v})`);
      rg.addColorStop(0.5, `rgb(${v + 16},${v + 16},${v + 16})`);
      rg.addColorStop(1, `rgb(${v + 6},${v + 6},${v + 6})`);
      ctx.fillStyle = rg;
      ctx.fillRect(cl * s + 4, r * s + 4, s - 8, s - 8);
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(6, 18);
  return track(tex);
}

/* Three-tone realistic sakura canopy cluster sprites (shadow / mid / sunlit highlight) */
export function makeBlossomTexture(tone = "mid") {
  const s = 256;
  const c = document.createElement("canvas");
  c.width = c.height = s;
  const ctx = c.getContext("2d");
  ctx.clearRect(0, 0, s, s);

  const cx = s / 2, cy = s / 2;
  const aura = ctx.createRadialGradient(cx, cy, 8, cx, cy, 114);
  if (tone === "shadow") {
    aura.addColorStop(0, "rgba(182, 88, 122, 0.92)");
    aura.addColorStop(0.58, "rgba(146, 68, 98, 0.62)");
    aura.addColorStop(1, "rgba(120, 52, 80, 0)");
  } else if (tone === "highlight") {
    aura.addColorStop(0, "rgba(255, 236, 243, 0.95)");
    aura.addColorStop(0.55, "rgba(255, 198, 218, 0.65)");
    aura.addColorStop(1, "rgba(242, 162, 192, 0)");
  } else {
    aura.addColorStop(0, "rgba(250, 174, 200, 0.94)");
    aura.addColorStop(0.55, "rgba(232, 134, 168, 0.66)");
    aura.addColorStop(1, "rgba(204, 102, 138, 0)");
  }
  ctx.fillStyle = aura;
  ctx.beginPath(); ctx.arc(cx, cy, 114, 0, Math.PI * 2); ctx.fill();

  // Organic delicate 5-petal sakura florets
  const palettes = {
    shadow: ["#b55679", "#9c4466", "#d47c9c", "#8c3c5c", "#c86c8e"],
    mid: ["#ffd8e5", "#f6a4bf", "#e882a6", "#ffebf2", "#dc7298"],
    highlight: ["#ffffff", "#fff2f6", "#ffdae6", "#f9b8ce", "#ffeef4"],
  };
  const colors = palettes[tone] || palettes.mid;
  for (let i = 0; i < 42; i++) {
    const a = i * 2.39996;
    const r = Math.sqrt((i + 0.4) / 42) * 88;
    const x = cx + Math.cos(a) * r;
    const y = cy + Math.sin(a) * r;
    const rad = 11 + (i % 4) * 3.8;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(i * 0.72);
    ctx.fillStyle = colors[i % colors.length];
    for (let p = 0; p < 5; p++) {
      const pa = (p / 5) * Math.PI * 2;
      ctx.beginPath();
      ctx.ellipse(Math.cos(pa) * rad * 0.56, Math.sin(pa) * rad * 0.56, rad * 0.56, rad * 0.34, pa, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = tone === "shadow" ? "rgba(88,28,50,0.65)" : "rgba(182,58,98,0.48)";
    ctx.beginPath(); ctx.arc(0, 0, rad * 0.18, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return track(tex);
}

/* Delicate curved single sakura petal silhouette for drifting wind stream */
export function makePetalTexture() {
  const s = 64;
  const c = document.createElement("canvas");
  c.width = c.height = s;
  const ctx = c.getContext("2d");
  ctx.clearRect(0, 0, s, s);
  const g = ctx.createRadialGradient(28, 30, 2, 32, 32, 26);
  g.addColorStop(0, "rgba(255, 246, 250, 0.98)");
  g.addColorStop(0.55, "rgba(252, 182, 206, 0.94)");
  g.addColorStop(1, "rgba(228, 118, 156, 0)");
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.ellipse(32, 32, 20, 11, 0.45, 0, Math.PI * 2);
  ctx.fill();
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return track(tex);
}

/* Smoked dark-glass code screen cards matching the unified site chrome */
const SCREEN_CONTENT = {
  mcp: {
    title: "mcp_router.py",
    accent: "#7fd4f5",
    lines: [
      ["#82daf7", "async def route_tool(intent, session):"],
      ["#e9f4fc", "  schema = TOOLS.get(intent.name)"],
      ["#9ec0d8", "  check_frappe_perm(session, schema)"],
      ["#ffb6cf", "  return await erp.call(schema, intent)"],
      ["#7fd4f5", "# 120+ live ERPNext tool actions"],
      ["#6de6b2", "status: OK  latency: 148ms"],
    ],
  },
  erp: {
    title: "ERPNext · Custom App",
    accent: "#7fd4f5",
    lines: [
      ["#82daf7", "class ManufacturingFlow(Document):"],
      ["#e9f4fc", "  def on_submit(self):"],
      ["#f0f8ff", "    notify_qa_team(self.name)"],
      ["#ffb6cf", "    create_dispatch_entry(self)"],
      ["#9ec0d8", "  # upgrade-safe Frappe hook"],
      ["#6de6b2", "  modules_live: 8+   uptime: 99.2%"],
    ],
  },
  weld: {
    title: "WeldDB · Live Telemetry",
    accent: "#7fd4f5",
    lines: [
      ["#82daf7", "ROBOT: KUKA KR-16  CELL: A-02"],
      ["#f0f8ff", "ARC_V: 24.2V   PASS: 98.4%"],
      ["#6de6b2", "RATE:  247 welds/hr  8K+/day"],
      ["#ffb6cf", "PIPE:  FTP → Lambda → S3 → MySQL"],
      ["#7fd4f5", "ALERT: 0 anomalies this shift"],
      ["#9ec0d8", "LATENCY: 1.2s avg  SHIFT: 3/3"],
    ],
    chart: true,
  },
  rag: {
    title: "rag_pipeline.py",
    accent: "#ffb6cf",
    lines: [
      ["#ffb6cf", "docs = load_sources(erp, manuals)"],
      ["#82daf7", "chunks = split_semantic(docs, 512)"],
      ["#e9f4fc", "vecs = embed_batch(chunks)"],
      ["#f0f8ff", "hits = vector_db.search(query, k=6)"],
      ["#ffb6cf", "return llm.answer(query, ctx=hits)"],
      ["#6de6b2", "grounding: verified  sources: 6"],
    ],
  },
  web: {
    title: "dashboard.jsx",
    accent: "#7fd4f5",
    lines: [
      ["#82daf7", "export function LivePanel({ feed }) {"],
      ["#e9f4fc", "  const { data } = useStream(feed);"],
      ["#ffb6cf", "  return <TelemetryChart data={data} />"],
      ["#f0f8ff", "}"],
      ["#9ec0d8", "// React + REST + WebSocket"],
      ["#6de6b2", "build: ready   bundle: 42kB"],
    ],
    chart: true,
  },
};

export function makeScreenTexture(kind = "mcp") {
  const cfg = SCREEN_CONTENT[kind] || SCREEN_CONTENT.mcp;
  const c = document.createElement("canvas");
  c.width = 1024; c.height = 640;
  const ctx = c.getContext("2d");
  ctx.scale(2, 2);

  // Smoked dark-glass panel
  const bg = ctx.createLinearGradient(0, 0, 512, 320);
  bg.addColorStop(0, "rgba(8, 28, 48, 0.94)");
  bg.addColorStop(1, "rgba(5, 18, 32, 0.92)");
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 512, 320);

  ctx.strokeStyle = cfg.accent;
  ctx.globalAlpha = 0.72;
  ctx.lineWidth = 3;
  ctx.strokeRect(3, 3, 506, 314);
  ctx.globalAlpha = 1;

  ctx.fillStyle = "rgba(255, 255, 255, 0.06)";
  ctx.fillRect(4, 4, 504, 38);
  ["#ff8ba3", "#ffd07a", "#5ce0a8"].forEach((col, i) => {
    ctx.fillStyle = col;
    ctx.beginPath(); ctx.arc(26 + i * 18, 23, 4.8, 0, Math.PI * 2); ctx.fill();
  });
  ctx.fillStyle = "#f0f8ff";
  ctx.font = "600 15px ui-monospace, Menlo, monospace";
  ctx.fillText(cfg.title, 92, 28);

  ctx.font = "500 15.5px ui-monospace, Menlo, monospace";
  cfg.lines.forEach(([color, text], i) => {
    ctx.fillStyle = color;
    ctx.fillText(text, 24, 78 + i * 28);
  });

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
    ctx.fillStyle = "rgba(127, 212, 245, 0.16)";
    ctx.lineTo(488, 298); ctx.lineTo(24, 298); ctx.closePath(); ctx.fill();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return track(tex);
}

/* Crisp HiDPI smoked dark-glass pill chip texture for floating 3D technology badges */
export function makeBadgeTexture(text, accent = "#7fd4f5", sub = false) {
  const c = document.createElement("canvas");
  c.width = 512;
  c.height = sub ? 192 : 256;
  const ctx = c.getContext("2d");
  ctx.scale(2, 2);
  ctx.clearRect(0, 0, 256, sub ? 96 : 128);

  const brightAccent = accent === "#c44e78" ? "#ffc0d6" : "#82daf7";
  if (sub) {
    ctx.fillStyle = "rgba(7, 26, 44, 0.88)";
    ctx.strokeStyle = brightAccent;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.roundRect(8, 12, 240, 72, 22);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = "#f2f9ff";
    ctx.font = "600 28px 'Public Sans', system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(text, 128, 49);
  } else {
    ctx.fillStyle = brightAccent;
    ctx.font = "600 58px ui-monospace, Menlo, monospace";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(text, 128, 66);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return track(tex);
}
