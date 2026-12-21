/**
 * Ambience: wind = looped white noise through a bandpass whose center frequency is
 * modulated by a slow LFO (gusts) plus a second LFO on the level (swell).
 * Each map has its own profile.
 */
import type { MapId } from '../config/maps';
import { DEFAULT_MAP_ID } from '../config/maps';

export interface AmbienceProfile {
  filterFreq: number;
  filterQ: number;
  gustDepth: number;
  gustRate: number;
  swellDepth: number;
  swellRate: number;
  level: number;
}

export const AMBIENCE_PROFILES: Record<MapId, AmbienceProfile> = {
  nebelmoor: {
    filterFreq: 320,
    filterQ: 0.7,
    gustDepth: 140,
    gustRate: 0.07,
    swellDepth: 0.08,
    swellRate: 0.05,
    level: 0.35,
  },
  sturmklippen: {
    filterFreq: 760,
    filterQ: 0.9,
    gustDepth: 420,
    gustRate: 0.12,
    swellDepth: 0.2,
    swellRate: 0.09,
    level: 0.55,
  },
  mondbruch: {
    filterFreq: 210,
    filterQ: 1.4,
    gustDepth: 90,
    gustRate: 0.04,
    swellDepth: 0.06,
    swellRate: 0.03,
    level: 0.3,
  },
};

const FADE_SECONDS = 1.2;

export class Ambience {
  private source: AudioBufferSourceNode | null = null;
  private gustLfo: OscillatorNode | null = null;
  private swellLfo: OscillatorNode | null = null;
  private readonly gustGain: GainNode;
  private readonly swellGain: GainNode;
  private readonly filter: BiquadFilterNode;
  private readonly gain: GainNode;
  private running = false;

  constructor(
    private readonly ctx: AudioContext,
    dest: AudioNode,
    noise: AudioBuffer,
  ) {
    this.filter = ctx.createBiquadFilter();
    this.filter.type = 'bandpass';
    this.gain = ctx.createGain();
    this.gain.gain.value = 0.0001;
    this.filter.connect(this.gain);
    this.gain.connect(dest);

    this.source = ctx.createBufferSource();
    this.source.buffer = noise;
    this.source.loop = true;
    this.source.connect(this.filter);

    this.gustLfo = ctx.createOscillator();
    this.gustLfo.type = 'sine';
    this.gustGain = ctx.createGain();
    this.gustLfo.connect(this.gustGain);
    this.gustGain.connect(this.filter.frequency);

    this.swellLfo = ctx.createOscillator();
    this.swellLfo.type = 'sine';
    this.swellGain = ctx.createGain();
    this.swellLfo.connect(this.swellGain);
    this.swellGain.connect(this.gain.gain);
  }

  start(): void {
    if (this.running) return;
    this.source?.start();
    this.gustLfo?.start();
    this.swellLfo?.start();
    this.running = true;
  }

  stop(): void {
    if (!this.running) return;
    this.gain.gain.setTargetAtTime(0.0001, this.ctx.currentTime, 0.3);
    for (const node of [this.source, this.gustLfo, this.swellLfo]) {
      try {
        node?.stop();
      } catch {
        // already stopped
      }
    }
    this.running = false;
  }

  /** Cross-fade to the map's wind character. */
  setMap(mapId: MapId = DEFAULT_MAP_ID): void {
    const p = AMBIENCE_PROFILES[mapId];
    const t = this.ctx.currentTime;
    this.filter.frequency.setTargetAtTime(p.filterFreq, t, FADE_SECONDS);
    this.filter.Q.setTargetAtTime(p.filterQ, t, FADE_SECONDS);
    this.gustGain.gain.setTargetAtTime(p.gustDepth, t, FADE_SECONDS);
    this.gustLfo?.frequency.setTargetAtTime(p.gustRate, t, FADE_SECONDS);
    this.swellGain.gain.setTargetAtTime(p.swellDepth, t, FADE_SECONDS);
    this.swellLfo?.frequency.setTargetAtTime(p.swellRate, t, FADE_SECONDS);
    this.gain.gain.setTargetAtTime(p.level, t, FADE_SECONDS);
  }

  dispose(): void {
    this.stop();
    this.source?.disconnect();
    this.gustLfo?.disconnect();
    this.swellLfo?.disconnect();
    this.gustGain.disconnect();
    this.swellGain.disconnect();
    this.filter.disconnect();
    this.gain.disconnect();
  }
}
