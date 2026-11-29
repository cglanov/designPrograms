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

export async function initPrograms({ setStatus, showError }) {
  const selectEl = document.getElementById("program-select");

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
    selectEl.replaceChildren();

    const placeholder = document.createElement("option");
    placeholder.value = "";
    placeholder.textContent = `PROGRAMS (${programs.length}) ▾`;
    selectEl.appendChild(placeholder);

    programs.forEach((item, idx) => {
      const opt = document.createElement("option");
      opt.value = item.url;
      opt.textContent = `[${String(idx + 1).padStart(2, "0")}] ${item.label}`;
      selectEl.appendChild(opt);
    });

    selectEl.addEventListener("change", () => {
      const url = selectEl.value;
      if (!url) return;
      window.open(url, "_blank", "noopener,noreferrer");
      selectEl.selectedIndex = 0;
    });

    setStatus(`READY. ${programs.length} PROGRAM(S) LOADED.`);
  } catch (err) {
    selectEl.innerHTML = `<option value="">PROGRAMS UNAVAILABLE</option>`;
    showError(err.message);
  }
}
