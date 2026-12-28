/* ==========================================================================
   Digital Odyssey — All 7 Interconnected 3D Chapter Environments.
   One continuous spatial universe laid along -Z from z=0 to z=-440.
   ========================================================================== */
import * as THREE from "three";
import { makeGlowTexture, makeScreenTexture, makeBadgeTexture } from "./textures.js";

const TAU = Math.PI * 2;
const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);

const COL_BLUE = 0x377dff;
const COL_CYAN = 0x00d4ff;
const COL_PURPLE = 0x8557ff;
const COL_WHITE = 0xffffff;
const COL_AMBER = 0xffa84c;

/* Shared reusable material helpers */
function metalMat(col = 0x162038, metal = 0.85, rough = 0.25) {
  return new THREE.MeshStandardMaterial({ color: col, metalness: metal, roughness: rough });
}
function glowMat(col, intensity = 1.6) {
  return new THREE.MeshStandardMaterial({
    color: col, emissive: col, emissiveIntensity: intensity, metalness: 0.1, roughness: 0.2,
  });
}
function wireMat(col, opacity = 0.35) {
  return new THREE.MeshBasicMaterial({ color: col, wireframe: true, transparent: true, opacity });
}
function makeScreenMesh(kind, w = 4.6, h = 2.9, frameCol = COL_CYAN) {
  const g = new THREE.Group();
  const tex = makeScreenTexture(kind);
  const face = new THREE.Mesh(
    new THREE.PlaneGeometry(w, h),
    new THREE.MeshBasicMaterial({ map: tex })
  );
  const back = new THREE.Mesh(
    new THREE.BoxGeometry(w + 0.18, h + 0.18, 0.1),
    metalMat(0x0c1224, 0.8, 0.3)
  );
  back.position.z = -0.07;
  const edge = new THREE.LineSegments(
    new THREE.EdgesGeometry(new THREE.BoxGeometry(w + 0.2, h + 0.2, 0.12)),
    new THREE.LineBasicMaterial({ color: frameCol, transparent: true, opacity: 0.7 })
  );
  edge.position.z = -0.06;
  g.add(back, face, edge);
  return g;
}
function makeSprite(tex, scaleX, scaleY = scaleX, opacity = 0.95) {
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, opacity, depthWrite: false }));
  sp.scale.set(scaleX, scaleY, 1);
  return sp;
}
function makePipe(pts, col = COL_CYAN, radius = 0.06, segs = 64) {
  const curve = new THREE.CatmullRomCurve3(pts, false, "centripetal");
  const mesh = new THREE.Mesh(
    new THREE.TubeGeometry(curve, segs, radius, 8, false),
    new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.62 })
  );
  return { mesh, curve };
}

/* Server rack helper */
function makeServerRack(accentCol = COL_BLUE) {
  const g = new THREE.Group();
  const body = new THREE.Mesh(new THREE.BoxGeometry(1.5, 3.8, 1.3), metalMat(0x0f1629, 0.85, 0.3));
  body.position.y = 1.9;
  g.add(body);
  const frame = new THREE.LineSegments(
    new THREE.EdgesGeometry(new THREE.BoxGeometry(1.54, 3.84, 1.34)),
    new THREE.LineBasicMaterial({ color: accentCol, transparent: true, opacity: 0.55 })
  );
  frame.position.y = 1.9;
  g.add(frame);
  const ledM = new THREE.MeshBasicMaterial({ color: accentCol });
  for (let i = 0; i < 8; i++) {
    const strip = new THREE.Mesh(new THREE.BoxGeometry(1.12, 0.06, 0.04), ledM);
    strip.position.set(0, 0.65 + i * 0.4, 0.66);
    g.add(strip);
  }
  return g;
}

/* Build the entire 7-chapter universe */
export function buildOdyssey({ lite = false, onProgress } = {}) {
  const root = new THREE.Group();
  const glowTex = makeGlowTexture();
  const animated = []; // per-frame callbacks (t, reduce)
  const packets = [];  // travelling glowing light spheres on pipelines
  const packetGeo = new THREE.SphereGeometry(0.16, 8, 8);
  const packetMats = [
    new THREE.MeshBasicMaterial({ color: COL_CYAN }),
    new THREE.MeshBasicMaterial({ color: COL_BLUE }),
    new THREE.MeshBasicMaterial({ color: COL_PURPLE }),
  ];
  const registerPipe = (pts, col = COL_CYAN, radius = 0.06, speed = 0.14, count = 2) => {
    const { mesh, curve } = makePipe(pts, col, radius);
    root.add(mesh);
    const pMat = col === COL_PURPLE ? packetMats[2] : col === COL_BLUE ? packetMats[1] : packetMats[0];
    for (let i = 0; i < count; i++) {
      const m = new THREE.Mesh(packetGeo, pMat);
      root.add(m);
      packets.push({ mesh: m, curve, offset: i / count, speed });
    }
    return curve;
  };

  /* ---------- GLOBAL: Deep Starfield + Interconnected Universe Spine ---------- */
  const starCount = lite ? 1400 : 3200;
  const starPos = new Float32Array(starCount * 3);
  const starCol = new Float32Array(starCount * 3);
  const palette = [new THREE.Color(COL_BLUE), new THREE.Color(COL_CYAN), new THREE.Color(COL_PURPLE), new THREE.Color(COL_WHITE)];
  for (let i = 0; i < starCount; i++) {
    starPos[i * 3] = (Math.random() - 0.5) * 340;
    starPos[i * 3 + 1] = (Math.random() - 0.35) * 190;
    starPos[i * 3 + 2] = 60 - Math.random() * 580;
    const c = palette[i % palette.length];
    starCol[i * 3] = c.r; starCol[i * 3 + 1] = c.g; starCol[i * 3 + 2] = c.b;
  }
  const starGeo = new THREE.BufferGeometry();
  starGeo.setAttribute("position", new THREE.BufferAttribute(starPos, 3));
  starGeo.setAttribute("color", new THREE.BufferAttribute(starCol, 3));
  root.add(new THREE.Points(starGeo, new THREE.PointsMaterial({
    size: lite ? 1.15 : 1.0, map: glowTex, vertexColors: true, transparent: true, opacity: 0.78, depthWrite: false, blending: THREE.AdditiveBlending,
  })));

  // Sweeping twin data highways linking Chapter 01 -> 06 continuously
  registerPipe([V3(-12, -3, 18), V3(-6, -2, -40), V3(0, -3, -100), V3(-10, -2, -170), V3(0, -2, -260), V3(0, -2, -350), V3(0, 0, -425)], COL_BLUE, 0.11, 0.045, lite ? 4 : 8);
  registerPipe([V3(12, -3, 18), V3(6, -2, -40), V3(4, -3, -110), V3(12, -2, -180), V3(2, -2, -260), V3(0, -2, -350), V3(0, 0, -425)], COL_PURPLE, 0.1, 0.052, lite ? 4 : 8);
  registerPipe([V3(0, -4, 15), V3(0, -3.5, -145), V3(0, -3.5, -260), V3(0, -3.5, -425)], COL_CYAN, 0.075, 0.06, lite ? 3 : 6);
  onProgress?.(0.18);

  /* ==========================================================================
     CHAPTER 01 (z = 0): THE BEGINNING
     Particle landscape + 3D code screens + floating symbols + digital citadel
     ========================================================================== */
  const ch1 = new THREE.Group();
  root.add(ch1);

  // Digital wave particle landscape (thousands of particles!)
  const landW = lite ? 56 : 86, landD = lite ? 42 : 66;
  const landN = landW * landD;
  const lPos = new Float32Array(landN * 3);
  const lCol = new Float32Array(landN * 3);
  const cA = new THREE.Color(COL_BLUE), cB = new THREE.Color(COL_CYAN), cC = new THREE.Color(COL_PURPLE);
  let li = 0;
  for (let ix = 0; ix < landW; ix++) {
    for (let iz = 0; iz < landD; iz++) {
      const x = (ix / (landW - 1) - 0.5) * 90;
      const z = 24 - (iz / (landD - 1)) * 76;
      lPos[li * 3] = x;
      lPos[li * 3 + 1] = -4.5;
      lPos[li * 3 + 2] = z;
      const mix = ((ix / landW) + (iz / landD)) * 0.5;
      const cc = mix < 0.5 ? cA.clone().lerp(cB, mix * 2) : cB.clone().lerp(cC, (mix - 0.5) * 2);
      lCol[li * 3] = cc.r; lCol[li * 3 + 1] = cc.g; lCol[li * 3 + 2] = cc.b;
      li++;
    }
  }
  const landGeo = new THREE.BufferGeometry();
  landGeo.setAttribute("position", new THREE.BufferAttribute(lPos, 3));
  landGeo.setAttribute("color", new THREE.BufferAttribute(lCol, 3));
  const landMesh = new THREE.Points(landGeo, new THREE.PointsMaterial({
    size: 0.42, map: glowTex, vertexColors: true, transparent: true, opacity: 0.85, depthWrite: false, blending: THREE.AdditiveBlending,
  }));
  ch1.add(landMesh);

  // Massive illuminated digital monolith citadel rising behind
  const citadel = new THREE.Group();
  citadel.position.set(8.5, -4.5, -24);
  for (let k = 0; k < 5; k++) {
    const w = 13 - k * 2.1, h = 22 + k * 4.5, d = 5.5 - k * 0.6;
    const tower = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), metalMat(0x0c1328, 0.9, 0.28));
    tower.position.set((k - 2) * 3.1, h / 2, -k * 1.4);
    citadel.add(tower);
    const col = k % 3 === 0 ? COL_BLUE : k % 3 === 1 ? COL_CYAN : COL_PURPLE;
    const ribs = new THREE.LineSegments(
      new THREE.EdgesGeometry(new THREE.BoxGeometry(w + 0.08, h + 0.08, d + 0.08)),
      new THREE.LineBasicMaterial({ color: col, transparent: true, opacity: 0.7 })
    );
    ribs.position.copy(tower.position);
    citadel.add(ribs);
    // Vertical glowing spine light
    const strip = new THREE.Mesh(new THREE.BoxGeometry(0.18, h - 1.5, 0.14), glowMat(col, 2.4));
    strip.position.set(tower.position.x, tower.position.y, tower.position.z + d / 2 + 0.08);
    citadel.add(strip);
    // Illuminated horizontal floor bands across each monolith
    for (let y = 4; y < h - 2; y += 4.5) {
      const band = new THREE.Mesh(new THREE.BoxGeometry(w + 0.06, 0.12, 0.1), glowMat(col, 1.35));
      band.position.set(tower.position.x, y, tower.position.z + d / 2 + 0.06);
      citadel.add(band);
    }
  }
  // Vertical rising volumetric light pillars around the hero horizon
  const heroPillars = [];
  for (let i = 0; i < 6; i++) {
    const ph = 12 + (i % 3) * 6;
    const pm = new THREE.Mesh(
      new THREE.CylinderGeometry(0.06, 0.32, ph, 12, 1, true),
      new THREE.MeshBasicMaterial({
        color: i % 2 ? COL_CYAN : COL_PURPLE,
        transparent: true, opacity: 0.22, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide,
      })
    );
    pm.position.set(-4 + i * 7.2, ph / 2 - 4.5, -18 - (i % 2) * 14);
    ch1.add(pm);
    heroPillars.push(pm);
  }
  // Floating crystalline geometric polyhedra in background depth
  const heroCrystals = [0, 1, 2, 3].map((i) => {
    const geo = i % 2 ? new THREE.OctahedronGeometry(0.95, 0) : new THREE.IcosahedronGeometry(0.85, 0);
    const cm = new THREE.Mesh(geo, wireMat(i % 2 ? COL_CYAN : COL_PURPLE, 0.72));
    cm.position.set(4 + i * 6.5, 4 + (i % 2) * 7.5, -8 - i * 4.5);
    ch1.add(cm);
    return cm;
  });
  // Floating glowing halo around citadel peak
  const citadelHalo = new THREE.Mesh(new THREE.TorusGeometry(9.5, 0.14, 12, 96), glowMat(COL_CYAN, 1.8));
  citadelHalo.rotation.x = Math.PI / 2 - 0.18;
  citadelHalo.position.set(0, 22, -2);
  citadel.add(citadelHalo);
  ch1.add(citadel);

  // Floating 3D computer screens emerging from darkness
  const heroScreens = [
    ["mcp", 13.5, 4.2, -5.5, -0.45],
    ["web", 5.5, 7.6, -11.5, -0.18],
    ["erp", 17.5, -0.6, -10.5, -0.62],
    ["weld", -2.5, 8.8, -14.5, 0.25],
    ["rag", 11.2, 10.6, -15.0, -0.28],
  ].map(([kind, x, y, z, ry]) => {
    const s = makeScreenMesh(kind, 4.8, 3.0, kind === "rag" || kind === "mcp" ? COL_PURPLE : COL_CYAN);
    s.position.set(x, y, z);
    s.rotation.y = ry;
    ch1.add(s);
    return { mesh: s, baseY: y, phase: Math.random() * TAU };
  });

  // Floating programming symbol sprites
  const symbols = ["{ }", "</>", "=>", "λ", "fn()", "SQL", "API", "AI", "01", "git"];
  const symMeshes = symbols.map((txt, i) => {
    const col = i % 3 === 0 ? "#00D4FF" : i % 3 === 1 ? "#377DFF" : "#8557FF";
    const sp = makeSprite(makeBadgeTexture(txt, col, false), 2.4, 1.2, 0.88);
    const a = (i / symbols.length) * TAU;
    sp.position.set(6 + Math.cos(a) * (10 + (i % 3) * 2.8), 1.5 + (i % 4) * 2.6, -7 + Math.sin(a) * 8);
    ch1.add(sp);
    return { sp, baseY: sp.position.y, phase: i * 0.7 };
  });

  animated.push((t, reduce) => {
    if (!reduce) {
      const arr = landGeo.attributes.position.array;
      for (let i = 0; i < landN; i++) {
        const x = arr[i * 3], z = arr[i * 3 + 2];
        arr[i * 3 + 1] = -4.5 + Math.sin(x * 0.14 + t * 0.9) * 1.1 + Math.cos(z * 0.12 - t * 0.7) * 1.15;
      }
      landGeo.attributes.position.needsUpdate = true;
      citadelHalo.rotation.z = t * 0.16;
      heroCrystals.forEach((c, i) => { c.rotation.x = t * 0.35 + i; c.rotation.y = t * 0.28; });
      heroPillars.forEach((pm, i) => { pm.material.opacity = 0.16 + 0.1 * Math.sin(t * 1.1 + i * 1.4); });
      heroScreens.forEach((s) => { s.mesh.position.y = s.baseY + Math.sin(t * 0.7 + s.phase) * 0.25; });
      symMeshes.forEach((s) => { s.sp.position.y = s.baseY + Math.sin(t * 0.9 + s.phase) * 0.35; });
    }
  });
  onProgress?.(0.35);

  /* ==========================================================================
     CHAPTER 02 (z = -72): MY JOURNEY (4 Spatial Evolution Stages)
     ========================================================================== */
  const ch2 = new THREE.Group();
  root.add(ch2);

  // Stage 1: Learning & experimentation (floating code editors & symbols)
  const s1 = new THREE.Group(); s1.position.set(9, 1.5, -52);
  s1.add(makeScreenMesh("web", 4.2, 2.6, COL_CYAN));
  const s1Ring = new THREE.Mesh(new THREE.TorusKnotGeometry(1.1, 0.12, 64, 10), wireMat(COL_BLUE, 0.55));
  s1Ring.position.set(3.5, 2.2, 0.8);
  s1.add(s1Ring);
  ch2.add(s1);

  // Stage 2: Web Developer Intern (2023) — assembling UI/API/DB planes
  const s2 = new THREE.Group(); s2.position.set(-10, 2.0, -70);
  const planes = [COL_CYAN, COL_BLUE, COL_PURPLE].map((col, idx) => {
    const p = new THREE.Mesh(new THREE.BoxGeometry(3.8, 2.5, 0.12), new THREE.MeshStandardMaterial({
      color: col, emissive: col, emissiveIntensity: 0.32, transparent: true, opacity: 0.45, metalness: 0.4, roughness: 0.2,
    }));
    p.position.set(idx * 1.4 - 1.4, idx * 0.9, -idx * 1.2);
    const e = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(3.86, 2.56, 0.16)), new THREE.LineBasicMaterial({ color: col }));
    p.add(e);
    s2.add(p);
    return p;
  });
  ch2.add(s2);

  // Stage 3: Junior Software Developer (2024) — racks, Docker cubes, DB vaults
  const s3 = new THREE.Group(); s3.position.set(11, -2.0, -86);
  for (let i = 0; i < 3; i++) {
    const r = makeServerRack(i === 1 ? COL_CYAN : COL_BLUE);
    r.position.set(-3 + i * 2.5, 0, -i * 1.1);
    s3.add(r);
  }
  // Stacked Docker container cubes
  for (let i = 0; i < 6; i++) {
    const cube = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.85, 1.15), metalMat(0x102850, 0.7, 0.25));
    cube.position.set(4.5 + (i % 2) * 1.35, 0.5 + Math.floor(i / 2) * 1.0, 0.5);
    cube.add(new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(1.2, 0.9, 1.2)), new THREE.LineBasicMaterial({ color: COL_CYAN })));
    s3.add(cube);
  }
  const dbCyl = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.1, 3.0, 24), glowMat(COL_BLUE, 0.45));
  dbCyl.position.set(-5.8, 1.5, 0.6);
  s3.add(dbCyl);
  ch2.add(s3);

  // Stage 4: AI & Intelligent Systems (2024–Present) — mini neural cluster
  const s4 = new THREE.Group(); s4.position.set(-8, 2.5, -104);
  const s4Core = new THREE.Mesh(new THREE.IcosahedronGeometry(1.45, 1), glowMat(COL_PURPLE, 1.4));
  const s4Ring = new THREE.Mesh(new THREE.TorusGeometry(3.2, 0.08, 10, 64), glowMat(COL_CYAN, 1.6));
  s4.add(s4Core, s4Ring);
  const s4Screen = makeScreenMesh("mcp", 4.4, 2.7, COL_PURPLE);
  s4Screen.position.set(4.6, 0.8, -1.2); s4Screen.rotation.y = -0.3;
  s4.add(s4Screen);
  ch2.add(s4);

  registerPipe([V3(9, 1.5, -52), V3(-10, 2.0, -70), V3(11, 1.0, -86), V3(-8, 2.5, -104)], COL_CYAN, 0.08, 0.1, 3);
  animated.push((t, reduce) => {
    if (!reduce) {
      s1Ring.rotation.x = t * 0.4; s1Ring.rotation.y = t * 0.55;
      planes.forEach((p, idx) => { p.position.y = idx * 0.9 + Math.sin(t * 0.9 + idx) * 0.22; });
      s4Core.rotation.y = t * 0.35;
      s4Ring.rotation.x = t * 0.3; s4Ring.rotation.y = -t * 0.22;
    }
  });
  onProgress?.(0.5);

  /* ==========================================================================
     CHAPTER 03 (z = -152): MY TECHNICAL UNIVERSE (5 Interconnected Zones)
     ========================================================================== */
  const ZONES = [
    { name: "Frontend", color: COL_CYAN, hex: "#00D4FF", pos: V3(-20, 4, -142), techs: ["React.js", "JavaScript", "HTML/CSS", "Jinja"] },
    { name: "Backend", color: COL_BLUE, hex: "#377DFF", pos: V3(14.5, 5, -147), techs: ["Python", "PHP", "Laravel", "Frappe", "ERPNext", "Node.js"] },
    { name: "Databases", color: 0x5aa8ff, hex: "#5AA8FF", pos: V3(-17, -2, -166), techs: ["SQL", "MySQL", "MariaDB", "PostgreSQL", "Redis"] },
    { name: "Cloud & DevOps", color: COL_BLUE, hex: "#377DFF", pos: V3(17, -1, -170), techs: ["AWS", "Docker", "Lambda", "Linux", "Git"] },
    { name: "AI & Agents", color: COL_PURPLE, hex: "#8557FF", pos: V3(0, 7, -158), techs: ["OpenAI", "Gemini", "MCP", "RAG"] },
  ];
  const techHub = new THREE.Group();
  root.add(techHub);
  const zoneGroups = [];

  ZONES.forEach((z, zi) => {
    const zg = new THREE.Group();
    zg.position.copy(z.pos);
    // Zone central rotating geometric sculpture
    const coreGeo = zi === 4
      ? new THREE.DodecahedronGeometry(1.85, 0)
      : zi === 2
        ? new THREE.CylinderGeometry(1.5, 1.5, 2.8, 20)
        : zi === 3
          ? new THREE.BoxGeometry(2.2, 2.2, 2.2)
          : new THREE.OctahedronGeometry(1.75, 0);
    const core = new THREE.Mesh(coreGeo, glowMat(z.color, 1.1));
    const cage = new THREE.Mesh(new THREE.TorusGeometry(3.5, 0.09, 10, 64), glowMat(z.color, 1.35));
    const cage2 = new THREE.Mesh(new THREE.TorusGeometry(4.15, 0.055, 8, 64), glowMat(zi % 2 ? COL_PURPLE : COL_CYAN, 1.0));
    cage2.rotation.x = Math.PI / 2.2;
    zg.add(core, cage, cage2);

    // Floating tech logo/label chips orbiting this zone
    const badges = z.techs.map((label, ti) => {
      const a = (ti / z.techs.length) * TAU;
      const sp = makeSprite(makeBadgeTexture(label, z.hex, true), 3.4, 1.28, 0.95);
      sp.position.set(Math.cos(a) * 5.2, Math.sin(a * 2) * 1.4 + 0.5, Math.sin(a) * 4.2);
      zg.add(sp);
      return sp;
    });

    techHub.add(zg);
    zoneGroups.push({ zg, core, cage, cage2, badges, basePos: z.pos.clone(), color: z.color });
  });
  // Interconnect all 5 zones to AI hub + neighbors
  registerPipe([ZONES[0].pos, ZONES[4].pos, ZONES[1].pos], COL_CYAN, 0.08, 0.14, 3);
  registerPipe([ZONES[2].pos, ZONES[4].pos, ZONES[3].pos], COL_PURPLE, 0.08, 0.16, 3);
  registerPipe([ZONES[0].pos, ZONES[2].pos], COL_BLUE, 0.06, 0.18, 2);
  registerPipe([ZONES[1].pos, ZONES[3].pos], COL_BLUE, 0.06, 0.18, 2);

  let activeZone = -1;
  animated.push((t, reduce) => {
    zoneGroups.forEach((z, i) => {
      if (!reduce) {
        z.core.rotation.y = t * 0.35 + i;
        z.cage.rotation.x = t * 0.25 + i * 0.6;
        z.cage.rotation.y = -t * 0.2;
        z.cage2.rotation.x = Math.PI / 2.2 - t * 0.18 - i * 0.5;
        z.cage2.rotation.y = t * 0.24;
      }
      const targetScale = activeZone < 0 ? 1 : activeZone === i ? 1.22 : 0.86;
      z.zg.scale.lerp(V3(targetScale, targetScale, targetScale), reduce ? 1 : 0.08);
    });
  });
  onProgress?.(0.65);

  /* ==========================================================================
     CHAPTER 04 (z = -250): WHAT I'VE BUILT — Digital City + 4 Project Worlds
     ========================================================================== */
  const ch4 = new THREE.Group();
  root.add(ch4);

  // Futuristic background digital city skyline + glowing rooftop crown strips (instanced for fast performance)
  const bCount = lite ? 38 : 76;
  const bGeo = new THREE.BoxGeometry(1, 1, 1);
  bGeo.translate(0, 0.5, 0);
  const bMat = metalMat(0x0b1122, 0.88, 0.26);
  const cityIM = new THREE.InstancedMesh(bGeo, bMat, bCount);
  const crownGeo = new THREE.BoxGeometry(1.03, 0.025, 1.03);
  const crownIM = new THREE.InstancedMesh(crownGeo, glowMat(COL_CYAN, 1.85), bCount);
  const cCols = [new THREE.Color(COL_BLUE), new THREE.Color(COL_CYAN), new THREE.Color(COL_PURPLE)];
  const dummy = new THREE.Object3D();
  for (let i = 0; i < bCount; i++) {
    const side = i % 2 === 0 ? -1 : 1;
    const x = side * (36 + Math.random() * 44);
    const z = -205 - Math.random() * 115;
    const w = 4 + Math.random() * 7;
    const h = 14 + Math.pow(Math.random(), 1.6) * 48;
    dummy.position.set(x, -5, z);
    dummy.scale.set(w, h, w);
    dummy.updateMatrix();
    cityIM.setMatrixAt(i, dummy.matrix);
    // Matching glowing crown strip perched cleanly on top of each tower
    dummy.position.set(x, -5 + h, z);
    dummy.scale.set(w, 12, w);
    dummy.updateMatrix();
    crownIM.setMatrixAt(i, dummy.matrix);
    crownIM.setColorAt(i, cCols[i % cCols.length]);
  }
  if (crownIM.instanceColor) crownIM.instanceColor.needsUpdate = true;
  ch4.add(cityIM, crownIM);

  const projectGroups = [];

  // PROJECT 1: ERPNext & Enterprise Development (left)
  const p1 = new THREE.Group(); p1.position.set(-14, -2, -220);
  for (let i = 0; i < 3; i++) {
    const mod = new THREE.Mesh(new THREE.CylinderGeometry(1.4, 1.4, 5 + i * 2.2, 20), glowMat(COL_BLUE, 0.55));
    mod.position.set(-4 + i * 3.4, (5 + i * 2.2) / 2, -i * 1.4);
    p1.add(mod);
  }
  const p1Ring = new THREE.Mesh(new THREE.TorusGeometry(6.2, 0.1, 10, 64), glowMat(COL_CYAN, 1.5));
  p1Ring.rotation.x = Math.PI / 2 - 0.18; p1Ring.position.set(-0.5, 4.5, -1);
  p1.add(p1Ring);
  const p1Scr = makeScreenMesh("erp", 5.2, 3.2, COL_BLUE);
  p1Scr.position.set(0.5, 5.8, 3.2); p1Scr.rotation.y = 0.25;
  p1.add(p1Scr);
  ch4.add(p1); projectGroups.push(p1);

  // PROJECT 2: AI Assistant & MCP Integration (right)
  const p2 = new THREE.Group(); p2.position.set(14, 1, -242);
  const p2Core = new THREE.Mesh(new THREE.IcosahedronGeometry(2.1, 1), glowMat(COL_PURPLE, 1.7));
  p2.add(p2Core);
  const mcpCubes = [];
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU;
    const cube = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.95, 0.95), glowMat(i % 2 ? COL_CYAN : COL_BLUE, 1.0));
    cube.position.set(Math.cos(a) * 5.2, Math.sin(a * 2) * 1.6, Math.sin(a) * 5.2);
    p2.add(cube);
    mcpCubes.push(cube);
    const lGeo = new THREE.BufferGeometry().setFromPoints([V3(0, 0, 0), cube.position.clone()]);
    p2.add(new THREE.Line(lGeo, new THREE.LineBasicMaterial({ color: COL_CYAN, transparent: true, opacity: 0.65 })));
  }
  const p2Scr = makeScreenMesh("mcp", 5.0, 3.1, COL_PURPLE);
  p2Scr.position.set(-1.5, 4.5, 3.5); p2Scr.rotation.y = -0.3;
  p2.add(p2Scr);
  ch4.add(p2); projectGroups.push(p2);

  // PROJECT 3: Welding Data Management System — WeldDB (left, robotic arm!)
  const p3 = new THREE.Group(); p3.position.set(-14, -2.5, -264);
  const cellBase = new THREE.Mesh(new THREE.BoxGeometry(9.5, 0.4, 7.5), metalMat(0x111a2e, 0.85, 0.3));
  p3.add(cellBase);
  p3.add(new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(9.6, 0.44, 7.6)), new THREE.LineBasicMaterial({ color: COL_CYAN })));
  // Articulated welding robot arm
  const rBase = new THREE.Mesh(new THREE.CylinderGeometry(0.85, 1.0, 0.9, 20), metalMat(0x1b2b4a, 0.88, 0.25));
  rBase.position.set(-2.0, 0.6, 0);
  p3.add(rBase);
  const rYaw = new THREE.Group(); rYaw.position.set(-2.0, 1.0, 0); p3.add(rYaw);
  const rArm1 = new THREE.Mesh(new THREE.BoxGeometry(0.55, 3.4, 0.6), metalMat(0x284b80, 0.8, 0.28));
  rArm1.position.set(0.3, 1.6, 0); rArm1.rotation.z = -0.35;
  rYaw.add(rArm1);
  const rArm2 = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.42, 0.45), metalMat(0x377dff, 0.8, 0.24));
  rArm2.position.set(2.1, 2.75, 0); rArm2.rotation.z = -0.25;
  rYaw.add(rArm2);
  const weldTip = new THREE.Mesh(new THREE.SphereGeometry(0.24, 12, 12), glowMat(COL_AMBER, 3.2));
  weldTip.position.set(3.6, 2.15, 0);
  rYaw.add(weldTip);
  const weldTable = new THREE.Mesh(new THREE.BoxGeometry(3.0, 1.8, 2.4), metalMat(0x141d30, 0.7, 0.4));
  weldTable.position.set(2.2, 1.0, 0);
  p3.add(weldTable);
  const weldLight = new THREE.PointLight(COL_AMBER, 16, 14, 1.6);
  weldLight.position.set(2.0, 3.2, 0.4);
  p3.add(weldLight);
  // Flying welding sparks
  const spN = 40;
  const spPos = new Float32Array(spN * 3);
  const spSeeds = Array.from({ length: spN }, () => [Math.random() - 0.5, Math.random(), Math.random() - 0.5]);
  const spGeo = new THREE.BufferGeometry(); spGeo.setAttribute("position", new THREE.BufferAttribute(spPos, 3));
  const sparks = new THREE.Points(spGeo, new THREE.PointsMaterial({ color: COL_AMBER, size: 0.26, map: glowTex, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
  p3.add(sparks);
  const p3Scr = makeScreenMesh("weld", 5.2, 3.2, COL_CYAN);
  p3Scr.position.set(0.5, 5.2, -3.2); p3Scr.rotation.y = 0.2;
  p3.add(p3Scr);
  ch4.add(p3); projectGroups.push(p3);

  // PROJECT 4: AI RAG Application (right — docs -> prism -> vector cloud -> LLM)
  const p4 = new THREE.Group(); p4.position.set(14, 0, -286);
  const docSlabs = [0, 1, 2].map((i) => {
    const slab = new THREE.Mesh(new THREE.BoxGeometry(2.0, 2.8, 0.14), glowMat(COL_BLUE, 0.65));
    slab.position.set(-5.2 + i * 0.6, 2.0 + (i - 1) * 0.7, i * 0.5);
    p4.add(slab);
    return slab;
  });
  const prism = new THREE.Mesh(new THREE.OctahedronGeometry(1.9, 0), glowMat(COL_CYAN, 1.35));
  prism.position.set(-0.5, 2.4, 0);
  p4.add(prism);
  const vault = new THREE.Mesh(new THREE.IcosahedronGeometry(1.8, 1), wireMat(COL_PURPLE, 0.85));
  vault.position.set(4.5, 2.4, 0);
  p4.add(vault);
  const p4Scr = makeScreenMesh("rag", 5.0, 3.1, COL_PURPLE);
  p4Scr.position.set(0.5, 6.2, -2.0); p4Scr.rotation.y = -0.22;
  p4.add(p4Scr);
  ch4.add(p4); projectGroups.push(p4);

  registerPipe([V3(-14, 2, -220), V3(14, 1, -242), V3(-14, 1, -264), V3(14, 2, -286)], COL_PURPLE, 0.085, 0.11, 4);

  let activeProj = -1;
  animated.push((t, reduce) => {
    if (!reduce) {
      p1Ring.rotation.z = t * 0.25;
      p2Core.rotation.y = t * 0.4;
      mcpCubes.forEach((c, i) => { c.rotation.x = t * 0.5 + i; c.rotation.y = t * 0.4; });
      rYaw.rotation.y = Math.sin(t * 0.7) * 0.35;
      weldLight.intensity = 12 + Math.sin(t * 31) * 5;
      const arr = spGeo.attributes.position.array;
      for (let i = 0; i < spN; i++) {
        const life = (t * 1.4 + i / spN) % 1;
        const sd = spSeeds[i];
        arr[i * 3] = 1.6 + sd[0] * life * 3.0;
        arr[i * 3 + 1] = 2.0 + sd[1] * life * 2.2 - life * life * 2.6;
        arr[i * 3 + 2] = sd[2] * life * 3.0;
      }
      spGeo.attributes.position.needsUpdate = true;
      prism.rotation.y = t * 0.5;
      vault.rotation.x = t * 0.3; vault.rotation.y = -t * 0.28;
      docSlabs.forEach((d, i) => { d.position.y = 2.0 + (i - 1) * 0.7 + Math.sin(t + i) * 0.25; });
    }
    projectGroups.forEach((pg, i) => {
      const s = activeProj < 0 ? 1 : activeProj === i ? 1.14 : 0.94;
      pg.scale.lerp(V3(s, s, s), reduce ? 1 : 0.08);
    });
  });
  onProgress?.(0.8);

  /* ==========================================================================
     CHAPTER 05 (z = -340): ACHIEVEMENTS (Crystalline Monolith Ring + Beacons)
     ========================================================================== */
  const ch5 = new THREE.Group(); ch5.position.set(0, -3.5, -340);
  root.add(ch5);
  const achCrystals = [];
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * TAU;
    const col = i % 3 === 0 ? COL_CYAN : i % 3 === 1 ? COL_BLUE : COL_PURPLE;
    const h = 4.2 + (i % 3) * 1.8;
    const m = new THREE.Mesh(new THREE.OctahedronGeometry(1.15, 0), glowMat(col, 1.0));
    m.scale.set(0.85, h / 2.2, 0.85);
    m.position.set(Math.cos(a) * 16.5, h * 0.52, Math.sin(a) * 13.5);
    ch5.add(m);
    achCrystals.push(m);
    // Soft vertical light beacon rising from each achievement monolith
    const beam = new THREE.Mesh(
      new THREE.CylinderGeometry(0.18, 0.05, 18, 10, 1, true),
      new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.16, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide })
    );
    beam.position.set(m.position.x, h + 9, m.position.z);
    ch5.add(beam);
  }
  const achRing = new THREE.Mesh(new THREE.TorusGeometry(18.0, 0.14, 12, 96), glowMat(COL_BLUE, 1.35));
  achRing.rotation.x = Math.PI / 2;
  achRing.position.y = 0.2;
  ch5.add(achRing);
  // Subtle rising achievement particle embers
  const embN = lite ? 50 : 120;
  const embPos = new Float32Array(embN * 3);
  const embSeeds = Array.from({ length: embN }, () => [Math.random() * TAU, 4 + Math.random() * 14, Math.random()]);
  const embGeo = new THREE.BufferGeometry();
  embGeo.setAttribute("position", new THREE.BufferAttribute(embPos, 3));
  const embMesh = new THREE.Points(embGeo, new THREE.PointsMaterial({
    color: COL_CYAN, size: 0.34, map: glowTex, transparent: true, opacity: 0.72, blending: THREE.AdditiveBlending, depthWrite: false,
  }));
  ch5.add(embMesh);
  animated.push((t, reduce) => {
    if (!reduce) {
      achCrystals.forEach((m, i) => {
        m.rotation.y = t * 0.35 + i;
        m.position.y = (4.2 + (i % 3) * 1.8) * 0.52 + Math.sin(t * 0.9 + i) * 0.4;
      });
      achRing.rotation.z = t * 0.08;
      const ea = embGeo.attributes.position.array;
      for (let i = 0; i < embN; i++) {
        const [a, r, off] = embSeeds[i];
        const y = ((t * 0.12 + off) % 1) * 18;
        ea[i * 3] = Math.cos(a + t * 0.08) * r;
        ea[i * 3 + 1] = y;
        ea[i * 3 + 2] = Math.sin(a + t * 0.08) * (r * 0.8);
      }
      embGeo.attributes.position.needsUpdate = true;
    }
  });

  /* ==========================================================================
     CHAPTER 06 (z = -418): THE AI EVOLUTION (Massive Neural Network Cathedral)
     ========================================================================== */
  const ch6 = new THREE.Group(); ch6.position.set(0, 2.5, -418);
  root.add(ch6);

  // Central radiant AI intelligence core + triple energy tori
  const aiCore = new THREE.Mesh(new THREE.IcosahedronGeometry(3.2, 2), glowMat(COL_PURPLE, 1.55));
  const aiCage = new THREE.Mesh(new THREE.IcosahedronGeometry(4.1, 1), wireMat(COL_CYAN, 0.6));
  const torusA = new THREE.Mesh(new THREE.TorusGeometry(6.8, 0.14, 12, 96), glowMat(COL_CYAN, 1.8));
  const torusB = new THREE.Mesh(new THREE.TorusGeometry(9.2, 0.12, 12, 96), glowMat(COL_BLUE, 1.6));
  const torusC = new THREE.Mesh(new THREE.TorusGeometry(11.6, 0.1, 12, 96), glowMat(COL_PURPLE, 1.5));
  torusB.rotation.x = Math.PI / 3;
  torusC.rotation.y = Math.PI / 3;
  ch6.add(aiCore, aiCage, torusA, torusB, torusC);

  // Multi-layer neural network nodes + glowing synaptic lines
  const layers = [-14, -7, 7, 14];
  const nodeGeo = new THREE.SphereGeometry(0.42, 12, 12);
  const synPts = [];
  const layerNodes = [];
  layers.forEach((lx, li) => {
    const cnt = li === 0 || li === 3 ? 6 : 8;
    const nodes = [];
    for (let k = 0; k < cnt; k++) {
      const a = (k / cnt) * TAU;
      const r = li === 0 || li === 3 ? 7.5 : 10.5;
      const p = V3(lx, Math.sin(a) * r, Math.cos(a) * (r * 0.65));
      const nm = new THREE.Mesh(nodeGeo, glowMat(k % 2 ? COL_CYAN : COL_PURPLE, 1.6));
      nm.position.copy(p);
      ch6.add(nm);
      nodes.push(p);
      // Connect straight to central core
      synPts.push(p, V3(0, 0, 0));
    }
    layerNodes.push(nodes);
  });
  for (let l = 0; l < layerNodes.length - 1; l++) {
    layerNodes[l].forEach((a, i) => {
      const b = layerNodes[l + 1][i % layerNodes[l + 1].length];
      synPts.push(a, b);
    });
  }
  const synGeo = new THREE.BufferGeometry().setFromPoints(synPts);
  ch6.add(new THREE.LineSegments(synGeo, new THREE.LineBasicMaterial({ color: COL_CYAN, transparent: true, opacity: 0.34 })));

  // 6 Orbiting AI Agent nodes around the outer ring
  const agents = [];
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * TAU;
    const ag = new THREE.Mesh(new THREE.OctahedronGeometry(0.95, 0), glowMat(i % 2 ? COL_CYAN : COL_BLUE, 1.7));
    ag.position.set(Math.cos(a) * 15.5, Math.sin(a) * 5, Math.sin(a) * 12);
    ch6.add(ag);
    agents.push({ mesh: ag, angle: a });
  }

  // Live firing synaptic pulses racing from outer neurons straight into the central AI core
  const pulseN = lite ? 16 : 32;
  const synPulse = [];
  const synDotGeo = new THREE.SphereGeometry(0.18, 8, 8);
  const allNodes = layerNodes.flat();
  for (let i = 0; i < pulseN; i++) {
    const from = allNodes[i % allNodes.length];
    const pm = new THREE.Mesh(synDotGeo, i % 2 ? packetMats[0] : packetMats[2]);
    ch6.add(pm);
    synPulse.push({ mesh: pm, from, speed: 0.45 + (i % 5) * 0.12, offset: i / pulseN });
  }

  animated.push((t, reduce) => {
    if (!reduce) {
      aiCore.rotation.y = t * 0.22; aiCore.rotation.x = t * 0.14;
      aiCage.rotation.y = -t * 0.18;
      torusA.rotation.x = t * 0.32; torusA.rotation.y = t * 0.18;
      torusB.rotation.y = -t * 0.28; torusB.rotation.z = t * 0.12;
      torusC.rotation.z = t * 0.22; torusC.rotation.x = -t * 0.14;
      agents.forEach((ag, i) => {
        const a = ag.angle + t * 0.18;
        ag.mesh.position.set(Math.cos(a) * 15.5, Math.sin(a * 2 + i) * 4.5, Math.sin(a) * 11.5);
        ag.mesh.rotation.y = t * 0.6;
      });
      synPulse.forEach((sp) => {
        const u = (t * sp.speed + sp.offset) % 1;
        sp.mesh.position.lerpVectors(sp.from, V3(0, 0, 0), u);
      });
    }
  });
  onProgress?.(1.0);

  return {
    root,
    setActiveZone: (i) => { activeZone = i; },
    setActiveProject: (i) => { activeProj = i; },
    update(t, reduce) {
      animated.forEach((fn) => fn(t, reduce));
      if (!reduce) {
        packets.forEach((pk) => {
          const u = (pk.offset + t * pk.speed) % 1;
          pk.curve.getPointAt(u, pk.mesh.position);
        });
      }
    },
    dispose() {
      root.traverse((o) => {
        if (o.geometry) o.geometry.dispose();
        if (o.material) {
          if (Array.isArray(o.material)) o.material.forEach((m) => m.dispose());
          else o.material.dispose();
        }
      });
    },
  };
}
