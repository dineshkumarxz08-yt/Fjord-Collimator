/**
 * Pixel-art rendering helpers and sprite definitions for the 800x500 (40x25 tile) world.
 */

export const TILE_SIZE = 20;
export const COLS = 40;
export const ROWS = 25;

// Draw an ASCII pixel sprite at (x, y) with integer pixel scaling.
export function drawSprite(ctx, grid, palette, x, y, scale = 2) {
  const px = Math.round(x);
  const py = Math.round(y);
  for (let row = 0; row < grid.length; row++) {
    const line = grid[row];
    for (let col = 0; col < line.length; col++) {
      const ch = line[col];
      const color = palette[ch];
      if (!color) continue;
      ctx.fillStyle = color;
      ctx.fillRect(px + col * scale, py + row * scale, scale, scale);
    }
  }
}

export const SPRITE_PLAYER = [
  "..HHHH..",
  ".HHHHHH.",
  ".HSSSSH.",
  ".HSEESH.",
  "..SSSS..",
  ".TTTTTT.",
  "STTTTTTS",
  ".TTTTTT.",
  "..PPPP..",
  "..P..P..",
  "..B..B..",
];

export const SPRITE_GEM = [
  "..W..",
  ".WCW.",
  "WCCCW",
  ".DCD.",
  "..D..",
];

export const SPRITE_CHEST_CLOSED = [
  ".BBBBBBBB.",
  "BYYYYYYYYB",
  "BWWWWWWWWB",
  "BBBBKKBBBB",
  "BDDDKKDDDB",
  "BDDDDDDDDB",
  "BDDDDDDDDB",
  ".BBBBBBBB.",
];

export const SPRITE_CHEST_OPEN = [
  ".BBBBBBBB.",
  "BYYYYYYYYB",
  "BGGGGGGGB.",
  "BBBBBBBBBB",
  "BDDDDDDDDB",
  "BDDDDDDDDB",
  "BDDDDDDDDB",
  ".BBBBBBBB.",
];

export function drawTileFloor(ctx, col, row, theme) {
  const x = col * TILE_SIZE;
  const y = row * TILE_SIZE;
  const checker = (col + row) % 2 === 0;
  ctx.fillStyle = checker ? theme.floorA : theme.floorB;
  ctx.fillRect(x, y, TILE_SIZE, TILE_SIZE);

  // Deterministic subtle pixel speckle
  const hash = (col * 37 + row * 17) % 19;
  if (hash === 0) {
    ctx.fillStyle = theme.floorDetail;
    ctx.fillRect(x + 4, y + 6, 4, 2);
  } else if (hash === 7) {
    ctx.fillStyle = theme.floorDetail;
    ctx.fillRect(x + 12, y + 12, 2, 4);
  }
}

export function drawTilePath(ctx, col, row, theme) {
  const x = col * TILE_SIZE;
  const y = row * TILE_SIZE;
  ctx.fillStyle = (col + row) % 2 === 0 ? theme.pathA : theme.pathB;
  ctx.fillRect(x, y, TILE_SIZE, TILE_SIZE);

  ctx.fillStyle = theme.pathEdge;
  ctx.fillRect(x + 2, y + 2, 4, 2);
  ctx.fillRect(x + 12, y + 14, 4, 2);
}

export function drawTileWall(ctx, col, row, theme) {
  const x = col * TILE_SIZE;
  const y = row * TILE_SIZE;
  // Base block
  ctx.fillStyle = theme.wallBase;
  ctx.fillRect(x, y, TILE_SIZE, TILE_SIZE);
  // Top highlight cap
  ctx.fillStyle = theme.wallTop;
  ctx.fillRect(x, y, TILE_SIZE, 6);
  // Crisp pixel brick lines
  ctx.fillStyle = theme.wallShade;
  ctx.fillRect(x, y + 16, TILE_SIZE, 4);
  ctx.fillRect(x + 9, y + 6, 2, 10);
}

export function drawObstacle(ctx, ob, theme) {
  const x = Math.round(ob.x);
  const y = Math.round(ob.y);
  const w = ob.w;
  const h = ob.h;

  // Ground contact shadow
  ctx.fillStyle = "rgba(0, 0, 0, 0.28)";
  ctx.fillRect(x + 2, y + h - 4, w, 6);

  // Body
  ctx.fillStyle = theme.obstacleBase;
  ctx.fillRect(x, y, w, h);

  // Top highlight
  ctx.fillStyle = theme.obstacleTop;
  ctx.fillRect(x + 2, y + 2, w - 4, 8);

  // Lower shade
  ctx.fillStyle = theme.obstacleShade;
  ctx.fillRect(x, y + h - 8, w, 8);

  // Small pixel highlight dot
  ctx.fillStyle = theme.accent;
  ctx.fillRect(x + 6, y + 6, 4, 4);
}

export function drawPortal(ctx, portal, theme, unlocked, time) {
  const x = Math.round(portal.x);
  const y = Math.round(portal.y);
  const w = portal.w;
  const h = portal.h;

  // Stone archway pillars
  ctx.fillStyle = theme.wallShade;
  ctx.fillRect(x - 6, y - 6, w + 12, h + 10);
  ctx.fillStyle = theme.wallTop;
  ctx.fillRect(x - 6, y - 6, w + 12, 8);

  // Portal inner energy
  const pulse = Math.sin(time * (unlocked ? 6 : 2)) * 0.5 + 0.5;
  ctx.fillStyle = unlocked
    ? theme.accent
    : "rgba(15, 23, 42, 0.85)";
  ctx.fillRect(x, y + 2, w, h - 2);

  if (unlocked) {
    ctx.fillStyle = "rgba(255, 255, 255, 0.65)";
    const bandY = y + 6 + Math.floor(pulse * (h - 18));
    ctx.fillRect(x + 4, bandY, w - 8, 6);
  } else {
    ctx.fillStyle = "rgba(255, 255, 255, 0.18)";
    ctx.fillRect(x + 6, y + 10, w - 12, h - 20);
  }
}

export function drawSkyBackdrop(ctx, width, theme, time) {
  // 4 stepped pixel sky bands at the top (rows 0..3 -> 80px)
  const skyH = 80;
  ctx.fillStyle = theme.sky[0];
  ctx.fillRect(0, 0, width, 24);
  ctx.fillStyle = theme.sky[1];
  ctx.fillRect(0, 24, width, 20);
  ctx.fillStyle = theme.sky[2];
  ctx.fillRect(0, 44, width, 20);
  ctx.fillStyle = theme.sky[3];
  ctx.fillRect(0, 64, width, 16);

  // Subtle twinkling pixel stars / dust motes in upper sky
  for (let i = 0; i < 16; i++) {
    const sx = (i * 53 + 19) % width;
    const sy = 8 + ((i * 29) % 36);
    const bright = Math.sin(time * 2 + i) > 0.25;
    ctx.fillStyle = bright ? "rgba(255,255,255,0.65)" : "rgba(255,255,255,0.22)";
    ctx.fillRect(sx, sy, 2, 2);
  }

  // Distant stepped pixel horizon silhouettes
  ctx.fillStyle = theme.horizon;
  for (let x = 0; x < width; x += 40) {
    const h = 14 + (((x / 40) * 17) % 24);
    ctx.fillRect(x, skyH - h, 40, h);
    ctx.fillRect(x + 8, skyH - h - 8, 24, 8);
  }
}
