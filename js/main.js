import { GameLoop } from "./engine/gameLoop.js";
import { LevelManager } from "./engine/levelManager.js";
import { LEVELS } from "./levels/levels.js";
import { loadSave, writeSave, resetSave } from "./engine/storage.js";
import { createAudioEngine } from "./engine/audio.js";

const save = loadSave();
const audio = createAudioEngine(save.settings);

const canvas = document.getElementById("game-canvas");
const ctx = canvas.getContext("2d");

const hudLevel = document.getElementById("hud-level");
const hudLevelName = document.getElementById("hud-level-name");
const hudScore = document.getElementById("hud-score");
const hudTime = document.getElementById("hud-time");
const hudProgress = document.getElementById("hud-progress");
const hudTemp = document.getElementById("hud-temp");
const hudIntegrity = document.getElementById("hud-integrity");
const hudFps = document.getElementById("hud-fps");
const hudFpsGroup = hudFps.closest(".hud-group");

const btnMenu = document.getElementById("btn-menu");
const btnPrev = document.getElementById("btn-prev");
const btnPause = document.getElementById("btn-pause");
const btnRestart = document.getElementById("btn-restart");
const btnNext = document.getElementById("btn-next");

const screens = {
  play: document.getElementById("screen-play"),
  levels: document.getElementById("screen-levels"),
  howto: document.getElementById("screen-howto"),
  settings: document.getElementById("screen-settings"),
};
const menuBestScore = document.getElementById("menu-best-score");
const levelGrid = document.getElementById("level-grid");
const settingGuides = document.getElementById("setting-guides");
const settingFps = document.getElementById("setting-fps");
const settingMusic = document.getElementById("setting-music");
const settingMusicVol = document.getElementById("setting-music-vol");
const settingSfx = document.getElementById("setting-sfx");
const settingSfxVol = document.getElementById("setting-sfx-vol");

let interactQueued = false;
let clickTarget = null;
const pointer = {
  x: 0,
  y: 0,
  inside: false,
};

const input = {
  up: false,
  down: false,
  left: false,
  right: false,
  sprint: false,
  pointer,
  hasKeyboardMove() {
    return input.up || input.down || input.left || input.right;
  },
  consumeInteract() {
    if (!interactQueued) return false;
    interactQueued = false;
    return true;
  },
  consumeClick() {
    if (!clickTarget) return null;
    const t = clickTarget;
    clickTarget = null;
    return t;
  },
};

function getCanvasPoint(event) {
  const rect = canvas.getBoundingClientRect();
  const scaleX = canvas.width / rect.width;
  const scaleY = canvas.height / rect.height;
  return {
    x: (event.clientX - rect.left) * scaleX,
    y: (event.clientY - rect.top) * scaleY,
  };
}

function resetHeldKeys() {
  input.up = false;
  input.down = false;
  input.left = false;
  input.right = false;
  input.sprint = false;
}

const gameContext = {
  canvas,
  ctx,
  width: canvas.width, // 800
  height: canvas.height, // 500
  score: 0,
  settings: save.settings,
  audio,
  input,
  addScore(amount) {
    gameContext.score += amount;
    hudScore.textContent = String(gameContext.score);
    if (gameContext.score > save.bestScore) {
      save.bestScore = gameContext.score;
      menuBestScore.textContent = `Best Score: ${save.bestScore}`;
      writeSave(save);
    }
  },
  nextLevel() {
    levelManager.nextLevel();
  },
  unlockNextLevel() {
    if (levelManager.unlockNext()) {
      save.unlockedCount = levelManager.unlockedCount;
      writeSave(save);
    }
    const id = levelManager.currentIndex + 1;
    if (gameContext.score > (save.levelBest[id] || 0)) {
      save.levelBest[id] = gameContext.score;
      writeSave(save);
    }
  },
  onVictory() {
    const id = levelManager.currentIndex + 1;
    if (gameContext.score > (save.levelBest[id] || 0)) {
      save.levelBest[id] = gameContext.score;
    }
    writeSave(save);
  },
};

const levelManager = new LevelManager(LEVELS, gameContext, (level, index, total) => {
  hudLevel.textContent = `${index + 1} / ${total}`;
  hudLevelName.textContent = level.name;
  hudLevelName.style.color = level.accent;
  hudScore.textContent = String(gameContext.score);
  btnNext.disabled = !levelManager.isUnlocked(index + 1);
  btnNext.textContent = levelManager.isUnlocked(index + 1)
    ? "Next Level"
    : "Next (Locked)";
});

function syncLiveHud() {
  const lvl = levelManager.currentLevel;
  if (!lvl || typeof lvl.getState !== "function") return;
  const s = lvl.getState();

  const timeText = s.timeRemaining !== null ? `${s.timeRemaining}s` : "--";
  if (hudTime.textContent !== timeText) hudTime.textContent = timeText;
  hudTime.className =
    s.timeRemaining !== null && s.timeRemaining <= 10
      ? "value hud-danger"
      : "value";

  const progText = `${s.lockedCount} / ${s.totalApertures}`;
  if (hudProgress.textContent !== progText) hudProgress.textContent = progText;
  hudProgress.className =
    s.lockedCount === s.totalApertures ? "value hud-ok" : "value";

  const tempText = `${s.temperatureC}°C ${s.temperaturePhase}`;
  if (hudTemp.textContent !== tempText) hudTemp.textContent = tempText;
  hudTemp.className =
    s.temperaturePhase === "CRYO"
      ? "value hud-cryo"
      : s.temperaturePhase === "THERMAL"
      ? "value hud-danger"
      : "value hud-ok";

  const intText = s.integrity !== null ? `${s.integrity}%` : "SAFE";
  if (hudIntegrity.textContent !== intText) hudIntegrity.textContent = intText;
  hudIntegrity.className =
    s.integrity === null
      ? "value hud-ok"
      : s.integrity < 40
      ? "value hud-danger"
      : s.blockedBeams > 0
      ? "value hud-warn"
      : "value hud-ok";
}

const gameLoop = new GameLoop({
  update(dt) {
    levelManager.update(dt);
    syncLiveHud();
  },
  render() {
    ctx.clearRect(0, 0, gameContext.width, gameContext.height);
    levelManager.render(ctx);

    if (gameLoop.paused) {
      ctx.fillStyle = "rgba(2, 6, 23, 0.55)";
      ctx.fillRect(0, 0, gameContext.width, gameContext.height);
      ctx.fillStyle = "#f8fafc";
      ctx.font = "700 32px system-ui, sans-serif";
      ctx.textAlign = "center";
      ctx.fillText("PAUSED", gameContext.width / 2, gameContext.height / 2);
    }
  },
  onFpsUpdate(fps) {
    hudFps.textContent = String(fps);
  },
});

function togglePause() {
  const isPaused = gameLoop.togglePause();
  btnPause.textContent = isPaused ? "Resume" : "Pause";
}

btnPrev.addEventListener("click", () => levelManager.previousLevel());
btnNext.addEventListener("click", () => levelManager.nextLevel());
btnRestart.addEventListener("click", () => levelManager.restartLevel());
btnPause.addEventListener("click", togglePause);

window.addEventListener("keydown", (event) => {
  const key = event.key.toLowerCase();
  if (
    event.key === "ArrowUp" ||
    event.key === "ArrowDown" ||
    event.key === "ArrowLeft" ||
    event.key === "ArrowRight" ||
    event.code === "Space"
  ) {
    event.preventDefault();
  }

  if (key === "w" || key === "arrowup") input.up = true;
  if (key === "s" || key === "arrowdown") input.down = true;
  if (key === "a" || key === "arrowleft") input.left = true;
  if (key === "d" || key === "arrowright") input.right = true;
  if (key === "shift") input.sprint = true;
  if (key === "e" || key === "enter") interactQueued = true;

  if (key >= "1" && key <= "5") {
    levelManager.loadLevel(Number(key) - 1);
  } else if (key === "p") {
    togglePause();
  } else if (key === "r") {
    levelManager.restartLevel();
  } else if (event.code === "Space") {
    levelManager.nextLevel();
  }
});

window.addEventListener("keyup", (event) => {
  const key = event.key.toLowerCase();
  if (key === "w" || key === "arrowup") input.up = false;
  if (key === "s" || key === "arrowdown") input.down = false;
  if (key === "a" || key === "arrowleft") input.left = false;
  if (key === "d" || key === "arrowright") input.right = false;
  if (key === "shift") input.sprint = false;
});

window.addEventListener("blur", resetHeldKeys);

canvas.addEventListener("mousemove", (event) => {
  const pt = getCanvasPoint(event);
  pointer.x = pt.x;
  pointer.y = pt.y;
  pointer.inside = true;
});

canvas.addEventListener("mouseleave", () => {
  pointer.inside = false;
});

canvas.addEventListener("mousedown", (event) => {
  if (event.button !== 0) return;
  const pt = getCanvasPoint(event);
  clickTarget = pt;
});

// Restore saved unlocks & settings
levelManager.unlockedCount = save.unlockedCount;
menuBestScore.textContent = `Best Score: ${save.bestScore}`;
settingGuides.checked = save.settings.showGuides;
settingFps.checked = save.settings.showFps;
settingMusic.checked = save.settings.musicEnabled;
settingMusicVol.value = String(save.settings.musicVolume);
settingSfx.checked = save.settings.sfxEnabled;
settingSfxVol.value = String(save.settings.sfxVolume);
hudFpsGroup.style.display = save.settings.showFps ? "flex" : "none";

function showScreen(name) {
  Object.entries(screens).forEach(([key, el]) => {
    el.classList.toggle("active", key === name);
  });
  if (name) {
    gameLoop.pause();
    btnPause.textContent = "Resume";
  } else {
    gameLoop.resume();
    btnPause.textContent = "Pause";
  }
}

function renderLevelSelect() {
  levelGrid.innerHTML = "";
  LEVELS.forEach((lvl, idx) => {
    const unlocked = levelManager.isUnlocked(idx);
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "level-tile";
    btn.disabled = !unlocked;
    const best = save.levelBest[lvl.id] || 0;
    btn.innerHTML = `<strong>${unlocked ? `${lvl.id}. ${lvl.name}` : `${lvl.id}. Locked`}</strong><span>${unlocked ? `Best: ${best}` : "Clear previous station"}</span>`;
    btn.addEventListener("click", () => {
      levelManager.loadLevel(idx);
      showScreen(null);
    });
    levelGrid.appendChild(btn);
  });
}

document.getElementById("menu-btn-play").addEventListener("click", () => {
  audio.startMusic();
  audio.playClick();
  levelManager.loadLevel(levelManager.currentIndex);
  showScreen(null);
});
document.getElementById("menu-btn-levels").addEventListener("click", () => {
  renderLevelSelect();
  showScreen("levels");
});
document.getElementById("menu-btn-howto").addEventListener("click", () => {
  showScreen("howto");
});
document.getElementById("menu-btn-settings").addEventListener("click", () => {
  showScreen("settings");
});
document.querySelectorAll(".btn-back").forEach((b) =>
  b.addEventListener("click", () => showScreen("play"))
);
btnMenu.addEventListener("click", () => {
  menuBestScore.textContent = `Best Score: ${save.bestScore}`;
  showScreen("play");
});

settingGuides.addEventListener("change", () => {
  save.settings.showGuides = settingGuides.checked;
  gameContext.settings.showGuides = settingGuides.checked;
  writeSave(save);
});
settingFps.addEventListener("change", () => {
  save.settings.showFps = settingFps.checked;
  hudFpsGroup.style.display = settingFps.checked ? "flex" : "none";
  writeSave(save);
});
settingMusic.addEventListener("change", () => {
  save.settings.musicEnabled = settingMusic.checked;
  audio.setMusicEnabled(settingMusic.checked);
  writeSave(save);
});
settingMusicVol.addEventListener("input", () => {
  save.settings.musicVolume = Number(settingMusicVol.value);
  audio.setMusicVolume(save.settings.musicVolume);
  writeSave(save);
});
settingSfx.addEventListener("change", () => {
  save.settings.sfxEnabled = settingSfx.checked;
  audio.setSfxEnabled(settingSfx.checked);
  writeSave(save);
});
settingSfxVol.addEventListener("input", () => {
  save.settings.sfxVolume = Number(settingSfxVol.value);
  audio.setSfxVolume(save.settings.sfxVolume);
  writeSave(save);
});
document.getElementById("btn-reset-save").addEventListener("click", () => {
  const fresh = resetSave();
  save.unlockedCount = fresh.unlockedCount;
  save.bestScore = fresh.bestScore;
  save.levelBest = fresh.levelBest;
  save.settings = fresh.settings;
  gameContext.score = 0;
  hudScore.textContent = "0";
  levelManager.unlockedCount = 1;
  levelManager.loadLevel(0);
  menuBestScore.textContent = "Best Score: 0";
  settingGuides.checked = true;
  settingFps.checked = true;
  hudFpsGroup.style.display = "flex";
});

// Start at Level 1 with the Play/Menu screen visible
levelManager.loadLevel(0);
gameLoop.start();
showScreen("play");
