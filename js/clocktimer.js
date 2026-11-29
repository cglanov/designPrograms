import { CONFIG } from "./config.js";
import { state, emit, on, setPercent, getActivePeriod, to24Hour } from "./state.js";

const pad = (n) => String(n).padStart(2, "0");

export function initClockTimer() {
  const clockEl = document.getElementById("hud-clock");
  const periodEl = document.getElementById("hud-period");
  const remainingEl = document.getElementById("hud-remaining");
  const timerEl = document.getElementById("hud-timer");
  const graceInput = document.getElementById("timer-grace");
  const toggleBtn = document.getElementById("timer-toggle-btn");
  const resetBtn = document.getElementById("timer-reset-btn");

  let lastPeriodName = null;
  let timerRunning = false;
  let elapsedSeconds = 0;

  function renderClock() {
    const now = new Date();
    const h = now.getHours();
    const m = now.getMinutes();
    const s = now.getSeconds();
    const amPm = h >= 12 ? "PM" : "AM";
    const displayH = h % 12 || 12;

    clockEl.textContent = `${pad(displayH)}:${pad(m)} ${amPm}`;

    const active = getActivePeriod(now);
    const activeName = active ? active.name : null;

    if (lastPeriodName !== null && activeName !== lastPeriodName) {
      setPercent(100);
    }
    if (activeName !== lastPeriodName) {
      lastPeriodName = activeName;
      state.activePeriod = active;
      emit("periodChanged", active);
    } else {
      state.activePeriod = active;
    }

    if (active) {
      let teacherText = "";
      if (state.selectedSchedule !== "All" && state.scheduleMap[state.selectedSchedule]) {
        const mapped =
          state.scheduleMap[state.selectedSchedule][active.name] ||
          state.scheduleMap[state.selectedSchedule][active.index];
        if (mapped) teacherText = ` // ${mapped}`;
      }
      periodEl.textContent = `${active.name}${teacherText}`;

      const endSecs = (to24Hour(active.endH) * 60 + active.endM) * 60;
      const nowSecs = h * 3600 + m * 60 + s;
      const diff = Math.max(0, endSecs - nowSecs);
      remainingEl.textContent = `${Math.floor(diff / 60)}m ${pad(diff % 60)}s left`;
    } else {
      periodEl.textContent = "NO ACTIVE PERIOD";
      remainingEl.textContent = "--";
    }
  }

  function renderTimer() {
    const mins = Math.floor(elapsedSeconds / 60);
    const secs = elapsedSeconds % 60;
    timerEl.textContent = `${pad(mins)}:${pad(secs)}`;

    const grace = Math.max(0, Number(graceInput.value) || 0);
    timerEl.classList.toggle("deducting", timerRunning && elapsedSeconds > grace);
    toggleBtn.textContent = timerRunning ? "[PAUSE]" : "[START]";
  }

  function tickTimer() {
    if (!timerRunning) return;
    elapsedSeconds += 1;

    const grace = Math.max(0, Number(graceInput.value) || 0);
    if (elapsedSeconds > grace) {
      setPercent(state.percent - CONFIG.tracker.deductPerSecond);
    }
    renderTimer();
  }

  toggleBtn.addEventListener("click", () => {
    timerRunning = !timerRunning;
    renderTimer();
  });

  resetBtn.addEventListener("click", () => {
    timerRunning = false;
    elapsedSeconds = 0;
    renderTimer();
  });

  on("filterChanged", renderClock);

  renderClock();
  renderTimer();
  setInterval(() => {
    renderClock();
    tickTimer();
  }, 1000);
}
