import { initPrograms } from "./programs.js";
import { initClockTimer } from "./clockTimer.js";
import { initTracker } from "./tracker.js";
import { initRoster } from "./roster.js";
import { initAudio } from "./audio.js";
import { initWhiteboard } from "./whiteboard.js";
import { preloadTrackerPdf } from "./pdfTracker.js";
import { initLayout } from "./layout.js";

const AESTHETIC_STORAGE_KEY = "designDashboard.aesthetic.v1";
const errorBox = document.getElementById("error-box");

function setStatus() {
  // Status banner intentionally omitted from top bar
}

function showError(message) {
  errorBox.style.display = "block";
  errorBox.textContent = `[ERR] ${message}`;
}

function initAestheticToggle() {
  const btn1985 = document.getElementById("theme-1985-btn");
  const btn1997 = document.getElementById("theme-1997-btn");
  if (!btn1985 || !btn1997) return;

  function applyAesthetic(era) {
    const is1997 = era === "1997";
    document.body.classList.toggle("theme-1997", is1997);
    btn1985.classList.toggle("active", !is1997);
    btn1997.classList.toggle("active", is1997);
    try {
      localStorage.setItem(AESTHETIC_STORAGE_KEY, is1997 ? "1997" : "1985");
    } catch {
      // Ignore storage errors in restricted contexts
    }
  }

  let savedEra = "1985";
  try {
    const raw = localStorage.getItem(AESTHETIC_STORAGE_KEY);
    if (raw === "1997") savedEra = "1997";
  } catch {
    savedEra = "1985";
  }
  applyAesthetic(savedEra);

  btn1985.addEventListener("click", () => applyAesthetic("1985"));
  btn1997.addEventListener("click", () => applyAesthetic("1997"));
}

async function boot() {
  initAestheticToggle();
  initLayout({ setStatus });
  initClockTimer();
  initTracker();
  initAudio();
  initWhiteboard();

  await Promise.all([
    initPrograms({ setStatus, showError }),
    initRoster({ setStatus, showError }),
    preloadTrackerPdf()
  ]);
}

boot();
