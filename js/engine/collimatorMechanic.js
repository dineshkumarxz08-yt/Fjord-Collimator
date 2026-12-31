/**
 * Modular, reusable game mechanic module:
 * - Temperature cycles (CRYO / NOMINAL / THERMAL)
 * - Collimator alignment (vertical position + beam tilt angle)
 * - Parallel particle beams (emit, spread when unaligned, collide)
 * - Moving icebergs (drift speed & size modulated by temperature)
 * - Target apertures (charge up when aligned parallel beams pass through)
 */

const PLAY_LEFT = 20;
const PLAY_RIGHT = 780;
const PLAY_TOP = 100;
const PLAY_BOTTOM = 480;

export function rectOverlap(a, b) {
  return (
    a.x < b.x + b.w &&
    a.x + a.w > b.x &&
    a.y < b.y + b.h &&
    a.y + a.h > b.y
  );
}

export function pointInBounds(x, y, bounds) {
  return (
    x >= bounds.left &&
    x <= bounds.right &&
    y >= bounds.top &&
    y <= bounds.bottom
  );
}

export function createTemperatureCycle(config = {}) {
  const minC = config.minC ?? -20;
  const maxC = config.maxC ?? 40;
  const period = config.period ?? 14; // seconds per full cycle

  let timer = 0;

  return {
    value: (minC + maxC) / 2,
    norm: 0.5,
    phase: "NOMINAL",
    minC,
    maxC,

    reset() {
      timer = 0;
      this.value = (minC + maxC) / 2;
      this.norm = 0.5;
      this.phase = "NOMINAL";
    },

    update(dt) {
      timer += dt;
      this.norm = 0.5 + 0.5 * Math.sin((timer / period) * Math.PI * 2);
      this.value = minC + (maxC - minC) * this.norm;
      if (this.norm < 0.33) this.phase = "CRYO";
      else if (this.norm > 0.67) this.phase = "THERMAL";
      else this.phase = "NOMINAL";
    },

    renderGauge(ctx, x, y, width = 150, height = 10) {
      // Frame
      ctx.fillStyle = "rgba(2, 6, 23, 0.85)";
      ctx.fillRect(x - 2, y - 2, width + 4, height + 4);

      // Stepped temperature gradient bar
      const fillW = Math.round(width * this.norm);
      ctx.fillStyle =
        this.phase === "CRYO"
          ? "#38bdf8"
          : this.phase === "THERMAL"
          ? "#fb7185"
          : "#34d399";
      ctx.fillRect(x, y, fillW, height);

      // Marker notch
      ctx.fillStyle = "#f8fafc";
      ctx.fillRect(x + fillW - 1, y - 2, 2, height + 4);

      ctx.font = "700 11px monospace";
      ctx.textAlign = "left";
      ctx.fillStyle = "#e2e8f0";
      ctx.fillText(
        `${Math.round(this.value)}°C ${this.phase}`,
        x,
        y - 5
      );
    },
  };
}

export function createIceberg(spec) {
  return {
    x: spec.x,
    baseY: spec.y,
    y: spec.y,
    baseW: spec.w ?? 26,
    baseH: spec.h ?? 64,
    w: spec.w ?? 26,
    h: spec.h ?? 64,
    speed: spec.speed ?? 70,
    range: spec.range ?? 80,
    phase: spec.phase ?? 0,
    direction: spec.direction ?? 1,
    state: "DRIFTING",
    hitByBeam: false,

    update(dt, tempNorm) {
      this.hitByBeam = false;
      // Colder temperature (low tempNorm) -> slightly larger & faster icebergs
      const sizeScale = 1.18 - tempNorm * 0.36;
      const speedScale = 1.25 - tempNorm * 0.45;
      this.w = Math.round(this.baseW * sizeScale);
      this.h = Math.round(this.baseH * sizeScale);

      this.state =
        tempNorm < 0.33
          ? "CRYO_FAST"
          : tempNorm > 0.67
          ? "THERMAL_SLOW"
          : "DRIFTING";

      this.phase += dt * (this.speed / Math.max(20, this.range)) * speedScale * this.direction;
      this.y = this.baseY + Math.sin(this.phase) * this.range;

      // Clamp to play area
      this.y = Math.max(PLAY_TOP + 6, Math.min(PLAY_BOTTOM - this.h - 6, this.y));
    },

    render(ctx) {
      const x = Math.round(this.x);
      const y = Math.round(this.y);
      // Contact shadow
      ctx.fillStyle = "rgba(0, 0, 0, 0.28)";
      ctx.fillRect(x + 3, y + 4, this.w, this.h);
      // Main ice body
      ctx.fillStyle = this.hitByBeam ? "#38bdf8" : "#0ea5e9";
      ctx.fillRect(x, y, this.w, this.h);
      // Crisp frosty top & left highlight
      ctx.fillStyle = "#e0f2fe";
      ctx.fillRect(x + 2, y + 2, this.w - 4, 8);
      ctx.fillStyle = "#bae6fd";
      ctx.fillRect(x + 2, y + 10, 4, this.h - 16);
      // Lower crystal shade
      ctx.fillStyle = "#0369a1";
      ctx.fillRect(x, y + this.h - 10, this.w, 10);
      // Outline pulse when blocking a beam
      if (this.hitByBeam) {
        ctx.strokeStyle = "#e0f2fe";
        ctx.lineWidth = 2;
        ctx.strokeRect(x - 1, y - 1, this.w + 2, this.h + 2);
      }
    },
  };
}

export function createThermalVent(spec) {
  let timer = spec.phase ?? 0;
  const period = spec.period ?? 6;
  const activeDuty = spec.activeDuty ?? 0.45;
  return {
    x: spec.x,
    y: PLAY_BOTTOM - (spec.h ?? 160),
    w: spec.w ?? 36,
    h: spec.h ?? 160,
    active: false,
    intensity: 0,
    hitByBeam: false,

    update(dt) {
      this.hitByBeam = false;
      timer = (timer + dt) % period;
      const frac = timer / period;
      this.active = frac < activeDuty;
      this.intensity = this.active
        ? Math.sin((frac / activeDuty) * Math.PI)
        : 0;
    },

    render(ctx, time) {
      const x = Math.round(this.x);
      // Vent grate on floor
      ctx.fillStyle = "#44403c";
      ctx.fillRect(x, PLAY_BOTTOM - 10, this.w, 10);
      ctx.fillStyle = this.active ? "#fb923c" : "#78716c";
      ctx.fillRect(x + 4, PLAY_BOTTOM - 8, this.w - 8, 4);

      // Rising steam/thermal plume when active
      if (this.intensity > 0.05) {
        const plumeH = Math.round(this.h * (0.55 + this.intensity * 0.45));
        const topY = PLAY_BOTTOM - plumeH;
        ctx.fillStyle = `rgba(251, 146, 60, ${(0.12 + this.intensity * 0.22).toFixed(2)})`;
        ctx.fillRect(x + 2, topY, this.w - 4, plumeH - 8);

        // Rising pixel steam flecks
        ctx.fillStyle = "rgba(254, 215, 170, 0.55)";
        for (let i = 0; i < 4; i++) {
          const sy = PLAY_BOTTOM - 16 - (((time * 90 + i * 38) % Math.max(20, plumeH - 16)));
          const sx = x + 6 + ((i * 11) % Math.max(8, this.w - 12));
          ctx.fillRect(Math.round(sx), Math.round(sy), 4, 4);
        }
      }
    },
  };
}

export function createTargetAperture(spec) {
  return {
    x: spec.x,
    y: spec.y, // center Y of the slit opening
    slitH: spec.slitH ?? 28,
    charge: 0,
    locked: false,
    receiving: false,
    state: "EMPTY",

    reset() {
      this.charge = 0;
      this.locked = false;
      this.receiving = false;
      this.state = "EMPTY";
    },

    update(dt, hitIntensity, hitJaw = false) {
      this.receiving = hitIntensity > 0;
      if (this.locked) {
        this.charge = 1;
        this.state = "LOCKED";
        return;
      }
      if (hitIntensity > 0) {
        this.charge = Math.min(1, this.charge + dt * (0.42 + hitIntensity * 0.48));
        this.state = this.charge >= 1 ? "LOCKED" : "CHARGING";
        if (this.charge >= 1) this.locked = true;
      } else {
        this.charge = Math.max(0, this.charge - dt * 0.14);
        this.state = hitJaw ? "BLOCKED" : this.charge > 0 ? "CHARGING" : "EMPTY";
      }
    },

    render(ctx, accent) {
      const x = Math.round(this.x);
      const top = Math.round(this.y - this.slitH / 2);
      const bot = Math.round(this.y + this.slitH / 2);

      // Upper & lower aperture jaws
      ctx.fillStyle = "#334155";
      ctx.fillRect(x - 6, top - 16, 16, 16);
      ctx.fillRect(x - 6, bot, 16, 16);
      ctx.fillStyle = "#64748b";
      ctx.fillRect(x - 6, top - 16, 16, 4);
      ctx.fillRect(x - 6, bot + 12, 16, 4);

      // Slit glow when receiving or locked
      ctx.fillStyle = this.locked
        ? "#34d399"
        : this.receiving
        ? accent
        : "rgba(15, 23, 42, 0.85)";
      ctx.fillRect(x - 2, top, 8, this.slitH);

      // Charge meter bar to the right of the aperture
      const barX = x + 14;
      const barH = this.slitH + 20;
      const barY = Math.round(this.y - barH / 2);
      ctx.fillStyle = "rgba(2, 6, 23, 0.85)";
      ctx.fillRect(barX, barY, 8, barH);
      const fillH = Math.round(barH * this.charge);
      ctx.fillStyle = this.locked ? "#34d399" : accent;
      ctx.fillRect(barX + 1, barY + barH - fillH, 6, fillH);
    },
  };
}

/**
 * Full self-contained collimator mechanic instance for a level.
 */
export function createCollimatorMechanic(config) {
  const beamCount = config.beamCount ?? 3;
  const beamSpacing = config.beamSpacing ?? 64;
  const collimatorX = 112;
  const emitterX = 52;
  const apertureX = 720;

  const tempCycle = createTemperatureCycle(config.temperature);
  let icebergs = [];
  let vents = [];
  let apertures = [];
  let particles = [];
  let beamLines = [];

  // Collimator state controlled by keyboard or mouse
  const collimator = {
    x: collimatorX,
    y: 290, // center Y
    angle: 0, // radians, 0 = perfectly parallel horizontal
    targetY: 290,
    targetAngle: 0,
    h: (beamCount - 1) * beamSpacing + 56,
  };

  let draggingCollimator = false;
  let allLocked = false;
  let failed = false;
  let completedHandled = false;
  let alignedScore = 0; // 0..1
  const timeLimit = config.timeLimit ?? null; // seconds (optional lose condition)
  const isFinalLevel = Boolean(config.isFinalLevel);
  let timeRemaining = timeLimit;
  let lastTimeBonus = 0;
  let lastIntegrityBonus = 0;
  let lastFinalBonus = 0;

  // Optional advanced hazard: thermal overload when beams are blocked
  const hazardCfg = config.hazard || { enabled: false };
  let integrity = 100; // 0..100%
  let failReason = ""; // "TIME" | "OVERLOAD" | ""
  let blockedBeamCount = 0;

  const spawnSpark = (x, y, color) => {
    particles.push({
      x,
      y,
      vx: -30 - Math.random() * 60,
      vy: (Math.random() - 0.5) * 90,
      life: 0.25,
      maxLife: 0.25,
      color,
    });
  };

  const reset = () => {
    tempCycle.reset();
    collimator.y = 290;
    collimator.angle = 0.08 * (config.id % 2 === 0 ? -1 : 1);
    collimator.targetY = collimator.y;
    collimator.targetAngle = collimator.angle;
    draggingCollimator = false;
    allLocked = false;
    failed = false;
    completedHandled = false;
    timeRemaining = timeLimit;
    lastTimeBonus = 0;
    lastIntegrityBonus = 0;
    lastFinalBonus = 0;
    integrity = 100;
    failReason = "";
    blockedBeamCount = 0;
    particles = [];
    beamLines = [];

    icebergs = (config.icebergs || []).map(createIceberg);
    vents = (config.vents || []).map(createThermalVent);
    apertures = Array.from({ length: beamCount }, (_, i) => {
      const offset = (i - (beamCount - 1) / 2) * beamSpacing;
      return createTargetAperture({
        x: apertureX,
        y: 290 + offset,
        slitH: config.slitH ?? 30,
      });
    });
  };

  const update = (dt, game) => {
    tempCycle.update(dt);

    // Optional countdown timer (lose condition)
    if (timeLimit !== null && !allLocked && !failed) {
      timeRemaining = Math.max(0, timeRemaining - dt);
      if (timeRemaining <= 0) {
        failed = true;
        failReason = "TIME";
        if (game.audio) game.audio.playFail();
      }
    }

    // Ignore input modifications once level is complete or failed
    const activeBounds = {
      left: PLAY_LEFT,
      right: PLAY_RIGHT,
      top: PLAY_TOP,
      bottom: PLAY_BOTTOM,
    };

    // Keyboard controls for collimator alignment:
    // W/S or ArrowUp/ArrowDown: vertical position
    // A/D or ArrowLeft/ArrowRight: tilt angle
    const moveSpeed = game.input && game.input.sprint ? 230 : 155;
    const tiltSpeed = game.input && game.input.sprint ? 0.55 : 0.32;

    if (game.input && !allLocked && !failed) {
      if (game.input.up) collimator.y -= moveSpeed * dt;
      if (game.input.down) collimator.y += moveSpeed * dt;
      if (game.input.left) collimator.angle -= tiltSpeed * dt;
      if (game.input.right) collimator.angle += tiltSpeed * dt;

      // Validated mouse click inside the active play area
      const click = game.input.consumeClick();
      if (click && pointInBounds(click.x, click.y, activeBounds)) {
        if (click.x <= collimator.x + 140) {
          collimator.y = click.y;
        } else {
          const dy = click.y - collimator.y;
          const dx = Math.max(80, click.x - collimator.x);
          collimator.angle = Math.atan2(dy, dx);
        }
      }

      if (game.input.pointer.inside) {
        const { x: mx, y: my } = game.input.pointer;
        const nearRail =
          Math.abs(mx - collimator.x) < 28 &&
          Math.abs(my - collimator.y) < collimator.h / 2 + 12;
        game.canvas.style.cursor = nearRail ? "ns-resize" : "crosshair";
      }
    } else if (game.input) {
      game.input.consumeClick();
    }

    // Clamp collimator position & angle
    const halfH = collimator.h / 2;
    collimator.y = Math.max(
      PLAY_TOP + halfH - 12,
      Math.min(PLAY_BOTTOM - halfH + 12, collimator.y)
    );
    collimator.angle = Math.max(-0.22, Math.min(0.22, collimator.angle));

    // Alignment quality (1.0 when perfectly horizontal & centered near y=290)
    const angleErr = Math.abs(collimator.angle) / 0.22;
    const posErr = Math.abs(collimator.y - 290) / 80;
    alignedScore = Math.max(0, 1 - angleErr * 0.7 - posErr * 0.3);

    // Update moving icebergs & thermal vents
    for (const ice of icebergs) {
      ice.update(dt, tempCycle.norm);
    }
    for (const vent of vents) {
      vent.update(dt);
    }

    // Reset per-frame aperture hit accumulators
    const hitScores = new Array(apertures.length).fill(0);
    const jawHits = new Array(apertures.length).fill(false);
    beamLines = [];

    // Trace parallel particle beams from collimator slits
    for (let i = 0; i < beamCount; i++) {
      const offset = (i - (beamCount - 1) / 2) * beamSpacing;
      const startX = collimator.x + 12;
      const startY = collimator.y + offset;
      const slope = Math.tan(collimator.angle);

      let endX = PLAY_RIGHT - 4;
      let endY = startY + slope * (endX - startX);
      let blocked = false;
      let hitApertureIndex = -1;

      // Step along the ray in 8px increments for crisp sprite collision checks
      for (let rx = startX; rx <= PLAY_RIGHT - 4; rx += 8) {
        const ry = startY + slope * (rx - startX);
        if (ry <= PLAY_TOP + 2 || ry >= PLAY_BOTTOM - 2) {
          endX = rx;
          endY = ry;
          blocked = true;
          break;
        }

        // Check active thermal vent plume (causes mild refraction sparks)
        const hitVent = vents.find(
          (v) =>
            v.active &&
            rx >= v.x &&
            rx <= v.x + v.w &&
            ry >= PLAY_BOTTOM - Math.round(v.h * (0.55 + v.intensity * 0.45))
        );
        if (hitVent) {
          hitVent.hitByBeam = true;
          if (Math.random() < 0.25) spawnSpark(rx, ry, "#fdba74");
        }

        // Check iceberg sprite collision
        const hitIce = icebergs.find(
          (ice) =>
            rx >= ice.x &&
            rx <= ice.x + ice.w &&
            ry >= ice.y &&
            ry <= ice.y + ice.h
        );
        if (hitIce) {
          hitIce.hitByBeam = true;
          endX = rx;
          endY = ry;
          blocked = true;
          if (Math.random() < 0.35) spawnSpark(rx, ry, "#bae6fd");
          break;
        }

        // Check target aperture slit vs metal jaw collision
        if (rx >= apertureX - 6 && rx <= apertureX + 8) {
          const apIndex = apertures.findIndex(
            (ap) => Math.abs(ry - ap.y) <= ap.slitH / 2
          );
          if (apIndex !== -1) {
            endX = apertureX + 4;
            endY = ry;
            hitApertureIndex = apIndex;
            // Require minimum alignment quality to charge an aperture
            const intensity = alignedScore >= 0.25 ? 0.55 + alignedScore * 0.45 : 0;
            hitScores[apIndex] = Math.max(hitScores[apIndex], intensity);
            if (Math.random() < 0.3) {
              spawnSpark(endX, ry, intensity > 0 ? "#34d399" : "#fbbf24");
            }
            break;
          }

          const jawIndex = apertures.findIndex(
            (ap) => Math.abs(ry - ap.y) <= ap.slitH / 2 + 16
          );
          if (jawIndex !== -1) {
            jawHits[jawIndex] = true;
            endX = apertureX - 6;
            endY = ry;
            blocked = true;
            if (Math.random() < 0.3) spawnSpark(endX, ry, "#fbbf24");
            break;
          }
        }
      }

      beamLines.push({
        startX,
        startY,
        endX,
        endY,
        blocked,
        hit: hitApertureIndex !== -1,
      });
    }

    // Update target apertures with validated hit intensity & jaw-block state
    for (let i = 0; i < apertures.length; i++) {
      const wasLocked = apertures[i].locked;
      apertures[i].update(dt, hitScores[i], jawHits[i]);
      if (!wasLocked && apertures[i].locked) {
        game.addScore(150);
        if (game.audio) game.audio.playApertureLock();
      }
    }

    // Optional thermal overload hazard: blocked beams drain integrity slowly
    blockedBeamCount = beamLines.filter((b) => b.blocked).length;
    if (hazardCfg.enabled && !allLocked && !failed) {
      if (blockedBeamCount > 0) {
        const thermalMult = tempCycle.phase === "THERMAL" ? 1.25 : 0.85;
        const drain = (hazardCfg.drainRate ?? 14) * thermalMult * (blockedBeamCount / beamCount);
        integrity = Math.max(0, integrity - drain * dt);
        if (integrity <= 0) {
          failed = true;
          failReason = "OVERLOAD";
          if (game.audio) game.audio.playFail();
        }
      } else {
        const recover = hazardCfg.recoverRate ?? 10;
        integrity = Math.min(100, integrity + recover * dt);
      }
    }

    allLocked = apertures.every((ap) => ap.locked);
    if (allLocked && !completedHandled) {
      completedHandled = true;
      lastTimeBonus =
        timeLimit !== null ? Math.round(timeRemaining) * 5 : 0;
      lastIntegrityBonus =
        isFinalLevel && hazardCfg.enabled ? Math.round(integrity) * 5 : 0;
      lastFinalBonus = isFinalLevel ? 500 : 0;
      game.addScore(300 + lastTimeBonus + lastIntegrityBonus + lastFinalBonus);
      if (game.audio) game.audio.playVictory();
      if (!isFinalLevel && typeof game.unlockNextLevel === "function") {
        game.unlockNextLevel();
      }
      if (isFinalLevel && typeof game.onVictory === "function") {
        game.onVictory();
      }
    }

    // Update particles
    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.life -= dt;
      if (p.life <= 0) particles.splice(i, 1);
    }
  };

  const render = (ctx, accent, time) => {
    // 1. Source emitter rail on the far left
    ctx.fillStyle = "#1e293b";
    ctx.fillRect(emitterX - 10, PLAY_TOP + 24, 16, PLAY_BOTTOM - PLAY_TOP - 48);
    ctx.fillStyle = accent;
    ctx.fillRect(emitterX - 2, PLAY_TOP + 28, 4, PLAY_BOTTOM - PLAY_TOP - 56);

    // 2. Parallel particle beams
    for (const b of beamLines) {
      // Soft outer glow
      ctx.strokeStyle = b.hit
        ? "rgba(52, 211, 153, 0.35)"
        : alignedScore > 0.7
        ? "rgba(56, 189, 248, 0.32)"
        : "rgba(251, 191, 36, 0.25)";
      ctx.lineWidth = 8;
      ctx.beginPath();
      ctx.moveTo(b.startX, b.startY);
      ctx.lineTo(b.endX, b.endY);
      ctx.stroke();

      // Core beam
      ctx.strokeStyle = b.hit
        ? "#34d399"
        : alignedScore > 0.7
        ? accent
        : "#fbbf24";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(b.startX, b.startY);
      ctx.lineTo(b.endX, b.endY);
      ctx.stroke();

      // Animated traveling pixel pulses along the beam
      const len = Math.hypot(b.endX - b.startX, b.endY - b.startY);
      if (len > 12) {
        for (let d = ((time * 220) % 44); d < len; d += 44) {
          const t = d / len;
          const px = Math.round(b.startX + (b.endX - b.startX) * t);
          const py = Math.round(b.startY + (b.endY - b.startY) * t);
          ctx.fillStyle = "#f8fafc";
          ctx.fillRect(px - 2, py - 2, 4, 4);
        }
      }
    }

    // 3. Collimator assembly with slit openings
    const cx = Math.round(collimator.x);
    const cy = Math.round(collimator.y);
    const halfH = Math.round(collimator.h / 2);

    ctx.fillStyle = "#334155";
    ctx.fillRect(cx - 10, cy - halfH, 20, collimator.h);
    ctx.fillStyle = "#64748b";
    ctx.fillRect(cx - 10, cy - halfH, 20, 6);
    ctx.fillRect(cx - 10, cy + halfH - 6, 20, 6);

    // Draw individual collimator slits
    for (let i = 0; i < beamCount; i++) {
      const offset = (i - (beamCount - 1) / 2) * beamSpacing;
      const sy = Math.round(cy + offset);
      ctx.fillStyle = alignedScore > 0.75 ? "#34d399" : accent;
      ctx.fillRect(cx - 10, sy - 6, 20, 12);
      ctx.fillStyle = "#f8fafc";
      ctx.fillRect(cx + 6, sy - 2, 4, 4);
    }

    // 3b. Thermal vents (underneath beams/icebergs)
    for (const vent of vents) {
      vent.render(ctx, time);
    }

    // 4. Moving icebergs
    for (const ice of icebergs) {
      ice.render(ctx);
    }

    // 5. Target apertures
    for (const ap of apertures) {
      ap.render(ctx, accent);
    }

    // 6. Spark / frost particles
    for (const p of particles) {
      ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
      ctx.fillStyle = p.color;
      ctx.fillRect(Math.round(p.x), Math.round(p.y), 4, 4);
    }
    ctx.globalAlpha = 1;

    // 7. Temperature cycle gauge in sky header area
    tempCycle.renderGauge(ctx, 325, 34, 150, 10);

    // 7b. Optional timer readout & integrity hazard bar
    if (timeLimit !== null) {
      ctx.fillStyle = timeRemaining <= 10 ? "#fb7185" : "#e2e8f0";
      ctx.font = "700 13px monospace";
      ctx.textAlign = "right";
      ctx.fillText(`TIME ${Math.ceil(timeRemaining)}s`, 778, 54);
    }

    if (hazardCfg.enabled) {
      const ix = 505;
      const iy = 34;
      const iw = 110;
      const ih = 10;
      const low = integrity < 40;
      ctx.fillStyle = "rgba(2, 6, 23, 0.85)";
      ctx.fillRect(ix - 2, iy - 2, iw + 4, ih + 4);
      ctx.fillStyle = low
        ? Math.sin(time * 12) > 0
          ? "#fb7185"
          : "#ef4444"
        : blockedBeamCount > 0
        ? "#fbbf24"
        : "#34d399";
      ctx.fillRect(ix, iy, Math.round((iw * integrity) / 100), ih);
      ctx.font = "700 11px monospace";
      ctx.textAlign = "left";
      ctx.fillStyle = low ? "#fb7185" : "#e2e8f0";
      ctx.fillText(`INTEGRITY ${Math.round(integrity)}%`, ix, iy - 5);
    }

    // 8. Win / Lose / Final Victory overlay banners
    if (allLocked && isFinalLevel) {
      ctx.fillStyle = "rgba(2, 6, 23, 0.9)";
      ctx.fillRect(195, 210, 410, 118);
      ctx.strokeStyle = "#fbbf24";
      ctx.lineWidth = 3;
      ctx.strokeRect(195, 210, 410, 118);
      ctx.fillStyle = "#fbbf24";
      ctx.font = "700 22px monospace";
      ctx.textAlign = "center";
      ctx.fillText("EXPEDITION VICTORY!", 400, 244);
      ctx.fillStyle = "#34d399";
      ctx.font = "700 13px monospace";
      ctx.fillText(
        `+300 CLEAR  +${lastFinalBonus} FINAL  +${lastTimeBonus} TIME`,
        400,
        270
      );
      ctx.fillStyle = "#38bdf8";
      ctx.font = "700 13px monospace";
      ctx.fillText(`+${lastIntegrityBonus} INTEGRITY BONUS`, 400, 290);
      ctx.fillStyle = "#e2e8f0";
      ctx.font = "400 12px monospace";
      ctx.fillText("All 5 stations online! Press R to replay or 1-5", 400, 314);
    } else if (allLocked) {
      ctx.fillStyle = "rgba(2, 6, 23, 0.86)";
      ctx.fillRect(225, 226, 350, 88);
      ctx.strokeStyle = "#34d399";
      ctx.lineWidth = 2;
      ctx.strokeRect(225, 226, 350, 88);
      ctx.fillStyle = "#34d399";
      ctx.font = "700 20px monospace";
      ctx.textAlign = "center";
      ctx.fillText("APERTURES LOCKED!", 400, 256);
      ctx.fillStyle = "#fbbf24";
      ctx.font = "700 13px monospace";
      ctx.fillText(
        `+300 CLEAR${lastTimeBonus > 0 ? `  +${lastTimeBonus} TIME BONUS` : ""}`,
        400,
        278
      );
      ctx.fillStyle = "#e2e8f0";
      ctx.font = "400 12px monospace";
      ctx.fillText("Next level unlocked! Press SPACE or Next Level", 400, 300);
    } else if (failed) {
      ctx.fillStyle = "rgba(2, 6, 23, 0.88)";
      ctx.fillRect(235, 232, 330, 76);
      ctx.strokeStyle = "#fb7185";
      ctx.lineWidth = 2;
      ctx.strokeRect(235, 232, 330, 76);
      ctx.fillStyle = "#fb7185";
      ctx.font = "700 20px monospace";
      ctx.textAlign = "center";
      ctx.fillText(
        failReason === "OVERLOAD" ? "SYSTEM OVERLOAD" : "TIME EXPIRED",
        400,
        264
      );
      ctx.fillStyle = "#e2e8f0";
      ctx.font = "400 13px monospace";
      ctx.fillText("Press R or Restart to try again", 400, 290);
    }
  };

  return {
    reset,
    update,
    render,
    getState() {
      return {
        levelStatus: allLocked ? "COMPLETE" : failed ? "FAILED" : "ACTIVE",
        timeRemaining: timeLimit !== null ? Math.ceil(timeRemaining) : null,
        lockedCount: apertures.filter((a) => a.locked).length,
        totalApertures: apertures.length,
        integrity: hazardCfg.enabled ? Math.round(integrity) : null,
        blockedBeams: blockedBeamCount,
        collimatorState:
          alignedScore >= 0.75
            ? "ALIGNED"
            : alignedScore >= 0.25
            ? "PARTIAL"
            : "MISALIGNED",
        temperaturePhase: tempCycle.phase,
        temperatureC: Math.round(tempCycle.value),
        apertures: apertures.map((ap) => ({
          state: ap.state,
          charge: Number(ap.charge.toFixed(2)),
        })),
        icebergs: icebergs.map((ice) => ({
          state: ice.state,
          hitByBeam: ice.hitByBeam,
        })),
      };
    },
    get isComplete() {
      return allLocked;
    },
    get alignment() {
      return alignedScore;
    },
    get lockedCount() {
      return apertures.filter((a) => a.locked).length;
    },
    get totalApertures() {
      return apertures.length;
    },
    get temperature() {
      return tempCycle;
    },
  };
}
