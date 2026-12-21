import { describe, expect, it } from 'vitest';
import {
  DIFFICULTY_COOLDOWN_MS,
  DIFFICULTY_MAX,
  DIFFICULTY_MIN,
  DIFFICULTY_STEP,
  END_PHASE_BONUS_MAX,
  clampDifficulty,
  isEndPhase,
  stepToward,
  targetDifficulty,
  type DifficultyInputs,
} from '../src/game/logic/difficulty';

const TOTAL_MS = 120_000;

const strongPlayer: DifficultyInputs = {
  accuracy: 0.95,
  combo: 15,
  avgReactionMs: 250,
  remainingMs: 60_000,
  misses: 0,
  score: 5_000,
};

const weakPlayer: DifficultyInputs = {
  accuracy: 0.2,
  combo: 0,
  avgReactionMs: 1_200,
  remainingMs: 60_000,
  misses: 10,
  score: 100,
};

describe('difficulty director', () => {
  it('clamps the factor to the configured bounds', () => {
    expect(clampDifficulty(0.1)).toBeCloseTo(DIFFICULTY_MIN, 10);
    expect(clampDifficulty(2.5)).toBeCloseTo(DIFFICULTY_MAX, 10);
    expect(clampDifficulty(1.1)).toBeCloseTo(1.1, 10);
  });

  it('allows a bounded bonus only in the end phase', () => {
    expect(clampDifficulty(2.5, true)).toBeCloseTo(DIFFICULTY_MAX + END_PHASE_BONUS_MAX, 10);
    expect(END_PHASE_BONUS_MAX).toBeLessThanOrEqual(0.25);
    expect(clampDifficulty(0.1, true)).toBeCloseTo(DIFFICULTY_MIN, 10);
  });

  it('moves by at most one step toward the target and never overshoots', () => {
    expect(stepToward(1.0, 1.3)).toBeCloseTo(1.0 + DIFFICULTY_STEP, 10);
    expect(stepToward(1.0, 0.9)).toBeCloseTo(1.0 - DIFFICULTY_STEP, 10);
    // Targets closer than one step never cause an overshoot.
    const tiny = stepToward(1.0, 1.02);
    expect(tiny).toBeGreaterThanOrEqual(1.0);
    expect(tiny).toBeLessThanOrEqual(1.02);
    expect(DIFFICULTY_STEP).toBeLessThanOrEqual(0.05);
  });

  it('challenges strong players more than weak ones, within limits', () => {
    const strong = targetDifficulty(strongPlayer, TOTAL_MS);
    const weak = targetDifficulty(weakPlayer, TOTAL_MS);
    expect(strong).toBeGreaterThan(weak);
    expect(strong).toBeGreaterThanOrEqual(DIFFICULTY_MIN);
    expect(strong).toBeLessThanOrEqual(DIFFICULTY_MAX);
    expect(weak).toBeGreaterThanOrEqual(DIFFICULTY_MIN);
    expect(weak).toBeLessThanOrEqual(DIFFICULTY_MAX);
  });

  it('keeps the end-phase target inside the extended bound', () => {
    const late: DifficultyInputs = { ...strongPlayer, remainingMs: 5_000 };
    const value = targetDifficulty(late, TOTAL_MS);
    expect(isEndPhase(5_000, TOTAL_MS)).toBe(true);
    expect(value).toBeLessThanOrEqual(DIFFICULTY_MAX + END_PHASE_BONUS_MAX);
    expect(value).toBeGreaterThanOrEqual(DIFFICULTY_MIN);
  });

  it('detects the end phase from the remaining time fraction', () => {
    expect(isEndPhase(10_000, TOTAL_MS)).toBe(true);
    expect(isEndPhase(60_000, TOTAL_MS)).toBe(false);
  });

  it('uses a sane cooldown so adjustments stay followable', () => {
    expect(DIFFICULTY_COOLDOWN_MS).toBeGreaterThanOrEqual(3_000);
  });
});
