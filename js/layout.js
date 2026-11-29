const STORAGE_KEY = "designDashboard.layout.v2";
const GAP_PX = 4;
const SNAP_PX = 4;

const DEFAULT_LAYOUT = {
  roster:     { x: 0.00, y: 0.00,  w: 0.39, h: 1.00 },
  programs:   { x: 0.40, y: 0.00,  w: 0.19, h: 0.11 },
  bell:       { x: 0.60, y: 0.00,  w: 0.10, h: 0.11 },
  whiteboard: { x: 0.71, y: 0.00,  w: 0.14, h: 0.11 },
  theme:      { x: 0.86, y: 0.00,  w: 0.14, h: 0.11 },
  clock:      { x: 0.40, y: 0.125, w: 0.24, h: 0.265 },
  tracker:    { x: 0.65, y: 0.125, w: 0.35, h: 0.265 },
  ifthen:     { x: 0.40, y: 0.405, w: 0.60, h: 0.595 }
};

const WIDGET_LIMITS = {
  roster:     { minW: 210, minH: 180 },
  programs:   { minW: 115, minH: 52 },
  bell:       { minW: 72,  minH: 52 },
  whiteboard: { minW: 95,  minH: 52 },
  theme:      { minW: 96,  minH: 52 },
  clock:      { minW: 165, minH: 88 },
  tracker:    { minW: 225, minH: 120 },
  ifthen:     { minW: 195, minH: 145 }
};

const WIDGET_IDS = Object.keys(DEFAULT_LAYOUT);
const RESIZE_DIRS = ["n", "s", "e", "w", "nw", "ne", "sw", "se"];

const clamp = (val, min, max) => Math.max(min, Math.min(max, val));
const snap = (val) => Math.round(val / SNAP_PX) * SNAP_PX;

function rectsOverlap(a, b, gap = GAP_PX) {
  return (
    a.x < b.x + b.w + gap &&
    a.x + a.w + gap > b.x &&
    a.y < b.y + b.h + gap &&
    a.y + a.h + gap > b.y
  );
}

function overlapsAny(targetId, candidateRect, pixelMap, gap = GAP_PX) {
  for (const [id, rect] of Object.entries(pixelMap)) {
    if (id === targetId) continue;
    if (rectsOverlap(candidateRect, rect, gap)) return true;
  }
  return false;
}

function cloneDefaultLayout() {
  const copy = {};
  for (const id of WIDGET_IDS) {
    copy[id] = { ...DEFAULT_LAYOUT[id] };
  }
  return copy;
}

function loadSavedLayout() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return cloneDefaultLayout();
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object") return cloneDefaultLayout();

    const loaded = {};
    for (const id of WIDGET_IDS) {
      const item = parsed[id];
      if (
        !item ||
        typeof item.x !== "number" ||
        typeof item.y !== "number" ||
        typeof item.w !== "number" ||
        typeof item.h !== "number" ||
        !Number.isFinite(item.x) ||
        !Number.isFinite(item.y) ||
        !Number.isFinite(item.w) ||
        !Number.isFinite(item.h) ||
        item.w <= 0.03 ||
        item.h <= 0.03 ||
        item.x < -0.01 ||
        item.y < -0.01 ||
        item.x + item.w > 1.01 ||
        item.y + item.h > 1.01
      ) {
        return cloneDefaultLayout();
      }
      loaded[id] = {
        x: clamp(item.x, 0, 1),
        y: clamp(item.y, 0, 1),
        w: clamp(item.w, 0.04, 1),
        h: clamp(item.h, 0.04, 1)
      };
    }

    // Verify zero overlap in normalized space
    for (let i = 0; i < WIDGET_IDS.length; i++) {
      for (let j = i + 1; j < WIDGET_IDS.length; j++) {
        if (rectsOverlap(loaded[WIDGET_IDS[i]], loaded[WIDGET_IDS[j]], 0.001)) {
          return cloneDefaultLayout();
        }
      }
    }

    return loaded;
  } catch {
    return cloneDefaultLayout();
  }
}

function saveLayout(normalizedLayout) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(normalizedLayout));
  } catch (err) {
    console.warn("Could not save dashboard layout:", err);
  }
}

function applyDynamicWidgetScale(id, el, w, h) {
  if (!el || w <= 0 || h <= 0) return;

  if (id === "programs") {
    const font = clamp(Math.min(h * 0.34, w * 0.068), 11, 32);
    const pad = clamp(h * 0.12, 3, 14);
    el.style.setProperty("--prog-font", `${font.toFixed(1)}px`);
    el.style.setProperty("--prog-pad", `${pad.toFixed(1)}px`);
  } else if (id === "bell") {
    const font = clamp(Math.min(h * 0.42, w * 0.2), 11, 46);
    el.style.setProperty("--btn-font", `${font.toFixed(1)}px`);
  } else if (id === "whiteboard") {
    const font = clamp(Math.min(h * 0.42, w * 0.115), 10, 40);
    el.style.setProperty("--btn-font", `${font.toFixed(1)}px`);
  } else if (id === "theme") {
    const isTall = h > w * 1.15;
    el.classList.toggle("is-tall", isTall);
    const font = isTall
      ? clamp(Math.min(h * 0.22, w * 0.24), 10, 34)
      : clamp(Math.min(h * 0.38, w * 0.12), 10, 34);
    el.style.setProperty("--theme-btn-font", `${font.toFixed(1)}px`);
  } else if (id === "clock") {
    const isWide = w > h * 1.95 && h < 140;
    el.classList.toggle("is-wide", isWide);
    const mainFont = isWide
      ? clamp(Math.min(h * 0.56, w * 0.14), 18, 72)
      : clamp(Math.min(h * 0.42, w * 0.19), 18, 84);
    const subFont = clamp(Math.min(h * 0.17, w * 0.065), 10, 28);
    el.style.setProperty("--clock-main", `${mainFont.toFixed(1)}px`);
    el.style.setProperty("--clock-sub", `${subFont.toFixed(1)}px`);
  } else if (id === "tracker") {
    const timerFont = clamp(Math.min(h * 0.24, w * 0.115), 18, 56);
    const pctFont = clamp(Math.min(h * 0.24, w * 0.115), 18, 56);
    const ctrlFont = clamp(Math.min(h * 0.088, w * 0.036), 10, 18);
    const barH = clamp(h * 0.115, 12, 42);
    const unitsFont = clamp(Math.min(h * 0.095, w * 0.042), 10, 22);
    el.style.setProperty("--timer-font", `${timerFont.toFixed(1)}px`);
    el.style.setProperty("--pct-font", `${pctFont.toFixed(1)}px`);
    el.style.setProperty("--ctrl-font", `${ctrlFont.toFixed(1)}px`);
    el.style.setProperty("--bar-h", `${barH.toFixed(1)}px`);
    el.style.setProperty("--units-font", `${unitsFont.toFixed(1)}px`);
  } else if (id === "ifthen") {
    const twoCol = (w >= 390 && h < 270) || (w >= 470 && h < 340);
    el.classList.toggle("two-col", twoCol);
    const cols = twoCol ? 2 : 1;
    const rows = Math.ceil(6 / cols);
    const listAvailH = Math.max(60, h - 54);
    const btnH = listAvailH / rows;
    const btnW = w / cols;
    const font = clamp(Math.min(btnH * 0.44, btnW * 0.052), 10, 24);
    const statusFont = clamp(Math.min(h * 0.055, w * 0.034), 10, 16);
    el.style.setProperty("--if-font", `${font.toFixed(1)}px`);
    el.style.setProperty("--if-status-font", `${statusFont.toFixed(1)}px`);
  } else if (id === "roster") {
    el.classList.toggle("narrow-filters", w < 365);
  }
}

export function initLayout({ setStatus } = {}) {
  const canvasEl = document.getElementById("dashboard-canvas");
  const ghostEl = document.getElementById("drag-ghost");
  const resetBtn = document.getElementById("reset-layout-btn");
  if (!canvasEl) return;

  const widgetEls = new Map();
  canvasEl.querySelectorAll(".dash-widget").forEach((el) => {
    const id = el.dataset.widgetId;
    if (!id) return;
    widgetEls.set(id, el);

    // Inject 8 resize handles onto each widget
    RESIZE_DIRS.forEach((dir) => {
      const handle = document.createElement("div");
      handle.className = "resize-handle";
      handle.dataset.dir = dir;
      handle.dataset.widgetId = id;
      el.appendChild(handle);
    });
  });

  let normalized = loadSavedLayout();

  function getCanvasSize() {
    return {
      W: Math.max(320, canvasEl.clientWidth),
      H: Math.max(240, canvasEl.clientHeight)
    };
  }

  function toPixelMap() {
    const { W, H } = getCanvasSize();
    const map = {};
    for (const id of WIDGET_IDS) {
      const n = normalized[id];
      const lim = WIDGET_LIMITS[id];
      const w = clamp(Math.round(n.w * W), Math.min(lim.minW, W), W);
      const h = clamp(Math.round(n.h * H), Math.min(lim.minH, H), H);
      const x = clamp(Math.round(n.x * W), 0, Math.max(0, W - w));
      const y = clamp(Math.round(n.y * H), 0, Math.max(0, H - h));
      map[id] = { x, y, w, h };
    }
    return map;
  }

  function renderPixelMap(pixelMap) {
    for (const [id, rect] of Object.entries(pixelMap)) {
      const el = widgetEls.get(id);
      if (!el) continue;
      el.style.left = `${rect.x}px`;
      el.style.top = `${rect.y}px`;
      el.style.width = `${rect.w}px`;
      el.style.height = `${rect.h}px`;
      applyDynamicWidgetScale(id, el, rect.w, rect.h);
    }
  }

  function commitPixelMap(pixelMap) {
    const { W, H } = getCanvasSize();
    for (const [id, rect] of Object.entries(pixelMap)) {
      normalized[id] = {
        x: rect.x / W,
        y: rect.y / H,
        w: rect.w / W,
        h: rect.h / H
      };
    }
    saveLayout(normalized);
  }

  // Dragging interaction
  function startDrag(id, e) {
    if (e.button !== 0 && e.pointerType === "mouse") return;
    if (e.target.closest("button, select, input, a, .resize-handle")) return;

    e.preventDefault();
    const el = widgetEls.get(id);
    const { W, H } = getCanvasSize();
    const pixelMap = toPixelMap();
    const startRect = { ...pixelMap[id] };
    let validX = startRect.x;
    let validY = startRect.y;

    const startClientX = e.clientX;
    const startClientY = e.clientY;
    el.classList.add("is-dragging");

    function onMove(ev) {
      const dx = ev.clientX - startClientX;
      const dy = ev.clientY - startClientY;

      const rawX = clamp(snap(startRect.x + dx), 0, Math.max(0, W - startRect.w));
      const rawY = clamp(snap(startRect.y + dy), 0, Math.max(0, H - startRect.h));

      const fullCandidate = { x: rawX, y: rawY, w: startRect.w, h: startRect.h };
      if (!overlapsAny(id, fullCandidate, pixelMap)) {
        validX = rawX;
        validY = rawY;
        ghostEl.classList.add("hidden");
      } else {
        ghostEl.style.left = `${rawX}px`;
        ghostEl.style.top = `${rawY}px`;
        ghostEl.style.width = `${startRect.w}px`;
        ghostEl.style.height = `${startRect.h}px`;
        ghostEl.classList.remove("hidden");

        const slideX = { x: rawX, y: validY, w: startRect.w, h: startRect.h };
        const slideY = { x: validX, y: rawY, w: startRect.w, h: startRect.h };
        if (!overlapsAny(id, slideX, pixelMap)) {
          validX = rawX;
        } else if (!overlapsAny(id, slideY, pixelMap)) {
          validY = rawY;
        }
      }

      pixelMap[id].x = validX;
      pixelMap[id].y = validY;
      el.style.left = `${validX}px`;
      el.style.top = `${validY}px`;
    }

    function onUp() {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onUp);
      el.classList.remove("is-dragging");
      ghostEl.classList.add("hidden");
      commitPixelMap(pixelMap);
    }

    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    window.addEventListener("pointercancel", onUp);
  }

  // Resizing interaction
  function startResize(id, dir, e) {
    if (e.button !== 0 && e.pointerType === "mouse") return;
    e.preventDefault();
    e.stopPropagation();

    const el = widgetEls.get(id);
    const { W, H } = getCanvasSize();
    const limits = WIDGET_LIMITS[id];
    const minW = Math.min(limits.minW, W);
    const minH = Math.min(limits.minH, H);

    const pixelMap = toPixelMap();
    const startRect = { ...pixelMap[id] };
    const startRight = startRect.x + startRect.w;
    const startBottom = startRect.y + startRect.h;

    const startClientX = e.clientX;
    const startClientY = e.clientY;
    el.classList.add("is-resizing");

    function computeAxisRect(dx, dy) {
      let left = startRect.x;
      let top = startRect.y;
      let right = startRight;
      let bottom = startBottom;

      if (dir.includes("w")) {
        left = clamp(snap(startRect.x + dx), 0, startRight - minW);
      }
      if (dir.includes("e")) {
        right = clamp(snap(startRight + dx), startRect.x + minW, W);
      }
      if (dir.includes("n")) {
        top = clamp(snap(startRect.y + dy), 0, startBottom - minH);
      }
      if (dir.includes("s")) {
        bottom = clamp(snap(startBottom + dy), startRect.y + minH, H);
      }

      return { x: left, y: top, w: right - left, h: bottom - top };
    }

    function onMove(ev) {
      const dx = ev.clientX - startClientX;
      const dy = ev.clientY - startClientY;
      const current = pixelMap[id];

      const full = computeAxisRect(dx, dy);
      if (!overlapsAny(id, full, pixelMap)) {
        pixelMap[id] = full;
      } else {
        const horizOnly = { x: full.x, y: current.y, w: full.w, h: current.h };
        if (!overlapsAny(id, horizOnly, pixelMap)) {
          pixelMap[id] = horizOnly;
        }
        const updated = pixelMap[id];
        const vertOnly = { x: updated.x, y: full.y, w: updated.w, h: full.h };
        if (!overlapsAny(id, vertOnly, pixelMap)) {
          pixelMap[id] = vertOnly;
        }
      }

      const r = pixelMap[id];
      el.style.left = `${r.x}px`;
      el.style.top = `${r.y}px`;
      el.style.width = `${r.w}px`;
      el.style.height = `${r.h}px`;
      applyDynamicWidgetScale(id, el, r.w, r.h);
    }

    function onUp() {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onUp);
      el.classList.remove("is-resizing");
      commitPixelMap(pixelMap);
    }

    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    window.addEventListener("pointercancel", onUp);
  }

  // Bind drag & resize listeners
  canvasEl.addEventListener("pointerdown", (e) => {
    const handle = e.target.closest(".resize-handle");
    if (handle) {
      startResize(handle.dataset.widgetId, handle.dataset.dir, e);
      return;
    }

    const dragHandle = e.target.closest(".widget-drag-handle");
    if (dragHandle) {
      const widget = dragHandle.closest(".dash-widget");
      if (widget) startDrag(widget.dataset.widgetId, e);
    }
  });

  if (resetBtn) {
    resetBtn.addEventListener("click", () => {
      normalized = cloneDefaultLayout();
      saveLayout(normalized);
      renderPixelMap(toPixelMap());
      setStatus?.("LAYOUT RESTORED TO DEFAULT.");
    });
  }

  // Keep layout scaled cleanly on window resize
  let resizeRaf = null;
  window.addEventListener("resize", () => {
    if (resizeRaf) cancelAnimationFrame(resizeRaf);
    resizeRaf = requestAnimationFrame(() => {
      renderPixelMap(toPixelMap());
    });
  });

  // Initial render
  renderPixelMap(toPixelMap());
}
