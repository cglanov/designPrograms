import { CONFIG } from "./config.js";
import { state, on, setPercent, getTargetStudents } from "./state.js";

function parseUnitString(raw) {
  if (!raw) return null;
  const match = raw.trim().match(/^(\d+(?:\.\d+)?)\s*(.*)$/);
  if (!match) return null;
  return {
    maxUnits: parseFloat(match[1]),
    unitName: match[2].trim()
  };
}

function getCurrentClassUnits() {
  const { students } = getTargetStudents();
  for (const student of students) {
    if (student.classUnitsRaw) {
      const parsed = parseUnitString(student.classUnitsRaw);
      if (parsed) return parsed;
    }
  }
  return null;
}

export function initTracker() {
  const fillEl = document.getElementById("tracker-bar-fill");
  const percentEl = document.getElementById("tracker-percent");
  const unitsEl = document.getElementById("tracker-units");
  const decBtn = document.getElementById("tracker-dec-btn");
  const incBtn = document.getElementById("tracker-inc-btn");
  const resetBtn = document.getElementById("tracker-reset-btn");

  function render() {
    const pct = Math.round(state.percent);
    fillEl.style.width = `${state.percent}%`;
    fillEl.classList.toggle("low", pct <= 50 && pct > 25);
    fillEl.classList.toggle("critical", pct <= 25);
    percentEl.textContent = `${pct}%`;

    const unitInfo = getCurrentClassUnits();
    if (unitInfo) {
      const left = Math.round(unitInfo.maxUnits * (state.percent / 100));
      unitsEl.textContent = `${left} / ${unitInfo.maxUnits} ${unitInfo.unitName.toUpperCase()}`;
    } else {
      unitsEl.textContent = "SELECT CLASS FOR METEORS / BONUS BUCKS";
    }
  }

  decBtn.addEventListener("click", () => setPercent(state.percent - CONFIG.tracker.adjustUnit));
  incBtn.addEventListener("click", () => setPercent(state.percent + CONFIG.tracker.adjustUnit));
  resetBtn.addEventListener("click", () => setPercent(100));

  on("percentChanged", render);
  on("filterChanged", render);
  on("periodChanged", render);
  on("rosterLoaded", render);

  render();
}
