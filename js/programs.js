import { CONFIG } from "./config.js";

function normalizeUrl(rawUrl) {
  return /^https?:\/\//i.test(rawUrl) ? rawUrl : `https://${rawUrl}`;
}

function parseSheetRows(rows) {
  const programs = [];
  for (const row of rows) {
    if (!row.c) continue;
    const programVal = row.c[0]?.v != null ? String(row.c[0].v).trim() : "";
    const urlVal = row.c[1]?.v != null ? String(row.c[1].v).trim() : "";
    if (!programVal || !urlVal) continue;
    if (programVal.toLowerCase() === "program" && urlVal.toLowerCase() === "url") continue;

    programs.push({ label: programVal, url: normalizeUrl(urlVal) });
  }
  return programs;
}

function createProgramButton(item, index) {
  const btn = document.createElement("button");
  btn.type = "button";
  btn.className = "program-btn";
  btn.title = `Open ${item.label} (${item.url})`;

  const leftWrap = document.createElement("span");
  leftWrap.className = "btn-left";

  const indexTag = document.createElement("span");
  indexTag.className = "btn-index";
  indexTag.textContent = `[${String(index + 1).padStart(2, "0")}]`;

  const labelText = document.createElement("span");
  labelText.className = "btn-label";
  labelText.textContent = item.label;

  const execTag = document.createElement("span");
  execTag.className = "btn-exec";
  execTag.textContent = "[↗]";

  leftWrap.append(indexTag, labelText);
  btn.append(leftWrap, execTag);

  btn.addEventListener("click", () => {
    window.open(item.url, "_blank", "noopener,noreferrer");
  });

  return btn;
}

export async function initPrograms({ setStatus, showError }) {
  const listEl = document.getElementById("program-list");

  try {
    const response = await fetch(CONFIG.programGvizUrl);
    if (!response.ok) throw new Error(`HTTP ${response.status} contacting Programs sheet.`);

    const rawText = await response.text();
    const start = rawText.indexOf("{");
    const end = rawText.lastIndexOf("}");
    if (start === -1 || end === -1) throw new Error("Malformed Google Sheets response.");

    const payload = JSON.parse(rawText.slice(start, end + 1));
    if (payload.status === "error") {
      throw new Error(payload.errors?.[0]?.detailed_message || "Spreadsheet access denied.");
    }

    const programs = parseSheetRows(payload.table?.rows || []);
    const fragment = document.createDocumentFragment();
    programs.forEach((item, idx) => fragment.appendChild(createProgramButton(item, idx)));
    listEl.replaceChildren(fragment);

    setStatus(`READY. ${programs.length} PROGRAM(S) LOADED.`);
  } catch (err) {
    showError(err.message);
  }
}
