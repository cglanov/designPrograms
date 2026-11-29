import { CONFIG } from "./config.js";

function shuffleArray(arr) {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function playFallbackChime() {
  const AudioCtx = window.AudioContext || window.webkitAudioContext;
  if (!AudioCtx) return;
  const ctx = new AudioCtx();
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();

  osc.type = "sine";
  osc.frequency.setValueAtTime(880, ctx.currentTime);
  osc.frequency.exponentialRampToValueAtTime(660, ctx.currentTime + 0.35);

  gain.gain.setValueAtTime(0.25, ctx.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.6);

  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start();
  osc.stop(ctx.currentTime + 0.6);
}

export function initAudio() {
  const bellBtn = document.getElementById("bell-btn");
  const listEl = document.getElementById("ifthen-list");
  const stopBtn = document.getElementById("ifthen-stop-btn");
  const statusEl = document.getElementById("ifthen-status");

  const base = CONFIG.audioBasePath;
  const bellAudio = new Audio(`${base}${CONFIG.bellFile}`);

  let activeAudio = null;
  let pauseTimer = null;
  let runId = 0;

  bellBtn.addEventListener("click", () => {
    bellAudio.currentTime = 0;
    bellAudio.play().catch(() => playFallbackChime());
  });

  function stopSequence() {
    runId += 1;
    if (pauseTimer) {
      clearTimeout(pauseTimer);
      pauseTimer = null;
    }
    if (activeAudio) {
      activeAudio.pause();
      activeAudio.currentTime = 0;
      activeAudio = null;
    }
    statusEl.textContent = "IDLE // READY";
  }

  function playClip(src, currentRun) {
    return new Promise((resolve) => {
      if (currentRun !== runId) return resolve();

      const audio = new Audio(src);
      activeAudio = audio;

      audio.addEventListener("ended", () => {
        if (currentRun !== runId) return resolve();
        // Matches the original timing=3 spacer (2x clip duration silence)
        const gapMs = Math.max(400, (audio.duration || 1) * 2000);
        pauseTimer = setTimeout(resolve, gapMs);
      });

      audio.addEventListener("error", () => resolve());
      audio.play().catch(() => resolve());
    });
  }

  async function startIfThenSequence(thenIndex, label) {
    stopSequence();
    const currentRun = runId;

    const ifFiles = Array.from(
      { length: CONFIG.ifClipCount },
      (_, i) => `${base}if${i}.mp3`
    );
    const chosenIfs = shuffleArray(ifFiles).slice(0, 7);
    const thenFile = `${base}then${thenIndex}.mp3`;

    const sequence = [
      `${base}firstIf.mp3`,
      thenFile,
      ...chosenIfs.flatMap((ifFile) => [ifFile, thenFile]),
      `${base}finalIf.mp3`,
      thenFile
    ];

    statusEl.textContent = `PLAYING // IF ___, THEN {${label}}`;

    for (let i = 0; i < sequence.length; i++) {
      if (currentRun !== runId) return;
      statusEl.textContent = `PLAYING [${i + 1}/${sequence.length}] // ${label}`;
      await playClip(sequence[i], currentRun);
    }

    if (currentRun === runId) {
      statusEl.textContent = "COMPLETE // READY";
      activeAudio = null;
    }
  }

  CONFIG.ifLabels.forEach((label, index) => {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "term-btn ifthen-btn";
    btn.innerHTML = `<span>IF ___, THEN {${label}}</span><span class="dim">[▶]</span>`;
    btn.addEventListener("click", () => startIfThenSequence(index, label));
    listEl.appendChild(btn);
  });

  stopBtn.addEventListener("click", stopSequence);
}
