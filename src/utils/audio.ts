export interface AudioPreferences {
  musicEnabled: boolean;
  sfxEnabled: boolean;
}

export type MusicContextMode = 'menu' | 'playing' | 'paused' | 'gameover';

const AUDIO_PREFS_KEY = 'fruit_ninja_3d_audio_v1';

let audioCtx: AudioContext | null = null;
let sfxGainNode: GainNode | null = null;
let musicMasterGain: GainNode | null = null;
let noiseBufferCache: AudioBuffer | null = null;

let lastSwipeSoundAt = 0;
let musicContextMode: MusicContextMode = 'menu';
let musicStep = 0;
let musicIntervalId: number | null = null;
let nextNoteTime = 0;

function loadStoredPrefs(): AudioPreferences {
  if (typeof window === 'undefined') {
    return { musicEnabled: true, sfxEnabled: true };
  }
  try {
    const raw = window.localStorage.getItem(AUDIO_PREFS_KEY);
    if (!raw) return { musicEnabled: true, sfxEnabled: true };
    const parsed = JSON.parse(raw) as Partial<AudioPreferences>;
    return {
      musicEnabled: typeof parsed.musicEnabled === 'boolean' ? parsed.musicEnabled : true,
      sfxEnabled: typeof parsed.sfxEnabled === 'boolean' ? parsed.sfxEnabled : true,
    };
  } catch {
    return { musicEnabled: true, sfxEnabled: true };
  }
}

let prefs: AudioPreferences = loadStoredPrefs();

function persistPrefs() {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(AUDIO_PREFS_KEY, JSON.stringify(prefs));
  } catch {
    // Ignore storage quota errors
  }
}

function ensureAudioGraph(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  if (!audioCtx) {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return null;
    audioCtx = new AudioCtx();

    sfxGainNode = audioCtx.createGain();
    sfxGainNode.gain.value = prefs.sfxEnabled ? 0.9 : 0;
    sfxGainNode.connect(audioCtx.destination);

    musicMasterGain = audioCtx.createGain();
    musicMasterGain.gain.value = prefs.musicEnabled ? 0.22 : 0;
    musicMasterGain.connect(audioCtx.destination);
  }
  if (audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

function getSfxContext(): { ctx: AudioContext; out: GainNode } | null {
  if (!prefs.sfxEnabled) return null;
  const ctx = ensureAudioGraph();
  if (!ctx || !sfxGainNode) return null;
  sfxGainNode.gain.setTargetAtTime(0.9, ctx.currentTime, 0.01);
  return { ctx, out: sfxGainNode };
}

function getSharedNoiseBuffer(ctx: AudioContext): AudioBuffer {
  if (noiseBufferCache && noiseBufferCache.sampleRate === ctx.sampleRate) {
    return noiseBufferCache;
  }
  const length = ctx.sampleRate;
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < length; i++) {
    data[i] = Math.random() * 2 - 1;
  }
  noiseBufferCache = buffer;
  return buffer;
}

export function getAudioPreferences(): AudioPreferences {
  return { ...prefs };
}

export function setSfxEnabled(enabled: boolean) {
  prefs = { ...prefs, sfxEnabled: enabled };
  persistPrefs();
  if (audioCtx && sfxGainNode) {
    sfxGainNode.gain.setTargetAtTime(enabled ? 0.9 : 0, audioCtx.currentTime, 0.02);
  }
}

export function setMusicEnabled(enabled: boolean) {
  prefs = { ...prefs, musicEnabled: enabled };
  persistPrefs();
  if (enabled) {
    const ctx = ensureAudioGraph();
    if (ctx && musicMasterGain) {
      musicMasterGain.gain.setTargetAtTime(getTargetMusicGain(), ctx.currentTime, 0.08);
      startMusicScheduler();
    }
  } else {
    stopMusicScheduler();
    if (audioCtx && musicMasterGain) {
      musicMasterGain.gain.setTargetAtTime(0, audioCtx.currentTime, 0.05);
    }
  }
}

function getTargetMusicGain(): number {
  if (!prefs.musicEnabled) return 0;
  if (musicContextMode === 'playing') return 0.24;
  if (musicContextMode === 'menu') return 0.16;
  if (musicContextMode === 'paused') return 0.07;
  return 0.05;
}

export function setMusicContext(mode: MusicContextMode) {
  musicContextMode = mode;
  if (audioCtx && musicMasterGain) {
    musicMasterGain.gain.setTargetAtTime(getTargetMusicGain(), audioCtx.currentTime, 0.12);
  }
  if (prefs.musicEnabled && audioCtx && audioCtx.state === 'running') {
    if (mode === 'paused' || mode === 'gameover') {
      stopMusicScheduler();
    } else {
      startMusicScheduler();
    }
  }
}

export function unlockAudioSession() {
  const ctx = ensureAudioGraph();
  if (!ctx) return;
  if (prefs.musicEnabled && musicContextMode !== 'paused' && musicContextMode !== 'gameover') {
    startMusicScheduler();
  }
}

// === PROCEDURAL DOJO ARCADE BACKGROUND MUSIC (D Minor Pentatonic Groove) ===
const BASS_PATTERN = [146.83, 0, 146.83, 174.61, 196.0, 0, 220.0, 174.61]; // D3, F3, G3, A3
const ARP_PATTERN = [293.66, 349.23, 440.0, 523.25, 587.33, 523.25, 440.0, 392.0]; // D4 pentatonic
const MENU_PAD_NOTES = [293.66, 440.0, 523.25, 392.0, 349.23, 440.0, 587.33, 523.25];

function scheduleMusicStep(ctx: AudioContext, out: GainNode, time: number, step: number) {
  const isPlaying = musicContextMode === 'playing';
  const stepDur = isPlaying ? 0.25 : 0.36;

  // Soft taiko kick on beats 0 and 4 (and subtle syncopated 6 during gameplay)
  const idx = step % 8;
  if (idx === 0 || idx === 4 || (isPlaying && idx === 6)) {
    const kickOsc = ctx.createOscillator();
    const kickGain = ctx.createGain();
    kickOsc.type = 'sine';
    kickOsc.frequency.setValueAtTime(idx === 6 ? 98 : 118, time);
    kickOsc.frequency.exponentialRampToValueAtTime(42, time + 0.16);
    kickGain.gain.setValueAtTime(isPlaying ? (idx === 6 ? 0.2 : 0.34) : 0.16, time);
    kickGain.gain.exponentialRampToValueAtTime(0.001, time + 0.19);
    kickOsc.connect(kickGain);
    kickGain.connect(out);
    kickOsc.start(time);
    kickOsc.stop(time + 0.2);
  }

  // Light hi-hat / shaker pulse on off-beats during gameplay
  if (isPlaying && idx % 2 === 1) {
    const hat = ctx.createBufferSource();
    hat.buffer = getSharedNoiseBuffer(ctx);
    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.setValueAtTime(5200, time);
    const hatGain = ctx.createGain();
    hatGain.gain.setValueAtTime(0.05, time);
    hatGain.gain.exponentialRampToValueAtTime(0.001, time + 0.045);
    hat.connect(hp);
    hp.connect(hatGain);
    hatGain.connect(out);
    hat.start(time);
    hat.stop(time + 0.05);
  }

  // Warm arcade bassline
  const bassFreq = BASS_PATTERN[idx];
  if (bassFreq > 0 && (isPlaying || idx % 2 === 0)) {
    const bassOsc = ctx.createOscillator();
    const bassFilter = ctx.createBiquadFilter();
    const bassGain = ctx.createGain();
    bassOsc.type = 'triangle';
    bassOsc.frequency.setValueAtTime(bassFreq * 0.5, time);
    bassFilter.type = 'lowpass';
    bassFilter.frequency.setValueAtTime(isPlaying ? 520 : 340, time);
    bassGain.gain.setValueAtTime(0.001, time);
    bassGain.gain.linearRampToValueAtTime(isPlaying ? 0.24 : 0.14, time + 0.02);
    bassGain.gain.exponentialRampToValueAtTime(0.001, time + stepDur * 0.92);
    bassOsc.connect(bassFilter);
    bassFilter.connect(bassGain);
    bassGain.connect(out);
    bassOsc.start(time);
    bassOsc.stop(time + stepDur);
  }

  // Melodic koto/synth arpeggio
  const arpNote = isPlaying ? ARP_PATTERN[(step + Math.floor(step / 8)) % ARP_PATTERN.length] : MENU_PAD_NOTES[idx];
  if (isPlaying || idx % 2 === 0) {
    const arpOsc = ctx.createOscillator();
    const arpGain = ctx.createGain();
    arpOsc.type = isPlaying ? 'triangle' : 'sine';
    arpOsc.frequency.setValueAtTime(arpNote, time);
    const peak = isPlaying ? 0.095 : 0.08;
    const noteLen = isPlaying ? stepDur * 0.85 : stepDur * 1.6;
    arpGain.gain.setValueAtTime(0.001, time);
    arpGain.gain.linearRampToValueAtTime(peak, time + 0.015);
    arpGain.gain.exponentialRampToValueAtTime(0.001, time + noteLen);
    arpOsc.connect(arpGain);
    arpGain.connect(out);
    arpOsc.start(time);
    arpOsc.stop(time + noteLen + 0.02);
  }
}

function startMusicScheduler() {
  if (typeof window === 'undefined' || !prefs.musicEnabled) return;
  if (musicContextMode === 'paused' || musicContextMode === 'gameover') return;
  const ctx = ensureAudioGraph();
  if (!ctx || !musicMasterGain) return;
  if (musicIntervalId !== null) return;

  nextNoteTime = ctx.currentTime + 0.05;
  musicIntervalId = window.setInterval(() => {
    if (!audioCtx || !musicMasterGain || !prefs.musicEnabled || document.hidden) return;
    if (audioCtx.state !== 'running') return;
    if (musicContextMode === 'paused' || musicContextMode === 'gameover') return;

    const stepDur = musicContextMode === 'playing' ? 0.25 : 0.36;
    while (nextNoteTime < audioCtx.currentTime + 0.18) {
      scheduleMusicStep(audioCtx, musicMasterGain, nextNoteTime, musicStep);
      musicStep = (musicStep + 1) % 64;
      nextNoteTime += stepDur;
    }
  }, 75);
}

function stopMusicScheduler() {
  if (musicIntervalId !== null && typeof window !== 'undefined') {
    window.clearInterval(musicIntervalId);
    musicIntervalId = null;
  }
}

// === SOUND EFFECTS ===

export function playArcadeTap(variant: 'primary' | 'secondary' | 'close' = 'secondary') {
  unlockAudioSession();
  const sfx = getSfxContext();
  if (!sfx) return;
  const { ctx, out } = sfx;

  const now = ctx.currentTime;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();

  if (variant === 'primary') {
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(340, now);
    osc.frequency.exponentialRampToValueAtTime(720, now + 0.09);
    gain.gain.setValueAtTime(0.15, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
  } else if (variant === 'close') {
    osc.type = 'sine';
    osc.frequency.setValueAtTime(420, now);
    osc.frequency.exponentialRampToValueAtTime(220, now + 0.08);
    gain.gain.setValueAtTime(0.1, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.1);
  } else {
    osc.type = 'sine';
    osc.frequency.setValueAtTime(500, now);
    osc.frequency.exponentialRampToValueAtTime(660, now + 0.06);
    gain.gain.setValueAtTime(0.09, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
  }

  osc.connect(gain);
  gain.connect(out);
  osc.start(now);
  osc.stop(now + 0.18);
}

export function playKatanaSwipe() {
  const sfx = getSfxContext();
  if (!sfx) return;
  const { ctx, out } = sfx;

  const nowMs = performance.now();
  if (nowMs - lastSwipeSoundAt < 110) return;
  lastSwipeSoundAt = nowMs;

  const now = ctx.currentTime;
  const duration = 0.09;
  const noise = ctx.createBufferSource();
  noise.buffer = getSharedNoiseBuffer(ctx);

  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.setValueAtTime(1450, now);
  filter.frequency.exponentialRampToValueAtTime(3600, now + duration);
  filter.Q.value = 1.9;

  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0.1, now);
  gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

  noise.connect(filter);
  filter.connect(gain);
  gain.connect(out);
  noise.start(now);
  noise.stop(now + duration);
}

export function playFruitSlice(comboCount = 1, isSpecial = false) {
  const sfx = getSfxContext();
  if (!sfx) return;
  const { ctx, out } = sfx;

  const now = ctx.currentTime;

  // 1. Crisp blade snap
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = 'triangle';
  const baseFreq = 270 + Math.min(comboCount, 6) * 52;
  osc.frequency.setValueAtTime(baseFreq * 1.95, now);
  osc.frequency.exponentialRampToValueAtTime(baseFreq * 0.62, now + 0.11);
  gain.gain.setValueAtTime(0.2, now);
  gain.gain.exponentialRampToValueAtTime(0.001, now + 0.13);
  osc.connect(gain);
  gain.connect(out);
  osc.start(now);
  osc.stop(now + 0.14);

  // 2. Juicy wet splash noise burst
  const splash = ctx.createBufferSource();
  splash.buffer = getSharedNoiseBuffer(ctx);
  const bp = ctx.createBiquadFilter();
  bp.type = 'bandpass';
  bp.frequency.setValueAtTime(1100, now);
  bp.frequency.exponentialRampToValueAtTime(420, now + 0.11);
  bp.Q.value = 1.2;
  const splashGain = ctx.createGain();
  splashGain.gain.setValueAtTime(0.13, now);
  splashGain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
  splash.connect(bp);
  bp.connect(splashGain);
  splashGain.connect(out);
  splash.start(now);
  splash.stop(now + 0.13);

  // 3. Special fruit sparkle accent
  if (isSpecial) {
    const sparkle = ctx.createOscillator();
    const sparkleGain = ctx.createGain();
    sparkle.type = 'sine';
    sparkle.frequency.setValueAtTime(880, now + 0.015);
    sparkle.frequency.exponentialRampToValueAtTime(1320, now + 0.16);
    sparkleGain.gain.setValueAtTime(0.11, now + 0.015);
    sparkleGain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
    sparkle.connect(sparkleGain);
    sparkleGain.connect(out);
    sparkle.start(now + 0.015);
    sparkle.stop(now + 0.19);
  }
}

export function playComboTrigger(comboCount: number) {
  const sfx = getSfxContext();
  if (!sfx) return;
  const { ctx, out } = sfx;

  const now = ctx.currentTime;
  const pitchBoost = Math.min(comboCount - 3, 4) * 55;
  const notes = [587.33 + pitchBoost, 783.99 + pitchBoost, 987.77 + pitchBoost, 1174.66 + pitchBoost];

  notes.forEach((freq, i) => {
    const start = now + i * 0.042;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = i === notes.length - 1 ? 'triangle' : 'sine';
    osc.frequency.setValueAtTime(freq, start);
    gain.gain.setValueAtTime(0.001, start);
    gain.gain.linearRampToValueAtTime(0.14, start + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.001, start + 0.2);
    osc.connect(gain);
    gain.connect(out);
    osc.start(start);
    osc.stop(start + 0.22);
  });
}

export function playLoseLife() {
  const sfx = getSfxContext();
  if (!sfx) return;
  const { ctx, out } = sfx;

  const now = ctx.currentTime + 0.09;
  const notes = [340, 240];
  notes.forEach((freq, i) => {
    const start = now + i * 0.11;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(freq, start);
    osc.frequency.exponentialRampToValueAtTime(freq * 0.72, start + 0.12);

    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(950, start);

    gain.gain.setValueAtTime(0.12, start);
    gain.gain.exponentialRampToValueAtTime(0.001, start + 0.14);
    osc.connect(lp);
    lp.connect(gain);
    gain.connect(out);
    osc.start(start);
    osc.stop(start + 0.15);
  });
}

export function playBombExplosion() {
  const sfx = getSfxContext();
  if (!sfx) return;
  const { ctx, out } = sfx;

  const now = ctx.currentTime;
  const duration = 0.65;

  const subOsc = ctx.createOscillator();
  const subGain = ctx.createGain();
  subOsc.type = 'triangle';
  subOsc.frequency.setValueAtTime(145, now);
  subOsc.frequency.exponentialRampToValueAtTime(32, now + 0.38);
  subGain.gain.setValueAtTime(0.42, now);
  subGain.gain.exponentialRampToValueAtTime(0.001, now + 0.42);
  subOsc.connect(subGain);
  subGain.connect(out);
  subOsc.start(now);
  subOsc.stop(now + 0.44);

  const noise = ctx.createBufferSource();
  noise.buffer = getSharedNoiseBuffer(ctx);

  const lowpass = ctx.createBiquadFilter();
  lowpass.type = 'lowpass';
  lowpass.frequency.setValueAtTime(1020, now);
  lowpass.frequency.exponentialRampToValueAtTime(85, now + duration);

  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0.38, now);
  gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

  noise.connect(lowpass);
  lowpass.connect(gain);
  gain.connect(out);
  noise.start(now);
  noise.stop(now + duration);
}

export function playDifficultyUp(level: number) {
  const sfx = getSfxContext();
  if (!sfx) return;
  const { ctx, out } = sfx;

  const now = ctx.currentTime;
  const baseFreq = 440 + Math.max(0, level - 2) * 70;
  const notes = [baseFreq, baseFreq * 1.25, baseFreq * 1.5];

  notes.forEach((freq, idx) => {
    const start = now + idx * 0.065;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freq, start);
    gain.gain.setValueAtTime(0.001, start);
    gain.gain.linearRampToValueAtTime(0.11, start + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.001, start + 0.16);
    osc.connect(gain);
    gain.connect(out);
    osc.start(start);
    osc.stop(start + 0.18);
  });
}

export function playGameOverSound(reason: 'time' | 'lives' | 'bomb') {
  const sfx = getSfxContext();
  if (!sfx) return;
  const { ctx, out } = sfx;

  const now = ctx.currentTime;
  const notes =
    reason === 'time'
      ? [587.33, 659.25, 783.99, 1174.66] // Triumphant dojo bell finish
      : [392.0, 329.63, 261.63, 196.0]; // Dramatic game-over cadence

  notes.forEach((freq, idx) => {
    const start = now + idx * 0.11;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = reason === 'time' ? 'triangle' : 'sine';
    osc.frequency.setValueAtTime(freq, start);
    gain.gain.setValueAtTime(0.001, start);
    gain.gain.linearRampToValueAtTime(0.16, start + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.001, start + (idx === notes.length - 1 ? 0.5 : 0.22));
    osc.connect(gain);
    gain.connect(out);
    osc.start(start);
    osc.stop(start + 0.55);
  });
}
