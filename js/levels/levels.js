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
  let bgCanvas = null;
  const mechanic = createCollimatorMechanic(config);

  const isOnPath = (col, row) => {
    return row >= 12 && row <= 14 && col >= 2 && col <= COLS - 3;
  };

  const ensureBgCache = (width, height) => {
    if (bgCanvas) return bgCanvas;
    bgCanvas = document.createElement("canvas");
    bgCanvas.width = width;
    bgCanvas.height = height;
    const bctx = bgCanvas.getContext("2d");
    bctx.imageSmoothingEnabled = false;
    for (let row = PLAY_TOP_ROW; row < ROWS; row++) {
      for (let col = 0; col < COLS; col++) {
        const isBorder =
          row === PLAY_TOP_ROW ||
          row === ROWS - 1 ||
          col === 0 ||
          col === COLS - 1;
        if (isBorder) {
          drawTileWall(bctx, col, row, config.theme);
        } else if (isOnPath(col, row)) {
          drawTilePath(bctx, col, row, config.theme);
        } else {
          drawTileFloor(bctx, col, row, config.theme);
        }
      }
    }
    return bgCanvas;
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

      // 2. Cached static tile grid (single drawImage blit per frame)
      ctx.drawImage(ensureBgCache(game.width, game.height), 0, 0);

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

      // 5. Optional guided instruction banner (respects Settings toggle)
      if (config.renderGuide && (!game.settings || game.settings.showGuides)) {
        config.renderGuide(ctx, game, mechanic, time);
      }
    },

    getState() {
      return mechanic.getState();
    },

    destroy() {},
  };
}

export const LEVELS = [
  createLevel({
    id: 1,
    name: "Glacier Research Station",
    beamCount: 2,
    beamSpacing: 88,
    slitH: 48,
    timeLimit: 60,
    temperature: { minC: -5, maxC: 20, period: 22 },
    icebergs: [
      { x: 380, y: 250, w: 24, h: 52, speed: 30, range: 70, phase: 0 },
    ],
    theme: {
      sky: ["#0c2340", "#163b63", "#235784", "#4a8ab5"],
      horizon: "#c7e5f5",
      floorA: "#1c4a63",
      floorB: "#184057",
      floorDetail: "#2d6a8c",
      pathA: "#4c7a94",
      pathB: "#426c85",
      pathEdge: "#2d4e63",
      wallBase: "#475569",
      wallTop: "#cbd5e1",
      wallShade: "#1e293b",
      accent: "#38bdf8",
    },
    renderGuide(ctx, game, mechanic) {
      const state = mechanic.getState();
      let msg = "";
      let badge = "GUIDE";

      if (state.levelStatus === "COMPLETE") {
        badge = "DONE";
        msg = "Station online! Press SPACE or Next Level to continue.";
      } else if (state.collimatorState === "MISALIGNED") {
        badge = "STEP 1";
        msg = "Press W/S or A/D (or click inside the arena) to level the parallel beams.";
      } else if (state.collimatorState === "PARTIAL") {
        badge = "STEP 2";
        msg = "Almost aligned! Fine-tune the tilt until the beams glow cyan.";
      } else {
        badge = "STEP 3";
        msg = "Hold steady between the slow iceberg drifts to fill both apertures.";
      }

      const barW = 620;
      const barX = Math.round((game.width - barW) / 2);
      const barY = 442;
      ctx.fillStyle = "rgba(2, 6, 23, 0.86)";
      ctx.fillRect(barX, barY, barW, 30);
      ctx.strokeStyle = state.levelStatus === "COMPLETE" ? "#34d399" : "#38bdf8";
      ctx.lineWidth = 2;
      ctx.strokeRect(barX, barY, barW, 30);

      ctx.fillStyle = state.levelStatus === "COMPLETE" ? "#34d399" : "#38bdf8";
      ctx.font = "700 12px monospace";
      ctx.textAlign = "left";
      ctx.fillText(badge, barX + 12, barY + 19);

      ctx.fillStyle = "#f8fafc";
      ctx.font = "400 12px monospace";
      ctx.fillText(msg, barX + 76, barY + 19);
    },
  }),
  createLevel({
    id: 2,
    name: "Narrow Fjord Passage",
    beamCount: 3,
    beamSpacing: 62,
    slitH: 30,
    timeLimit: 55,
    hazard: { enabled: true, drainRate: 14, recoverRate: 10 },
    temperature: { minC: -15, maxC: 32, period: 14 },
    icebergs: [
      { x: 310, y: 225, w: 26, h: 64, speed: 58, range: 95, phase: 0.3 },
      { x: 500, y: 265, w: 26, h: 64, speed: 56, range: 90, phase: 2.0, direction: -1 },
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
    renderGuide(ctx, game, mechanic) {
      const state = mechanic.getState();
      if (state.levelStatus !== "ACTIVE") return;

      const isThermal = state.temperaturePhase === "THERMAL";
      const msg = isThermal
        ? "THERMAL phase: icebergs are smaller & slower — charge the 3 narrow apertures now!"
        : "Watch the counter-drifting icebergs: wait for THERMAL phases for wider fjord gaps.";

      const barW = 660;
      const barX = Math.round((game.width - barW) / 2);
      const barY = 442;
      ctx.fillStyle = "rgba(2, 6, 23, 0.84)";
      ctx.fillRect(barX, barY, barW, 28);
      ctx.strokeStyle = isThermal ? "#fb7185" : "#38bdf8";
      ctx.lineWidth = 2;
      ctx.strokeRect(barX, barY, barW, 28);

      ctx.fillStyle = isThermal ? "#fb7185" : "#38bdf8";
      ctx.font = "700 11px monospace";
      ctx.textAlign = "left";
      ctx.fillText(isThermal ? "WINDOW" : "TIP", barX + 12, barY + 18);

      ctx.fillStyle = "#f8fafc";
      ctx.font = "400 12px monospace";
      ctx.fillText(msg, barX + 68, barY + 18);
    },
  }),
  createLevel({
    id: 3,
    name: "Thermal Glacier Basin",
    beamCount: 3,
    beamSpacing: 60,
    slitH: 26,
    timeLimit: 55,
    hazard: { enabled: true, drainRate: 16, recoverRate: 10 },
    temperature: { minC: -28, maxC: 45, period: 11 },
    icebergs: [
      { x: 270, y: 215, w: 28, h: 68, speed: 74, range: 102, phase: 0 },
      { x: 445, y: 265, w: 28, h: 68, speed: 78, range: 105, phase: 1.9, direction: -1 },
    ],
    vents: [
      { x: 355, w: 38, h: 250, period: 7, activeDuty: 0.45, phase: 0 },
      { x: 565, w: 38, h: 220, period: 6, activeDuty: 0.4, phase: 2.5 },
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
    renderGuide(ctx, game, mechanic) {
      const state = mechanic.getState();
      if (state.levelStatus !== "ACTIVE") return;

      const phase = state.temperaturePhase;
      const msg =
        phase === "THERMAL"
          ? "Basin expanding! Glaciers contract — watch integrity and lock beams!"
          : phase === "CRYO"
          ? "Deep freeze! Glaciers expand rapidly — keep beams clear to recover."
          : "Balance alignment through the thermal swing before integrity drains.";

      const barW = 660;
      const barX = Math.round((game.width - barW) / 2);
      const barY = 442;
      ctx.fillStyle = "rgba(2, 6, 23, 0.84)";
      ctx.fillRect(barX, barY, barW, 28);
      ctx.strokeStyle = "#fb923c";
      ctx.lineWidth = 2;
      ctx.strokeRect(barX, barY, barW, 28);

      ctx.fillStyle = "#fb923c";
      ctx.font = "700 11px monospace";
      ctx.textAlign = "left";
      ctx.fillText(phase, barX + 12, barY + 18);

      ctx.fillStyle = "#f8fafc";
      ctx.font = "400 12px monospace";
      ctx.fillText(msg, barX + 78, barY + 18);
    },
  }),
  createLevel({
    id: 4,
    name: "Iceberg Channel",
    beamCount: 4,
    beamSpacing: 54,
    slitH: 24,
    timeLimit: 50,
    hazard: { enabled: true, drainRate: 20, recoverRate: 8 },
    temperature: { minC: -28, maxC: 42, period: 9 },
    icebergs: [
      { x: 255, y: 225, w: 26, h: 62, speed: 88, range: 112, phase: 0.2 },
      { x: 405, y: 255, w: 28, h: 68, speed: 98, range: 102, phase: 1.7, direction: -1 },
      { x: 560, y: 235, w: 26, h: 60, speed: 86, range: 110, phase: 3.1 },
    ],
    vents: [
      { x: 330, w: 36, h: 250, period: 5.5, activeDuty: 0.48, phase: 0.8 },
      { x: 485, w: 36, h: 265, period: 5.0, activeDuty: 0.46, phase: 2.2 },
      { x: 625, w: 32, h: 190, period: 6.0, activeDuty: 0.42, phase: 3.7 },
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
    renderGuide(ctx, game, mechanic) {
      const state = mechanic.getState();
      if (state.levelStatus !== "ACTIVE") return;

      const msg =
        "4 beams through 3 drifting icebergs + thermal vents — hold steady in open channels!";
      const barW = 660;
      const barX = Math.round((game.width - barW) / 2);
      const barY = 442;
      ctx.fillStyle = "rgba(2, 6, 23, 0.84)";
      ctx.fillRect(barX, barY, barW, 28);
      ctx.strokeStyle = "#c084fc";
      ctx.lineWidth = 2;
      ctx.strokeRect(barX, barY, barW, 28);

      ctx.fillStyle = "#c084fc";
      ctx.font = "700 11px monospace";
      ctx.textAlign = "left";
      ctx.fillText("CHANNEL", barX + 12, barY + 18);

      ctx.fillStyle = "#f8fafc";
      ctx.font = "400 12px monospace";
      ctx.fillText(msg, barX + 78, barY + 18);
    },
  }),
  createLevel({
    id: 5,
    name: "Grand Fjord Challenge",
    isFinalLevel: true,
    beamCount: 4,
    beamSpacing: 52,
    slitH: 22,
    timeLimit: 48,
    hazard: { enabled: true, drainRate: 22, recoverRate: 8 },
    temperature: { minC: -30, maxC: 46, period: 8 },
    icebergs: [
      { x: 250, y: 220, w: 26, h: 64, speed: 98, range: 115, phase: 0 },
      { x: 390, y: 260, w: 28, h: 68, speed: 110, range: 112, phase: 1.5, direction: -1 },
      { x: 540, y: 230, w: 26, h: 64, speed: 102, range: 115, phase: 2.8 },
    ],
    vents: [
      { x: 315, w: 36, h: 255, period: 5.0, activeDuty: 0.48, phase: 0.4 },
      { x: 465, w: 36, h: 265, period: 4.8, activeDuty: 0.46, phase: 1.9 },
      { x: 615, w: 34, h: 210, period: 5.5, activeDuty: 0.44, phase: 3.2 },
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
    renderGuide(ctx, game, mechanic) {
      const state = mechanic.getState();
      if (state.levelStatus !== "ACTIVE") return;

      const msg =
        "FINAL STAGE — Lock all 4 narrow apertures against rapid icebergs, vents & thermal swings!";
      const barW = 680;
      const barX = Math.round((game.width - barW) / 2);
      const barY = 442;
      ctx.fillStyle = "rgba(2, 6, 23, 0.86)";
      ctx.fillRect(barX, barY, barW, 28);
      ctx.strokeStyle = "#fb7185";
      ctx.lineWidth = 2;
      ctx.strokeRect(barX, barY, barW, 28);

      ctx.fillStyle = "#fb7185";
      ctx.font = "700 11px monospace";
      ctx.textAlign = "left";
      ctx.fillText("FINAL", barX + 12, barY + 18);

      ctx.fillStyle = "#f8fafc";
      ctx.font = "400 12px monospace";
      ctx.fillText(msg, barX + 60, barY + 18);
    },
  }),
];
