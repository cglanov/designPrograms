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

/**
 * Display global application errors in the top error box.
 * @param {string} msg 
 */
function showError(msg) {
  const errBox = document.getElementById("error-box");
  if (errBox) {
    errBox.textContent = `[SYSTEM ERROR] ${msg}`;
    errBox.style.display = "block";
  }
  console.error("[Dashboard Error]", msg);
}

/**
 * Updates the document body theme class and active button states.
 * @param {string} era - "1985", "1997", or "MODERN"
 * @param {Object} layoutController 
 */
function applyEraTheme(era, layoutController) {
  const body = document.body;
  
  // Remove existing era classes
  body.classList.remove("theme-1985", "theme-1997", "theme-modern");

  // Apply target era class
  if (era === "1997") {
    body.classList.add("theme-1997");
  } else if (era === "MODERN") {
    body.classList.add("theme-modern");
  } else {
    body.classList.add("theme-1985");
  }

  // Update button active state highlights
  const buttons = document.querySelectorAll("[data-theme-choice]");
  buttons.forEach((btn) => {
    const choice = btn.dataset.themeChoice;
    btn.classList.toggle("active", choice === era);
  });

  // Save selection in workspace state
  if (layoutController?.setEra) {
    layoutController.setEra(era);
  }
}

/**
 * Binds theme toggle button listeners across all three eras.
 * @param {Object} layoutController 
 */
function setupThemeToggle(layoutController) {
  const buttons = document.querySelectorAll("[data-theme-choice]");
  buttons.forEach((btn) => {
    btn.addEventListener("click", () => {
      const era = btn.dataset.themeChoice;
      applyEraTheme(era, layoutController);
    });
  });

  // Apply initial loaded era theme
  const currentEra = layoutController?.getEra?.() || "1985";
  applyEraTheme(currentEra, layoutController);
}

/**
 * Central Boot & Initialization Sequence
 */
document.addEventListener("DOMContentLoaded", async () => {
  try {
    // 1. Initialize Canvas Workspace & Drag/Resize Layout Engine
    const layoutController = initLayout({ setStatus: (msg) => console.log(msg) });

    // 2. Setup Aesthetic Era Switcher (1985 Phosphor / 1997 Web / 2020s Modern)
    setupThemeToggle(layoutController);

    // 3. Boot Dashboard Components & Widgets
    await initRoster();
    initPrograms();
    initAudio();
    initWhiteboard();
    initClockTimer();
    initTracker();
    
    // 4. Boot Class Notes Widget
    initNotes();

    console.log("Dashboard system initialized successfully.");
  } catch (err) {
    showError(err.message || "An unexpected error occurred during startup.");
  }
});
