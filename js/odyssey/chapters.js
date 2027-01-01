/* ==========================================================================
   Ayush Kumar — Integrated Sakura & Glass 3D World.
   Every chapter's 3D architecture sits cleanly inside the OPEN RIGHT viewport
   directly beside the left editorial rail, and responds live to hover,
   click, and scroll across Journey, Skills, Projects, Achievements & AI.
   ========================================================================== */
import * as THREE from "three";
import {
  makeScreenTexture,
  makeBadgeTexture,
  makeSkyDomeTexture,
  makeGlassCurtainTexture,
  makeMirrorCubeTexture,
  makePlazaTileTexture,
  makePlazaBumpTexture,
  makePlazaRoughnessTexture,
  makeBlossomTexture,
  makePetalTexture,
} from "./textures.js";

const TAU = Math.PI * 2;
const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);

const COL_TEAL = 0x1680b0;
const COL_SKY = 0x56bae4;
const COL_ROSE = 0xe87ea1;
const COL_AMBER = 0xffb25e;

function makeSprite(tex, scaleX, scaleY = scaleX, opacity = 0.96) {
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, opacity, depthWrite: false }));
  sp.scale.set(scaleX, scaleY, 1);
  return sp;
}
function makePipe(pts, col = COL_SKY, radius = 0.08, segs = 64) {
  const curve = new THREE.CatmullRomCurve3(pts, false, "centripetal");
  const mesh = new THREE.Mesh(
    new THREE.TubeGeometry(curve, segs, radius, 8, false),
    new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.56 })
  );
  return { mesh, curve };
}

export function buildOdyssey({ lite = false, maxAnisotropy = 1, onProgress } = {}) {
  const root = new THREE.Group();
  const animated = [];
  const packets = [];
  const packetGeo = new THREE.SphereGeometry(0.18, 10, 10);
  const packetMats = [
    new THREE.MeshBasicMaterial({ color: 0xffffff }),
    new THREE.MeshBasicMaterial({ color: COL_SKY }),
    new THREE.MeshBasicMaterial({ color: COL_ROSE }),
  ];

  const registerPipe = (pts, col = COL_SKY, radius = 0.075, speed = 0.12, count = 2) => {
    const { mesh, curve } = makePipe(pts, col, radius);
    root.add(mesh);
    const pMat = col === COL_ROSE ? packetMats[2] : col === COL_SKY ? packetMats[1] : packetMats[0];
    for (let i = 0; i < count; i++) {
      const m = new THREE.Mesh(packetGeo, pMat);
      root.add(m);
      packets.push({ mesh: m, curve, offset: i / count, speed });
    }
    return curve;
  };

  /* ---------- Shared Realistic Materials ---------- */
  const skyTex = makeSkyDomeTexture();
  const glassTex = makeGlassCurtainTexture();
  const mirrorTexA = makeMirrorCubeTexture(0);
  const mirrorTexB = makeMirrorCubeTexture(1);
  const mirrorTexC = makeMirrorCubeTexture(2);
  const plazaTex = makePlazaTileTexture();
  const plazaBump = makePlazaBumpTexture();
  const plazaRough = makePlazaRoughnessTexture();
  const aniso = Math.min(maxAnisotropy || 1, lite ? 2 : 8);
  [glassTex, plazaTex, plazaBump, plazaRough].forEach((tex) => { tex.anisotropy = aniso; });
  const blossomShadow = makeBlossomTexture("shadow");
  const blossomMid = makeBlossomTexture("mid");
  const blossomHi = makeBlossomTexture("highlight");
  const petalTex = makePetalTexture();

  const glassWallMat = new THREE.MeshPhysicalMaterial({
    map: glassTex, color: 0x5abae0, metalness: 0.72, roughness: 0.08,
    clearcoat: 1.0, clearcoatRoughness: 0.04, envMapIntensity: 1.5, side: THREE.DoubleSide,
  });
  const glassPavilionMat = new THREE.MeshPhysicalMaterial({
    map: glassTex, color: 0x8cd2ee, metalness: 0.62, roughness: 0.08,
    transparent: true, opacity: 0.84, clearcoat: 1.0, clearcoatRoughness: 0.05, envMapIntensity: 1.55,
  });
  const makeMirrorMat = (tex) => new THREE.MeshPhysicalMaterial({
    map: tex, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: 0.34,
    metalness: 0.84, roughness: 0.05, clearcoat: 1.0, clearcoatRoughness: 0.03, envMapIntensity: 1.7,
  });
  const mirrorA = makeMirrorMat(mirrorTexA);
  const mirrorB = makeMirrorMat(mirrorTexB);
  const mirrorC = makeMirrorMat(mirrorTexC);

  const plinthMat = new THREE.MeshStandardMaterial({ color: 0x627080, metalness: 0.14, roughness: 0.68 });
  const steelMat = new THREE.MeshStandardMaterial({ color: 0x1a3046, metalness: 0.82, roughness: 0.28 });
  const brushedMat = new THREE.MeshStandardMaterial({ color: 0xcbd9e6, metalness: 0.78, roughness: 0.22 });
  const roseGlassMat = new THREE.MeshPhysicalMaterial({
    color: 0xf6b8cd, emissive: 0xe87ea1, emissiveIntensity: 0.28,
    metalness: 0.35, roughness: 0.12, transparent: true, opacity: 0.86, clearcoat: 1.0,
  });
  const skyGlassMat = new THREE.MeshPhysicalMaterial({
    color: 0xa6def6, emissive: 0x3ea8d8, emissiveIntensity: 0.26,
    metalness: 0.42, roughness: 0.1, transparent: true, opacity: 0.84, clearcoat: 1.0,
  });
  const activeRingMat = new THREE.MeshBasicMaterial({ color: COL_ROSE, transparent: true, opacity: 0.92 });
  const softRingMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.48 });
  const mullionEdgeMat = new THREE.LineBasicMaterial({ color: 0x0b1f33, transparent: true, opacity: 0.72 });
  const whiteEdgeMat = new THREE.LineBasicMaterial({ color: 0xe6f6ff, transparent: true, opacity: 0.78 });
  const barkMat = new THREE.MeshStandardMaterial({ color: 0x3e2d34, roughness: 0.9, metalness: 0.04 });

  /* ---------- GLOBAL: 360° Sunlit Sky Dome ---------- */
  const skyDome = new THREE.Mesh(
    new THREE.SphereGeometry(540, 48, 32),
    new THREE.MeshBasicMaterial({ map: skyTex, side: THREE.BackSide, fog: false, depthWrite: false })
  );
  skyDome.rotation.y = -Math.PI * 0.56;
  skyDome.position.set(0, 0, -180);
  root.add(skyDome);

  /* ---------- GLOBAL: Continuous Architectural Plaza Runway ---------- */
  const plaza = new THREE.Mesh(
    new THREE.PlaneGeometry(66, 560),
    new THREE.MeshPhysicalMaterial({
      map: plazaTex, bumpMap: plazaBump, bumpScale: 0.08,
      roughnessMap: plazaRough, roughness: 1.0,
      color: 0xd0deea, metalness: 0.18,
      clearcoat: 0.42, clearcoatRoughness: 0.34, envMapIntensity: 0.72,
    })
  );
  plaza.rotation.x = -Math.PI / 2;
  plaza.position.set(6, -4.5, -220);
  root.add(plaza);

  [-4.4, 4.4].forEach((gx) => {
    const line = new THREE.Mesh(
      new THREE.PlaneGeometry(0.11, 520),
      new THREE.MeshBasicMaterial({ color: 0xeef8ff, transparent: true, opacity: 0.46 })
    );
    line.rotation.x = -Math.PI / 2;
    line.position.set(gx + 6, -4.48, -220);
    root.add(line);
  });

  // Twin sky-blue & sakura-rose data threads linking right-stage chapters cleanly
  registerPipe([V3(-12, -3.2, 18), V3(6, -2.5, -50), V3(11, -2.8, -120), V3(11, -2.2, -200), V3(12, -2.2, -300), V3(11, -1.5, -420)], COL_SKY, 0.085, 0.04, lite ? 3 : 6);
  registerPipe([V3(12, -3.2, 18), V3(14, -2.5, -50), V3(14, -2.8, -120), V3(14, -2.2, -200), V3(15, -2.2, -300), V3(12, -1.5, -420)], COL_ROSE, 0.08, 0.048, lite ? 3 : 6);

  /* ---------- Helper Builders ---------- */
  function makeGlassWing(w, h, d, x, y, z, mat = glassWallMat) {
    const wg = new THREE.Group();
    const box = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    box.position.set(x, y, z);
    wg.add(box);
    const frame = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(w + 0.05, h + 0.05, d + 0.05)), mullionEdgeMat);
    frame.position.copy(box.position);
    wg.add(frame);
    return wg;
  }

  function makeScreenMesh(kind, w = 4.2, h = 2.6, frameCol = COL_TEAL) {
    const g = new THREE.Group();
    const face = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: makeScreenTexture(kind) }));
    const back = new THREE.Mesh(new THREE.BoxGeometry(w + 0.16, h + 0.16, 0.09), brushedMat);
    back.position.z = -0.06;
    const edge = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(w + 0.18, h + 0.18, 0.11)), new THREE.LineBasicMaterial({ color: frameCol, transparent: true, opacity: 0.72 }));
    edge.position.z = -0.05;
    g.add(back, face, edge);
    return g;
  }

  const sakuraTrees = [];
  function makeSakuraTree(x, z, scale = 1, seed = 1) {
    const tg = new THREE.Group();
    tg.position.set(x, -4.5, z);
    tg.scale.setScalar(scale);

    const planter = new THREE.Mesh(new THREE.CylinderGeometry(1.12, 1.24, 0.24, 18), plinthMat);
    planter.position.y = 0.12;
    const flare = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.58, 0.95, 10), barkMat);
    flare.position.y = 0.48;
    tg.add(planter, flare);

    const dir = x < 0 ? 1 : -1;
    const trunkCurve = new THREE.CatmullRomCurve3([
      V3(0, 0, 0), V3(dir * 0.28, 2.3, 0.08 * seed),
      V3(dir * 0.04, 4.5, -0.18), V3(dir * 0.36, 6.2, 0.12),
    ]);
    tg.add(new THREE.Mesh(new THREE.TubeGeometry(trunkCurve, 14, 0.34, 8, false), barkMat));

    const tips = [
      V3(dir * 2.6, 7.9, 1.0), V3(-dir * 2.0, 8.3, -0.8),
      V3(dir * 1.4, 9.8, -1.2), V3(-dir * 0.9, 9.4, 1.5),
      V3(dir * 3.3, 6.5, -0.4), V3(-dir * 2.7, 6.9, 0.8), V3(dir * 0.3, 10.9, 0.2),
    ];
    tips.forEach((tip, bi) => {
      const start = trunkCurve.getPoint(0.55 + (bi % 3) * 0.18);
      const mid = start.clone().lerp(tip, 0.5).add(V3(0, 0.65, 0));
      tg.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([start, mid, tip]), 10, 0.13, 6, false), barkMat));
    });

    const canopy = new THREE.Group();
    const clusterN = lite ? 20 : 62;
    for (let i = 0; i < clusterN; i++) {
      const tip = tips[i % tips.length];
      const a = i * 2.39996 + seed;
      const rad = ((i % 7) / 7) * 2.15;
      const yOff = Math.sin(i * 1.7) * 1.05;
      const tex = yOff < -0.25 ? blossomShadow : yOff > 0.35 ? blossomHi : blossomMid;
      const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, opacity: 0.92, depthWrite: false }));
      const sz = 1.9 + (i % 5) * 0.45;
      sp.scale.set(sz, sz * 0.9, 1);
      sp.position.set(tip.x + Math.cos(a) * rad, tip.y + yOff, tip.z + Math.sin(a) * rad * 0.82);
      canopy.add(sp);
    }
    tg.add(canopy);
    sakuraTrees.push({ canopy, phase: seed * 1.3 });
    return tg;
  }

  /* ---------- GLOBAL: Continuous Drifting Sakura Petals ---------- */
  const petalN = lite ? 160 : 400;
  const pPos = new Float32Array(petalN * 3);
  const pSeeds = Array.from({ length: petalN }, (_, i) => {
    const x0 = (Math.random() - 0.35) * 52;
    const y0 = -3 + Math.random() * 26;
    const z0 = 28 - Math.random() * 440;
    pPos[i * 3] = x0; pPos[i * 3 + 1] = y0; pPos[i * 3 + 2] = z0;
    return [x0, y0, z0, 0.5 + Math.random() * 0.7, Math.random() * TAU];
  });
  const petalGeo = new THREE.BufferGeometry();
  petalGeo.setAttribute("position", new THREE.BufferAttribute(pPos, 3));
  root.add(new THREE.Points(petalGeo, new THREE.PointsMaterial({
    map: petalTex, color: 0xffdde8, size: lite ? 0.58 : 0.46, transparent: true, opacity: 0.92, depthWrite: false,
  })));
  onProgress?.(0.18);

  /* ==========================================================================
     CHAPTER 01 (z = 0): GLASS ATRIUM & SAKURA CORRIDOR
     ========================================================================== */
  const ch1 = new THREE.Group();
  root.add(ch1);
  ch1.add(
    makeGlassWing(14, 34, 66, -19.5, 12.5, -6),
    makeGlassWing(9, 13, 28, -15.2, 20.5, -18),
    makeGlassWing(14, 34, 66, 19.5, 12.5, -4),
    makeGlassWing(8.5, 16, 34, 14.8, 17.5, -14),
    makeGlassWing(8.5, 5.2, 6.5, -5.0, 18.8, -14, mirrorA),
    makeGlassWing(9.5, 4.6, 7.2, 5.8, 19.2, -12, mirrorB),
    makeSakuraTree(-8.4, -8.5, 1.15, 1),
    makeSakuraTree(8.8, -11.5, 1.18, 2),
    makeSakuraTree(-10.0, -26.5, 0.98, 3),
    makeSakuraTree(9.6, -30.5, 1.02, 4)
  );
  [[-19.5, -6], [19.5, -4]].forEach(([px, pz]) => {
    const pl = new THREE.Mesh(new THREE.BoxGeometry(14.4, 2.0, 66.4), plinthMat);
    pl.position.set(px, -3.5, pz);
    ch1.add(pl);
  });

  const mirrorCubes = [
    [-2.4, 12.2, -16.5, 3.2, 3.8, 3.2], [1.6, 8.6, -24.0, 2.3, 2.5, 2.3],
    [-0.5, 4.4, -18.5, 2.8, 3.4, 2.8], [2.6, 1.8, -28.0, 1.9, 2.0, 1.9],
    [-2.2, 0.2, -25.0, 1.4, 1.5, 1.4], [0.8, 13.8, -32.0, 2.4, 2.4, 2.4],
    [4.4, 6.2, -36.0, 1.5, 1.7, 1.5],
  ].map(([x, y, z, w, h, d], i) => {
    const cg = new THREE.Group();
    cg.add(
      new THREE.Mesh(new THREE.BoxGeometry(w, h, d), i % 3 === 0 ? mirrorA : i % 3 === 1 ? mirrorB : mirrorC),
      new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(w + 0.04, h + 0.04, d + 0.04)), mullionEdgeMat)
    );
    cg.position.set(x, y, z);
    cg.rotation.set(0.08 * (i % 3), 0.35 + i * 0.45, 0.05 * (i % 2 === 0 ? 1 : -1));
    ch1.add(cg);
    return { mesh: cg, baseY: y, phase: i * 0.9, speed: 0.45 + (i % 4) * 0.12 };
  });

  const streakMat = new THREE.MeshBasicMaterial({ color: 0xf4fbff, transparent: true, opacity: 0.85, depthWrite: false });
  const streaks = Array.from({ length: 12 }, (_, i) => {
    const sm = new THREE.Mesh(new THREE.PlaneGeometry(0.11, 1.5 + (i % 3) * 0.9), streakMat);
    sm.position.set(-4.5 + ((i * 1.93) % 9.5), 2 + (i * 2.1) % 16, -15 - (i % 5) * 4.5);
    ch1.add(sm);
    return { mesh: sm, speed: 1.4 + (i % 4) * 0.45, offset: i * 1.7 };
  });

  const birdMat = new THREE.MeshBasicMaterial({ color: 0x16344f, side: THREE.DoubleSide });
  const birdWingGeo = new THREE.BufferGeometry();
  birdWingGeo.setAttribute("position", new THREE.BufferAttribute(new Float32Array([
    0, 0, 0, -0.58, 0.24, -0.1, -0.25, 0.0, 0.12,
    0, 0, 0,  0.58, 0.24, -0.1,  0.25, 0.0, 0.12,
  ]), 3));
  const birds = Array.from({ length: 7 }, (_, i) => {
    const b = new THREE.Mesh(birdWingGeo, birdMat);
    b.scale.setScalar(0.9 + (i % 3) * 0.25);
    const bx = 4.2 + i * 1.15, by = 11.4 + Math.sin(i * 1.1) * 1.6, bz = -44 - (i % 3) * 2.6;
    b.position.set(bx, by, bz);
    ch1.add(b);
    return { mesh: b, bx, by, bz, phase: i * 0.9 };
  });

  // Identity prism on the RIGHT terrace for #about section
  const aboutPrism = new THREE.Group();
  aboutPrism.position.set(9.5, 2.2, -32);
  const apCube = new THREE.Mesh(new THREE.OctahedronGeometry(2.6, 0), mirrorA);
  const apRing = new THREE.Mesh(new THREE.TorusGeometry(4.2, 0.09, 12, 64), brushedMat);
  const apScr = makeScreenMesh("web", 4.2, 2.6, COL_TEAL);
  apScr.position.set(0, -1.8, 3.6); apScr.rotation.y = -0.25;
  aboutPrism.add(apCube, apRing, apScr);
  root.add(aboutPrism);
  onProgress?.(0.32);

  /* ==========================================================================
     CHAPTER 02 (z = -78): INTERACTIVE 4-STAGE JOURNEY PAVILIONS (Right Viewport)
     ========================================================================== */
  const ch2 = new THREE.Group();
  root.add(ch2);
  ch2.add(
    makeGlassWing(42, 3.6, 5.5, 10, 14.5, -80, glassPavilionMat),
    makeSakuraTree(23, -64, 0.98, 5),
    makeSakuraTree(23, -96, 1.02, 6)
  );

  // Four stepped glass stages arranged cleanly in the RIGHT viewport (x=+7..+17)
  const stageConfigs = [
    { pos: V3(7.0, 0.4, -68), kind: "web", mat: skyGlassMat },
    { pos: V3(12.0, 2.0, -76), kind: "erp", mat: glassPavilionMat },
    { pos: V3(16.5, 0.6, -84), kind: "weld", mat: mirrorA },
    { pos: V3(11.5, 4.2, -92), kind: "mcp", mat: roseGlassMat },
  ];
  const journeyStages = stageConfigs.map((cfg, i) => {
    const g = new THREE.Group();
    g.position.copy(cfg.pos);
    const pad = new THREE.Mesh(new THREE.CylinderGeometry(2.3, 2.6, 0.35, 24), brushedMat);
    pad.position.y = -2.2;
    const beacon = new THREE.Mesh(new THREE.TorusGeometry(2.7, 0.08, 10, 48), i === 0 ? activeRingMat : softRingMat);
    beacon.rotation.x = Math.PI / 2;
    beacon.position.y = -1.95;
    const core = new THREE.Mesh(
      i === 3 ? new THREE.IcosahedronGeometry(1.5, 1) : i === 2 ? new THREE.BoxGeometry(2.2, 2.2, 2.2) : new THREE.OctahedronGeometry(1.45, 0),
      cfg.mat
    );
    const scr = makeScreenMesh(cfg.kind, 3.8, 2.35, i === 3 ? COL_ROSE : COL_TEAL);
    scr.position.set(0, 2.8, 0.6); scr.rotation.y = -0.25;
    g.add(pad, beacon, core, scr);
    ch2.add(g);
    return { g, core, beacon };
  });
  registerPipe(stageConfigs.map((s) => s.pos), COL_SKY, 0.075, 0.14, 3);
  onProgress?.(0.46);

  /* ==========================================================================
     CHAPTER 03 (z = -158): 5-ZONE TECHNICAL UNIVERSE (Framed Right of Panel!)
     ========================================================================== */
  const ZONES = [
    { name: "Frontend", mat: skyGlassMat, hex: "#0c7fb0", pos: V3(6.5, 5.2, -148), techs: ["React.js", "JavaScript", "HTML/CSS", "Jinja"] },
    { name: "Backend", mat: mirrorA, hex: "#166899", pos: V3(18.5, 5.8, -152), techs: ["Python", "PHP", "Laravel", "Frappe", "ERPNext"] },
    { name: "Databases", mat: mirrorB, hex: "#2876a8", pos: V3(7.5, -1.0, -162), techs: ["SQL", "MySQL", "MariaDB", "PostgreSQL"] },
    { name: "Cloud & DevOps", mat: glassPavilionMat, hex: "#0c7fb0", pos: V3(19.0, -0.6, -166), techs: ["AWS", "Docker", "Lambda", "Linux"] },
    { name: "AI & Agents", mat: roseGlassMat, hex: "#c44e78", pos: V3(12.8, 2.8, -156), techs: ["OpenAI", "Gemini", "MCP", "RAG"] },
  ];
  const zoneGroups = [];
  ZONES.forEach((z, zi) => {
    const zg = new THREE.Group();
    zg.position.copy(z.pos);
    const coreGeo = zi === 4 ? new THREE.DodecahedronGeometry(1.75, 0) : zi === 2 ? new THREE.CylinderGeometry(1.3, 1.3, 2.5, 22) : zi === 3 ? new THREE.BoxGeometry(1.9, 1.9, 1.9) : new THREE.OctahedronGeometry(1.6, 0);
    const core = new THREE.Mesh(coreGeo, z.mat);
    const cage = new THREE.Mesh(new THREE.TorusGeometry(2.9, 0.08, 12, 56), brushedMat);
    const cage2 = new THREE.Mesh(new THREE.TorusGeometry(3.45, 0.055, 10, 56), zi === 4 ? roseGlassMat : skyGlassMat);
    cage2.rotation.x = Math.PI / 2.2;
    zg.add(core, cage, cage2);

    z.techs.forEach((label, ti) => {
      const a = (ti / z.techs.length) * TAU;
      const sp = makeSprite(makeBadgeTexture(label, z.hex, true), 3.0, 1.12, 0.96);
      sp.position.set(Math.cos(a) * 4.0, Math.sin(a * 2) * 1.1 + 0.4, Math.sin(a) * 2.8);
      zg.add(sp);
    });
    root.add(zg);
    zoneGroups.push({ zg, core, cage, cage2 });
  });
  registerPipe([ZONES[0].pos, ZONES[4].pos, ZONES[1].pos], COL_SKY, 0.075, 0.14, 3);
  registerPipe([ZONES[2].pos, ZONES[4].pos, ZONES[3].pos], COL_ROSE, 0.075, 0.16, 3);
  root.add(makeSakuraTree(26, -158, 1.05, 12));
  onProgress?.(0.62);

  /* ==========================================================================
     CHAPTER 04 (z = -244): ACTIVE PROJECT PAVILION STAGE (Right Viewport!)
     Hovering/clicking ANY project smoothly reveals its full architectural model.
     ========================================================================== */
  const ch4 = new THREE.Group();
  root.add(ch4);

  // Surrounding distant sunlit glass skyline
  const bCount = lite ? 14 : 46;
  const bGeo = new THREE.BoxGeometry(1, 1, 1);
  bGeo.translate(0, 0.5, 0);
  const cityIM = new THREE.InstancedMesh(bGeo, glassWallMat, bCount);
  const dummy = new THREE.Object3D();
  for (let i = 0; i < bCount; i++) {
    const x = 32 + Math.random() * 44;
    const z = -195 - Math.random() * 130;
    const w = 5 + Math.random() * 8;
    const h = 16 + Math.pow(Math.random(), 1.5) * 48;
    dummy.position.set(x, -4.5, z);
    dummy.scale.set(w, h, w);
    dummy.updateMatrix();
    cityIM.setMatrixAt(i, dummy.matrix);
  }
  cityIM.instanceMatrix.needsUpdate = true;
  ch4.add(cityIM);
  ch4.add(makeSakuraTree(26, -242, 1.12, 22), makeSakuraTree(0, -256, 0.92, 23));

  // Dedicated RIGHT-side showcase pedestal where all 4 project pavilions swap cleanly
  const stageBase = new THREE.Mesh(new THREE.CylinderGeometry(8.2, 8.8, 0.65, 40), plinthMat);
  stageBase.position.set(12.2, -4.18, -242);
  const stageRim = new THREE.Mesh(new THREE.TorusGeometry(8.4, 0.09, 10, 64), activeRingMat);
  stageRim.rotation.x = Math.PI / 2;
  stageRim.position.set(12.2, -3.82, -242);
  ch4.add(stageBase, stageRim);

  const projectGroups = [];
  const makeStageGroup = () => {
    const pg = new THREE.Group();
    pg.position.set(12.2, -3.85, -242);
    ch4.add(pg);
    projectGroups.push(pg);
    return pg;
  };

  // 0: ERPNext — cantilevered glass HQ cube pavilion
  const p0 = makeStageGroup();
  p0.add(makeGlassWing(9.6, 6.8, 6.6, 0, 3.4, 0, glassPavilionMat));
  p0.add(makeGlassWing(6.2, 3.8, 5.2, -2.2, 8.7, 0.6, mirrorA));
  const p0Scr = makeScreenMesh("erp", 5.0, 3.1, COL_TEAL);
  p0Scr.position.set(0, 4.2, 3.7);
  p0.add(p0Scr);

  // 1: AI Assistant & MCP — twin towers linked by a skybridge atrium + rose core
  const p1 = makeStageGroup();
  p1.add(
    makeGlassWing(4.0, 12.2, 4.0, -3.9, 6.1, 0, glassWallMat),
    makeGlassWing(4.0, 12.2, 4.0, 3.9, 6.1, 0, glassWallMat),
    makeGlassWing(9.2, 2.8, 3.4, 0, 8.8, 0, glassPavilionMat)
  );
  const p1Core = new THREE.Mesh(new THREE.OctahedronGeometry(1.65, 0), roseGlassMat);
  p1Core.position.set(0, 4.2, 2.0);
  const p1Scr = makeScreenMesh("mcp", 4.6, 2.8, COL_ROSE);
  p1Scr.position.set(0, 11.4, 1.4);
  p1.add(p1Core, p1Scr);

  // 2: WeldDB — glass robotics pavilion + articulated KUKA arm
  const p2 = makeStageGroup();
  p2.add(makeGlassWing(10.0, 6.6, 7.2, 0, 3.3, 0, glassPavilionMat));
  const rYaw = new THREE.Group(); rYaw.position.set(-1.5, 0.6, 0.4); p2.add(rYaw);
  const arm1 = new THREE.Mesh(new THREE.BoxGeometry(0.55, 3.3, 0.55), steelMat);
  arm1.position.set(0.3, 1.55, 0); arm1.rotation.z = -0.35;
  const arm2 = new THREE.Mesh(new THREE.BoxGeometry(3.0, 0.42, 0.42), brushedMat);
  arm2.position.set(2.0, 2.7, 0); arm2.rotation.z = -0.22;
  const weldTip = new THREE.Mesh(new THREE.SphereGeometry(0.26, 12, 12), new THREE.MeshBasicMaterial({ color: COL_AMBER }));
  weldTip.position.set(3.4, 2.1, 0);
  rYaw.add(arm1, arm2, weldTip);
  const p2Scr = makeScreenMesh("weld", 4.8, 2.95, COL_TEAL);
  p2Scr.position.set(0, 8.5, 0.8);
  p2.add(p2Scr);

  // 3: AI RAG — iconic mirrored glass knowledge cube + orbiting document slabs
  const p3 = makeStageGroup();
  const ragCube = makeGlassWing(6.0, 6.0, 6.0, 0, 4.6, 0, mirrorC);
  p3.add(ragCube);
  [0, 1, 2].forEach((i) => {
    const slab = new THREE.Mesh(new THREE.BoxGeometry(1.7, 2.3, 0.12), i === 1 ? roseGlassMat : skyGlassMat);
    slab.position.set(-4.8 + i * 0.7, 3.8 + (i - 1) * 0.8, 1.6);
    p3.add(slab);
  });
  const p3Scr = makeScreenMesh("rag", 4.8, 2.95, COL_ROSE);
  p3Scr.position.set(0, 9.6, 0.4);
  p3.add(p3Scr);
  onProgress?.(0.76);

  /* ==========================================================================
     CHAPTER 05 (z = -340): 8 PROPORTIONAL ACHIEVEMENT MONOLITHS (Right Arc!)
     Matches 1-to-1 with: 120+, 8+, 3, 99.2%, 40%, 60%, 100%, 3 hrs
     ========================================================================== */
  const ch5 = new THREE.Group(); ch5.position.set(11.5, -4.5, -340);
  root.add(ch5);
  const achHeights = [10.5, 6.8, 4.2, 9.6, 5.8, 7.6, 10.0, 5.0];
  const achMonoliths = achHeights.map((h, i) => {
    const x = -7.0 + i * 2.3;
    const z = Math.sin((i / 7) * Math.PI) * -4.2;
    const colMat = i % 3 === 0 ? mirrorA : i % 3 === 1 ? glassPavilionMat : roseGlassMat;
    const g = new THREE.Group();
    g.position.set(x, 0, z);
    const bar = new THREE.Mesh(new THREE.BoxGeometry(1.45, h, 1.45), colMat);
    bar.position.y = h * 0.5;
    const edge = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(1.5, h + 0.06, 1.5)), whiteEdgeMat);
    edge.position.y = h * 0.5;
    const cap = new THREE.Mesh(new THREE.BoxGeometry(1.55, 0.22, 1.55), brushedMat);
    cap.position.y = h + 0.12;
    g.add(bar, edge, cap);
    ch5.add(g);
    return { g, baseH: h, cap, bar, edge };
  });
  ch5.add(makeSakuraTree(14, -10, 1.05, 32));

  /* ==========================================================================
     CHAPTER 06 (z = -418): INTERACTIVE 5-LAYER AI GEOSPHERE (Right Viewport!)
     Matches 1-to-1 with: User Intent -> Agent & LLM -> MCP Router -> RAG -> Action
     ========================================================================== */
  const ch6 = new THREE.Group(); ch6.position.set(11.5, 2.8, -418);
  root.add(ch6);

  const aiCore = new THREE.Mesh(new THREE.IcosahedronGeometry(2.6, 2), roseGlassMat); // 1: Agent & LLM
  const aiCage = new THREE.Mesh(new THREE.IcosahedronGeometry(3.4, 1), new THREE.MeshBasicMaterial({ color: 0xffffff, wireframe: true, transparent: true, opacity: 0.58 }));
  const layer0 = new THREE.Mesh(new THREE.TorusGeometry(9.6, 0.11, 12, 72), skyGlassMat);   // 0: User Intent
  const layer1 = new THREE.Mesh(new THREE.TorusGeometry(4.6, 0.14, 12, 72), roseGlassMat);  // 1: Agent & LLM
  const layer2 = new THREE.Mesh(new THREE.TorusGeometry(6.2, 0.12, 12, 72), brushedMat);    // 2: MCP Tool Router
  const layer3 = new THREE.Mesh(new THREE.TorusGeometry(7.9, 0.11, 12, 72), skyGlassMat);   // 3: RAG Knowledge
  const layer4 = new THREE.Mesh(new THREE.TorusGeometry(11.2, 0.1, 12, 72), roseGlassMat);  // 4: ERP/IoT Action
  layer1.rotation.x = Math.PI / 2.6;
  layer2.rotation.y = Math.PI / 3;
  layer3.rotation.x = -Math.PI / 3.2;
  layer4.rotation.y = -Math.PI / 2.4;
  ch6.add(aiCore, aiCage, layer0, layer1, layer2, layer3, layer4);
  const aiLayers = [layer0, layer1, layer2, layer3, layer4];

  const nodes = [];
  for (let i = 0; i < 15; i++) {
    const a = (i / 15) * TAU;
    const p = V3(Math.cos(a) * 11.2, Math.sin(a * 2) * 4.2, Math.sin(a) * 9.0);
    const nm = new THREE.Mesh(new THREE.SphereGeometry(0.42, 12, 12), i % 2 ? skyGlassMat : roseGlassMat);
    nm.position.copy(p);
    ch6.add(nm);
    nodes.push(p);
  }
  const synPts = [];
  nodes.forEach((p, i) => { synPts.push(p, V3(0, 0, 0), p, nodes[(i + 1) % nodes.length]); });
  ch6.add(new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(synPts), new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.44 })));
  const synPulse = Array.from({ length: lite ? 12 : 24 }, (_, i) => {
    const pm = new THREE.Mesh(new THREE.SphereGeometry(0.18, 8, 8), i % 2 ? packetMats[0] : packetMats[2]);
    ch6.add(pm);
    return { mesh: pm, from: nodes[i % nodes.length], speed: 0.42 + (i % 4) * 0.12, offset: i / 24 };
  });
  root.add(makeSakuraTree(26, -412, 1.05, 42));

  /* ---------- Interactive Focus States & Animation Loop ---------- */
  let activeStage = -1;
  let activeZone = -1;
  let activeProj = 0; // Always showcase a crisp full architectural pavilion on the right!
  let activeAch = -1;
  let activeAi = -1;

  animated.push((t, reduce) => {
    if (!reduce) {
      mirrorCubes.forEach((c) => {
        c.mesh.position.y = c.baseY + Math.sin(t * c.speed + c.phase) * 0.4;
        c.mesh.rotation.y += 0.002;
        c.mesh.rotation.x = Math.sin(t * 0.25 + c.phase) * 0.08;
      });
      sakuraTrees.forEach((tr) => {
        tr.canopy.rotation.z = Math.sin(t * 0.55 + tr.phase) * 0.022;
        tr.canopy.position.x = Math.sin(t * 0.4 + tr.phase) * 0.08;
      });
      streaks.forEach((s) => { s.mesh.position.y = 20 - ((t * s.speed + s.offset) % 24); });
      birds.forEach((b) => {
        b.mesh.position.x = b.bx - ((t * 0.55 + b.phase) % 14) + 7;
        b.mesh.position.y = b.by + Math.sin(t * 1.4 + b.phase) * 0.35;
        b.mesh.scale.y = 0.72 + Math.sin(t * 5.2 + b.phase) * 0.32;
      });
      const pa = petalGeo.attributes.position.array;
      for (let i = 0; i < petalN; i++) {
        const [x0, y0, z0, sp, ph] = pSeeds[i];
        pa[i * 3] = x0 + Math.sin(t * 0.72 + ph) * 1.9;
        pa[i * 3 + 1] = 20 - (((20 - y0) + t * sp * 1.3) % 24.5);
        pa[i * 3 + 2] = z0 + Math.cos(t * 0.48 + ph) * 1.5;
      }
      petalGeo.attributes.position.needsUpdate = true;
      apCube.rotation.y = t * 0.25; apRing.rotation.x = t * 0.2;
      p1Core.rotation.y = t * 0.35; rYaw.rotation.y = Math.sin(t * 0.65) * 0.35;
      ragCube.rotation.y = t * 0.14;
      aiCore.rotation.y = t * 0.22; aiCage.rotation.y = -t * 0.16;
      synPulse.forEach((sp) => { sp.mesh.position.lerpVectors(sp.from, V3(0, 0, 0), (t * (activeAi >= 0 ? sp.speed * 1.55 : sp.speed) + sp.offset) % 1); });
    }

    // Chapter 02 stage highlight
    journeyStages.forEach((st, i) => {
      if (!reduce) st.core.rotation.y = t * 0.3 + i;
      const on = activeStage < 0 ? i === 0 : i === activeStage;
      const ts = on ? 1.24 : 0.86;
      st.g.scale.lerp(V3(ts, ts, ts), reduce ? 1 : 0.1);
      st.beacon.material = on ? activeRingMat : softRingMat;
    });

    // Chapter 03 skill zone highlight
    zoneGroups.forEach((z, i) => {
      if (!reduce) {
        z.core.rotation.y = t * 0.32 + i;
        z.cage.rotation.x = t * 0.22 + i * 0.6;
        z.cage.rotation.y = -t * 0.18;
        z.cage2.rotation.x = Math.PI / 2.2 - t * 0.16 - i * 0.5;
        z.cage2.rotation.y = t * 0.22;
      }
      const ts = activeZone < 0 ? 1 : activeZone === i ? 1.28 : 0.82;
      z.zg.scale.lerp(V3(ts, ts, ts), reduce ? 1 : 0.1);
    });

    // Chapter 04 dedicated showcase pavilion swap (smoothly scales active pavilion in!)
    projectGroups.forEach((pg, i) => {
      const on = i === activeProj;
      if (!reduce && on) pg.rotation.y = Math.sin(t * 0.22) * 0.22;
      const ts = on ? 1.0 : 0.001;
      pg.scale.lerp(V3(ts, ts, ts), reduce ? 1 : 0.12);
      pg.visible = pg.scale.x > 0.02;
    });

    // Chapter 05 proportional achievement monolith highlight
    achMonoliths.forEach((m, i) => {
      const on = activeAch < 0 ? i === 0 : i === activeAch;
      const s = on ? 1.22 : activeAch < 0 ? 1.0 : 0.84;
      m.g.scale.lerp(V3(s, on ? 1.18 : 1.0, s), reduce ? 1 : 0.1);
    });

    // Chapter 06 interactive 5-layer AI geosphere rings
    aiLayers.forEach((lr, i) => {
      const on = activeAi < 0 ? i === 2 : i === activeAi;
      const speed = on ? 0.55 : 0.18;
      if (!reduce) {
        if (i % 2 === 0) lr.rotation.z = t * speed;
        else lr.rotation.y = -t * speed;
      }
      const sc = on ? 1.14 : 0.96;
      lr.scale.lerp(V3(sc, sc, sc), reduce ? 1 : 0.1);
    });
  });

  // Ground architectural solids, glass wings & sakura trunks with real soft shadows
  root.traverse((o) => {
    if (!o.isMesh || o === skyDome) return;
    if (o === plaza) {
      o.receiveShadow = true;
      return;
    }
    if (o.material && o.material.isMeshBasicMaterial) return;
    o.castShadow = !lite;
    o.receiveShadow = true;
  });

  onProgress?.(1.0);

  return {
    root,
    skyDome,
    setActiveStage: (i) => { activeStage = i; },
    setActiveZone: (i) => { activeZone = i; },
    setActiveProject: (i) => { activeProj = i >= 0 ? i : 0; },
    setActiveAchievement: (i) => { activeAch = i; },
    setActiveAiStep: (i) => { activeAi = i; },
    setScrollProgress: () => {},
    update(t, reduce) {
      animated.forEach((fn) => fn(t, reduce));
      if (!reduce) {
        packets.forEach((pk) => {
          pk.curve.getPointAt((pk.offset + t * pk.speed) % 1, pk.mesh.position);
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
