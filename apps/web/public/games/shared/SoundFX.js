/**
 * SoundFX.js — High-Fidelity Procedural Web Audio API Synthesizer
 * Zero external audio files required. Rich, tactile physical modeling
 * for iMessage GamePigeon-style mini-games.
 */

let audioCtx = null;
let masterBus = null;
let sharedNoiseBuffer = null;
let lastCollisionSfxMs = 0;
let activeCollisionVoices = 0;

function getAudioContext() {
  if (!audioCtx) {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (AudioCtx) {
      audioCtx = new AudioCtx();
    }
  }
  if (audioCtx && audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

function getMasterBus(ctx) {
  if (!ctx) return null;
  if (!masterBus || masterBus.context !== ctx) {
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.setValueAtTime(-14, ctx.currentTime);
    comp.knee.setValueAtTime(16, ctx.currentTime);
    comp.ratio.setValueAtTime(6, ctx.currentTime);
    comp.attack.setValueAtTime(0.002, ctx.currentTime);
    comp.release.setValueAtTime(0.12, ctx.currentTime);

    const out = ctx.createGain();
    out.gain.setValueAtTime(0.95, ctx.currentTime);
    comp.connect(out);
    out.connect(ctx.destination);
    masterBus = comp;
  }
  return masterBus;
}

function getSharedNoiseBuffer(ctx) {
  if (!sharedNoiseBuffer || sharedNoiseBuffer.context !== ctx) {
    sharedNoiseBuffer = createNoiseBuffer(ctx, 0.35);
  }
  return sharedNoiseBuffer;
}

function pitchJitter(spread = 0.08) {
  return 1 + (Math.random() * 2 - 1) * spread;
}

// User-gesture wakeup
if (typeof window !== 'undefined') {
  const resumeAudio = () => {
    if (audioCtx && audioCtx.state === 'suspended') {
      audioCtx.resume().catch(() => {});
    }
  };
  ['click', 'touchstart', 'keydown', 'pointerdown'].forEach((evt) => {
    window.addEventListener(evt, resumeAudio, { passive: true });
  });
}

function createNoiseBuffer(ctx, duration = 0.2) {
  const bufferSize = Math.floor(ctx.sampleRate * duration);
  const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < bufferSize; i++) {
    data[i] = Math.random() * 2 - 1;
  }
  return buffer;
}

export const SoundFX = {
  muted: (() => {
    try {
      return localStorage.getItem('chatso_games_muted') === 'true';
    } catch {
      return false;
    }
  })(),

  setMuted(muted) {
    this.muted = !!muted;
    try {
      localStorage.setItem('chatso_games_muted', this.muted ? 'true' : 'false');
    } catch {}
    return this.muted;
  },

  toggleMute() {
    return this.setMuted(!this.muted);
  },

  /**
   * 1. 8-Ball Pool: Cue Strike
   * Leather tip + chalk transient on phenolic cue ball + maple shaft body resonance.
   */
  playCueStrike(power = 0.7) {
    if (this.muted) return;
    const ctx = getAudioContext();
    if (!ctx) return;
    const dest = getMasterBus(ctx) || ctx.destination;
    const p = Math.min(Math.max(power, 0.08), 1.0);
    const vol = Math.pow(p, 0.85);
    const jitter = pitchJitter(0.05);
    const now = ctx.currentTime;

    // Leather-on-chalk transient crack
    const noise = ctx.createBufferSource();
    noise.buffer = getSharedNoiseBuffer(ctx);
    const noiseFilter = ctx.createBiquadFilter();
    noiseFilter.type = 'bandpass';
    noiseFilter.frequency.setValueAtTime(2550 * jitter, now);
    noiseFilter.Q.setValueAtTime(3.2, now);

    const noiseGain = ctx.createGain();
    noiseGain.gain.setValueAtTime(0.46 * vol, now);
    noiseGain.gain.exponentialRampToValueAtTime(0.001, now + 0.022);

    noise.connect(noiseFilter);
    noiseFilter.connect(noiseGain);
    noiseGain.connect(dest);
    noise.start(now, Math.random() * 0.1, 0.03);

    // Maple cue shaft mid-body wood resonance (~410Hz)
    const shaftOsc = ctx.createOscillator();
    shaftOsc.type = 'triangle';
    shaftOsc.frequency.setValueAtTime(420 * jitter, now);
    shaftOsc.frequency.exponentialRampToValueAtTime(190 * jitter, now + 0.045);

    const shaftGain = ctx.createGain();
    shaftGain.gain.setValueAtTime(0.24 * vol, now);
    shaftGain.gain.exponentialRampToValueAtTime(0.001, now + 0.048);

    shaftOsc.connect(shaftGain);
    shaftGain.connect(dest);
    shaftOsc.start(now);
    shaftOsc.stop(now + 0.052);

    // Low kinetic impact thump (175Hz -> 54Hz)
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(175 * jitter, now);
    osc.frequency.exponentialRampToValueAtTime(54, now + 0.075);

    const oscGain = ctx.createGain();
    oscGain.gain.setValueAtTime(0.56 * vol, now);
    oscGain.gain.exponentialRampToValueAtTime(0.001, now + 0.085);

    osc.connect(oscGain);
    oscGain.connect(dest);
    osc.start(now);
    osc.stop(now + 0.09);
  },

  /**
   * 2. 8-Ball Pool: Ball Collision
   * Authentic Aramith phenolic resin clack using 3 inharmonic modal partials + ±8% pitch jitter
   * + voice throttling so break shots crack cleanly without clipping.
   */
  playBallCollision(velocity = 0.6) {
    if (this.muted) return;
    const ctx = getAudioContext();
    if (!ctx) return;

    const nowMs = performance.now();
    if (velocity < 0.04) return;
    if (nowMs - lastCollisionSfxMs < 11 && activeCollisionVoices >= 5) return;
    lastCollisionSfxMs = nowMs;

    const dest = getMasterBus(ctx) || ctx.destination;
    const v = Math.min(Math.max(velocity, 0.04), 1.0);
    const amp = Math.pow(v, 1.08);
    const jitter = pitchJitter(0.08);
    const now = ctx.currentTime;

    activeCollisionVoices++;
    setTimeout(() => {
      activeCollisionVoices = Math.max(0, activeCollisionVoices - 1);
    }, 36);

    // 3 inharmonic phenolic resin ringing modes
    const modes = [
      { type: 'sine', freq: 1960 * jitter, gain: 0.40 * amp, decay: 0.026 },
      { type: 'sine', freq: 3180 * jitter, gain: 0.30 * amp, decay: 0.019 },
      { type: 'triangle', freq: 4720 * jitter, gain: 0.16 * amp, decay: 0.012 },
    ];

    for (let i = 0; i < modes.length; i++) {
      const m = modes[i];
      const osc = ctx.createOscillator();
      osc.type = m.type;
      osc.frequency.setValueAtTime(m.freq, now);

      const g = ctx.createGain();
      g.gain.setValueAtTime(Math.max(0.002, m.gain), now);
      g.gain.exponentialRampToValueAtTime(0.0008, now + m.decay);

      osc.connect(g);
      g.connect(dest);
      osc.start(now);
      osc.stop(now + m.decay + 0.006);
    }

    // Crisp 3.5ms contact snap impulse
    const noise = ctx.createBufferSource();
    noise.buffer = getSharedNoiseBuffer(ctx);
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(3600 * jitter, now);
    filter.Q.setValueAtTime(2.2, now);

    const nGain = ctx.createGain();
    nGain.gain.setValueAtTime(0.28 * amp, now);
    nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.008);

    noise.connect(filter);
    filter.connect(nGain);
    nGain.connect(dest);
    noise.start(now, Math.random() * 0.1, 0.012);
  },

  /**
   * 3. 8-Ball Pool: Cushion Bounce
   * Vulcanized rubber rail + baize cloth absorption thud with pitch jitter.
   */
  playCushionBounce(velocity = 0.5) {
    if (this.muted) return;
    const ctx = getAudioContext();
    if (!ctx) return;
    const dest = getMasterBus(ctx) || ctx.destination;
    const v = Math.min(Math.max(velocity, 0.06), 1.0);
    const amp = Math.pow(v, 1.05);
    const jitter = pitchJitter(0.06);
    const now = ctx.currentTime;

    // Low rubber rail body thump
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(148 * jitter, now);
    osc.frequency.exponentialRampToValueAtTime(52, now + 0.058);

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(310, now);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.46 * amp, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.068);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(dest);
    osc.start(now);
    osc.stop(now + 0.075);

    // Subtle damped felt contact noise
    const noise = ctx.createBufferSource();
    noise.buffer = getSharedNoiseBuffer(ctx);
    const nFilter = ctx.createBiquadFilter();
    nFilter.type = 'lowpass';
    nFilter.frequency.setValueAtTime(620 * jitter, now);
    const nGain = ctx.createGain();
    nGain.gain.setValueAtTime(0.18 * amp, now);
    nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.028);

    noise.connect(nFilter);
    nFilter.connect(nGain);
    nGain.connect(dest);
    noise.start(now, Math.random() * 0.1, 0.032);
  },

  /**
   * 4. 8-Ball Pool: Pocket Drop
   * Felt lip tap -> deep leather pocket thud -> soft ball-tray drop rattle.
   */
  playPocketDrop() {
    if (this.muted) return;
    const ctx = getAudioContext();
    if (!ctx) return;
    const dest = getMasterBus(ctx) || ctx.destination;
    const jitter = pitchJitter(0.05);
    const now = ctx.currentTime;

    // 1. Leather pocket lip impacts
    [0, 0.032, 0.072].forEach((delay, idx) => {
      const t = now + delay;
      const noise = ctx.createBufferSource();
      noise.buffer = getSharedNoiseBuffer(ctx);
      const bpf = ctx.createBiquadFilter();
      bpf.type = 'bandpass';
      bpf.frequency.setValueAtTime((520 - idx * 95) * jitter, t);
      bpf.Q.setValueAtTime(2.6, t);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.26 - idx * 0.05, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.022);
      noise.connect(bpf);
      bpf.connect(g);
      g.connect(dest);
      noise.start(t, Math.random() * 0.1, 0.026);
    });

    // 2. Deep hollow leather cup resonance
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(106 * jitter, now + 0.015);
    osc.frequency.exponentialRampToValueAtTime(42, now + 0.21);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.52, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.23);

    osc.connect(gain);
    gain.connect(dest);
    osc.start(now + 0.015);
    osc.stop(now + 0.24);

    // 3. Soft drop-rail roll clack at bottom of pocket (130ms later)
    const settleTime = now + 0.135;
    const settleOsc = ctx.createOscillator();
    settleOsc.type = 'triangle';
    settleOsc.frequency.setValueAtTime(1450 * jitter, settleTime);
    const settleGain = ctx.createGain();
    settleGain.gain.setValueAtTime(0.11, settleTime);
    settleGain.gain.exponentialRampToValueAtTime(0.001, settleTime + 0.018);
    settleOsc.connect(settleGain);
    settleGain.connect(dest);
    settleOsc.start(settleTime);
    settleOsc.stop(settleTime + 0.022);
  },

  /**
   * 5. Connect 4: Disc Drop
   * Plastic-on-plastic hollow slide + clack bounce resonance (pitched slightly by row index 0..5).
   */
  playDiscDrop(row = 5) {
    if (this.muted) return;
    const ctx = getAudioContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const safeRow = Math.min(Math.max(row, 0), 5);
    const baseFreq = 360 + (5 - safeRow) * 45;

    // Slide whoosh / scrape
    const slide = ctx.createBufferSource();
    slide.buffer = createNoiseBuffer(ctx, 0.08);
    const slideFilter = ctx.createBiquadFilter();
    slideFilter.type = 'bandpass';
    slideFilter.frequency.setValueAtTime(1400, now);
    const slideGain = ctx.createGain();
    slideGain.gain.setValueAtTime(0.12, now);
    slideGain.gain.exponentialRampToValueAtTime(0.001, now + 0.07);
    slide.connect(slideFilter);
    slideFilter.connect(slideGain);
    slideGain.connect(ctx.destination);
    slide.start(now);
    slide.stop(now + 0.08);

    // Primary plastic clack
    const clackTime = now + 0.05;
    const osc1 = ctx.createOscillator();
    osc1.type = 'triangle';
    osc1.frequency.setValueAtTime(baseFreq, clackTime);
    osc1.frequency.exponentialRampToValueAtTime(baseFreq * 0.7, clackTime + 0.05);

    const gain1 = ctx.createGain();
    gain1.gain.setValueAtTime(0.45, clackTime);
    gain1.gain.exponentialRampToValueAtTime(0.001, clackTime + 0.055);

    osc1.connect(gain1);
    gain1.connect(ctx.destination);
    osc1.start(clackTime);
    osc1.stop(clackTime + 0.06);

    // Secondary micro-bounce clack
    const bounceTime = clackTime + 0.04;
    const osc2 = ctx.createOscillator();
    osc2.type = 'sine';
    osc2.frequency.setValueAtTime(baseFreq * 1.15, bounceTime);

    const gain2 = ctx.createGain();
    gain2.gain.setValueAtTime(0.2, bounceTime);
    gain2.gain.exponentialRampToValueAtTime(0.001, bounceTime + 0.035);

    osc2.connect(gain2);
    gain2.connect(ctx.destination);
    osc2.start(bounceTime);
    osc2.stop(bounceTime + 0.04);
  },

  /**
   * 6. Chess: Piece Move
   * Heavy felted wooden thud (sharper wooden snap + higher transient on capture).
   */
  playChessMove(isCapture = false) {
    if (this.muted) return;
    const ctx = getAudioContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    // Felted wood body thump
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(isCapture ? 160 : 120, now);
    osc.frequency.exponentialRampToValueAtTime(45, now + 0.08);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(isCapture ? 0.6 : 0.45, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.085);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.09);

    // Wooden snap / capture crack
    const noise = ctx.createBufferSource();
    noise.buffer = createNoiseBuffer(ctx, 0.035);
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(isCapture ? 2400 : 1100, now);
    filter.Q.setValueAtTime(isCapture ? 5 : 2.5, now);

    const nGain = ctx.createGain();
    nGain.gain.setValueAtTime(isCapture ? 0.5 : 0.25, now);
    nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.03);

    noise.connect(filter);
    filter.connect(nGain);
    nGain.connect(ctx.destination);
    noise.start(now);
    noise.stop(now + 0.035);
  },

  /**
   * 7. Chess: Check Alert
   * Subtle tense dual-tone warning chime.
   */
  playCheckAlert() {
    if (this.muted) return;
    const ctx = getAudioContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    // Dissonant minor second / tritone warning pair (E5 659Hz & Bb5 932Hz)
    const tones = [659.25, 932.33];
    tones.forEach((freq) => {
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now);

      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.01, now);
      gain.gain.linearRampToValueAtTime(0.18, now + 0.04);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.38);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.4);
    });
  },

  /**
   * 8. Archery: Bow Draw
   * Subtle creaking tension sound.
   */
  playBowDraw() {
    if (this.muted) return;
    const ctx = getAudioContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    // 3 subtle micro-creaks
    [0, 0.06, 0.14].forEach((offset, idx) => {
      const t = now + offset;
      const osc = ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(260 + idx * 80, t);
      osc.frequency.linearRampToValueAtTime(320 + idx * 100, t + 0.04);

      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(900, t);

      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.12, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.045);

      osc.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.05);
    });
  },

  /**
   * 9. Archery: Bow Release
   * Elastic bowstring twang (sawtooth plucked string resonance 110Hz with pitch env + air whoosh).
   */
  playBowRelease() {
    if (this.muted) return;
    const ctx = getAudioContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    // String twang (sawtooth 140Hz -> 105Hz)
    const osc = ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(140, now);
    osc.frequency.exponentialRampToValueAtTime(105, now + 0.18);

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(1100, now);
    filter.frequency.exponentialRampToValueAtTime(200, now + 0.2);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.5, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.25);

    // Air whoosh
    const whoosh = ctx.createBufferSource();
    whoosh.buffer = createNoiseBuffer(ctx, 0.12);
    const wFilter = ctx.createBiquadFilter();
    wFilter.type = 'bandpass';
    wFilter.frequency.setValueAtTime(1500, now);
    wFilter.frequency.exponentialRampToValueAtTime(400, now + 0.1);
    const wGain = ctx.createGain();
    wGain.gain.setValueAtTime(0.3, now);
    wGain.gain.exponentialRampToValueAtTime(0.001, now + 0.11);

    whoosh.connect(wFilter);
    wFilter.connect(wGain);
    wGain.connect(ctx.destination);
    whoosh.start(now);
    whoosh.stop(now + 0.12);
  },

  /**
   * 10. Archery: Arrow Hit
   * Satisfying target thud + if score >= 9, a bright metallic bullseye shimmer ding!
   */
  playArrowHit(score = 8) {
    if (this.muted) return;
    const ctx = getAudioContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    // Target thud
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(160, now);
    osc.frequency.exponentialRampToValueAtTime(50, now + 0.08);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.65, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.09);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.1);

    // Target fiber impact crack
    const noise = ctx.createBufferSource();
    noise.buffer = createNoiseBuffer(ctx, 0.04);
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(1200, now);
    const nGain = ctx.createGain();
    nGain.gain.setValueAtTime(0.35, now);
    nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.035);
    noise.connect(filter);
    filter.connect(nGain);
    nGain.connect(ctx.destination);
    noise.start(now);
    noise.stop(now + 0.04);

    // Bullseye shimmer ding if score >= 9
    if (score >= 9) {
      const bellTones = [2093, 3136]; // C7 & G7
      bellTones.forEach((freq) => {
        const bell = ctx.createOscillator();
        bell.type = 'sine';
        bell.frequency.setValueAtTime(freq, now + 0.02);

        const bGain = ctx.createGain();
        bGain.gain.setValueAtTime(0.25, now + 0.02);
        bGain.gain.exponentialRampToValueAtTime(0.001, now + 0.65);

        bell.connect(bGain);
        bGain.connect(ctx.destination);
        bell.start(now + 0.02);
        bell.stop(now + 0.7);
      });
    }
  },

  /**
   * 11. Wordle: Key Tap
   * Crisp iOS keyboard tactile pop (short 8ms click).
   */
  playKeyTap() {
    if (this.muted) return;
    const ctx = getAudioContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(1350, now);
    osc.frequency.exponentialRampToValueAtTime(300, now + 0.012);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.25, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.014);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.018);
  },

  /**
   * 12. Wordle: Tile Flip
   * Tactile 3D card flip whoosh/pop with pitch:
   * 'correct' = emerald ascending (C5 -> E5),
   * 'present' = gold mid (A4 440Hz),
   * 'absent' = neutral low (A3 220Hz).
   */
  playTileFlip(state = 'absent') {
    if (this.muted) return;
    const ctx = getAudioContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    // Card whoosh
    const whoosh = ctx.createBufferSource();
    whoosh.buffer = createNoiseBuffer(ctx, 0.035);
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(1600, now);
    const wGain = ctx.createGain();
    wGain.gain.setValueAtTime(0.15, now);
    wGain.gain.exponentialRampToValueAtTime(0.001, now + 0.03);
    whoosh.connect(filter);
    filter.connect(wGain);
    wGain.connect(ctx.destination);
    whoosh.start(now);
    whoosh.stop(now + 0.035);

    // Chime tone based on validation state
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    const gain = ctx.createGain();

    if (state === 'correct') {
      osc.frequency.setValueAtTime(523.25, now + 0.02); // C5
      osc.frequency.exponentialRampToValueAtTime(659.25, now + 0.12); // E5
      gain.gain.setValueAtTime(0.28, now + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
    } else if (state === 'present') {
      osc.frequency.setValueAtTime(440, now + 0.02); // A4
      gain.gain.setValueAtTime(0.2, now + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
    } else {
      osc.frequency.setValueAtTime(220, now + 0.02); // A3
      gain.gain.setValueAtTime(0.12, now + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.1);
    }

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now + 0.02);
    osc.stop(now + 0.25);
  },

  /**
   * 13. Turn Notification Chime
   * Crisp Apple iMessage GamePigeon chime (two-note fifth G5 -> D6 with warm bell harmonics).
   */
  playChime() {
    if (this.muted) return;
    const ctx = getAudioContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    const notes = [
      { freq: 783.99, time: now },        // G5
      { freq: 1174.66, time: now + 0.11 } // D6
    ];

    notes.forEach(({ freq, time }) => {
      // Fundamental
      const osc1 = ctx.createOscillator();
      osc1.type = 'sine';
      osc1.frequency.setValueAtTime(freq, time);

      // Harmonic
      const osc2 = ctx.createOscillator();
      osc2.type = 'sine';
      osc2.frequency.setValueAtTime(freq * 2, time);

      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.32, time);
      gain.gain.exponentialRampToValueAtTime(0.001, time + 0.52);

      osc1.connect(gain);
      osc2.connect(gain);
      gain.connect(ctx.destination);

      osc1.start(time);
      osc2.start(time);
      osc1.stop(time + 0.55);
      osc2.stop(time + 0.55);
    });
  },

  /**
   * 14. Victory Fanfare
   * Warm celebratory major triad arpeggio (C5 -> E5 -> G5 -> C6 with shimmer).
   */
  playVictoryFanfare() {
    if (this.muted) return;
    const ctx = getAudioContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    const chord = [
      { freq: 523.25, time: now },
      { freq: 659.25, time: now + 0.10 },
      { freq: 783.99, time: now + 0.20 },
      { freq: 1046.50, time: now + 0.30 },
    ];

    chord.forEach(({ freq, time }, idx) => {
      const osc = ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, time);

      const oscHarmonic = ctx.createOscillator();
      oscHarmonic.type = 'sine';
      oscHarmonic.frequency.setValueAtTime(freq * 2, time);

      const gain = ctx.createGain();
      const dur = idx === chord.length - 1 ? 0.8 : 0.45;
      gain.gain.setValueAtTime(0.28, time);
      gain.gain.exponentialRampToValueAtTime(0.001, time + dur);

      osc.connect(gain);
      oscHarmonic.connect(gain);
      gain.connect(ctx.destination);

      osc.start(time);
      oscHarmonic.start(time);
      osc.stop(time + dur + 0.05);
      oscHarmonic.stop(time + dur + 0.05);
    });
  },

  /**
   * 15. Defeat Motif
   * Gentle sympathetic descending motif (Eb5 -> D5 -> C5 -> G4 with mellow lowpass filter).
   */
  playDefeat() {
    if (this.muted) return;
    const ctx = getAudioContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    const motif = [
      { freq: 622.25, time: now },
      { freq: 587.33, time: now + 0.16 },
      { freq: 523.25, time: now + 0.32 },
      { freq: 392.00, time: now + 0.50, dur: 0.7 },
    ];

    motif.forEach(({ freq, time, dur = 0.38 }) => {
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, time);

      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(750, time);

      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.24, time);
      gain.gain.exponentialRampToValueAtTime(0.001, time + dur);

      osc.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);

      osc.start(time);
      osc.stop(time + dur + 0.05);
    });
  },

  /**
   * 16. Flagged: Card Shuffle
   * 3 rapid staggered crisp card-stock riffle snaps (0ms, 38ms, 78ms)
   * using bandpass-filtered noise (1800Hz -> 2600Hz) + subtle low paper thump.
   */
  playCardShuffle() {
    if (this.muted) return;
    const ctx = getAudioContext();
    if (!ctx) return;
    const dest = getMasterBus(ctx) || ctx.destination;
    const now = ctx.currentTime;
    const delays = [0, 0.038, 0.078];

    delays.forEach((delay) => {
      const t = now + delay;
      const jitter = pitchJitter(0.06);

      // Crisp card-stock riffle snap
      const noise = ctx.createBufferSource();
      noise.buffer = getSharedNoiseBuffer(ctx);
      const bpf = ctx.createBiquadFilter();
      bpf.type = 'bandpass';
      bpf.frequency.setValueAtTime(1800 * jitter, t);
      bpf.frequency.exponentialRampToValueAtTime(2600 * jitter, t + 0.024);
      bpf.Q.setValueAtTime(2.4, t);

      const nGain = ctx.createGain();
      nGain.gain.setValueAtTime(0.28, t);
      nGain.gain.exponentialRampToValueAtTime(0.001, t + 0.028);

      noise.connect(bpf);
      bpf.connect(nGain);
      nGain.connect(dest);
      noise.start(t, Math.random() * 0.12, 0.034);

      // Subtle low paper body thump
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(135 * jitter, t);
      osc.frequency.exponentialRampToValueAtTime(58, t + 0.032);

      const oGain = ctx.createGain();
      oGain.gain.setValueAtTime(0.16, t);
      oGain.gain.exponentialRampToValueAtTime(0.001, t + 0.036);

      osc.connect(oGain);
      oGain.connect(dest);
      osc.start(t);
      osc.stop(t + 0.042);
    });
  },

  /**
   * 17. Flagged: Flag Lock
   * Tactile 3D button depression click + deep lock-in thud
   * (210Hz -> 68Hz sine over 70ms + 2900Hz short transient snap).
   */
  playFlagLock() {
    if (this.muted) return;
    const ctx = getAudioContext();
    if (!ctx) return;
    const dest = getMasterBus(ctx) || ctx.destination;
    const jitter = pitchJitter(0.05);
    const now = ctx.currentTime;

    // 2900Hz short transient snap (tactile switch click)
    const snapOsc = ctx.createOscillator();
    snapOsc.type = 'triangle';
    snapOsc.frequency.setValueAtTime(2900 * jitter, now);
    snapOsc.frequency.exponentialRampToValueAtTime(1150 * jitter, now + 0.012);

    const snapGain = ctx.createGain();
    snapGain.gain.setValueAtTime(0.26, now);
    snapGain.gain.exponentialRampToValueAtTime(0.001, now + 0.015);

    snapOsc.connect(snapGain);
    snapGain.connect(dest);
    snapOsc.start(now);
    snapOsc.stop(now + 0.018);

    const snapNoise = ctx.createBufferSource();
    snapNoise.buffer = getSharedNoiseBuffer(ctx);
    const snapFilter = ctx.createBiquadFilter();
    snapFilter.type = 'bandpass';
    snapFilter.frequency.setValueAtTime(2900 * jitter, now);
    snapFilter.Q.setValueAtTime(2.8, now);

    const nGain = ctx.createGain();
    nGain.gain.setValueAtTime(0.22, now);
    nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.014);

    snapNoise.connect(snapFilter);
    snapFilter.connect(nGain);
    nGain.connect(dest);
    snapNoise.start(now, Math.random() * 0.1, 0.02);

    // Deep lock-in thud (210Hz -> 68Hz sine over 70ms)
    const thudOsc = ctx.createOscillator();
    thudOsc.type = 'sine';
    thudOsc.frequency.setValueAtTime(210 * jitter, now);
    thudOsc.frequency.exponentialRampToValueAtTime(68, now + 0.07);

    const thudGain = ctx.createGain();
    thudGain.gain.setValueAtTime(0.48, now);
    thudGain.gain.exponentialRampToValueAtTime(0.001, now + 0.085);

    thudOsc.connect(thudGain);
    thudGain.connect(dest);
    thudOsc.start(now);
    thudOsc.stop(now + 0.09);
  },

  /**
   * 18. Flagged: Reveal Flip
   * Smooth 3D card-flip whoosh (bandpass noise sweeping 450Hz -> 2400Hz over 150ms)
   * followed by a crisp card-settle snap at +130ms.
   */
  playRevealFlip() {
    if (this.muted) return;
    const ctx = getAudioContext();
    if (!ctx) return;
    const dest = getMasterBus(ctx) || ctx.destination;
    const jitter = pitchJitter(0.05);
    const now = ctx.currentTime;

    // 3D card-flip air whoosh (450Hz -> 2400Hz over 150ms)
    const whoosh = ctx.createBufferSource();
    whoosh.buffer = getSharedNoiseBuffer(ctx);
    const wFilter = ctx.createBiquadFilter();
    wFilter.type = 'bandpass';
    wFilter.frequency.setValueAtTime(450 * jitter, now);
    wFilter.frequency.exponentialRampToValueAtTime(2400 * jitter, now + 0.15);
    wFilter.Q.setValueAtTime(1.6, now);

    const wGain = ctx.createGain();
    wGain.gain.setValueAtTime(0.02, now);
    wGain.gain.linearRampToValueAtTime(0.24, now + 0.065);
    wGain.gain.exponentialRampToValueAtTime(0.001, now + 0.155);

    whoosh.connect(wFilter);
    wFilter.connect(wGain);
    wGain.connect(dest);
    whoosh.start(now, Math.random() * 0.1, 0.165);

    // Crisp card-settle snap at +130ms
    const tSnap = now + 0.13;
    const settleNoise = ctx.createBufferSource();
    settleNoise.buffer = getSharedNoiseBuffer(ctx);
    const sFilter = ctx.createBiquadFilter();
    sFilter.type = 'bandpass';
    sFilter.frequency.setValueAtTime(2250 * jitter, tSnap);
    sFilter.Q.setValueAtTime(2.5, tSnap);

    const sGain = ctx.createGain();
    sGain.gain.setValueAtTime(0.3, tSnap);
    sGain.gain.exponentialRampToValueAtTime(0.001, tSnap + 0.024);

    settleNoise.connect(sFilter);
    sFilter.connect(sGain);
    sGain.connect(dest);
    settleNoise.start(tSnap, Math.random() * 0.1, 0.03);

    const settleThump = ctx.createOscillator();
    settleThump.type = 'sine';
    settleThump.frequency.setValueAtTime(160 * jitter, tSnap);
    settleThump.frequency.exponentialRampToValueAtTime(60, tSnap + 0.042);

    const stGain = ctx.createGain();
    stGain.gain.setValueAtTime(0.24, tSnap);
    stGain.gain.exponentialRampToValueAtTime(0.001, tSnap + 0.048);

    settleThump.connect(stGain);
    stGain.connect(dest);
    settleThump.start(tSnap);
    settleThump.stop(tSnap + 0.055);
  },

  /**
   * 19. Flagged: Sync Chime
   * Celebratory major-9th harmonic arpeggio (C5, E5, G5, B5, D6)
   * staggered by 45ms with warm triangle/sine blend.
   */
  playSyncChime() {
    if (this.muted) return;
    const ctx = getAudioContext();
    if (!ctx) return;
    const dest = getMasterBus(ctx) || ctx.destination;
    const jitter = pitchJitter(0.01);
    const now = ctx.currentTime;

    const notes = [523.25, 659.25, 783.99, 987.77, 1174.66]; // C5, E5, G5, B5, D6
    notes.forEach((baseFreq, idx) => {
      const t = now + idx * 0.045;
      const freq = baseFreq * jitter;
      const dur = idx === notes.length - 1 ? 0.72 : 0.42;

      const triOsc = ctx.createOscillator();
      triOsc.type = 'triangle';
      triOsc.frequency.setValueAtTime(freq, t);

      const sineOsc = ctx.createOscillator();
      sineOsc.type = 'sine';
      sineOsc.frequency.setValueAtTime(freq, t);

      const triGain = ctx.createGain();
      triGain.gain.setValueAtTime(0.18, t);
      triGain.gain.exponentialRampToValueAtTime(0.001, t + dur);

      const sineGain = ctx.createGain();
      sineGain.gain.setValueAtTime(0.16, t);
      sineGain.gain.exponentialRampToValueAtTime(0.001, t + dur);

      triOsc.connect(triGain);
      sineOsc.connect(sineGain);
      triGain.connect(dest);
      sineGain.connect(dest);

      triOsc.start(t);
      sineOsc.start(t);
      triOsc.stop(t + dur + 0.04);
      sineOsc.stop(t + dur + 0.04);
    });
  },

  /**
   * 20. Flagged: Red Flag Buzzer
   * Dramatic low-brass clash stinger — two detuned sawtooth oscillators (116Hz and 123Hz)
   * through a 420Hz lowpass filter in a double-pulse (0..110ms and 140..320ms)
   * with a sub-bass sine drop (95Hz -> 48Hz).
   */
  playRedFlagBuzzer() {
    if (this.muted) return;
    const ctx = getAudioContext();
    if (!ctx) return;
    const dest = getMasterBus(ctx) || ctx.destination;
    const jitter = pitchJitter(0.03);
    const now = ctx.currentTime;

    const pulses = [
      { start: 0, end: 0.11, peak: 0.34 },
      { start: 0.14, end: 0.32, peak: 0.42 },
    ];

    pulses.forEach(({ start, end, peak }) => {
      const tStart = now + start;
      const tEnd = now + end;

      const oscA = ctx.createOscillator();
      oscA.type = 'sawtooth';
      oscA.frequency.setValueAtTime(116 * jitter, tStart);

      const oscB = ctx.createOscillator();
      oscB.type = 'sawtooth';
      oscB.frequency.setValueAtTime(123 * jitter, tStart);

      const lpf = ctx.createBiquadFilter();
      lpf.type = 'lowpass';
      lpf.frequency.setValueAtTime(420, tStart);
      lpf.Q.setValueAtTime(1.4, tStart);

      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.001, tStart);
      gain.gain.linearRampToValueAtTime(peak, tStart + 0.01);
      gain.gain.setValueAtTime(peak * 0.85, Math.max(tStart + 0.012, tEnd - 0.025));
      gain.gain.exponentialRampToValueAtTime(0.001, tEnd);

      oscA.connect(lpf);
      oscB.connect(lpf);
      lpf.connect(gain);
      gain.connect(dest);

      oscA.start(tStart);
      oscB.start(tStart);
      oscA.stop(tEnd + 0.02);
      oscB.stop(tEnd + 0.02);
    });

    // Sub-bass sine drop (95Hz -> 48Hz)
    const subOsc = ctx.createOscillator();
    subOsc.type = 'sine';
    subOsc.frequency.setValueAtTime(95 * jitter, now + 0.14);
    subOsc.frequency.exponentialRampToValueAtTime(48, now + 0.32);

    const subGain = ctx.createGain();
    subGain.gain.setValueAtTime(0.42, now + 0.14);
    subGain.gain.exponentialRampToValueAtTime(0.001, now + 0.34);

    subOsc.connect(subGain);
    subGain.connect(dest);
    subOsc.start(now + 0.14);
    subOsc.stop(now + 0.35);
  },

  /**
   * 21. Mind Meld: Dial Tick
   * Crisp 12ms mechanical rotary detent click (bandpass noise @ 3200Hz + 1100Hz sine micro-pip).
   */
  playDialTick() {
    if (this.muted) return;
    const ctx = getAudioContext();
    if (!ctx) return;
    const dest = getMasterBus(ctx) || ctx.destination;
    const jitter = pitchJitter(0.05);
    const now = ctx.currentTime;

    const noise = ctx.createBufferSource();
    noise.buffer = getSharedNoiseBuffer(ctx);
    const bpf = ctx.createBiquadFilter();
    bpf.type = 'bandpass';
    bpf.frequency.setValueAtTime(3200 * jitter, now);
    bpf.Q.setValueAtTime(3.0, now);

    const nGain = ctx.createGain();
    nGain.gain.setValueAtTime(0.24, now);
    nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.012);

    noise.connect(bpf);
    bpf.connect(nGain);
    nGain.connect(dest);
    noise.start(now, Math.random() * 0.1, 0.014);

    const pip = ctx.createOscillator();
    pip.type = 'sine';
    pip.frequency.setValueAtTime(1100 * jitter, now);
    pip.frequency.exponentialRampToValueAtTime(580 * jitter, now + 0.012);

    const pGain = ctx.createGain();
    pGain.gain.setValueAtTime(0.2, now);
    pGain.gain.exponentialRampToValueAtTime(0.001, now + 0.012);

    pip.connect(pGain);
    pGain.connect(dest);
    pip.start(now);
    pip.stop(now + 0.016);
  },

  /**
   * 22. Mutual Unlock: Vault Unlock
   * Two-tone metallic latch click (900Hz -> 1350Hz @ 0ms & 45ms)
   * followed by a warm harmonic shimmer chord (587Hz D5, 880Hz A5, 1174Hz D6).
   */
  playVaultUnlock() {
    if (this.muted) return;
    const ctx = getAudioContext();
    if (!ctx) return;
    const dest = getMasterBus(ctx) || ctx.destination;
    const jitter = pitchJitter(0.02);
    const now = ctx.currentTime;

    const latches = [
      { freq: 900 * jitter, offset: 0 },
      { freq: 1350 * jitter, offset: 0.045 },
    ];

    latches.forEach(({ freq, offset }) => {
      const t = now + offset;
      const osc = ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, t);
      osc.frequency.exponentialRampToValueAtTime(freq * 0.72, t + 0.022);

      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.28, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.026);

      osc.connect(gain);
      gain.connect(dest);
      osc.start(t);
      osc.stop(t + 0.03);

      const noise = ctx.createBufferSource();
      noise.buffer = getSharedNoiseBuffer(ctx);
      const bpf = ctx.createBiquadFilter();
      bpf.type = 'bandpass';
      bpf.frequency.setValueAtTime(2800 * jitter, t);
      bpf.Q.setValueAtTime(3.4, t);

      const nGain = ctx.createGain();
      nGain.gain.setValueAtTime(0.18, t);
      nGain.gain.exponentialRampToValueAtTime(0.001, t + 0.016);

      noise.connect(bpf);
      bpf.connect(nGain);
      nGain.connect(dest);
      noise.start(t, Math.random() * 0.1, 0.02);
    });

    // Warm harmonic shimmer chord (D5, A5, D6)
    const chord = [587.33, 880.0, 1174.66];
    const chordStart = now + 0.075;
    chord.forEach((freq, idx) => {
      const t = chordStart + idx * 0.02;
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, t);

      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(0.18, t + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.52);

      osc.connect(gain);
      gain.connect(dest);
      osc.start(t);
      osc.stop(t + 0.56);
    });
  },

  /**
   * 23. Two Truths & a Wager: Chip Clink
   * Staggered ceramic poker-chip clinks (up to 4 micro-impacts 28ms apart)
   * using high-Q sine partials at 2950Hz and 4320Hz with pitch jitter.
   */
  playChipClink(count = 1) {
    if (this.muted) return;
    const ctx = getAudioContext();
    if (!ctx) return;
    const dest = getMasterBus(ctx) || ctx.destination;
    const hits = Math.max(1, Math.min(Math.floor(count) || 1, 4));
    const now = ctx.currentTime;

    for (let i = 0; i < hits; i++) {
      const t = now + i * 0.028;
      const jitter = pitchJitter(0.06);

      [2950, 4320].forEach((baseFreq, pIdx) => {
        const osc = ctx.createOscillator();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(baseFreq * jitter, t);

        const bpf = ctx.createBiquadFilter();
        bpf.type = 'bandpass';
        bpf.frequency.setValueAtTime(baseFreq * jitter, t);
        bpf.Q.setValueAtTime(8.0, t);

        const gain = ctx.createGain();
        gain.gain.setValueAtTime(pIdx === 0 ? 0.34 : 0.24, t);
        gain.gain.exponentialRampToValueAtTime(0.001, t + 0.042);

        osc.connect(bpf);
        bpf.connect(gain);
        gain.connect(dest);
        osc.start(t);
        osc.stop(t + 0.048);
      });

      const snap = ctx.createBufferSource();
      snap.buffer = getSharedNoiseBuffer(ctx);
      const snapFilter = ctx.createBiquadFilter();
      snapFilter.type = 'bandpass';
      snapFilter.frequency.setValueAtTime(3600 * jitter, t);
      snapFilter.Q.setValueAtTime(2.6, t);

      const sGain = ctx.createGain();
      sGain.gain.setValueAtTime(0.18, t);
      sGain.gain.exponentialRampToValueAtTime(0.001, t + 0.01);

      snap.connect(snapFilter);
      snapFilter.connect(sGain);
      sGain.connect(dest);
      snap.start(t, Math.random() * 0.1, 0.014);
    }
  },

  /**
   * 24. Camera Roulette: Shutter Snap
   * Mechanical SLR mirror/curtain snap (0ms and 32ms filtered noise bursts)
   * + subtle flash-ready high sine ping (2600Hz).
   */
  playShutterSnap() {
    if (this.muted) return;
    const ctx = getAudioContext();
    if (!ctx) return;
    const dest = getMasterBus(ctx) || ctx.destination;
    const jitter = pitchJitter(0.04);
    const now = ctx.currentTime;

    [
      { offset: 0, freq: 2400, gain: 0.38, dur: 0.024 },
      { offset: 0.032, freq: 3100, gain: 0.3, dur: 0.02 },
    ].forEach(({ offset, freq, gain, dur }) => {
      const t = now + offset;
      const noise = ctx.createBufferSource();
      noise.buffer = getSharedNoiseBuffer(ctx);
      const bpf = ctx.createBiquadFilter();
      bpf.type = 'bandpass';
      bpf.frequency.setValueAtTime(freq * jitter, t);
      bpf.Q.setValueAtTime(2.2, t);

      const nGain = ctx.createGain();
      nGain.gain.setValueAtTime(gain, t);
      nGain.gain.exponentialRampToValueAtTime(0.001, t + dur);

      noise.connect(bpf);
      bpf.connect(nGain);
      nGain.connect(dest);
      noise.start(t, Math.random() * 0.1, dur + 0.006);

      const thump = ctx.createOscillator();
      thump.type = 'sine';
      thump.frequency.setValueAtTime(190 * jitter, t);
      thump.frequency.exponentialRampToValueAtTime(65, t + 0.022);

      const tGain = ctx.createGain();
      tGain.gain.setValueAtTime(0.24, t);
      tGain.gain.exponentialRampToValueAtTime(0.001, t + 0.026);

      thump.connect(tGain);
      tGain.connect(dest);
      thump.start(t);
      thump.stop(t + 0.03);
    });

    // Subtle flash-ready high sine ping (2600Hz)
    const pingTime = now + 0.06;
    const ping = ctx.createOscillator();
    ping.type = 'sine';
    ping.frequency.setValueAtTime(2600 * jitter, pingTime);

    const pingGain = ctx.createGain();
    pingGain.gain.setValueAtTime(0.11, pingTime);
    pingGain.gain.exponentialRampToValueAtTime(0.001, pingTime + 0.16);

    ping.connect(pingGain);
    pingGain.connect(dest);
    ping.start(pingTime);
    ping.stop(pingTime + 0.18);
  },

  /**
   * 25. Hot Takes: Gavel Slam
   * Heavy hardwood gavel block strike (140Hz -> 44Hz sine thud + 1750Hz woody bandpass transient)
   * + 55ms room slapback echo.
   */
  playGavelSlam() {
    if (this.muted) return;
    const ctx = getAudioContext();
    if (!ctx) return;
    const dest = getMasterBus(ctx) || ctx.destination;
    const jitter = pitchJitter(0.04);
    const now = ctx.currentTime;

    const triggerStrike = (t, level) => {
      const thud = ctx.createOscillator();
      thud.type = 'sine';
      thud.frequency.setValueAtTime(140 * jitter, t);
      thud.frequency.exponentialRampToValueAtTime(44, t + 0.095);

      const tGain = ctx.createGain();
      tGain.gain.setValueAtTime(0.62 * level, t);
      tGain.gain.exponentialRampToValueAtTime(0.001, t + 0.11);

      thud.connect(tGain);
      tGain.connect(dest);
      thud.start(t);
      thud.stop(t + 0.12);

      const wood = ctx.createBufferSource();
      wood.buffer = getSharedNoiseBuffer(ctx);
      const bpf = ctx.createBiquadFilter();
      bpf.type = 'bandpass';
      bpf.frequency.setValueAtTime(1750 * jitter, t);
      bpf.Q.setValueAtTime(3.6, t);

      const wGain = ctx.createGain();
      wGain.gain.setValueAtTime(0.45 * level, t);
      wGain.gain.exponentialRampToValueAtTime(0.001, t + 0.036);

      wood.connect(bpf);
      bpf.connect(wGain);
      wGain.connect(dest);
      wood.start(t, Math.random() * 0.1, 0.042);
    };

    triggerStrike(now, 1.0);
    // 55ms room slapback echo
    triggerStrike(now + 0.055, 0.28);
  },

  /**
   * 26. Plot Twist: Typewriter Click
   * Ultra-short 9ms mechanical keystroke clack (2400Hz bandpass noise + 800Hz triangle transient)
   * with ±10% pitch jitter.
   */
  playTypewriterClick() {
    if (this.muted) return;
    const ctx = getAudioContext();
    if (!ctx) return;
    const dest = getMasterBus(ctx) || ctx.destination;
    const jitter = pitchJitter(0.1);
    const now = ctx.currentTime;

    const noise = ctx.createBufferSource();
    noise.buffer = getSharedNoiseBuffer(ctx);
    const bpf = ctx.createBiquadFilter();
    bpf.type = 'bandpass';
    bpf.frequency.setValueAtTime(2400 * jitter, now);
    bpf.Q.setValueAtTime(3.0, now);

    const nGain = ctx.createGain();
    nGain.gain.setValueAtTime(0.28, now);
    nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.009);

    noise.connect(bpf);
    bpf.connect(nGain);
    nGain.connect(dest);
    noise.start(now, Math.random() * 0.1, 0.012);

    const key = ctx.createOscillator();
    key.type = 'triangle';
    key.frequency.setValueAtTime(800 * jitter, now);
    key.frequency.exponentialRampToValueAtTime(320 * jitter, now + 0.009);

    const kGain = ctx.createGain();
    kGain.gain.setValueAtTime(0.22, now);
    kGain.gain.exponentialRampToValueAtTime(0.001, now + 0.009);

    key.connect(kGain);
    kGain.connect(dest);
    key.start(now);
    key.stop(now + 0.013);
  },
};

// Global attachment for both ES module & vanilla script tag support
if (typeof window !== 'undefined') {
  window.SoundFX = SoundFX;
}

export default SoundFX;
