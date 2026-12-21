/** Music intensity 0–1 from round phase, combo and active event/boss. Pure and testable. */
import { clamp01 } from './scoring';

export interface MusicIntensityInputs {
  /** Round progress 0–1. */
  readonly progress: number;
  readonly comboCount: number;
  /** Event bias 0–1 or null when no event is active. */
  readonly eventIntensity: number | null;
  readonly bossActive: boolean;
}

export function computeMusicIntensity(inputs: MusicIntensityInputs): number {
  const phase = clamp01(inputs.progress) * 0.45;
  const combo = (Math.min(12, Math.max(0, inputs.comboCount)) / 12) * 0.25;
  const event = clamp01(inputs.eventIntensity ?? 0) * 0.3;
  const base = phase + combo + event;
  return clamp01(inputs.bossActive ? Math.max(0.8, base) : base);
}
