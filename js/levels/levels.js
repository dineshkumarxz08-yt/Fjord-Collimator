import {
  TILE_SIZE,
  COLS,
  ROWS,
  SPRITE_PLAYER,
  SPRITE_GEM,
  SPRITE_CHEST_CLOSED,
  SPRITE_CHEST_OPEN,
  drawSprite,
  drawTileFloor,
  drawTilePath,
  drawTileWall,
  drawObstacle,
  drawPortal,
  drawSkyBackdrop,
} from "../engine/pixelArt.js";

const PLAY_TOP_ROW = 4; // Rows 0..3 are the pixel sky & horizon backdrop
const PLAY_LEFT = TILE_SIZE;
const PLAY_RIGHT = (COLS - 1) * TILE_SIZE;
const PLAY_TOP = (PLAY_TOP_ROW + 1) * TILE_SIZE;
const PLAY_BOTTOM = (ROWS - 1) * TILE_SIZE;

function rectsOverlap(a, b) {
  return (
    a.x < b.x + b.w &&
    a.x + a.w > b.x &&
    a.y < b.y + b.h &&
    a.y + a.h > b.y
  );
}

/**
 * Factory for creating a themed 2D pixel-art level with a clear play area,
 * solid obstacles, collectible gems, an interactive chest, and an exit portal.
 */
function createLevel(config) {
  let time = 0;
  let player = null;
  let gems = [];
  let chest = null;
  let obstacles = [];
  let portal = null;
  let particles = [];
  let chestPrompt = false;
  let moveTarget = null;
  let autoOpenChest = false;
  let hoverTarget = null;

  const pointInRect = (px, py, r, pad = 6) =>
    px >= r.x - pad &&
    px <= r.x + r.w + pad &&
    py >= r.y - pad &&
    py <= r.y + r.h + pad;

  const spawnParticles = (x, y, color, count = 8) => {
    for (let i = 0; i < count; i++) {
      const angle = (Math.PI * 2 * i) / count;
      const speed = 45 + (i % 3) * 28;
      particles.push({
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 20,
        life: 0.45,
        maxLife: 0.45,
        color,
      });
    }
  };

  const resetEntities = () => {
    time = 0;
    particles = [];
    chestPrompt = false;
    moveTarget = null;
    autoOpenChest = false;
    hoverTarget = null;

    player = {
      x: 72,
      y: 260,
      w: 20,
      h: 24,
      speed: 175,
      facing: 1,
    };

    obstacles = config.obstacles.map(([col, row, wCols, hRows]) => ({
      x: col * TILE_SIZE,
      y: row * TILE_SIZE,
      w: wCols * TILE_SIZE,
      h: hRows * TILE_SIZE,
    }));

    gems = config.gems.map(([col, row]) => ({
      x: col * TILE_SIZE + 4,
      y: row * TILE_SIZE + 4,
      w: 14,
      h: 14,
      collected: false,
    }));

    chest = {
      x: config.chest[0] * TILE_SIZE,
      y: config.chest[1] * TILE_SIZE,
      w: 28,
      h: 22,
      opened: false,
    };

    portal = {
      x: (COLS - 3) * TILE_SIZE,
      y: 12 * TILE_SIZE,
      w: 28,
      h: 48,
    };
  };

  const isOnPath = (col, row) => {
    // Horizontal main walkway connecting spawn to exit portal
    if (row >= 12 && row <= 14 && col >= 2 && col <= COLS - 3) return true;
    // Vertical spur toward the chest
    if (col >= config.chest[0] - 1 && col <= config.chest[0] + 1) {
      const minR = Math.min(13, config.chest[1]);
      const maxR = Math.max(13, config.chest[1]);
      if (row >= minR && row <= maxR) return true;
    }
    return false;
  };

  return {
    id: config.id,
    name: config.name,
    background: config.theme.sky[0],
    accent: config.theme.accent,

    init() {
      resetEntities();
    },

    update(dt, game) {
      time += dt;

      // Mouse click: target an interactive object or walk to a ground point
      const click = game.input ? game.input.consumeClick() : null;
      if (click) {
        const allGemsDone = gems.every((g) => g.collected);
        if (!chest.opened && pointInRect(click.x, click.y, chest, 8)) {
          moveTarget = { x: chest.x + chest.w / 2, y: chest.y + chest.h / 2 };
          autoOpenChest = true;
        } else if (allGemsDone && pointInRect(click.x, click.y, portal, 8)) {
          moveTarget = { x: portal.x + portal.w / 2, y: portal.y + portal.h / 2 };
          autoOpenChest = false;
        } else {
          const clickedGem = gems.find(
            (g) => !g.collected && pointInRect(click.x, click.y, g, 10)
          );
          moveTarget = clickedGem
            ? { x: clickedGem.x + clickedGem.w / 2, y: clickedGem.y + clickedGem.h / 2 }
            : {
                x: Math.max(PLAY_LEFT + 10, Math.min(PLAY_RIGHT - 10, click.x)),
                y: Math.max(PLAY_TOP + 12, Math.min(PLAY_BOTTOM - 12, click.y)),
              };
          autoOpenChest = false;
        }
      }

      // Mouse hover feedback for interactive objects
      hoverTarget = null;
      if (game.input && game.input.pointer.inside) {
        const { x: mx, y: my } = game.input.pointer;
        const allGemsDone = gems.every((g) => g.collected);
        if (!chest.opened && pointInRect(mx, my, chest, 8)) {
          hoverTarget = chest;
        } else if (allGemsDone && pointInRect(mx, my, portal, 8)) {
          hoverTarget = portal;
        } else {
          hoverTarget =
            gems.find((g) => !g.collected && pointInRect(mx, my, g, 10)) || null;
        }
        game.canvas.style.cursor = hoverTarget ? "pointer" : "crosshair";
      }

      // Movement input (WASD / Arrow keys cancel mouse moveTarget)
      let dx = 0;
      let dy = 0;
      const moveSpeed =
        player.speed * (game.input && game.input.sprint ? 1.45 : 1);

      if (game.input && game.input.hasKeyboardMove()) {
        moveTarget = null;
        autoOpenChest = false;
        if (game.input.left) dx -= 1;
        if (game.input.right) dx += 1;
        if (game.input.up) dy -= 1;
        if (game.input.down) dy += 1;
      } else if (moveTarget) {
        const tx = moveTarget.x - (player.x + player.w / 2);
        const ty = moveTarget.y - (player.y + player.h / 2);
        const dist = Math.hypot(tx, ty);
        if (dist <= 8) {
          moveTarget = null;
        } else {
          dx = tx / dist;
          dy = ty / dist;
        }
      }

      if (dx !== 0 || dy !== 0) {
        const len = Math.hypot(dx, dy);
        dx /= len;
        dy /= len;
        if (dx !== 0) player.facing = dx > 0 ? 1 : -1;

        const nextX = player.x + dx * moveSpeed * dt;
        const clampedX = Math.max(PLAY_LEFT, Math.min(PLAY_RIGHT - player.w, nextX));
        const testX = { ...player, x: clampedX };
        if (!obstacles.some((ob) => rectsOverlap(testX, ob))) {
          player.x = clampedX;
        }

        const nextY = player.y + dy * moveSpeed * dt;
        const clampedY = Math.max(PLAY_TOP, Math.min(PLAY_BOTTOM - player.h, nextY));
        const testY = { ...player, y: clampedY };
        if (!obstacles.some((ob) => rectsOverlap(testY, ob))) {
          player.y = clampedY;
        }
      }

      // Collect gems
      for (const gem of gems) {
        if (!gem.collected && rectsOverlap(player, gem)) {
          gem.collected = true;
          game.addScore(100);
          spawnParticles(gem.x + 7, gem.y + 7, config.theme.accent, 10);
        }
      }

      // Interactive chest proximity + [E]/[Enter] or click-to-open
      const nearChest =
        !chest.opened &&
        Math.hypot(
          player.x + player.w / 2 - (chest.x + chest.w / 2),
          player.y + player.h / 2 - (chest.y + chest.h / 2)
        ) < 52;
      chestPrompt = nearChest;

      const pressedInteract = game.input && game.input.consumeInteract();
      if (nearChest && (pressedInteract || autoOpenChest)) {
        chest.opened = true;
        chestPrompt = false;
        autoOpenChest = false;
        moveTarget = null;
        game.addScore(250);
        spawnParticles(chest.x + 14, chest.y + 8, "#fbbf24", 14);
      }

      // Exit portal unlocked once all gems are collected
      const allGemsCollected = gems.every((g) => g.collected);
      if (allGemsCollected && rectsOverlap(player, portal)) {
        game.nextLevel();
        return;
      }

      // Update pixel particles
      for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i];
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vy += 120 * dt;
        p.life -= dt;
        if (p.life <= 0) particles.splice(i, 1);
      }
    },

    render(ctx, game) {
      ctx.imageSmoothingEnabled = false;

      // 1. Stepped pixel sky & horizon silhouettes
      drawSkyBackdrop(ctx, game.width, config.theme, time);

      // 2. Play-area floor tiles, path tiles, and border walls
      for (let row = PLAY_TOP_ROW; row < ROWS; row++) {
        for (let col = 0; col < COLS; col++) {
          const isBorder =
            row === PLAY_TOP_ROW ||
            row === ROWS - 1 ||
            col === 0 ||
            col === COLS - 1;
          if (isBorder) {
            drawTileWall(ctx, col, row, config.theme);
          } else if (isOnPath(col, row)) {
            drawTilePath(ctx, col, row, config.theme);
          } else {
            drawTileFloor(ctx, col, row, config.theme);
          }
        }
      }

      // 3. Exit portal
      const allGemsCollected = gems.every((g) => g.collected);
      drawPortal(ctx, portal, config.theme, allGemsCollected, time);

      // 4. Solid pixel obstacles
      for (const ob of obstacles) {
        drawObstacle(ctx, ob, config.theme);
      }

      // 5. Interactive treasure chest
      const chestPalette = {
        B: "#3b2314",
        D: "#7c4a24",
        Y: "#fbbf24",
        W: "#fde68a",
        K: "#1e293b",
        G: "#10b981",
      };
      drawSprite(
        ctx,
        chest.opened ? SPRITE_CHEST_OPEN : SPRITE_CHEST_CLOSED,
        chestPalette,
        chest.x,
        chest.y,
        3
      );

      // 6. Collectible pixel gems
      const gemPalette = {
        W: "#f8fafc",
        C: config.theme.accent,
        D: config.theme.wallTop,
      };
      for (const gem of gems) {
        if (gem.collected) continue;
        const bob = Math.round(Math.sin(time * 4 + gem.x * 0.05) * 3);
        ctx.fillStyle = "rgba(0,0,0,0.22)";
        ctx.fillRect(gem.x + 2, gem.y + 14, 10, 4);
        drawSprite(ctx, SPRITE_GEM, gemPalette, gem.x, gem.y + bob, 3);
      }

      // 7. Hover highlight & mouse move-target reticle
      if (hoverTarget) {
        ctx.strokeStyle = "#fde68a";
        ctx.lineWidth = 2;
        ctx.strokeRect(
          Math.round(hoverTarget.x) - 4,
          Math.round(hoverTarget.y) - 4,
          hoverTarget.w + 8,
          hoverTarget.h + 8
        );
      }
      if (moveTarget) {
        const pulse = Math.round(Math.sin(time * 8) * 2);
        const tx = Math.round(moveTarget.x);
        const ty = Math.round(moveTarget.y);
        ctx.strokeStyle = "rgba(255, 255, 255, 0.85)";
        ctx.lineWidth = 2;
        ctx.strokeRect(tx - 6 - pulse, ty - 6 - pulse, 12 + pulse * 2, 12 + pulse * 2);
      }

      // 8. Player sprite
      const bob = Math.round(Math.sin(time * 6) * 1);
      ctx.fillStyle = "rgba(0,0,0,0.3)";
      ctx.fillRect(Math.round(player.x) + 2, Math.round(player.y) + 22, 16, 4);
      drawSprite(
        ctx,
        SPRITE_PLAYER,
        {
          H: "#f59e0b",
          S: "#fde68a",
          E: "#0f172a",
          T: config.theme.accent,
          P: "#1e293b",
          B: "#78350f",
        },
        player.x - 1,
        player.y + bob - 2,
        2.6
      );

      // 8. Pixel particles
      for (const p of particles) {
        ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
        ctx.fillStyle = p.color;
        ctx.fillRect(Math.round(p.x), Math.round(p.y), 4, 4);
      }
      ctx.globalAlpha = 1;

      // 9. Minimal top-banner HUD inside sky area
      ctx.fillStyle = "#f8fafc";
      ctx.font = "700 18px monospace";
      ctx.textAlign = "left";
      ctx.fillText(`LEVEL ${config.id}: ${config.name.toUpperCase()}`, 22, 30);

      const collectedCount = gems.filter((g) => g.collected).length;
      ctx.textAlign = "right";
      ctx.fillStyle = allGemsCollected ? "#34d399" : "#e2e8f0";
      ctx.font = "700 14px monospace";
      ctx.fillText(
        allGemsCollected
          ? `GEMS ${collectedCount}/${gems.length} · EXIT OPEN`
          : `GEMS ${collectedCount}/${gems.length}`,
        game.width - 22,
        30
      );

      ctx.fillStyle = "rgba(248,250,252,0.75)";
      ctx.font = "400 12px monospace";
      ctx.textAlign = "left";
      ctx.fillText("WASD/Arrows or Click: Move · Shift: Sprint · E/Enter/Click: Chest", 22, 52);

      // 10. Context prompt when next to the closed chest
      if (chestPrompt) {
        const px = Math.round(chest.x + chest.w / 2);
        const py = Math.round(chest.y - 10);
        ctx.fillStyle = "rgba(2, 6, 23, 0.85)";
        ctx.fillRect(px - 34, py - 16, 68, 18);
        ctx.fillStyle = "#fbbf24";
        ctx.font = "700 11px monospace";
        ctx.textAlign = "center";
        ctx.fillText("[E] OPEN", px, py - 3);
      }
    },

    destroy() {},
  };
}

export const LEVELS = [
  createLevel({
    id: 1,
    name: "Meadow",
    theme: {
      sky: ["#102a43", "#1e3a5f", "#2b5972", "#477f85"],
      horizon: "#164e3d",
      floorA: "#24593f",
      floorB: "#1f4f38",
      floorDetail: "#327352",
      pathA: "#a18a62",
      pathB: "#947e58",
      pathEdge: "#7a6646",
      wallBase: "#365314",
      wallTop: "#4d7c0f",
      wallShade: "#1a2e05",
      obstacleBase: "#475569",
      obstacleTop: "#64748b",
      obstacleShade: "#334155",
      accent: "#34d399",
    },
    obstacles: [
      [8, 8, 3, 2],
      [15, 17, 4, 2],
      [25, 8, 3, 3],
      [28, 18, 2, 2],
    ],
    gems: [
      [10, 12],
      [18, 8],
      [23, 18],
      [31, 10],
    ],
    chest: [19, 17],
  }),
  createLevel({
    id: 2,
    name: "Harbor",
    theme: {
      sky: ["#0c1f38", "#163254", "#1f4970", "#2f6b8f"],
      horizon: "#0f2c47",
      floorA: "#1d4e68",
      floorB: "#19445b",
      floorDetail: "#2b6f91",
      pathA: "#7c5c3e",
      pathB: "#6e5136",
      pathEdge: "#4e3824",
      wallBase: "#334155",
      wallTop: "#475569",
      wallShade: "#1e293b",
      obstacleBase: "#7c2d12",
      obstacleTop: "#9a3412",
      obstacleShade: "#431407",
      accent: "#38bdf8",
    },
    obstacles: [
      [10, 7, 2, 3],
      [16, 16, 3, 3],
      [23, 7, 4, 2],
      [30, 16, 2, 3],
    ],
    gems: [
      [8, 17],
      [15, 9],
      [22, 18],
      [32, 9],
    ],
    chest: [27, 7],
  }),
  createLevel({
    id: 3,
    name: "Canyon",
    theme: {
      sky: ["#2c120d", "#4a1f16", "#7c321d", "#b4532a"],
      horizon: "#4b1f14",
      floorA: "#8c4a2b",
      floorB: "#7d4125",
      floorDetail: "#a85d38",
      pathA: "#c28e5c",
      pathB: "#b58252",
      pathEdge: "#8f6239",
      wallBase: "#5c2516",
      wallTop: "#7c331e",
      wallShade: "#3b170e",
      obstacleBase: "#57534e",
      obstacleTop: "#78716c",
      obstacleShade: "#44403c",
      accent: "#fb923c",
    },
    obstacles: [
      [7, 16, 3, 2],
      [13, 8, 3, 2],
      [21, 15, 2, 4],
      [27, 8, 4, 2],
    ],
    gems: [
      [9, 8],
      [17, 18],
      [24, 9],
      [33, 17],
    ],
    chest: [14, 18],
  }),
  createLevel({
    id: 4,
    name: "Nebula",
    theme: {
      sky: ["#0f0721", "#1e103b", "#311b5c", "#4c2685"],
      horizon: "#1d1038",
      floorA: "#2a194a",
      floorB: "#241540",
      floorDetail: "#3e266b",
      pathA: "#4b3878",
      pathB: "#413069",
      pathEdge: "#2d204d",
      wallBase: "#1e1b4b",
      wallTop: "#4338ca",
      wallShade: "#0f0c29",
      obstacleBase: "#581c87",
      obstacleTop: "#7e22ce",
      obstacleShade: "#3b0764",
      accent: "#c084fc",
    },
    obstacles: [
      [9, 8, 2, 3],
      [14, 16, 4, 2],
      [22, 8, 3, 2],
      [28, 16, 3, 3],
    ],
    gems: [
      [12, 12],
      [19, 8],
      [25, 18],
      [33, 9],
    ],
    chest: [20, 17],
  }),
  createLevel({
    id: 5,
    name: "Summit",
    theme: {
      sky: ["#1a0d16", "#311524", "#542234", "#823244"],
      horizon: "#2b1320",
      floorA: "#3b2f3d",
      floorB: "#332836",
      floorDetail: "#544557",
      pathA: "#cbd5e1",
      pathB: "#b6c2d1",
      pathEdge: "#94a3b8",
      wallBase: "#4c1d2c",
      wallTop: "#9f1239",
      wallShade: "#2a0e17",
      obstacleBase: "#64748b",
      obstacleTop: "#cbd5e1",
      obstacleShade: "#334155",
      accent: "#fb7185",
    },
    obstacles: [
      [8, 7, 3, 2],
      [12, 16, 2, 3],
      [20, 8, 4, 2],
      [27, 16, 4, 2],
    ],
    gems: [
      [9, 18],
      [16, 9],
      [24, 18],
      [32, 8],
    ],
    chest: [31, 10],
  }),
];
