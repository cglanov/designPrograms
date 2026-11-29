import { initPrograms } from "./programs.js";
import { initClockTimer } from "./clockTimer.js";
import { initTracker } from "./tracker.js";
import { initRoster } from "./roster.js";
import { initAudio } from "./audio.js";
import { initWhiteboard } from "./whiteboard.js";
import { preloadTrackerPdf } from "./pdfTracker.js";
import { initLayout } from "./layout.js";

const statusLine = document.getElementById("status-line");
const errorBox = document.getElementById("error-box");

function setStatus(message) {
  statusLine.textContent = `> ${message}`;
  const cursor = document.createElement("span");
  cursor.className = "cursor";
  statusLine.appendChild(cursor);
}

function showError(message) {
  setStatus("SYSTEM WARNING.");
  errorBox.style.display = "block";
  errorBox.textContent = `[ERR] ${message}`;
}

async function boot() {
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
