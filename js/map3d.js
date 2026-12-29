const starMap = {
  open: false,
  rafId: null,
  rotX: -0.25,
  rotY: 0.4,
  zoom: 1,
  dragging: false,
  lastX: 0,
  lastY: 0,
  moved: false,
  selectedId: null,
  nodes: [],
  edges: [],
  bgStars: [],
  projected: []
};

function getRootKind(id) {
  if (id.endsWith("-")) return "prefix";
  if (id.startsWith("-")) return "suffix";
  return "root";
}

function buildStarGraph(ctx) {
  const { etymRoots, lexicon } = ctx.data;
  const nodes = [];
  const edges = [];

  const rootCoords = {
    "tele-":  [-190, -70,  60],
    "bio-":   [-150,  90, -90],
    "geo-":   [  40, 120, 110],
    "hydro-": [-110, -120, -110],
    "scope":  [ -30, -80,  40],
    "logy":   [ 130,  70, -40],
    "gen":    [  60, -140, -90],
    "re-":    [ 180,  40, 120],
    "cord":   [ 190, -50,  80],
    "graph":  [ 120, 140,  40]
  };

  // 未指定の語根は球面上に均等配置して重なりを防ぐ
  const missing = etymRoots.filter(r => !rootCoords[r.id]);
  missing.forEach((r, i) => {
    const phi = Math.acos(1 - (2 * (i + 0.5)) / Math.max(1, missing.length));
    const theta = Math.PI * (1 + Math.sqrt(5)) * i;
    const rad = 215;
    rootCoords[r.id] = [
      Math.round(rad * Math.sin(phi) * Math.cos(theta)),
      Math.round(rad * Math.cos(phi)),
      Math.round(rad * Math.sin(phi) * Math.sin(theta))
    ];
  });

  etymRoots.forEach(r => {
    const [x, y, z] = rootCoords[r.id];
    const unlocked = ctx.isRootUnlocked(r);
    nodes.push({
      id: r.id,
      label: unlocked ? r.id : "???",
      kind: getRootKind(r.id),
      desc: unlocked ? `意味: 「${r.meaning}」` : `未解放の語源パーツ（${r.unlockLabel}）`,
      x, y, z,
      radius: unlocked ? 9 : 6,
      found: unlocked
    });
  });

  Object.entries(lexicon || {}).forEach(([id, entry], idx) => {
    const parts = entry.en?.parts || [];
    if (parts.length < 2) return;
    const isFound = (ctx.state.etymFound || []).includes(id);
    const avg = parts.reduce((acc, p) => {
      const c = rootCoords[p] || [0, 0, 0];
      return [acc[0] + c[0], acc[1] + c[1], acc[2] + c[2]];
    }, [0, 0, 0]);
    const n = parts.length;
    nodes.push({
      id: `word:${id}`,
      label: isFound ? entry.en.word : "???",
      kind: "word",
      desc: isFound
        ? `${entry.ja?.word || id} — ${entry.history || entry.en.note || entry.desc}`
        : `未発見の概念（関連する語源を解放して組み合わせてみよう）`,
      x: (avg[0] / n) * 1.15 + (idx % 2 === 0 ? 12 : -12),
      y: (avg[1] / n) * 1.15 - 16,
      z: (avg[2] / n) * 1.15,
      radius: isFound ? 14 : 11,
      found: isFound
    });
    parts.forEach(p => {
      edges.push({ from: p, to: `word:${id}`, found: isFound });
    });
  });

  starMap.nodes = nodes;
  starMap.edges = edges;

  if (starMap.bgStars.length === 0) {
    for (let i = 0; i < 90; i++) {
      starMap.bgStars.push({
        x: Math.random(),
        y: Math.random(),
        r: Math.random() * 1.4 + 0.4,
        a: Math.random() * 0.6 + 0.2
      });
    }
  }
}

export function openStarMap(ctx) {
  buildStarGraph(ctx);
  const modal = document.getElementById("starmap-modal");
  modal.classList.remove("hidden");
  modal.classList.add("flex");
  starMap.open = true;
  starMap.selectedId = null;
  updateStarInfo();
  resizeStarCanvas();
  if (!starMap.rafId) renderStarLoop();
}

function closeStarMap() {
  starMap.open = false;
  const modal = document.getElementById("starmap-modal");
  modal.classList.add("hidden");
  modal.classList.remove("flex");
  if (starMap.rafId) {
    cancelAnimationFrame(starMap.rafId);
    starMap.rafId = null;
  }
}

function resizeStarCanvas() {
  const canvas = document.getElementById("starmap-canvas");
  if (!canvas) return;
  const rect = canvas.parentElement.getBoundingClientRect();
  canvas.width = Math.max(300, Math.floor(rect.width));
  canvas.height = Math.max(300, Math.floor(rect.height));
}

function project3D(node, w, h) {
  const cosY = Math.cos(starMap.rotY), sinY = Math.sin(starMap.rotY);
  const cosX = Math.cos(starMap.rotX), sinX = Math.sin(starMap.rotX);

  let x = node.x * cosY - node.z * sinY;
  let z = node.x * sinY + node.z * cosY;
  let y = node.y * cosX - z * sinX;
  z = node.y * sinX + z * cosX;

  const fov = 560 * starMap.zoom;
  const scale = fov / (fov + z + 360);
  return { node, sx: w / 2 + x * scale, sy: h / 2 + y * scale, scale, z };
}

function updateStarInfo() {
  const panel = document.getElementById("starmap-info");
  if (!starMap.selectedId) {
    panel.classList.add("hidden");
    return;
  }
  const n = starMap.nodes.find(x => x.id === starMap.selectedId);
  if (!n) return;
  panel.classList.remove("hidden");
  document.getElementById("starmap-info-title").textContent = n.label;
  const kindMap = { prefix: "接頭辞", root: "語根", suffix: "接尾辞", word: "単語・概念" };
  document.getElementById("starmap-info-kind").textContent = kindMap[n.kind] || "";
  document.getElementById("starmap-info-desc").textContent = n.desc;
  document.getElementById("starmap-send-btn").classList.toggle("hidden", n.kind === "word" || !n.found);
}

function renderStarLoop() {
  if (!starMap.open) return;
  const canvas = document.getElementById("starmap-canvas");
  const c = canvas.getContext("2d");
  const w = canvas.width, h = canvas.height;

  if (!starMap.dragging) starMap.rotY += 0.0018;

  const bg = c.createRadialGradient(w / 2, h / 2, 20, w / 2, h / 2, Math.max(w, h) * 0.7);
  bg.addColorStop(0, "#0b1628");
  bg.addColorStop(1, "#02050c");
  c.fillStyle = bg;
  c.fillRect(0, 0, w, h);

  starMap.bgStars.forEach(s => {
    c.fillStyle = `rgba(226, 232, 240, ${s.a})`;
    c.beginPath();
    c.arc(s.x * w, s.y * h, s.r, 0, Math.PI * 2);
    c.fill();
  });

  const projected = starMap.nodes.map(n => project3D(n, w, h));
  const pMap = {};
  projected.forEach(p => { pMap[p.node.id] = p; });
  starMap.projected = projected;

  starMap.edges.forEach(e => {
    const a = pMap[e.from];
    const b = pMap[e.to];
    if (!a || !b) return;
    const isHi = starMap.selectedId && (e.from === starMap.selectedId || e.to === starMap.selectedId);
    const isDim = starMap.selectedId && !isHi;
    c.save();
    c.beginPath();
    c.moveTo(a.sx, a.sy);
    c.lineTo(b.sx, b.sy);
    if (!e.found) c.setLineDash([4, 5]);
    c.lineWidth = isHi ? 2.4 : 1.1;
    c.strokeStyle = isHi
      ? "rgba(52, 211, 153, 0.95)"
      : isDim
        ? "rgba(100, 116, 139, 0.16)"
        : e.found
          ? "rgba(148, 163, 184, 0.55)"
          : "rgba(99, 102, 241, 0.35)";
    c.stroke();
    c.restore();
  });

  projected.sort((a, b) => b.z - a.z);
  const colorMap = { prefix: "#38bdf8", root: "#fbbf24", suffix: "#c084fc", word: "#f8fafc" };

  projected.forEach(p => {
    const n = p.node;
    const isSel = starMap.selectedId === n.id;
    const isNeighbor = starMap.selectedId && starMap.edges.some(e =>
      (e.from === starMap.selectedId && e.to === n.id) || (e.to === starMap.selectedId && e.from === n.id)
    );
    const dimmed = starMap.selectedId && !isSel && !isNeighbor;
    const r = Math.max(4, n.radius * p.scale);
    const col = n.kind === "word" && !n.found ? "#818cf8" : colorMap[n.kind];

    c.save();
    c.globalAlpha = dimmed ? 0.25 : 1;
    if (isSel || isNeighbor || n.found) {
      c.shadowColor = col;
      c.shadowBlur = isSel ? 22 : 10;
    }
    c.fillStyle = col;
    c.beginPath();
    c.arc(p.sx, p.sy, r, 0, Math.PI * 2);
    c.fill();

    c.shadowBlur = 0;
    c.font = `${isSel || n.kind === "word" ? "700" : "500"} ${Math.max(10, Math.round(12 * p.scale))}px Inter, sans-serif`;
    c.textAlign = "center";
    c.fillStyle = "#f8fafc";
    c.fillText(n.label, p.sx, p.sy + r + 14);
    c.restore();
  });

  starMap.rafId = requestAnimationFrame(renderStarLoop);
}

export function initStarMap(ctx) {
  const starCanvasEl = document.getElementById("starmap-canvas");
  starCanvasEl.addEventListener("mousedown", e => {
    starMap.dragging = true;
    starMap.moved = false;
    starMap.lastX = e.clientX;
    starMap.lastY = e.clientY;
  });
  window.addEventListener("mousemove", e => {
    if (!starMap.dragging) return;
    const dx = e.clientX - starMap.lastX;
    const dy = e.clientY - starMap.lastY;
    if (Math.abs(dx) + Math.abs(dy) > 3) starMap.moved = true;
    starMap.rotY += dx * 0.008;
    starMap.rotX = Math.max(-1.2, Math.min(1.2, starMap.rotX + dy * 0.008));
    starMap.lastX = e.clientX;
    starMap.lastY = e.clientY;
  });
  window.addEventListener("mouseup", () => { starMap.dragging = false; });
  starCanvasEl.addEventListener("wheel", e => {
    e.preventDefault();
    starMap.zoom = Math.max(0.6, Math.min(1.8, starMap.zoom - e.deltaY * 0.001));
  }, { passive: false });
  starCanvasEl.addEventListener("click", e => {
    if (starMap.moved) return;
    const rect = starCanvasEl.getBoundingClientRect();
    const mx = e.clientX - rect.left;
    const my = e.clientY - rect.top;
    let hit = null;
    let minDist = 28;
    starMap.projected.forEach(p => {
      const d = Math.hypot(mx - p.sx, my - p.sy);
      if (d < Math.max(minDist, p.node.radius * p.scale + 10)) {
        minDist = d;
        hit = p.node.id;
      }
    });
    starMap.selectedId = hit;
    updateStarInfo();
  });
  window.addEventListener("resize", () => { if (starMap.open) resizeStarCanvas(); });
  document.getElementById("close-starmap-btn").addEventListener("click", closeStarMap);
  document.getElementById("starmap-clear-sel").addEventListener("click", () => {
    starMap.selectedId = null;
    updateStarInfo();
  });
  document.getElementById("starmap-send-btn").addEventListener("click", () => {
    if (!starMap.selectedId || starMap.selectedId.startsWith("word:")) return;
    ctx.state.langCraftMode = "en";
    ctx.langSlots = (ctx.langSlots || []).filter(Boolean);
    ctx.langSlots.push(starMap.selectedId);
    closeStarMap();
    ctx.saveState();
    ctx.renderMode();
    ctx.toast(`「${starMap.selectedId}」を書斎のトレイに追加しました`, "info");
  });
}
