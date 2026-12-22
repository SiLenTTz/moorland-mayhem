/**
 * Central balancing values. Pure data + derived types, no Phaser.
 * Everything gameplay-tunable lives here so designers never touch logic files.
 */

export const WEAPON = {
  magazineSize: 6,
  reloadTimeMs: 1400,
  autoReloadOnEmpty: true,
} as const;

export const COMBO = {
  /** Time window in which the next hit keeps the combo alive. */
  comboWindowMs: 3500,
  /** Time without hits after which the combo starts decaying. */
  comboDecayMs: 1200,
} as const;

export const SCORING = {
  /** Perfect hit = inner radius (fraction of hitbox) scores extra. */
  perfectRadiusFactor: 0.35,
  /** Multiplier by remaining round time (min at round start, max at round end). */
  timeFactorMin: 1,
  timeFactorMax: 2,
  baseHitScore: 100,
  perfectBonus: 50,
} as const;

export const RANK_THRESHOLDS = {
  D: 0,
  C: 2500,
  B: 6000,
  A: 12000,
  S: 20000,
  SS: 32000,
  SSS: 50000,
} as const;
export type Rank = keyof typeof RANK_THRESHOLDS;
export const RANK_ORDER = ['D', 'C', 'B', 'A', 'S', 'SS', 'SSS'] as const satisfies readonly Rank[];

export const DIFFICULTY = {
  min: 0.7,
  max: 1.6,
  step: 0.05,
  start: 0.7,
} as const;

export const ROUND = {
  durationMs: 120_000,
  hitstopMs: 30,
  screenshakePx: 6,
  maxActiveTargets: 24,
} as const;

export const POOLS = {
  targets: 32,
  particles: 256,
  scorePopups: 32,
  floatingTexts: 16,
} as const;

export const BALANCING = {
  weapon: WEAPON,
  combo: COMBO,
  scoring: SCORING,
  rankThresholds: RANK_THRESHOLDS,
  difficulty: DIFFICULTY,
  round: ROUND,
  pools: POOLS,
} as const;

/** Weapon tuning (modes may override auto reload + total ammo, see `weaponConfigFor`). */
export interface WeaponConfig {
  readonly magazineSize: number;
  readonly reloadTimeMs: number;
  /** Empty magazine reloads automatically. */
  readonly autoReloadOnEmpty: boolean;
  /** Total shots per round (precision mode); undefined = unlimited. */
  readonly maxShots?: number;
}

/** Combo tuning (modes may shorten the window, speed up the multiplier, keep combos on miss). */
export interface ComboConfig {
  /** Time window in which the next hit keeps the combo alive. */
  readonly comboWindowMs: number;
  /** Time without hits after which the combo starts decaying. */
  readonly comboDecayMs: number;
  /** Hits per multiplier stage (default `COMBO_STEP`). */
  readonly step?: number;
  /** Misses do not reduce the combo (zen). */
  readonly keepOnMiss?: boolean;
}
export type ScoringConfig = typeof SCORING;
export type DifficultyConfig = typeof DIFFICULTY;
export type RoundConfig = typeof ROUND;
export type PoolConfig = typeof POOLS;
export type Balancing = typeof BALANCING;

/** Clamp a difficulty value to [min, max] and snap it to the configured step. */
export function clampDifficulty(value: number): number {
  const { min, max, step } = DIFFICULTY;
  if (!Number.isFinite(value)) return min;
  const clamped = Math.min(max, Math.max(min, value));
  const steps = Math.round((clamped - min) / step);
  const snapped = Math.round((min + steps * step) * 1e6) / 1e6;
  return Math.min(max, Math.max(min, snapped));
}

/** Highest rank whose threshold is <= score (ascending thresholds, lowest first). */
export function rankForScore(score: number): Rank {
  let result: Rank = 'D';
  for (const rank of RANK_ORDER) {
    if (score >= RANK_THRESHOLDS[rank]) result = rank;
  }
  return result;
}

/** Supplementary hit-scoring factors (used by src/game/logic/scoring.ts). */
export const HIT_FACTORS = {
  speedRefPx: 260,
  speedMaxFactor: 2,
  speedWeight: 0.6,
  depthWeight: 0.4,
  sizeWeight: 0.4,
  precisionWeight: 0.5,
  comboWeight: 0.25,
  streakBonus: 10,
  streakMax: 10,
  multikillBonus: 40,
  multikillWindowMs: 350,
  swarmBonus: 25,
  swarmMinCount: 4,
  longshotBonus: 60,
  longshotMaxDepth: 0.3,
  trickshotBonus: 75,
  trickshotMinPrecision: 0.5,
  trickshotKinds: ['spiral', 'zigzag', 'dive'],
  /** Round progress from which the home-stretch multiplier applies. */
  finalPhaseStart: 0.875,
  finalPhaseMult: 1.5,
} as const;
export type HitFactors = typeof HIT_FACTORS;
