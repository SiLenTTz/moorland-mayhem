/**
 * Adaptive difficulty (Phase 2a).
 *
 * Pure functions: the current factor moves towards a signal-derived target in
 * fixed steps, never faster than one step per cooldown, and is clamped to
 * [0.7, 1.6]. During the end phase of a round up to +0.2 may be added on top.
 */
export const DIFFICULTY_MIN = 0.7;
export const DIFFICULTY_MAX = 1.6;
export const DIFFICULTY_STEP = 0.05;
export const DIFFICULTY_COOLDOWN_MS = 5000;
export const END_PHASE_BONUS_MAX = 0.2;
/** End phase = last 15 % of the round. */
export const END_PHASE_FRACTION = 0.15;
export const NEUTRAL_ACCURACY = 0.5;
export const REACTION_REFERENCE_MS = 600;
export const SCORE_REFERENCE = 5000;

export interface DifficultyInputs {
  /** 0..1 — hits / (hits + misses); unknown → 0.5 */
  readonly accuracy: number;
  /** Current combo count. */
  readonly combo: number;
  /** Average reaction time in ms (hit-to-hit); 0 = no data yet. */
  readonly avgReactionMs: number;
  readonly remainingMs: number;
  /** Misses this round. */
  readonly misses: number;
  readonly score: number;
}

function clamp01(v: number): number {
  return Math.min(1, Math.max(0, v));
}

function quantize(v: number): number {
  return Math.round(v / DIFFICULTY_STEP) * DIFFICULTY_STEP;
}

export function isEndPhase(remainingMs: number, totalMs: number): boolean {
  return totalMs > 0 && remainingMs / totalMs <= END_PHASE_FRACTION;
}

export function clampDifficulty(value: number, endPhase = false): number {
  const max = DIFFICULTY_MAX + (endPhase ? END_PHASE_BONUS_MAX : 0);
  return quantize(Math.min(max, Math.max(DIFFICULTY_MIN, value)));
}

/** End-phase bonus: ramps from 0 to +0.2 as the round runs out. */
export function endPhaseBonus(remainingMs: number, totalMs: number): number {
  if (!isEndPhase(remainingMs, totalMs)) return 0;
  const left = clamp01(remainingMs / (totalMs * END_PHASE_FRACTION));
  return quantize((1 - left) * END_PHASE_BONUS_MAX);
}

/** Signal-derived target factor (already quantised and clamped). */
export function targetDifficulty(i: DifficultyInputs, totalMs: number): number {
  const accuracy = clamp01(i.accuracy);
  const reaction =
    i.avgReactionMs > 0
      ? clamp01((REACTION_REFERENCE_MS - i.avgReactionMs) / REACTION_REFERENCE_MS) * 0.4 - 0.2
      : 0;
  const combo = clamp01(i.combo / 20) * 0.2;
  const misses = clamp01(i.misses / 5) * -0.15;
  const score = clamp01(i.score / SCORE_REFERENCE) * 0.1;
  const end = endPhaseBonus(i.remainingMs, totalMs);
  return clampDifficulty(
    1 + (accuracy - NEUTRAL_ACCURACY) * 0.6 + reaction + combo + misses + score,
    end > 0,
  );
}

/** One step (0.05) towards the target; returns the quantised new factor. */
export function stepToward(current: number, target: number): number {
  const diff = target - current;
  if (Math.abs(diff) < DIFFICULTY_STEP) return quantize(target);
  return quantize(current + Math.sign(diff) * DIFFICULTY_STEP);
}

export function intervalScale(factor: number): number {
  return 1 / Math.max(DIFFICULTY_MIN, factor);
}

export function speedScale(factor: number): number {
  return 0.5 + 0.5 * factor;
}
