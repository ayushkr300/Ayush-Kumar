/* ==========================================================================
   System map — the one 3D piece on the page.
   Three stacked layers (factory floor, AWS cloud, ERP & AI) with the real
   systems Ayush has connected. Selecting a project lights its data route.
   Labels are HTML; the canvas draws only geometry.
   ========================================================================== */
import * as THREE from "../vendor/three.module.min.js";

const LAYER_GAP = 1.35;
const LAYERS = [
  { name: "Factory floor", y: 0 },
  { name: "AWS cloud", y: LAYER_GAP },
  { name: "ERP & AI", y: LAYER_GAP * 2 },
];
const PLATE = { w: 6.6, d: 3.9 };

export const NODES = {
  // ERP & AI
  users: { label: "ERP users", layer: 2, x: -2.45, z: -0.85 },
  llm: { label: "LLM (OpenAI)", layer: 2, x: -0.95, z: -1.3 },
  mcp: { label: "MCP server", layer: 2, x: 0.45, z: -0.55 },
  erpnext: { label: "ERPNext", layer: 2, x: 2.05, z: -1.15 },
  portal: { label: "Web portal", layer: 2, x: -1.75, z: 0.75 },
  react: { label: "React dashboard", layer: 2, x: -0.2, z: 1.35 },
  workflows: { label: "Approval workflows", layer: 2, x: 1.25, z: 0.65 },
  notify: { label: "Email / SMS", layer: 2, x: 2.55, z: 1.3 },
  // AWS cloud
  lambda: { label: "Lambda", layer: 1, x: -1.75, z: -0.55 },
  sns: { label: "SNS", layer: 1, x: -0.55, z: -1.25 },
  s3: { label: "S3", layer: 1, x: 0.35, z: 0.15 },
  mysql: { label: "MySQL", layer: 1, x: 1.85, z: -0.65 },
  api: { label: "Node API (EC2)", layer: 1, x: -0.85, z: 1.25 },
  cloudwatch: { label: "CloudWatch", layer: 1, x: 1.75, z: 1.1 },
  // Factory floor
  kuka: { label: "KUKA welding robots", layer: 0, x: -1.25, z: -0.2 },
  ftp: { label: "FTP / SFTP export", layer: 0, x: 1.15, z: 0.45 },
};

/* Each route follows the project's own description and case study. */
export const ROUTES = {
  welddb: {
    title: "Welding Data Management Platform",
    path: ["kuka", "ftp", "lambda", "s3", "mysql", "react"],
    extra: [["lambda", "cloudwatch"]],
    note: "CloudWatch alerts on anomalous readings",
  },
  aiasst: {
    title: "AI Assistant for ERPNext",
    path: ["users", "llm", "mcp", "erpnext"],
  },
  dashboard: {
    title: "Real-Time Telemetry Dashboard",
    path: ["kuka", "lambda", "sns", "s3", "api", "react"],
    extra: [["lambda", "cloudwatch"]],
    note: "CloudWatch feeds the alerting layer",
  },
  assessment: {
    title: "Employee Assessment Portal",
    path: ["users", "portal", "erpnext"],
  },
  workflow: {
    title: "Manufacturing Workflow Automation",
    path: ["users", "erpnext", "workflows", "notify"],
  },
  mcp: {
    title: "MCP Server & Agent Integrations",
    path: ["llm", "mcp", "erpnext"],
    extra: [["mcp", "mysql"]],
    note: "IoT data from MySQL, ERPNext through typed tools",
  },
};

const NODE_SIZE = { w: 0.46, h: 0.2, d: 0.46 };

function edgesOf(route) {
  const list = [];
  for (let i = 0; i < route.path.length - 1; i++) list.push([route.path[i], route.path[i + 1]]);
  return list.concat(route.extra || []);
}
const key = (a, b) => (a < b ? `${a}|${b}` : `${b}|${a}`);

function nodePos(id) {
  const n = NODES[id];
  return new THREE.Vector3(n.x, LAYERS[n.layer].y + NODE_SIZE.h / 2 + 0.02, n.z);
}

function curveBetween(a, b) {
  const pa = nodePos(a);
  const pb = nodePos(b);
  pa.y += NODE_SIZE.h / 2;
  pb.y += NODE_SIZE.h / 2;
  const dy = pb.y - pa.y;
  if (Math.abs(dy) < 0.01) {
    const mid = pa.clone().lerp(pb, 0.5);
    mid.y += 0.35 + pa.distanceTo(pb) * 0.08;
    return new THREE.QuadraticBezierCurve3(pa, mid, pb);
  }
  // Between layers: leave vertically, arrive vertically.
  const c1 = pa.clone(); c1.y += dy * 0.55;
  const c2 = pb.clone(); c2.y -= dy * 0.55;
  return new THREE.CubicBezierCurve3(pa, c1, c2, pb);
}

const css = (el, name) => getComputedStyle(el).getPropertyValue(name).trim();

export function createSystemMap(host, { reducedMotion = false } = {}) {
  const canvas = document.createElement("canvas");
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: "low-power" });
  } catch (err) {
    throw new Error("WebGL unavailable");
  }
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  host.appendChild(canvas);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(26, 1, 0.1, 100);
  const pitch = THREE.MathUtils.degToRad(27);
  const baseYaw = THREE.MathUtils.degToRad(-24);

  // Light: one key, one soft fill. No shadows maps, no post.
  scene.add(new THREE.HemisphereLight(0xffffff, 0x808890, 1.6));
  const key1 = new THREE.DirectionalLight(0xffffff, 1.4);
  key1.position.set(-3, 8, 5);
  scene.add(key1);

  const world = new THREE.Group(); // turned by drag
  const content = new THREE.Group(); // nudged toward the active route
  world.add(content);
  scene.add(world);

  /* ---------- Materials (colours come from CSS) ---------- */
  const mat = {
    plate: new THREE.MeshStandardMaterial({ transparent: true, opacity: 0.62, roughness: 0.95, metalness: 0, depthWrite: false }),
    plateEdge: new THREE.LineBasicMaterial({ transparent: true, opacity: 0.9 }),
    post: new THREE.LineBasicMaterial({ transparent: true, opacity: 0.45 }),
    node: new THREE.MeshStandardMaterial({ roughness: 0.55, metalness: 0.05 }),
    nodeOn: new THREE.MeshStandardMaterial({ roughness: 0.45, metalness: 0.05 }),
    nodeEdge: new THREE.LineBasicMaterial({ transparent: true, opacity: 0.9 }),
    faint: new THREE.LineBasicMaterial({ transparent: true, opacity: 0.38 }),
    route: new THREE.MeshBasicMaterial({ transparent: true, opacity: 1 }),
    pulse: new THREE.MeshBasicMaterial(),
  };

  function applyTheme() {
    const c = (n) => new THREE.Color(css(host, n) || "#888");
    mat.plate.color = c("--map-plate");
    mat.plateEdge.color = c("--map-plate-edge");
    mat.post.color = c("--map-plate-edge");
    mat.node.color = c("--map-node");
    mat.nodeEdge.color = c("--map-node-edge");
    mat.faint.color = c("--map-line");
    const accent = c("--accent");
    mat.nodeOn.color = accent;
    mat.nodeOn.emissive = accent.clone().multiplyScalar(0.35);
    mat.route.color = accent;
    mat.pulse.color = accent.clone().lerp(new THREE.Color(0xffffff), 0.35);
    requestRender();
  }

  /* ---------- Plates ---------- */
  const plateGeo = new THREE.BoxGeometry(PLATE.w, 0.04, PLATE.d);
  const plateEdgeGeo = new THREE.EdgesGeometry(plateGeo);
  LAYERS.forEach((layer) => {
    const plate = new THREE.Mesh(plateGeo, mat.plate);
    plate.position.y = layer.y - 0.02;
    plate.renderOrder = -1;
    content.add(plate);
    const edge = new THREE.LineSegments(plateEdgeGeo, mat.plateEdge);
    edge.position.copy(plate.position);
    content.add(edge);
  });
  // Corner posts make the layers read as one assembly.
  const postPts = [];
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    postPts.push(new THREE.Vector3((sx * PLATE.w) / 2, 0, (sz * PLATE.d) / 2));
    postPts.push(new THREE.Vector3((sx * PLATE.w) / 2, LAYERS[2].y, (sz * PLATE.d) / 2));
  }
  content.add(new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(postPts), mat.post));

  /* ---------- Nodes ---------- */
  const nodeGeo = new THREE.BoxGeometry(NODE_SIZE.w, NODE_SIZE.h, NODE_SIZE.d);
  const nodeEdgeGeo = new THREE.EdgesGeometry(nodeGeo);
  const nodes = {};
  for (const [id, n] of Object.entries(NODES)) {
    const g = new THREE.Group();
    const mesh = new THREE.Mesh(nodeGeo, mat.node);
    const edge = new THREE.LineSegments(nodeEdgeGeo, mat.nodeEdge);
    g.add(mesh, edge);
    g.position.copy(nodePos(id));
    content.add(g);
    nodes[id] = { group: g, mesh, lift: 0, target: 0, baseY: g.position.y };
  }

  /* ---------- Edges: every link faint, each route as a lit tube ---------- */
  const allEdges = new Map();
  for (const r of Object.values(ROUTES)) for (const [a, b] of edgesOf(r)) {
    const k = key(a, b);
    if (!allEdges.has(k)) allEdges.set(k, curveBetween(a, b));
  }
  for (const curve of allEdges.values()) {
    const geo = new THREE.BufferGeometry().setFromPoints(curve.getPoints(32));
    content.add(new THREE.Line(geo, mat.faint));
  }

  const routeGroups = {};
  const pulseGeo = new THREE.SphereGeometry(0.05, 12, 10);
  for (const [id, r] of Object.entries(ROUTES)) {
    const group = new THREE.Group();
    group.visible = false;
    const curves = edgesOf(r).map(([a, b]) => curveBetween(a, b));
    const pulses = [];
    curves.forEach((curve, i) => {
      group.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 40, 0.022, 8, false), mat.route));
      const p = new THREE.Mesh(pulseGeo, mat.pulse);
      p.visible = !reducedMotion;
      group.add(p);
      pulses.push({ mesh: p, curve, offset: i * 0.18 });
    });
    // Centre of the route, used to bring it toward the middle of the frame.
    const centroid = new THREE.Vector3();
    const ids = [...new Set(edgesOf(r).flat())];
    ids.forEach((n) => centroid.add(nodePos(n)));
    centroid.divideScalar(ids.length);
    content.add(group);
    routeGroups[id] = { group, pulses, centroid, nodes: new Set(ids) };
  }

  /* ---------- HTML labels ---------- */
  const labelLayer = document.createElement("div");
  labelLayer.className = "map-labels";
  host.appendChild(labelLayer);
  const labels = {};
  for (const [id, n] of Object.entries(NODES)) {
    const el = document.createElement("span");
    el.className = "map-label";
    el.textContent = n.label;
    labelLayer.appendChild(el);
    labels[id] = el;
  }
  const layerLabels = LAYERS.map((layer) => {
    const el = document.createElement("span");
    el.className = "map-layer-label";
    el.textContent = layer.name;
    labelLayer.appendChild(el);
    return { el, pos: new THREE.Vector3(-PLATE.w / 2 + 0.12, layer.y + 0.04, PLATE.d / 2) };
  });

  /* ---------- State ---------- */
  let active = null;
  let width = 1;
  let height = 1;
  let visible = true;
  let raf = 0;
  let last = performance.now();
  let needsFrame = true;
  let time = 0;

  const view = { yaw: 0, pitch: 0, tYaw: 0, tPitch: 0, vYaw: 0 };
  const offset = new THREE.Vector3();
  const tOffset = new THREE.Vector3();
  let routeFade = 0;

  function fit() {
    const rect = host.getBoundingClientRect();
    width = Math.max(1, rect.width);
    height = Math.max(1, rect.height);
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    // Fit the assembly's bounding sphere to the frame, leaving room for the caption.
    const narrow = width < 640;
    host.classList.toggle("is-narrow", narrow);
    const radius = narrow ? 3.45 : 4.05;
    const vfov = THREE.MathUtils.degToRad(camera.fov);
    const hfov = 2 * Math.atan(Math.tan(vfov / 2) * camera.aspect);
    const dist = radius / Math.sin(Math.min(vfov, hfov) / 2);
    const target = new THREE.Vector3(0, LAYER_GAP * 0.92, 0);
    camera.position.set(0, target.y + Math.sin(pitch) * dist, Math.cos(pitch) * dist);
    camera.lookAt(target);
    // Shift the picture up a little so the caption has the floor.
    camera.setViewOffset(width, height, 0, height * (narrow ? 0.1 : 0.07), width, height);
    camera.updateProjectionMatrix();
    requestRender();
  }

  const v = new THREE.Vector3();
  function placeLabels() {
    for (const [id, el] of Object.entries(labels)) {
      nodes[id].group.getWorldPosition(v);
      v.y += NODE_SIZE.h / 2 + 0.05;
      v.project(camera);
      const x = (v.x * 0.5 + 0.5) * width;
      const y = (-v.y * 0.5 + 0.5) * height;
      el.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0) translate(-50%, -125%)`;
    }
    for (const l of layerLabels) {
      v.copy(l.pos);
      content.localToWorld(v);
      v.project(camera);
      const x = (v.x * 0.5 + 0.5) * width;
      const y = (-v.y * 0.5 + 0.5) * height;
      l.el.style.transform = `translate3d(${Math.max(10, x).toFixed(1)}px, ${y.toFixed(1)}px, 0) translate(0, 4px)`;
    }
  }

  function setActive(id) {
    const next = id && ROUTES[id] ? id : null;
    if (next === active) return;
    active = next;
    const r = active ? routeGroups[active] : null;
    for (const [rid, rg] of Object.entries(routeGroups)) rg.group.visible = rid === active;
    for (const [nid, n] of Object.entries(nodes)) {
      const on = !!(r && r.nodes.has(nid));
      n.mesh.material = on ? mat.nodeOn : mat.node;
      n.target = on ? 0.12 : 0;
      labels[nid].classList.toggle("is-on", on);
      labels[nid].classList.toggle("is-dim", !!r && !on);
    }
    if (r) tOffset.set(-r.centroid.x * 0.25, 0, -r.centroid.z * 0.25);
    else tOffset.set(0, 0, 0);
    routeFade = 0;
    if (reducedMotion) {
      offset.copy(tOffset);
      for (const n of Object.values(nodes)) n.lift = n.target;
      routeFade = 1;
    }
    requestRender();
  }

  /* ---------- Drag to turn (pointer capture, inertia, soft limits) ---------- */
  let drag = null;
  canvas.addEventListener("pointerdown", (e) => {
    if (drag || (e.pointerType === "mouse" && e.button !== 0)) return;
    drag = { id: e.pointerId, x: e.clientX, y: e.clientY, t: performance.now(), moved: false };
    canvas.setPointerCapture(e.pointerId);
  });
  canvas.addEventListener("pointermove", (e) => {
    if (drag && e.pointerId === drag.id) {
      const dx = e.clientX - drag.x;
      const dy = e.clientY - drag.y;
      // On touch, let vertical scrolling win unless the gesture is clearly sideways.
      if (!drag.moved && e.pointerType !== "mouse" && Math.abs(dy) > Math.abs(dx)) {
        canvas.releasePointerCapture(e.pointerId);
        drag = null;
        return;
      }
      drag.moved = true;
      canvas.classList.add("is-dragging");
      const now = performance.now();
      const dt = Math.max(1, now - drag.t);
      const step = dx * 0.0065;
      view.vYaw = step / dt * 16;
      view.tYaw = softClamp(view.tYaw + step, 1.0);
      view.tPitch = softClamp(view.tPitch + dy * 0.003, 0.22);
      drag.x = e.clientX;
      drag.y = e.clientY;
      drag.t = now;
      requestRender();
    } else if (!drag && e.pointerType === "mouse" && !reducedMotion) {
      // Gentle parallax while the pointer rests over the map.
      const rect = canvas.getBoundingClientRect();
      pointer.x = (e.clientX - rect.left) / rect.width - 0.5;
      pointer.y = (e.clientY - rect.top) / rect.height - 0.5;
      requestRender();
    }
  });
  const endDrag = (e) => {
    if (!drag || e.pointerId !== drag.id) return;
    drag = null;
    canvas.classList.remove("is-dragging");
    requestRender();
  };
  canvas.addEventListener("pointerup", endDrag);
  canvas.addEventListener("pointercancel", endDrag);
  canvas.addEventListener("pointerleave", () => { pointer.x = 0; pointer.y = 0; requestRender(); });
  canvas.addEventListener("lostpointercapture", () => {
    if (drag) { drag = null; canvas.classList.remove("is-dragging"); }
  });
  const pointer = { x: 0, y: 0 };

  // Friction instead of a hard stop at the limits.
  function softClamp(value, limit) {
    if (Math.abs(value) <= limit) return value;
    const over = Math.abs(value) - limit;
    return Math.sign(value) * (limit + over * 0.25);
  }

  /* ---------- Loop: runs only while visible and something moves ---------- */
  function requestRender() {
    needsFrame = true;
    if (!raf && visible) raf = requestAnimationFrame(frame);
  }

  function frame(now) {
    raf = 0;
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    time += dt;
    const k = 1 - Math.exp(-dt * 9); // frame-rate independent smoothing

    // Inertia after release, then ease back inside the limits.
    if (!drag && Math.abs(view.vYaw) > 0.0001) {
      view.tYaw += view.vYaw;
      view.vYaw *= Math.pow(0.9, dt * 60);
    }
    if (!drag) {
      view.tYaw += (THREE.MathUtils.clamp(view.tYaw, -1, 1) - view.tYaw) * k;
      view.tPitch += (THREE.MathUtils.clamp(view.tPitch, -0.22, 0.22) - view.tPitch) * k;
    }
    const idle = reducedMotion ? 0 : Math.sin(time * 0.25) * 0.06;
    const goalYaw = view.tYaw + pointer.x * 0.12 + idle;
    const goalPitch = view.tPitch + pointer.y * 0.05;
    view.yaw += (goalYaw - view.yaw) * k;
    view.pitch += (goalPitch - view.pitch) * k;
    world.rotation.set(view.pitch, baseYaw + view.yaw, 0);

    offset.lerp(tOffset, k * 0.6);
    content.position.copy(offset);

    let moving = Math.abs(goalYaw - view.yaw) > 0.0005 || Math.abs(goalPitch - view.pitch) > 0.0005 ||
      offset.distanceToSquared(tOffset) > 0.00001 || Math.abs(view.vYaw) > 0.0001;

    for (const n of Object.values(nodes)) {
      n.lift += (n.target - n.lift) * k;
      n.group.position.y = n.baseY + n.lift;
      if (Math.abs(n.target - n.lift) > 0.001) moving = true;
    }

    if (active) {
      const rg = routeGroups[active];
      routeFade = Math.min(1, routeFade + dt * 3.5);
      mat.route.opacity = routeFade;
      if (routeFade < 1) moving = true;
      if (!reducedMotion) {
        for (const p of rg.pulses) {
          const t = ((time * 0.45 + p.offset) % 1);
          p.curve.getPointAt(t, p.mesh.position);
        }
        moving = true;
      }
    }

    renderer.render(scene, camera);
    placeLabels();

    if (visible && (moving || !reducedMotion || needsFrame)) {
      needsFrame = false;
      // With reduced motion, stop as soon as everything has settled.
      if (moving || !reducedMotion) raf = requestAnimationFrame(frame);
    }
  }

  /* ---------- Lifecycle ---------- */
  const ro = new ResizeObserver(fit);
  ro.observe(host);
  const io = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting && !document.hidden;
    if (visible) { last = performance.now(); requestRender(); }
    else if (raf) { cancelAnimationFrame(raf); raf = 0; }
  });
  io.observe(host);
  document.addEventListener("visibilitychange", () => {
    visible = !document.hidden;
    if (visible) { last = performance.now(); requestRender(); }
  });

  applyTheme();
  fit();
  setActive(null);

  return {
    setActive,
    applyTheme,
    destroy() {
      cancelAnimationFrame(raf);
      ro.disconnect();
      io.disconnect();
      renderer.dispose();
      canvas.remove();
      labelLayer.remove();
    },
  };
}
