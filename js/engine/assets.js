/**
 * Lightweight asset loader for images and audio files stored under assets/.
 */
export const assets = {
  images: new Map(),
  audio: new Map(),
};

export function loadImage(key, src) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      assets.images.set(key, img);
      resolve(img);
    };
    img.onerror = () => reject(new Error(`Failed to load image: ${src}`));
    img.src = src;
  });
}

export function loadAudio(key, src) {
  return new Promise((resolve, reject) => {
    const sound = new Audio();
    sound.preload = "auto";
    sound.oncanplaythrough = () => {
      assets.audio.set(key, sound);
      resolve(sound);
    };
    sound.onerror = () => reject(new Error(`Failed to load audio: ${src}`));
    sound.src = src;
  });
}

/**
 * Preload a manifest of { images?: Record<string, string>, audio?: Record<string, string> }.
 */
export async function preloadAssets(manifest = {}) {
  const imageEntries = Object.entries(manifest.images || {});
  const audioEntries = Object.entries(manifest.audio || {});

  await Promise.all([
    ...imageEntries.map(([key, src]) => loadImage(key, src)),
    ...audioEntries.map(([key, src]) => loadAudio(key, src)),
  ]);

  return assets;
}
