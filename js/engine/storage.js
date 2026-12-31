const STORAGE_KEY = "game2_collimator_save_v1";

const DEFAULT_SAVE = {
  unlockedCount: 1,
  bestScore: 0,
  levelBest: {},
  settings: {
    showGuides: true,
    showFps: true,
  },
};

export function loadSave() {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return structuredClone(DEFAULT_SAVE);
    const parsed = JSON.parse(raw);
    return {
      unlockedCount: Math.max(1, Math.min(5, Number(parsed.unlockedCount) || 1)),
      bestScore: Math.max(0, Number(parsed.bestScore) || 0),
      levelBest: parsed.levelBest && typeof parsed.levelBest === "object" ? parsed.levelBest : {},
      settings: {
        showGuides: parsed.settings?.showGuides !== false,
        showFps: parsed.settings?.showFps !== false,
      },
    };
  } catch {
    return structuredClone(DEFAULT_SAVE);
  }
}

export function writeSave(save) {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(save));
  } catch {
    // Ignore storage quota or private-mode errors
  }
}

export function resetSave() {
  const fresh = structuredClone(DEFAULT_SAVE);
  writeSave(fresh);
  return fresh;
}
