/**
 * MusicDirector: lookahead step sequencer (Am–F–C–G, pentatonic arpeggio + pad).
 * Intensity 0–1 raises note density, brightness and level.
 */
import { pentaFreq } from './sfx';

const BPM = 96;
const BEAT_SECONDS = 60 / BPM;
const STEP_SECONDS = BEAT_SECONDS / 2; // 8th notes
const STEPS_PER_BAR = 8;
const BARS = 4;
const LOOP_STEPS = STEPS_PER_BAR * BARS;
const MIDI_A4 = 69;
const ARP_BASE_HZ = 220;
const SCHEDULE_INTERVAL_MS = 80;
const LOOKAHEAD_SECONDS = 0.2;

/** Chord tones (MIDI): Am – F – C – G. */
const CHORDS: readonly (readonly number[])[] = [
  [57, 60, 64],
  [53, 57, 60],
  [48, 52, 55],
  [55, 59, 62],
];
const FALLBACK_CHORD: readonly number[] = [57, 60, 64];
/** Pentatonic degrees per 8th step across the 4-bar loop. */
const ARP_PATTERN: readonly number[] = [
  0, 2, 4, 6, 4, 2, 5, 3, 0, 2, 4, 7, 5, 2, 4, 6, 0, 2, 4, 6, 4, 2, 5, 3, 1, 3, 5, 7, 6, 4, 2, 0,
];
const PAD_DETUNE_CENTS: readonly number[] = [-7, 7];

const midiToHz = (midi: number): number => 440 * 2 ** ((midi - MIDI_A4) / 12);
const clamp01 = (value: number): number => Math.min(1, Math.max(0, value));

export class MusicDirector {
  private timer: ReturnType<typeof setInterval> | null = null;
  private step = 0;
  private nextTime = 0;
  private intensity = 0;
  private seed = 0x1234abcd;
  private readonly voices = new Set<AudioScheduledSourceNode>();
  private readonly arpFilter: BiquadFilterNode;
  private readonly arpGain: GainNode;
  private readonly padFilter: BiquadFilterNode;
  private readonly padGain: GainNode;

  constructor(
    private readonly ctx: AudioContext,
    dest: AudioNode,
  ) {
    this.arpFilter = ctx.createBiquadFilter();
    this.arpFilter.type = 'lowpass';
    this.arpFilter.frequency.value = 1200;
    this.arpFilter.Q.value = 0.7;
    this.arpGain = ctx.createGain();
    this.arpGain.gain.value = 0.2;
    this.arpFilter.connect(this.arpGain);
    this.arpGain.connect(dest);

    this.padFilter = ctx.createBiquadFilter();
    this.padFilter.type = 'lowpass';
    this.padFilter.frequency.value = 700;
    this.padGain = ctx.createGain();
    this.padGain.gain.value = 0.0001;
    this.padFilter.connect(this.padGain);
    this.padGain.connect(dest);
  }

  get playing(): boolean {
    return this.timer !== null;
  }

  start(): void {
    if (this.timer) return;
    this.nextTime = this.ctx.currentTime + 0.05;
    this.timer = setInterval(this.schedule, SCHEDULE_INTERVAL_MS);
    this.padGain.gain.setTargetAtTime(0.9, this.ctx.currentTime, 0.5);
  }

  stop(): void {
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = null;
    }
    this.padGain.gain.setTargetAtTime(0.0001, this.ctx.currentTime, 0.3);
    this.arpGain.gain.setTargetAtTime(0.0001, this.ctx.currentTime, 0.3);
    this.voices.clear();
  }

  setIntensity(value: number): void {
    this.intensity = clamp01(value);
    if (!this.timer) return;
    const t = this.ctx.currentTime;
    this.arpFilter.frequency.setTargetAtTime(500 + 2600 * this.intensity, t, 0.4);
    this.arpGain.gain.setTargetAtTime(0.18 + 0.3 * this.intensity, t, 0.4);
  }

  dispose(): void {
    this.stop();
    this.arpFilter.disconnect();
    this.arpGain.disconnect();
    this.padFilter.disconnect();
    this.padGain.disconnect();
  }

  private readonly schedule = (): void => {
    const horizon = this.ctx.currentTime + LOOKAHEAD_SECONDS;
    while (this.nextTime < horizon) {
      this.playStep(this.step, this.nextTime);
      this.step = (this.step + 1) % LOOP_STEPS;
      this.nextTime += STEP_SECONDS;
    }
  };

  /** Small LCG – keeps musical choices reproducible per run without touching Math.random. */
  private random(): number {
    this.seed = (Math.imul(this.seed, 1664525) + 1013904223) >>> 0;
    return this.seed / 0x1_0000_0000;
  }

  private track(node: AudioScheduledSourceNode): void {
    this.voices.add(node);
    node.onended = () => {
      this.voices.delete(node);
    };
  }

  private playStep(step: number, time: number): void {
    const bar = Math.floor(step / STEPS_PER_BAR) % BARS;
    const inBar = step % STEPS_PER_BAR;
    const chord = CHORDS[bar] ?? FALLBACK_CHORD;

    if (inBar === 0) this.playPad(chord, time, STEPS_PER_BAR * STEP_SECONDS);
    if (inBar === 0 || inBar === 4) {
      this.playNote(
        midiToHz((chord[0] ?? 57) - 12),
        time,
        BEAT_SECONDS * 0.9,
        'triangle',
        0.22,
        this.padFilter,
      );
    }

    // Density: quarter notes when calm, 8th notes when intense.
    const strong = inBar % 2 === 0;
    if (!strong && this.intensity < 0.35) return;
    if (this.random() > 0.55 + 0.45 * this.intensity) return;

    let degree = ARP_PATTERN[step] ?? 0;
    if (this.intensity > 0.6 && this.random() < this.intensity - 0.6) degree += 5; // octave jump
    const velocity = 0.14 + 0.1 * this.intensity + (strong ? 0.04 : 0);
    this.playNote(
      pentaFreq(ARP_BASE_HZ, degree),
      time,
      STEP_SECONDS * 0.9,
      'triangle',
      velocity,
      this.arpFilter,
    );
  }

  private playNote(
    freq: number,
    time: number,
    duration: number,
    type: OscillatorType,
    gain: number,
    dest: AudioNode,
  ): void {
    const osc = this.ctx.createOscillator();
    osc.type = type;
    osc.frequency.value = freq;
    const env = this.ctx.createGain();
    env.gain.setValueAtTime(0.0001, time);
    env.gain.linearRampToValueAtTime(gain, time + 0.02);
    env.gain.exponentialRampToValueAtTime(0.0001, time + duration);
    osc.connect(env);
    env.connect(dest);
    osc.start(time);
    osc.stop(time + duration + 0.05);
    this.track(osc);
  }

  private playPad(chord: readonly number[], time: number, duration: number): void {
    for (const midi of chord) {
      for (const detune of PAD_DETUNE_CENTS) {
        const osc = this.ctx.createOscillator();
        osc.type = 'triangle';
        osc.frequency.value = midiToHz(midi);
        osc.detune.value = detune;
        const env = this.ctx.createGain();
        env.gain.setValueAtTime(0.0001, time);
        env.gain.linearRampToValueAtTime(0.05, time + 0.6);
        env.gain.setValueAtTime(0.05, time + duration);
        env.gain.exponentialRampToValueAtTime(0.0001, time + duration + 0.5);
        osc.connect(env);
        env.connect(this.padFilter);
        osc.start(time);
        osc.stop(time + duration + 0.6);
        this.track(osc);
      }
    }
  }
}
