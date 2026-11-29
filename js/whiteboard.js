export function initWhiteboard() {
  const overlay = document.getElementById("whiteboard-overlay");
  const openBtn = document.getElementById("board-open-btn");
  const exitBtn = document.getElementById("wb-exit-btn");
  const clearBtn = document.getElementById("wb-clear-btn");
  const themeBtn = document.getElementById("wb-theme-btn");
  const saveBtn = document.getElementById("wb-save-btn");
  const importBtn = document.getElementById("wb-import-btn");
  const importInput = document.getElementById("wb-import-input");
  const addTextBtn = document.getElementById("wb-add-text-btn");
  const toolBtns = document.querySelectorAll("[data-wb-tool]");
  const rInput = document.getElementById("wb-r");
  const gInput = document.getElementById("wb-g");
  const bInput = document.getElementById("wb-b");
  const swatch = document.getElementById("wb-swatch");
  const weightInput = document.getElementById("wb-weight");
  const weightVal = document.getElementById("wb-weight-val");
  const canvas = document.getElementById("wb-canvas");
  const objectsLayer = document.getElementById("wb-objects-layer");
  const toastEl = document.getElementById("wb-toast");
  const ctx = canvas.getContext("2d", { willReadFrequently: true });

  let tool = "draw";
  let isDrawing = false;
  let lastX = 0;
  let lastY = 0;
  let darkBg = true;
  let initialized = false;
  let selectedItem = null;
  let spawnOffset = 0;
  let boardsDirHandle = null;
  let toastTimer = null;

  const pad = (n) => String(n).padStart(2, "0");
  const getBgHex = () => (darkBg ? "#0d1210" : "#ffffff");
  const getColor = () => ({
    r: Number(rInput.value),
    g: Number(gInput.value),
    b: Number(bInput.value)
  });
  const getColorCss = () => {
    const { r, g, b } = getColor();
    return `rgb(${r}, ${g}, ${b})`;
  };

  function showToast(message) {
    toastEl.textContent = message;
    toastEl.classList.remove("hidden");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toastEl.classList.add("hidden"), 3200);
  }

  function updateSwatch() {
    const css = getColorCss();
    swatch.style.backgroundColor = css;

    // Live-update selected text object color when sliders move
    if (selectedItem && selectedItem.dataset.type === "text") {
      selectedItem.dataset.color = css;
      const contentEl = selectedItem.querySelector(".wb-text-content");
      if (contentEl) contentEl.style.color = css;
    }
  }

  function clearBoard() {
    ctx.fillStyle = getBgHex();
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    objectsLayer.replaceChildren();
    selectedItem = null;
    spawnOffset = 0;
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
    ctx.fillStyle = getBgHex();
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    if (snapshot) ctx.putImageData(snapshot, 0, 0);
    initialized = true;
  }

  function selectItem(item) {
    if (selectedItem && selectedItem !== item) {
      exitTextEditing(selectedItem);
      selectedItem.classList.remove("selected");
    }
    selectedItem = item;
    if (item) {
      item.classList.add("selected");
    }
  }

  function exitTextEditing(item) {
    if (!item || item.dataset.type !== "text") return;
    item.classList.remove("editing");
    const contentEl = item.querySelector(".wb-text-content");
    if (contentEl) {
      contentEl.contentEditable = "false";
      contentEl.blur();
    }
  }

  function enterTextEditing(item) {
    if (!item || item.dataset.type !== "text") return;
    selectItem(item);
    item.classList.add("editing");
    const contentEl = item.querySelector(".wb-text-content");
    if (!contentEl) return;
    contentEl.contentEditable = "true";
    contentEl.focus();

    // Move caret to end of text
    const range = document.createRange();
    range.selectNodeContents(contentEl);
    range.collapse(false);
    const sel = window.getSelection();
    sel.removeAllRanges();
    sel.addRange(range);
  }

  function attachObjectInteractions(item, { preserveAspect = false, aspectRatio = 1 } = {}) {
    // Mini floating toolbar
    const bar = document.createElement("div");
    bar.className = "wb-item-bar";

    const frontBtn = document.createElement("button");
    frontBtn.type = "button";
    frontBtn.className = "term-btn xs";
    frontBtn.textContent = "[FRONT]";
    frontBtn.title = "Bring to Front";
    frontBtn.addEventListener("click", (e) => {
      e.stopPropagation();
      objectsLayer.appendChild(item);
    });
    bar.appendChild(frontBtn);

    if (item.dataset.type === "text") {
      const editBtn = document.createElement("button");
      editBtn.type = "button";
      editBtn.className = "term-btn xs";
      editBtn.textContent = "[EDIT]";
      editBtn.addEventListener("click", (e) => {
        e.stopPropagation();
        enterTextEditing(item);
      });

      const smallerBtn = document.createElement("button");
      smallerBtn.type = "button";
      smallerBtn.className = "term-btn xs";
      smallerBtn.textContent = "[A-]";
      smallerBtn.addEventListener("click", (e) => {
        e.stopPropagation();
        const next = Math.max(12, Number(item.dataset.fontSize || 20) - 4);
        item.dataset.fontSize = String(next);
        item.querySelector(".wb-text-content").style.fontSize = `${next}px`;
      });

      const largerBtn = document.createElement("button");
      largerBtn.type = "button";
      largerBtn.className = "term-btn xs";
      largerBtn.textContent = "[A+]";
      largerBtn.addEventListener("click", (e) => {
        e.stopPropagation();
        const next = Math.min(96, Number(item.dataset.fontSize || 20) + 4);
        item.dataset.fontSize = String(next);
        item.querySelector(".wb-text-content").style.fontSize = `${next}px`;
      });

      const bgToggleBtn = document.createElement("button");
      bgToggleBtn.type = "button";
      bgToggleBtn.className = "term-btn xs";
      bgToggleBtn.textContent = "[BOX]";
      bgToggleBtn.title = "Toggle Text Box Background";
      bgToggleBtn.addEventListener("click", (e) => {
        e.stopPropagation();
        item.classList.toggle("transparent-bg");
      });

      bar.append(editBtn, smallerBtn, largerBtn, bgToggleBtn);
    }

    const delBtn = document.createElement("button");
    delBtn.type = "button";
    delBtn.className = "term-btn xs danger";
    delBtn.textContent = "[DEL]";
    delBtn.addEventListener("click", (e) => {
      e.stopPropagation();
      if (selectedItem === item) selectedItem = null;
      item.remove();
    });
    bar.appendChild(delBtn);
    item.appendChild(bar);

    // 4 Corner Resize Handles
    ["nw", "ne", "sw", "se"].forEach((dir) => {
      const handle = document.createElement("div");
      handle.className = "wb-handle";
      handle.dataset.dir = dir;

      handle.addEventListener("pointerdown", (e) => {
        e.stopPropagation();
        selectItem(item);
        handle.setPointerCapture(e.pointerId);

        const startX = e.clientX;
        const startY = e.clientY;
        const startLeft = item.offsetLeft;
        const startTop = item.offsetTop;
        const startW = item.offsetWidth;
        const startH = item.offsetHeight;

        const onMove = (ev) => {
          const dx = ev.clientX - startX;
          const dy = ev.clientY - startY;

          let newW = startW;
          let newH = startH;
          let newLeft = startLeft;
          let newTop = startTop;

          if (dir.includes("e")) newW = Math.max(60, startW + dx);
          if (dir.includes("s")) newH = Math.max(40, startH + dy);
          if (dir.includes("w")) {
            newW = Math.max(60, startW - dx);
            newLeft = startLeft + (startW - newW);
          }
          if (dir.includes("n")) {
            newH = Math.max(40, startH - dy);
            newTop = startTop + (startH - newH);
          }

          if (preserveAspect && aspectRatio > 0) {
            newH = Math.max(40, Math.round(newW / aspectRatio));
            if (dir.includes("n")) {
              newTop = startTop + (startH - newH);
            }
          }

          item.style.width = `${newW}px`;
          item.style.height = `${newH}px`;
          item.style.left = `${newLeft}px`;
          item.style.top = `${newTop}px`;
        };

        const onUp = () => {
          handle.removeEventListener("pointermove", onMove);
          handle.removeEventListener("pointerup", onUp);
          handle.removeEventListener("pointercancel", onUp);
        };

        handle.addEventListener("pointermove", onMove);
        handle.addEventListener("pointerup", onUp);
        handle.addEventListener("pointercancel", onUp);
      });

      item.appendChild(handle);
    });

    // Double-click text object to edit
    if (item.dataset.type === "text") {
      item.addEventListener("dblclick", (e) => {
        e.stopPropagation();
        enterTextEditing(item);
      });
    }

    // Dragging the object
    item.addEventListener("pointerdown", (e) => {
      if (e.target.closest(".wb-handle") || e.target.closest(".wb-item-bar")) return;
      if (item.classList.contains("editing")) return;

      e.stopPropagation();
      selectItem(item);
      item.setPointerCapture(e.pointerId);

      const startX = e.clientX;
      const startY = e.clientY;
      const origLeft = item.offsetLeft;
      const origTop = item.offsetTop;

      const onMove = (ev) => {
        const dx = ev.clientX - startX;
        const dy = ev.clientY - startY;
        const maxLeft = Math.max(0, objectsLayer.clientWidth - 40);
        const maxTop = Math.max(0, objectsLayer.clientHeight - 30);
        const nextLeft = Math.min(maxLeft, Math.max(-item.offsetWidth + 40, origLeft + dx));
        const nextTop = Math.min(maxTop, Math.max(0, origTop + dy));
        item.style.left = `${nextLeft}px`;
        item.style.top = `${nextTop}px`;
      };

      const onUp = () => {
        item.removeEventListener("pointermove", onMove);
        item.removeEventListener("pointerup", onUp);
        item.removeEventListener("pointercancel", onUp);
      };

      item.addEventListener("pointermove", onMove);
      item.addEventListener("pointerup", onUp);
      item.addEventListener("pointercancel", onUp);
    });
  }

  function addImageObject(dataUrl) {
    const img = new Image();
    img.onload = () => {
      const stageW = objectsLayer.clientWidth || window.innerWidth;
      const stageH = objectsLayer.clientHeight || window.innerHeight - 60;
      const maxW = Math.max(160, stageW * 0.45);
      const maxH = Math.max(120, stageH * 0.55);

      let w = img.naturalWidth || 260;
      let h = img.naturalHeight || 200;
      const scale = Math.min(1, maxW / w, maxH / h);
      w = Math.round(w * scale);
      h = Math.round(h * scale);

      const offset = (spawnOffset % 6) * 24;
      spawnOffset += 1;

      const item = document.createElement("div");
      item.className = "wb-item";
      item.dataset.type = "image";
      item.style.width = `${w}px`;
      item.style.height = `${h}px`;
      item.style.left = `${Math.max(20, Math.round((stageW - w) / 2) + offset)}px`;
      item.style.top = `${Math.max(36, Math.round((stageH - h) / 2) + offset)}px`;

      img.draggable = false;
      item.appendChild(img);
      attachObjectInteractions(item, {
        preserveAspect: true,
        aspectRatio: (img.naturalWidth || w) / (img.naturalHeight || h)
      });

      objectsLayer.appendChild(item);
      selectItem(item);
    };
    img.src = dataUrl;
  }

  function addTextObject(initialText = "Double-click to edit", autoEdit = false) {
    const stageW = objectsLayer.clientWidth || window.innerWidth;
    const stageH = objectsLayer.clientHeight || window.innerHeight - 60;
    const w = Math.min(360, Math.max(220, stageW * 0.28));
    const h = 110;
    const offset = (spawnOffset % 6) * 24;
    spawnOffset += 1;

    const colorCss = getColorCss();
    const item = document.createElement("div");
    item.className = "wb-item";
    item.dataset.type = "text";
    item.dataset.color = colorCss;
    item.dataset.fontSize = "20";
    item.style.width = `${Math.round(w)}px`;
    item.style.height = `${h}px`;
    item.style.left = `${Math.max(20, Math.round((stageW - w) / 2) + offset)}px`;
    item.style.top = `${Math.max(36, Math.round((stageH - h) / 2) + offset)}px`;

    const contentEl = document.createElement("div");
    contentEl.className = "wb-text-content";
    contentEl.style.color = colorCss;
    contentEl.style.fontSize = "20px";
    contentEl.textContent = initialText;
    item.appendChild(contentEl);

    attachObjectInteractions(item, { preserveAspect: false });
    objectsLayer.appendChild(item);
    selectItem(item);

    if (autoEdit) {
      enterTextEditing(item);
    }
  }

  function readImageFile(file) {
    if (!file || !file.type.startsWith("image/")) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        addImageObject(reader.result);
      }
    };
    reader.readAsDataURL(file);
  }

  // Wrap text onto export canvas matching screen layout
  function drawWrappedText(exportCtx, text, x, y, maxW, maxH, fontSize, color) {
    exportCtx.save();
    exportCtx.beginPath();
    exportCtx.rect(x, y, maxW, maxH);
    exportCtx.clip();

    exportCtx.fillStyle = color;
    exportCtx.font = `${fontSize}px 'Share Tech Mono', monospace`;
    exportCtx.textBaseline = "top";

    const lineHeight = Math.round(fontSize * 1.3);
    const paragraphs = text.split(/\r?\n/);
    let cursorY = y;

    for (const para of paragraphs) {
      if (para === "") {
        cursorY += lineHeight;
        continue;
      }
      const words = para.split(" ");
      let line = "";

      for (const word of words) {
        const test = line ? `${line} ${word}` : word;
        if (exportCtx.measureText(test).width <= maxW) {
          line = test;
        } else {
          if (line) {
            exportCtx.fillText(line, x, cursorY);
            cursorY += lineHeight;
          }
          line = word;
        }
      }
      if (line) {
        exportCtx.fillText(line, x, cursorY);
        cursorY += lineHeight;
      }
    }

    exportCtx.restore();
  }

  // Render drawing canvas + all draggable objects into a single PNG Blob
  function renderCompositeBlob() {
    const exportCanvas = document.createElement("canvas");
    exportCanvas.width = canvas.width;
    exportCanvas.height = canvas.height;
    const eCtx = exportCanvas.getContext("2d");

    eCtx.drawImage(canvas, 0, 0);

    const items = objectsLayer.querySelectorAll(".wb-item");
    for (const item of items) {
      const x = item.offsetLeft;
      const y = item.offsetTop;
      const w = item.offsetWidth;
      const h = item.offsetHeight;

      if (item.dataset.type === "image") {
        const imgEl = item.querySelector("img");
        if (imgEl && imgEl.complete) {
          eCtx.drawImage(imgEl, x, y, w, h);
        }
      } else if (item.dataset.type === "text") {
        const contentEl = item.querySelector(".wb-text-content");
        if (!contentEl) continue;

        if (!item.classList.contains("transparent-bg")) {
          eCtx.fillStyle = "rgba(13, 18, 16, 0.65)";
          eCtx.fillRect(x, y, w, h);
        }

        const fontSize = Number(item.dataset.fontSize || 20);
        const color = item.dataset.color || "#4ade80";
        drawWrappedText(
          eCtx,
          contentEl.innerText || contentEl.textContent || "",
          x + 10,
          y + 8,
          Math.max(10, w - 20),
          Math.max(10, h - 16),
          fontSize,
          color
        );
      }
    }

    return new Promise((resolve) => exportCanvas.toBlob(resolve, "image/png"));
  }

  async function savePngToBoards() {
    const now = new Date();
    const filename = `board_${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}_${pad(now.getHours())}-${pad(now.getMinutes())}-${pad(now.getSeconds())}.png`;
    const blob = await renderCompositeBlob();
    if (!blob) return;

    if ("showDirectoryPicker" in window) {
      try {
        if (!boardsDirHandle) {
          const picked = await window.showDirectoryPicker({
            id: "boards-folder",
            mode: "readwrite",
            startIn: "desktop"
          });
          boardsDirHandle =
            picked.name.toLowerCase() === "boards"
              ? picked
              : await picked.getDirectoryHandle("boards", { create: true });
        }

        const fileHandle = await boardsDirHandle.getFileHandle(filename, { create: true });
        const writable = await fileHandle.createWritable();
        await writable.write(blob);
        await writable.close();

        showToast(`SAVED TO DESKTOP/BOARDS/${filename}`);
        return;
      } catch (err) {
        if (err.name === "AbortError") return;
        boardsDirHandle = null;
      }
    }

    // Fallback download for browsers without File System Access API
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    showToast(`DOWNLOADED ${filename}`);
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

  // Freehand drawing on base canvas & deselecting floating objects
  canvas.addEventListener("pointerdown", (e) => {
    selectItem(null);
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
      ctx.strokeStyle = getColorCss();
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

  // Import Image button & drag-and-drop image support
  importBtn.addEventListener("click", () => importInput.click());
  importInput.addEventListener("change", () => {
    Array.from(importInput.files || []).forEach(readImageFile);
    importInput.value = "";
  });

  overlay.addEventListener("dragover", (e) => e.preventDefault());
  overlay.addEventListener("drop", (e) => {
    e.preventDefault();
    Array.from(e.dataTransfer?.files || []).forEach(readImageFile);
  });

  // Add editable text box button
  addTextBtn.addEventListener("click", () => addTextObject("", true));

  // Save PNG button
  saveBtn.addEventListener("click", savePngToBoards);

  // Clipboard Paste: Images or Text as draggable, resizable, editable objects
  window.addEventListener("paste", (e) => {
    if (overlay.classList.contains("hidden")) return;

    const active = document.activeElement;
    if (
      active &&
      (active.tagName === "INPUT" || active.tagName === "TEXTAREA" || active.isContentEditable)
    ) {
      return; // Allow normal text pasting while typing inside an editable text box
    }

    const items = Array.from(e.clipboardData?.items || []);
    const imageItem = items.find((item) => item.type.startsWith("image/"));

    if (imageItem) {
      e.preventDefault();
      const file = imageItem.getAsFile();
      if (file) readImageFile(file);
      return;
    }

    const pastedText = e.clipboardData?.getData("text/plain");
    if (pastedText && pastedText.trim().length > 0) {
      e.preventDefault();
      addTextObject(pastedText, false);
    }
  });

  // Keyboard shortcuts while whiteboard is open
  window.addEventListener("keydown", (e) => {
    if (overlay.classList.contains("hidden") || !selectedItem) return;

    if (e.key === "Escape") {
      exitTextEditing(selectedItem);
      selectItem(null);
      return;
    }

    if ((e.key === "Delete" || e.key === "Backspace") && !selectedItem.classList.contains("editing")) {
      e.preventDefault();
      selectedItem.remove();
      selectedItem = null;
    }
  });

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
    ctx.fillStyle = getBgHex();
    ctx.fillRect(0, 0, canvas.width, canvas.height);
  });

  clearBtn.addEventListener("click", clearBoard);

  openBtn.addEventListener("click", () => {
    overlay.classList.remove("hidden");
    overlay.setAttribute("aria-hidden", "false");
    requestAnimationFrame(resizeCanvas);
  });

  exitBtn.addEventListener("click", () => {
    selectItem(null);
    overlay.classList.add("hidden");
    overlay.setAttribute("aria-hidden", "true");
  });

  window.addEventListener("resize", () => {
    if (!overlay.classList.contains("hidden")) resizeCanvas();
  });

  updateSwatch();
}
