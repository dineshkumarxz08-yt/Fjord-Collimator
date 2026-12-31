/**
 * Lightweight Web Audio synthesizer for arctic ambient music and crisp SFX.
 * Requires no external audio files and provides separate music/SFX controls.
 */
export function createAudioEngine(initial = {}) {
  let ctx = null;
  let musicGain = null;
  let sfxGain = null;
  let musicTimer = null;
  let chordStep = 0;

  let musicEnabled = initial.musicEnabled !== false;
  let sfxEnabled = initial.sfxEnabled !== false;
  let musicVolume = initial.musicVolume ?? 0.3;
  let sfxVolume = initial.sfxVolume ?? 0.55;
  let lastSparkTime = 0;

  const CHORDS = [
    [220.0, 261.63, 329.63], // Am
    [174.61, 220.0, 261.63], // F
    [196.0, 246.94, 293.66], // G
    [164.81, 207.65, 246.94], // Em
  ];

  function ensureContext() {
    if (!ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return null;
      ctx = new AudioCtx();
      musicGain = ctx.createGain();
      sfxGain = ctx.createGain();
      musicGain.gain.value = musicEnabled ? musicVolume : 0;
      sfxGain.gain.value = sfxEnabled ? sfxVolume : 0;
      musicGain.connect(ctx.destination);
      sfxGain.connect(ctx.destination);
    }
    if (ctx.state === "suspended") {
      ctx.resume().catch(() => {});
    }
    return ctx;
  }

  function playPadChord() {
    const audio = ensureContext();
    if (!audio || !musicEnabled) return;
    const now = audio.currentTime;
    const chord = CHORDS[chordStep % CHORDS.length];
    chordStep += 1;

    chord.forEach((freq) => {
      const osc = audio.createOscillator();
      const gain = audio.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(freq, now);
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(0.08, now + 0.8);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 3.4);
      osc.connect(gain);
      gain.connect(musicGain);
      osc.start(now);
      osc.stop(now + 3.5);
    });
  }

  function startMusic() {
    ensureContext();
    if (musicTimer !== null) return;
    playPadChord();
    musicTimer = window.setInterval(() => {
      if (musicEnabled) playPadChord();
    }, 3600);
  }

  function stopMusic() {
    if (musicTimer !== null) {
      window.clearInterval(musicTimer);
      musicTimer = null;
    }
  }

  function playTone(freq, duration, type = "triangle", gainAmt = 0.2, delay = 0) {
    const audio = ensureContext();
    if (!audio || !sfxEnabled) return;
    const now = audio.currentTime + delay;
    const osc = audio.createOscillator();
    const gain = audio.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(gainAmt, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(gain);
    gain.connect(sfxGain);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  return {
    unlock: ensureContext,
    startMusic,
    stopMusic,
    setMusicEnabled(val) {
      musicEnabled = Boolean(val);
      if (musicGain) musicGain.gain.value = musicEnabled ? musicVolume : 0;
      if (musicEnabled) startMusic();
    },
    setSfxEnabled(val) {
      sfxEnabled = Boolean(val);
      if (sfxGain) sfxGain.gain.value = sfxEnabled ? sfxVolume : 0;
    },
    setMusicVolume(val) {
      musicVolume = Math.max(0, Math.min(1, Number(val)));
      if (musicGain && musicEnabled) musicGain.gain.value = musicVolume;
    },
    setSfxVolume(val) {
      sfxVolume = Math.max(0, Math.min(1, Number(val)));
      if (sfxGain && sfxEnabled) sfxGain.gain.value = sfxVolume;
    },
    playClick() {
      playTone(520, 0.07, "square", 0.09);
    },
    playSpark() {
      const now = performance.now();
      if (now - lastSparkTime < 180) return;
      lastSparkTime = now;
      playTone(880 + Math.random() * 240, 0.04, "sine", 0.04);
    },
    playApertureLock() {
      playTone(523.25, 0.16, "triangle", 0.18, 0);
      playTone(659.25, 0.22, "triangle", 0.16, 0.08);
    },
    playVictory() {
      [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => {
        playTone(f, 0.26, "triangle", 0.18, i * 0.1);
      });
    },
    playFail() {
      playTone(260, 0.22, "sawtooth", 0.14, 0);
      playTone(185, 0.36, "sawtooth", 0.14, 0.14);
    },
  };
}
