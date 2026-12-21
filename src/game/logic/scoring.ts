import { SCORING, HIT_FACTORS } from '../../config/balancing';
import { comboMultiplierFor } from './combo';

export interface HitInput {
  /** Apparent speed of the target in px/s (depth-scaled). */
  speed: number;
  /** Depth of the target, 0 = far, 1 = near. */
  depth: number;
  /** Size factor of the target type, 0 = big/easy, 1 = small/hard. */
  sizeFactor: number;
  /** 0 = edge of the hitbox, 1 = exact center. */
  precision: number;
  comboCount: number;
  /** Explicit multiplier override (defaults to comboMultiplierFor(comboCount)). */
  comboMultiplier?: number;
  /** Multiplier for round events (1 = none). */
  eventMult?: number;
  perfectStreak: number;
  /** Number of hits inside the multikill window (1 = single kill). */
  multikill: number;
  swarm: boolean;
  longshot: boolean;
  trickshot: boolean;
}

export interface ScoreBreakdown {
  readonly base: number;
  readonly speed: number;
  readonly depth: number;
  readonly size: number;
  readonly precision: number;
  readonly perfect: number;
  readonly combo: number;
  readonly streak: number;
  readonly multikill: number;
  readonly swarm: number;
  readonly longshot: number;
  readonly trickshot: number;
  readonly eventMult: number;
  readonly subtotal: number;
  readonly total: number;
  readonly isPerfect: boolean;
}

export function clamp01(value: number): number {
  return Math.max(0, Math.min(1, value));
}

/** A hit counts as perfect when the hit lands within perfectRadiusFactor of the center. */
export function isPerfectHit(precision: number): boolean {
  return clamp01(precision) >= 1 - SCORING.perfectRadiusFactor;
}

/** Pure, deterministic score computation. Same input always yields the same breakdown. */
export function computeHit(input: HitInput): ScoreBreakdown {
  const f = HIT_FACTORS;
  const base = SCORING.baseHitScore;
  const precision = clamp01(input.precision);
  const depth = clamp01(input.depth);
  const size = clamp01(input.sizeFactor);
  const perfect = isPerfectHit(precision);

  const speedFactor = Math.max(0, Math.min(f.speedMaxFactor, input.speed / f.speedRefPx));
  const speed = Math.round(base * (speedFactor - 0.5) * f.speedWeight);
  const depthBonus = Math.round(base * (1 - depth) * f.depthWeight);
  const sizeBonus = Math.round(base * size * f.sizeWeight);
  const precisionBonus = Math.round(base * precision * f.precisionWeight);
  const perfectBonus = perfect ? SCORING.perfectBonus : 0;

  const multiplier = input.comboMultiplier ?? comboMultiplierFor(input.comboCount);
  const comboBonus = Math.round(base * Math.max(0, multiplier - 1) * f.comboWeight);
  const streak =
    Math.min(Math.max(0, Math.floor(input.perfectStreak)), f.streakMax) * f.streakBonus;
  const multikill = Math.max(0, Math.floor(input.multikill) - 1) * f.multikillBonus;
  const swarm = input.swarm ? f.swarmBonus : 0;
  const longshot = input.longshot ? f.longshotBonus : 0;
  const trickshot = input.trickshot ? f.trickshotBonus : 0;
  const eventMult = Math.max(0, input.eventMult ?? 1);

  const subtotal =
    base +
    speed +
    depthBonus +
    sizeBonus +
    precisionBonus +
    perfectBonus +
    comboBonus +
    streak +
    multikill +
    swarm +
    longshot +
    trickshot;

  return {
    base,
    speed,
    depth: depthBonus,
    size: sizeBonus,
    precision: precisionBonus,
    perfect: perfectBonus,
    combo: comboBonus,
    streak,
    multikill,
    swarm,
    longshot,
    trickshot,
    eventMult,
    subtotal,
    total: Math.round(subtotal * eventMult),
    isPerfect: perfect,
  };
}

/* ----------------------------- Phase 2a additions ----------------------------- */

export const DEFAULT_BASE_POINTS = 100;
export const SIGNIFICANT_HIT_POINTS = 200;
export const MULTIKILL_WINDOW_MS = 400;
export const LONGSHOT_DEPTH = 0.25;
export const SWARM_WINDOW_MS = 3000;
export const SWARM_MIN_HITS = 4;
export const DECOY_PENALTY = 25;
export const SLOWMO_MS = 250;
export const SLOWMO_SCALE = 0.35;

/** Scales the point-bearing parts of a breakdown (used for per-type base points). */
export function scaleBreakdown(b: ScoreBreakdown, factor: number): ScoreBreakdown {
  if (factor === 1) return b;
  const r = (v: number): number => Math.round(v * factor);
  return { ...b, base: r(b.base), subtotal: r(b.subtotal), total: r(b.total) };
}

/** computeHit with a per-target-type base point value (100 = neutral). */
export function computeHitTyped(input: HitInput, basePoints = DEFAULT_BASE_POINTS): ScoreBreakdown {
  return scaleBreakdown(computeHit(input), basePoints / DEFAULT_BASE_POINTS);
}

/** ≥ 200 points or any bonus component → show the breakdown popup. */
export function isSignificantHit(b: ScoreBreakdown): boolean {
  return (
    b.total >= SIGNIFICANT_HIT_POINTS ||
    Number(b.multikill) > 0 ||
    Number(b.swarm) > 0 ||
    Number(b.longshot) > 0 ||
    Number(b.trickshot) > 0
  );
}

/** Compact one-line breakdown, e.g. `base 120 spd 24 depth 36 combo 58`. */
export function formatBreakdown(b: ScoreBreakdown): string {
  const parts: string[] = [];
  const add = (label: string, v: number): void => {
    if (v > 0) parts.push(`${label} ${Math.round(v)}`);
  };
  add('base', b.base);
  add('spd', b.speed);
  add('depth', b.depth);
  add('size', b.size);
  add('prec', b.precision);
  add('perfect', b.perfect);
  add('combo', b.combo);
  add('streak', b.streak);
  add('multikill', Number(b.multikill));
  add('swarm', Number(b.swarm));
  add('longshot', Number(b.longshot));
  add('trick', Number(b.trickshot));
  return parts.join(' · ');
}

/** Counts hits inside a sliding 3 s window (swarm bonus at ≥ 4). */
export class SwarmTracker {
  private hits: number[] = [];

  hit(nowMs: number): number {
    this.hits.push(nowMs);
    this.hits = this.hits.filter((t) => nowMs - t <= SWARM_WINDOW_MS);
    return this.hits.length;
  }

  reset(): void {
    this.hits = [];
  }
}
