/**
 * Procedural SFX synthesizers on raw Web Audio nodes (no Phaser, no samples).
 * Every recipe returns the source nodes it created so the AudioManager can track voices.
 */

export interface SfxKit {
  ctx: AudioContext;
  /** Dry sfx bus. */
  out: AudioNode;
  /** Reverb send (convolver input). */
  reverb: AudioNode;
  /** Shared white-noise buffer. */
  noise: AudioBuffer;
  /** Random source in [0, 1). */
  random: () => number;
}

export interface ToneOptions {
  type?: OscillatorType;
  freq: number;
  freqEnd?: number;
  duration: number;
  gain: number;
  attack?: number;
  delay?: number;
  detune?: number;
  reverb?: number;
}

export interface NoiseOptions {
  duration: number;
  gain: number;
  attack?: number;
  delay?: number;
  filter?: { type?: BiquadFilterType; freq: number; freqEnd?: number; q?: number };
  reverb?: number;
}

export type Synth = (kit: SfxKit) => AudioScheduledSourceNode[];

/** Max random pitch deviation for shot variants (±6%). */
export const MAX_PITCH_VARIANCE = 0.06;
export const SHOT_VARIANTS = 3;

/* --------------------------------- primitives --------------------------------- */

export function createNoiseBuffer(ctx: AudioContext, seconds = 1): AudioBuffer {
  const length = Math.floor(ctx.sampleRate * seconds);
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < length; i++) data[i] = Math.random() * 2 - 1;
  return buffer;
}

/** Noise burst with exponential decay – impulse response for the reverb convolver. */
export function createImpulseResponse(ctx: AudioContext, seconds = 1.8, decay = 2.8): AudioBuffer {
  const length = Math.floor(ctx.sampleRate * seconds);
  const buffer = ctx.createBuffer(2, length, ctx.sampleRate);
  for (let c = 0; c < buffer.numberOfChannels; c++) {
    const data = buffer.getChannelData(c);
    for (let i = 0; i < length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / length) ** decay;
  }
  return buffer;
}

function sendReverb(kit: SfxKit, node: AudioNode, amount: number): void {
  const send = kit.ctx.createGain();
  send.gain.value = amount;
  node.connect(send);
  send.connect(kit.reverb);
}

function envelope(
  kit: SfxKit,
  gain: number,
  attack: number,
  duration: number,
  t0: number,
): GainNode {
  const env = kit.ctx.createGain();
  env.gain.setValueAtTime(0.0001, t0);
  env.gain.linearRampToValueAtTime(gain, t0 + attack);
  env.gain.exponentialRampToValueAtTime(0.0001, t0 + duration);
  env.connect(kit.out);
  return env;
}

/** Oscillator with pitch sweep and AD envelope. */
export function tone(kit: SfxKit, o: ToneOptions): OscillatorNode {
  const { ctx } = kit;
  const t0 = ctx.currentTime + (o.delay ?? 0);
  const attack = o.attack ?? 0.004;
  const osc = ctx.createOscillator();
  osc.type = o.type ?? 'sine';
  osc.frequency.setValueAtTime(Math.max(20, o.freq), t0);
  if (o.freqEnd !== undefined) {
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, o.freqEnd), t0 + o.duration);
  }
  if (o.detune !== undefined) osc.detune.value = o.detune;
  const env = envelope(kit, o.gain, attack, o.duration, t0);
  osc.connect(env);
  if (o.reverb) sendReverb(kit, env, o.reverb);
  osc.start(t0);
  osc.stop(t0 + o.duration + 0.05);
  return osc;
}

/** Filtered looping noise burst (shared buffer, random offset) with AD envelope. */
export function noiseBurst(kit: SfxKit, o: NoiseOptions): AudioBufferSourceNode {
  const { ctx } = kit;
  const t0 = ctx.currentTime + (o.delay ?? 0);
  const src = ctx.createBufferSource();
  src.buffer = kit.noise;
  src.loop = true;
  let tail: AudioNode = src;
  if (o.filter) {
    const filter = ctx.createBiquadFilter();
    filter.type = o.filter.type ?? 'bandpass';
    filter.frequency.setValueAtTime(Math.max(20, o.filter.freq), t0);
    if (o.filter.freqEnd !== undefined) {
      filter.frequency.exponentialRampToValueAtTime(
        Math.max(20, o.filter.freqEnd),
        t0 + o.duration,
      );
    }
    filter.Q.value = o.filter.q ?? 1;
    tail.connect(filter);
    tail = filter;
  }
  const env = envelope(kit, o.gain, o.attack ?? 0.002, o.duration, t0);
  tail.connect(env);
  if (o.reverb) sendReverb(kit, env, o.reverb);
  src.start(t0, kit.random() * 0.5);
  src.stop(t0 + o.duration + 0.05);
  return src;
}

const PENTA_SEMITONES: readonly number[] = [0, 3, 5, 7, 10];

/** Frequency of a minor-pentatonic degree (0-based, may be negative / > 4) above `base`. */
export function pentaFreq(base: number, degree: number): number {
  const octave = Math.floor(degree / PENTA_SEMITONES.length);
  const semitone =
    PENTA_SEMITONES[
      ((degree % PENTA_SEMITONES.length) + PENTA_SEMITONES.length) % PENTA_SEMITONES.length
    ] ?? 0;
  return base * 2 ** ((octave * 12 + semitone) / 12);
}

const pitchVariance = (kit: SfxKit): number => 1 + (kit.random() * 2 - 1) * MAX_PITCH_VARIANCE;

/* ---------------------------------- recipes ---------------------------------- */

/** Gunshot: noise crack + low body + reverb tail. Three timbres, random pitch. */
export function playShot(
  kit: SfxKit,
  variant = Math.floor(kit.random() * SHOT_VARIANTS),
  pitch = pitchVariance(kit),
): AudioScheduledSourceNode[] {
  const p = pitch;
  switch (variant) {
    case 0:
      return [
        noiseBurst(kit, {
          duration: 0.09,
          gain: 0.7,
          filter: { freq: 1800 * p, freqEnd: 400 * p, q: 0.8 },
          reverb: 0.35,
        }),
        tone(kit, {
          type: 'triangle',
          freq: 200 * p,
          freqEnd: 55 * p,
          duration: 0.11,
          gain: 0.6,
          reverb: 0.2,
        }),
      ];
    case 1:
      return [
        noiseBurst(kit, {
          duration: 0.07,
          gain: 0.65,
          filter: { freq: 2400 * p, freqEnd: 600 * p, q: 0.7 },
          reverb: 0.3,
        }),
        tone(kit, {
          type: 'square',
          freq: 160 * p,
          freqEnd: 50 * p,
          duration: 0.13,
          gain: 0.45,
          reverb: 0.2,
        }),
      ];
    default:
      return [
        noiseBurst(kit, {
          duration: 0.11,
          gain: 0.75,
          filter: { freq: 1400 * p, freqEnd: 300 * p, q: 0.9 },
          reverb: 0.4,
        }),
        tone(kit, { type: 'sine', freq: 240 * p, freqEnd: 60 * p, duration: 0.1, gain: 0.7 }),
        tone(kit, { type: 'square', freq: 1200 * p, freqEnd: 900 * p, duration: 0.03, gain: 0.25 }),
      ];
  }
}

/** Dry fire on an empty magazine. */
export const playEmptyClick: Synth = (kit) => [
  tone(kit, { type: 'square', freq: 1400, freqEnd: 900, duration: 0.025, gain: 0.25 }),
  noiseBurst(kit, { duration: 0.02, gain: 0.2, filter: { type: 'highpass', freq: 3000 } }),
];

/** Magazine out: two mechanical clicks. */
export const playReloadStart: Synth = (kit) => [
  tone(kit, { type: 'square', freq: 500, freqEnd: 380, duration: 0.03, gain: 0.3 }),
  noiseBurst(kit, { duration: 0.02, gain: 0.2, filter: { freq: 2500 } }),
  tone(kit, { type: 'square', freq: 420, freqEnd: 300, duration: 0.035, gain: 0.3, delay: 0.07 }),
  noiseBurst(kit, { duration: 0.025, gain: 0.2, filter: { freq: 1800 }, delay: 0.07 }),
];

/** Bolt slamming shut. */
export const playReloadEnd: Synth = (kit) => [
  noiseBurst(kit, { duration: 0.04, gain: 0.35, filter: { freq: 3000 } }),
  tone(kit, { type: 'triangle', freq: 900, freqEnd: 400, duration: 0.06, gain: 0.35 }),
  tone(kit, { type: 'square', freq: 300, duration: 0.03, gain: 0.3, delay: 0.04 }),
];

/** Regular hit: thud + short noise. */
export const playHit: Synth = (kit) => [
  tone(kit, { type: 'sine', freq: 320, freqEnd: 160, duration: 0.08, gain: 0.5 }),
  noiseBurst(kit, { duration: 0.04, gain: 0.3, filter: { freq: 900 }, reverb: 0.2 }),
];

/** Perfect hit: thud + bright two-note chime with reverb. */
export const playPerfectHit: Synth = (kit) => [
  ...playHit(kit),
  tone(kit, { type: 'sine', freq: 880, duration: 0.22, gain: 0.3, reverb: 0.5 }),
  tone(kit, { type: 'sine', freq: 1320, duration: 0.2, gain: 0.2, delay: 0.03, reverb: 0.5 }),
];

/** Rising pentatonic arpeggio; higher milestones get an extra top note. */
export function playComboMilestone(kit: SfxKit, level = 1): AudioScheduledSourceNode[] {
  const shift = ((level - 1) % 3) * 2;
  const degrees = [0, 2, 4].map((d) => d + shift);
  const nodes = degrees.map((degree, i) =>
    tone(kit, {
      type: 'triangle',
      freq: pentaFreq(440, degree),
      duration: 0.14,
      gain: 0.3,
      delay: i * 0.07,
      reverb: 0.4,
    }),
  );
  if (level >= 3) {
    nodes.push(
      tone(kit, {
        type: 'triangle',
        freq: pentaFreq(440, shift + 5),
        duration: 0.2,
        gain: 0.3,
        delay: 0.21,
        reverb: 0.45,
      }),
    );
  }
  return nodes;
}

export const playUiClick: Synth = (kit) => [
  tone(kit, { type: 'sine', freq: 660, freqEnd: 520, duration: 0.045, gain: 0.25 }),
];

export const playUiHover: Synth = (kit) => [
  tone(kit, { type: 'sine', freq: 440, duration: 0.03, gain: 0.12, attack: 0.01 }),
];

/** Rare target appears: sparkle glissando. */
export const playRareTarget: Synth = (kit) => [
  tone(kit, { type: 'sine', freq: 1200, freqEnd: 2400, duration: 0.3, gain: 0.3, reverb: 0.6 }),
  tone(kit, {
    type: 'sine',
    freq: 1800,
    freqEnd: 3000,
    duration: 0.25,
    gain: 0.15,
    delay: 0.06,
    reverb: 0.6,
  }),
  noiseBurst(kit, {
    duration: 0.2,
    gain: 0.1,
    filter: { type: 'highpass', freq: 4000 },
    reverb: 0.4,
  }),
];

/** Boss intro: low rumble. */
export const playBossIntro: Synth = (kit) => [
  tone(kit, {
    type: 'sawtooth',
    freq: 55,
    freqEnd: 48,
    duration: 1.2,
    gain: 0.5,
    attack: 0.1,
    reverb: 0.3,
  }),
  tone(kit, { type: 'sine', freq: 41, duration: 1.2, gain: 0.4, attack: 0.1 }),
  noiseBurst(kit, {
    duration: 1.4,
    gain: 0.35,
    attack: 0.2,
    filter: { type: 'lowpass', freq: 300 },
  }),
];

/** Boss phase change: metallic scrape + rising alarm. */
export function playBossPhase(kit: SfxKit, phase = 1): AudioScheduledSourceNode[] {
  const base = 110 / Math.max(1, phase);
  return [
    noiseBurst(kit, {
      duration: 0.45,
      gain: 0.3,
      attack: 0.01,
      filter: { type: 'bandpass', freq: 1800, freqEnd: 600, q: 2 },
    }),
    tone(kit, {
      type: 'sawtooth',
      freq: base * 2,
      freqEnd: base * 3,
      duration: 0.5,
      gain: 0.25,
      attack: 0.02,
    }),
    tone(kit, {
      type: 'square',
      freq: base * 4,
      duration: 0.3,
      gain: 0.12,
      attack: 0.02,
      delay: 0.18,
      reverb: 0.3,
    }),
  ];
}

/** Boss defeat: big low boom + falling feather arpeggio. */
export const playBossDefeat: Synth = (kit) => [
  tone(kit, {
    type: 'sine',
    freq: 70,
    freqEnd: 32,
    duration: 1.2,
    gain: 0.6,
    attack: 0.01,
    reverb: 0.4,
  }),
  noiseBurst(kit, {
    duration: 1.4,
    gain: 0.45,
    attack: 0.02,
    filter: { type: 'lowpass', freq: 1600, freqEnd: 120, q: 0.8 },
  }),
  ...[0, 2, 4, 7].map((degree, i) =>
    tone(kit, {
      type: 'triangle',
      freq: pentaFreq(440, degree),
      freqEnd: pentaFreq(440, degree) * 0.5,
      duration: 0.35,
      gain: 0.18,
      attack: 0.01,
      delay: 0.25 + i * 0.12,
      reverb: 0.5,
    }),
  ),
];

/** Chain station resolved: pentatonic blip rising with the step index. */
export function playChainStep(kit: SfxKit, step = 0): AudioScheduledSourceNode[] {
  const freq = pentaFreq(330, Math.min(7, Math.max(0, step)));
  return [
    tone(kit, { type: 'triangle', freq, duration: 0.28, gain: 0.3, attack: 0.005, reverb: 0.35 }),
    tone(kit, {
      type: 'sine',
      freq: freq * 2,
      duration: 0.22,
      gain: 0.12,
      attack: 0.005,
      delay: 0.06,
    }),
  ];
}

/** Round event starts: airy swell with two rising tones. */
export const playEventStart: Synth = (kit) => [
  noiseBurst(kit, {
    duration: 0.9,
    gain: 0.14,
    attack: 0.3,
    filter: { type: 'highpass', freq: 1200, q: 0.6 },
  }),
  tone(kit, {
    type: 'sine',
    freq: 330,
    freqEnd: 660,
    duration: 0.6,
    gain: 0.22,
    attack: 0.05,
    reverb: 0.4,
  }),
  tone(kit, {
    type: 'triangle',
    freq: 495,
    freqEnd: 990,
    duration: 0.5,
    gain: 0.14,
    attack: 0.05,
    delay: 0.14,
  }),
];

/** Bell (chain payoff station): inharmonic partials with long reverb tail. */
export const playBell: Synth = (kit) => [
  tone(kit, { type: 'sine', freq: 880, duration: 1.6, gain: 0.35, attack: 0.004, reverb: 0.6 }),
  tone(kit, { type: 'sine', freq: 1320, duration: 1.1, gain: 0.18, attack: 0.004, reverb: 0.6 }),
  tone(kit, { type: 'sine', freq: 440, duration: 1.8, gain: 0.2, attack: 0.004, reverb: 0.6 }),
  tone(kit, { type: 'sine', freq: 2093, duration: 0.6, gain: 0.08, attack: 0.004, reverb: 0.6 }),
];
