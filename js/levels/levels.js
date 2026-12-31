import {
  COLS,
  ROWS,
  drawTileFloor,
  drawTilePath,
  drawTileWall,
  drawSkyBackdrop,
} from "../engine/pixelArt.js";
import { createCollimatorMechanic } from "../engine/collimatorMechanic.js";

const PLAY_TOP_ROW = 4; // Rows 0..3 are the pixel sky & horizon backdrop

/**
 * Factory for creating a themed 2D pixel-art level driven by the modular
 * collimator alignment, parallel particle beam, target aperture,
 * temperature cycle, and moving iceberg mechanic.
 */
function createLevel(config) {
  let time = 0;
  const mechanic = createCollimatorMechanic(config);

  const isOnPath = (col, row) => {
    return row >= 12 && row <= 14 && col >= 2 && col <= COLS - 3;
  };

  return {
    id: config.id,
    name: config.name,
    background: config.theme.sky[0],
    accent: config.theme.accent,

    init() {
      time = 0;
      mechanic.reset();
    },

    update(dt, game) {
      time += dt;
      mechanic.update(dt, game);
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

      // 3. Modular collimator, beams, icebergs, apertures & temperature gauge
      mechanic.render(ctx, config.theme.accent, time);

      // 4. Minimal top-banner HUD inside sky area
      ctx.fillStyle = "#f8fafc";
      ctx.font = "700 18px monospace";
      ctx.textAlign = "left";
      ctx.fillText(`LEVEL ${config.id}: ${config.name.toUpperCase()}`, 22, 30);

      ctx.textAlign = "right";
      ctx.fillStyle = mechanic.isComplete ? "#34d399" : "#e2e8f0";
      ctx.font = "700 14px monospace";
      ctx.fillText(
        `APERTURES ${mechanic.lockedCount}/${mechanic.totalApertures}`,
        game.width - 22,
        30
      );

      ctx.fillStyle = "rgba(248,250,252,0.78)";
      ctx.font = "400 11px monospace";
      ctx.textAlign = "left";
      ctx.fillText(
        "W/S or Arrows: Align Rail · A/D: Tilt · Click: Aim · Shift: Fast",
        22,
        54
      );
    },

    destroy() {},
  };
}

export const LEVELS = [
  createLevel({
    id: 1,
    name: "Meadow",
    beamCount: 2,
    beamSpacing: 84,
    slitH: 38,
    temperature: { minC: -10, maxC: 30, period: 16 },
    icebergs: [
      { x: 340, y: 240, w: 26, h: 64, speed: 45, range: 95, phase: 0 },
    ],
    theme: {
      sky: ["#102a43", "#1e3a5f", "#2b5972", "#477f85"],
      horizon: "#164e3d",
      floorA: "#24593f",
      floorB: "#1f4f38",
      floorDetail: "#327352",
      pathA: "#3b5249",
      pathB: "#334740",
      pathEdge: "#263630",
      wallBase: "#365314",
      wallTop: "#4d7c0f",
      wallShade: "#1a2e05",
      accent: "#34d399",
    },
  }),
  createLevel({
    id: 2,
    name: "Harbor",
    beamCount: 3,
    beamSpacing: 68,
    slitH: 32,
    temperature: { minC: -15, maxC: 32, period: 14 },
    icebergs: [
      { x: 300, y: 220, w: 24, h: 58, speed: 60, range: 95, phase: 0.4 },
      { x: 490, y: 270, w: 24, h: 58, speed: 55, range: 85, phase: 2.1, direction: -1 },
    ],
    theme: {
      sky: ["#0c1f38", "#163254", "#1f4970", "#2f6b8f"],
      horizon: "#0f2c47",
      floorA: "#1d4e68",
      floorB: "#19445b",
      floorDetail: "#2b6f91",
      pathA: "#285873",
      pathB: "#234e66",
      pathEdge: "#183647",
      wallBase: "#334155",
      wallTop: "#475569",
      wallShade: "#1e293b",
      accent: "#38bdf8",
    },
  }),
  createLevel({
    id: 3,
    name: "Canyon",
    beamCount: 3,
    beamSpacing: 66,
    slitH: 28,
    temperature: { minC: -18, maxC: 42, period: 12 },
    icebergs: [
      { x: 270, y: 210, w: 26, h: 62, speed: 75, range: 100, phase: 0 },
      { x: 430, y: 260, w: 26, h: 60, speed: 80, range: 105, phase: 1.8, direction: -1 },
    ],
    theme: {
      sky: ["#2c120d", "#4a1f16", "#7c321d", "#b4532a"],
      horizon: "#4b1f14",
      floorA: "#6e3b23",
      floorB: "#61331e",
      floorDetail: "#874b2e",
      pathA: "#8a5436",
      pathB: "#7a4a2f",
      pathEdge: "#593521",
      wallBase: "#5c2516",
      wallTop: "#7c331e",
      wallShade: "#3b170e",
      accent: "#fb923c",
    },
  }),
  createLevel({
    id: 4,
    name: "Nebula",
    beamCount: 4,
    beamSpacing: 56,
    slitH: 26,
    temperature: { minC: -25, maxC: 35, period: 10 },
    icebergs: [
      { x: 260, y: 230, w: 24, h: 56, speed: 82, range: 110, phase: 0.2 },
      { x: 410, y: 250, w: 26, h: 64, speed: 92, range: 100, phase: 1.7, direction: -1 },
      { x: 560, y: 240, w: 24, h: 54, speed: 78, range: 108, phase: 3.1 },
    ],
    theme: {
      sky: ["#0f0721", "#1e103b", "#311b5c", "#4c2685"],
      horizon: "#1d1038",
      floorA: "#2a194a",
      floorB: "#241540",
      floorDetail: "#3e266b",
      pathA: "#3b2863",
      pathB: "#332257",
      pathEdge: "#251840",
      wallBase: "#1e1b4b",
      wallTop: "#4338ca",
      wallShade: "#0f0c29",
      accent: "#c084fc",
    },
  }),
  createLevel({
    id: 5,
    name: "Summit",
    beamCount: 4,
    beamSpacing: 54,
    slitH: 22,
    temperature: { minC: -30, maxC: 45, period: 8 },
    icebergs: [
      { x: 250, y: 220, w: 26, h: 64, speed: 95, range: 115, phase: 0 },
      { x: 390, y: 260, w: 28, h: 68, speed: 105, range: 110, phase: 1.5, direction: -1 },
      { x: 540, y: 230, w: 26, h: 62, speed: 100, range: 115, phase: 2.8 },
    ],
    theme: {
      sky: ["#1a0d16", "#311524", "#542234", "#823244"],
      horizon: "#2b1320",
      floorA: "#3b2f3d",
      floorB: "#332836",
      floorDetail: "#544557",
      pathA: "#4d3e52",
      pathB: "#433547",
      pathEdge: "#302633",
      wallBase: "#4c1d2c",
      wallTop: "#9f1239",
      wallShade: "#2a0e17",
      accent: "#fb7185",
    },
  }),
];
