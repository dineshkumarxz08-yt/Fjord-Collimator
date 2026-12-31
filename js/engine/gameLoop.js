/**
 * Reusable requestAnimationFrame game loop with clamped delta time,
 * pause/resume support, and lightweight FPS tracking.
 */
export class GameLoop {
  /**
   * @param {Object} options
   * @param {(dt: number, elapsed: number) => void} options.update
   * @param {() => void} options.render
   * @param {(fps: number) => void} [options.onFpsUpdate]
   * @param {number} [options.maxDelta=0.05] Max frame delta in seconds
   */
  constructor({ update, render, onFpsUpdate = null, maxDelta = 0.05 }) {
    this.update = update;
    this.render = render;
    this.onFpsUpdate = onFpsUpdate;
    this.maxDelta = maxDelta;

    this.rafId = null;
    this.running = false;
    this.paused = false;
    this.lastTime = 0;
    this.elapsed = 0;

    this._fpsFrames = 0;
    this._fpsTimer = 0;
    this.fps = 0;

    this._tick = this._tick.bind(this);
  }

  start() {
    if (this.running) return;
    this.running = true;
    this.paused = false;
    this.lastTime = performance.now();
    this.rafId = requestAnimationFrame(this._tick);
  }

  stop() {
    if (!this.running) return;
    this.running = false;
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
  }

  pause() {
    this.paused = true;
  }

  resume() {
    if (!this.paused) return;
    this.paused = false;
    this.lastTime = performance.now();
  }

  togglePause() {
    if (this.paused) {
      this.resume();
    } else {
      this.pause();
    }
    return this.paused;
  }

  _tick(now) {
    if (!this.running) return;

    const rawDt = (now - this.lastTime) / 1000;
    this.lastTime = now;
    const dt = Math.min(Math.max(rawDt, 0), this.maxDelta);

    this._fpsFrames += 1;
    this._fpsTimer += rawDt;
    if (this._fpsTimer >= 0.5) {
      this.fps = Math.round(this._fpsFrames / this._fpsTimer);
      this._fpsFrames = 0;
      this._fpsTimer = 0;
      if (this.onFpsUpdate) {
        this.onFpsUpdate(this.fps);
      }
    }

    if (!this.paused) {
      this.elapsed += dt;
      this.update(dt, this.elapsed);
    }

    this.render();
    this.rafId = requestAnimationFrame(this._tick);
  }
}
