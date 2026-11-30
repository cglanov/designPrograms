import { initPrograms } from "./programs.js";
import { initClockTimer } from "./clockTimer.js";
import { initTracker } from "./tracker.js";
import { initRoster } from "./roster.js";
import { initAudio } from "./audio.js";
import { initWhiteboard } from "./whiteboard.js";
import { preloadTrackerPdf } from "./pdfTracker.js";
import { initLayout } from "./layout.js";

const errorBox = document.getElementById("error-box");

function setStatus() {
  // Status banner omitted from top bar
}

function showError(message) {
  errorBox.style.display = "block";
  errorBox.textContent = `[ERR] ${message}`;
}

function initAestheticToggle(layoutController) {
  const buttons = [
    document.getElementById("theme-1985-btn"),
    document.getElementById("theme-1997-btn"),
    document.getElementById("theme-modern-btn")
  ].filter(Boolean);

  if (buttons.length === 0) return;

  function applyAesthetic(era, persist = true) {
    const normalizedEra =
      era === "1997" || era === "MODERN" ? era : "1985";

    document.body.classList.toggle("theme-1997", normalizedEra === "1997");
    document.body.classList.toggle("theme-modern", normalizedEra === "MODERN");

    buttons.forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.themeChoice === normalizedEra);
    });

    if (persist && layoutController) {
      layoutController.setEra(normalizedEra);
    }
  }

  const initialEra = layoutController ? layoutController.getEra() : "1985";
  applyAesthetic(initialEra, false);

  buttons.forEach((btn) => {
    btn.addEventListener("click", () => {
      applyAesthetic(btn.dataset.themeChoice, true);
    });
  });
}

async function boot() {
  const layoutController = initLayout({ setStatus });
  initAestheticToggle(layoutController);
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
