import { CONFIG } from "./config.js";
import { state, on, emit } from "./state.js";
import { initLayout } from "./layout.js";
import { initRoster } from "./roster.js";
import { initPrograms } from "./programs.js";
import { initAudio } from "./audio.js";
import { initWhiteboard } from "./whiteboard.js";
import { initClockTimer } from "./clockTimer.js";
import { initTracker } from "./tracker.js";
import { initNotes } from "./notes.js";
import { preloadTrackerPdf } from "./pdfTracker.js";

function setStatus(msg) {
  console.log("[Status]", msg);
}

function showError(msg) {
  const errBox = document.getElementById("error-box");
  if (errBox) {
    errBox.textContent = `[SYSTEM ERROR] ${msg}`;
    errBox.style.display = "block";
  }
  console.error("[Dashboard Error]", msg);
}

function applyEraTheme(era, layoutController) {
  const body = document.body;
  body.classList.remove("theme-1985", "theme-1997", "theme-modern");

  if (era === "1997") {
    body.classList.add("theme-1997");
  } else if (era === "MODERN") {
    body.classList.add("theme-modern");
  } else {
    body.classList.add("theme-1985");
  }

  const buttons = document.querySelectorAll("[data-theme-choice]");
  buttons.forEach((btn) => {
    const choice = btn.dataset.themeChoice;
    btn.classList.toggle("active", choice === era);
  });

  if (layoutController?.setEra) {
    layoutController.setEra(era);
  }
}

function setupThemeToggle(layoutController) {
  const buttons = document.querySelectorAll("[data-theme-choice]");
  buttons.forEach((btn) => {
    btn.addEventListener("click", () => {
      const era = btn.dataset.themeChoice;
      applyEraTheme(era, layoutController);
    });
  });

  const currentEra = layoutController?.getEra?.() || "1985";
  applyEraTheme(currentEra, layoutController);
}

document.addEventListener("DOMContentLoaded", async () => {
  try {
    // 1. Initialize Canvas Workspace & Drag/Resize Layout Engine
    const layoutController = initLayout({ setStatus });

    // 2. Setup Aesthetic Era Switcher (1985 / 1997 / MODERN)
    setupThemeToggle(layoutController);

    // 3. Boot Synchronous Widgets
    initClockTimer();
    initTracker();
    initAudio();
    initWhiteboard();
    initNotes();

    // 4. Boot Async Data Loaders (Passing required { setStatus, showError } handlers)
    await Promise.all([
      initRoster({ setStatus, showError }),
      initPrograms({ setStatus, showError }),
      preloadTrackerPdf()
    ]);

    console.log("Dashboard system initialized successfully.");
  } catch (err) {
    showError(err.message || "An unexpected error occurred during startup.");
  }
});
