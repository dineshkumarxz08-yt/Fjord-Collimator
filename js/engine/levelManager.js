/**
 * Manages a sequence of levels with lifecycle hooks:
 * init(context), update(dt, context), render(ctx, context), destroy()
 */
export class LevelManager {
  /**
   * @param {Array<Object>} levels
   * @param {Object} context Shared game context (canvas, ctx, width, height, state, etc.)
   * @param {(level: Object, index: number, total: number) => void} [onLevelChange]
   */
  constructor(levels, context, onLevelChange = null) {
    if (!Array.isArray(levels) || levels.length === 0) {
      throw new Error("LevelManager requires at least one level.");
    }
    this.levels = levels;
    this.context = context;
    this.onLevelChange = onLevelChange;
    this.currentIndex = 0;
    this.currentLevel = null;
    this.unlockedCount = 1; // Level 1 starts unlocked; winning unlocks the next
  }

  get totalLevels() {
    return this.levels.length;
  }

  isUnlocked(index) {
    return index >= 0 && index < this.unlockedCount;
  }

  unlockNext() {
    if (this.unlockedCount < this.levels.length) {
      this.unlockedCount += 1;
      if (this.onLevelChange && this.currentLevel) {
        this.onLevelChange(this.currentLevel, this.currentIndex, this.totalLevels);
      }
      return true;
    }
    return false;
  }

  loadLevel(index) {
    const safeIndex =
      ((index % this.levels.length) + this.levels.length) % this.levels.length;
    if (!this.isUnlocked(safeIndex)) return false;

    if (this.currentLevel && typeof this.currentLevel.destroy === "function") {
      this.currentLevel.destroy(this.context);
    }

    this.currentIndex = safeIndex;
    this.currentLevel = this.levels[this.currentIndex];

    if (typeof this.currentLevel.init === "function") {
      this.currentLevel.init(this.context);
    }

    if (this.onLevelChange) {
      this.onLevelChange(this.currentLevel, this.currentIndex, this.totalLevels);
    }
    return true;
  }

  nextLevel() {
    this.loadLevel(this.currentIndex + 1);
  }

  previousLevel() {
    this.loadLevel(this.currentIndex - 1);
  }

  restartLevel() {
    this.loadLevel(this.currentIndex);
  }

  update(dt) {
    if (this.currentLevel && typeof this.currentLevel.update === "function") {
      this.currentLevel.update(dt, this.context);
    }
  }

  render(ctx) {
    if (this.currentLevel && typeof this.currentLevel.render === "function") {
      this.currentLevel.render(ctx, this.context);
    }
  }
}
