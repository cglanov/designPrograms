export function initWhiteboard() {
  const overlay = document.getElementById("whiteboard-overlay");
  const openBtn = document.getElementById("board-open-btn");
  const exitBtn = document.getElementById("wb-exit-btn");
  const clearBtn = document.getElementById("wb-clear-btn");
  const themeBtn = document.getElementById("wb-theme-btn");
  const toolBtns = document.querySelectorAll("[data-wb-tool]");
  const rInput = document.getElementById("wb-r");
  const gInput = document.getElementById("wb-g");
  const bInput = document.getElementById("wb-b");
  const swatch = document.getElementById("wb-swatch");
  const weightInput = document.getElementById("wb-weight");
  const weightVal = document.getElementById("wb-weight-val");
  const canvas = document.getElementById("wb-canvas");
  const ctx = canvas.getContext("2d", { willReadFrequently: true });

  let tool = "draw";
  let isDrawing = false;
  let lastX = 0;
  let lastY = 0;
  let darkBg = true;
  let initialized = false;

  const getBgHex = () => (darkBg ? "#0d1210" : "#ffffff");
  const getColor = () => ({
    r: Number(rInput.value),
    g: Number(gInput.value),
    b: Number(bInput.value)
  });

  function updateSwatch() {
    const { r, g, b } = getColor();
    swatch.style.backgroundColor = `rgb(${r}, ${g}, ${b})`;
  }

  function clearBoard() {
    ctx.fillStyle = getBgHex();
    ctx.fillRect(0, 0, canvas.width, canvas.height);
  }

  function resizeCanvas() {
    const rect = canvas.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return;

    let snapshot = null;
    if (initialized && canvas.width > 0 && canvas.height > 0) {
      snapshot = ctx.getImageData(0, 0, canvas.width, canvas.height);
    }

    canvas.width = Math.floor(rect.width);
    canvas.height = Math.floor(rect.height);
    clearBoard();

    if (snapshot) ctx.putImageData(snapshot, 0, 0);
    initialized = true;
  }

  function getCanvasPos(e) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: Math.floor(e.clientX - rect.left),
      y: Math.floor(e.clientY - rect.top)
    };
  }

  function floodFill(startX, startY, fillColor) {
    const w = canvas.width;
    const h = canvas.height;
    if (startX < 0 || startX >= w || startY < 0 || startY >= h) return;

    const img = ctx.getImageData(0, 0, w, h);
    const data = img.data;
    const startIdx = (startY * w + startX) * 4;
    const tr = data[startIdx];
    const tg = data[startIdx + 1];
    const tb = data[startIdx + 2];
    const ta = data[startIdx + 3];

    if (tr === fillColor.r && tg === fillColor.g && tb === fillColor.b) return;

    const match = (idx) =>
      Math.abs(data[idx] - tr) < 30 &&
      Math.abs(data[idx + 1] - tg) < 30 &&
      Math.abs(data[idx + 2] - tb) < 30 &&
      Math.abs(data[idx + 3] - ta) < 30;

    const stack = [[startX, startY]];
    while (stack.length > 0) {
      let [px, py] = stack.pop();
      let idx = (py * w + px) * 4;

      while (py >= 0 && match(idx)) {
        py--;
        idx -= w * 4;
      }
      py++;
      idx += w * 4;

      let reachLeft = false;
      let reachRight = false;

      while (py < h && match(idx)) {
        data[idx] = fillColor.r;
        data[idx + 1] = fillColor.g;
        data[idx + 2] = fillColor.b;
        data[idx + 3] = 255;

        if (px > 0) {
          if (match(idx - 4)) {
            if (!reachLeft) {
              stack.push([px - 1, py]);
              reachLeft = true;
            }
          } else {
            reachLeft = false;
          }
        }

        if (px < w - 1) {
          if (match(idx + 4)) {
            if (!reachRight) {
              stack.push([px + 1, py]);
              reachRight = true;
            }
          } else {
            reachRight = false;
          }
        }

        py++;
        idx += w * 4;
      }
    }

    ctx.putImageData(img, 0, 0);
  }

  canvas.addEventListener("pointerdown", (e) => {
    const { x, y } = getCanvasPos(e);
    if (tool === "fill") {
      floodFill(x, y, getColor());
      return;
    }
    isDrawing = true;
    lastX = x;
    lastY = y;
    canvas.setPointerCapture(e.pointerId);
  });

  canvas.addEventListener("pointermove", (e) => {
    if (!isDrawing) return;
    const { x, y } = getCanvasPos(e);
    const { r, g, b } = getColor();
    const weight = Number(weightInput.value);

    ctx.beginPath();
    ctx.moveTo(lastX, lastY);
    ctx.lineTo(x, y);
    ctx.lineCap = "round";
    ctx.lineJoin = "round";

    if (tool === "erase") {
      ctx.strokeStyle = getBgHex();
      ctx.lineWidth = weight * 2;
    } else {
      ctx.strokeStyle = `rgb(${r}, ${g}, ${b})`;
      ctx.lineWidth = weight;
    }

    ctx.stroke();
    lastX = x;
    lastY = y;
  });

  const stopDrawing = () => {
    isDrawing = false;
  };
  canvas.addEventListener("pointerup", stopDrawing);
  canvas.addEventListener("pointercancel", stopDrawing);

  toolBtns.forEach((btn) => {
    btn.addEventListener("click", () => {
      tool = btn.dataset.wbTool;
      toolBtns.forEach((b) => b.classList.toggle("active", b === btn));
    });
  });

  [rInput, gInput, bInput].forEach((el) => el.addEventListener("input", updateSwatch));
  weightInput.addEventListener("input", () => {
    weightVal.textContent = weightInput.value;
  });

  themeBtn.addEventListener("click", () => {
    darkBg = !darkBg;
    themeBtn.textContent = darkBg ? "[BG: DARK]" : "[BG: LIGHT]";
    clearBoard();
  });

  clearBtn.addEventListener("click", clearBoard);

  openBtn.addEventListener("click", () => {
    overlay.classList.remove("hidden");
    overlay.setAttribute("aria-hidden", "false");
    requestAnimationFrame(resizeCanvas);
  });

  exitBtn.addEventListener("click", () => {
    overlay.classList.add("hidden");
    overlay.setAttribute("aria-hidden", "true");
  });

  window.addEventListener("resize", () => {
    if (!overlay.classList.contains("hidden")) resizeCanvas();
  });

  updateSwatch();
}
