import { GameLoop } from "./engine/gameLoop.js";
import { LevelManager } from "./engine/levelManager.js";
import { LEVELS } from "./levels/levels.js";

const canvas = document.getElementById("game-canvas");
const ctx = canvas.getContext("2d");

const hudLevel = document.getElementById("hud-level");
const hudLevelName = document.getElementById("hud-level-name");
const hudScore = document.getElementById("hud-score");
const hudFps = document.getElementById("hud-fps");

const btnPrev = document.getElementById("btn-prev");
const btnPause = document.getElementById("btn-pause");
const btnRestart = document.getElementById("btn-restart");
const btnNext = document.getElementById("btn-next");

const gameContext = {
  canvas,
  ctx,
  width: canvas.width, // 800
  height: canvas.height, // 500
  score: 0,
};

const levelManager = new LevelManager(LEVELS, gameContext, (level, index, total) => {
  hudLevel.textContent = `${index + 1} / ${total}`;
  hudLevelName.textContent = level.name;
  hudLevelName.style.color = level.accent;
  hudScore.textContent = String(gameContext.score);
});

const gameLoop = new GameLoop({
  update(dt) {
    levelManager.update(dt);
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
  if (key >= "1" && key <= "5") {
    levelManager.loadLevel(Number(key) - 1);
  } else if (key === "p") {
    togglePause();
  } else if (key === "r") {
    levelManager.restartLevel();
  } else if (event.code === "Space") {
    event.preventDefault();
    levelManager.nextLevel();
  }
});

// Start at Level 1 and launch the reusable game loop
levelManager.loadLevel(0);
gameLoop.start();
