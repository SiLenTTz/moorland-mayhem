import { describe, expect, it } from 'vitest';
import {
  BALANCING,
  COMBO,
  DIFFICULTY,
  POOLS,
  RANK_ORDER,
  RANK_THRESHOLDS,
  ROUND,
  SCORING,
  WEAPON,
  clampDifficulty,
  rankForScore,
} from '../src/config/balancing';

describe('balancing', () => {
  it('rank thresholds are strictly ascending from D to SSS', () => {
    expect(RANK_ORDER).toEqual(['D', 'C', 'B', 'A', 'S', 'SS', 'SSS']);
    for (let i = 1; i < RANK_ORDER.length; i++) {
      const prev = RANK_THRESHOLDS[RANK_ORDER[i - 1] ?? 'D'];
      const curr = RANK_THRESHOLDS[RANK_ORDER[i] ?? 'D'];
      expect(prev).toBeDefined();
      expect(curr).toBeGreaterThan(prev ?? -1);
    }
    expect(RANK_THRESHOLDS.D).toBe(0);
  });

  it('rankForScore maps ascending scores to ascending ranks', () => {
    expect(rankForScore(-10)).toBe('D');
    expect(rankForScore(RANK_THRESHOLDS.C)).toBe('C');
    expect(rankForScore(RANK_THRESHOLDS.A - 1)).toBe('B');
    expect(rankForScore(RANK_THRESHOLDS.A)).toBe('A');
    expect(rankForScore(RANK_THRESHOLDS.SSS)).toBe('SSS');
    expect(rankForScore(RANK_THRESHOLDS.SSS * 10)).toBe('SSS');
  });

  it('difficulty: min < max, positive step dividing the range, start within bounds', () => {
    expect(DIFFICULTY.min).toBe(0.7);
    expect(DIFFICULTY.max).toBe(1.6);
    expect(DIFFICULTY.step).toBe(0.05);
    expect(DIFFICULTY.min).toBeLessThan(DIFFICULTY.max);
    expect(DIFFICULTY.step).toBeGreaterThan(0);
    const steps = (DIFFICULTY.max - DIFFICULTY.min) / DIFFICULTY.step;
    expect(Math.abs(steps - Math.round(steps))).toBeLessThan(1e-9);
    expect(DIFFICULTY.start).toBeGreaterThanOrEqual(DIFFICULTY.min);
    expect(DIFFICULTY.start).toBeLessThanOrEqual(DIFFICULTY.max);
  });

  it('clampDifficulty clamps and snaps to the step grid', () => {
    expect(clampDifficulty(0)).toBe(DIFFICULTY.min);
    expect(clampDifficulty(99)).toBe(DIFFICULTY.max);
    expect(clampDifficulty(Number.NaN)).toBe(DIFFICULTY.min);
    expect(clampDifficulty(1.0)).toBe(1);
    expect(clampDifficulty(1.01)).toBe(1);
    expect(clampDifficulty(1.04)).toBe(1.05);
    expect(clampDifficulty(1.33)).toBe(1.35);
    for (let v = 0.5; v <= 2; v += 0.013) {
      const c = clampDifficulty(v);
      expect(c).toBeGreaterThanOrEqual(DIFFICULTY.min);
      expect(c).toBeLessThanOrEqual(DIFFICULTY.max);
      const grid = (c - DIFFICULTY.min) / DIFFICULTY.step;
      expect(Math.abs(grid - Math.round(grid))).toBeLessThan(1e-6);
    }
  });

  it('weapon, combo, scoring and round values are sane', () => {
    expect(WEAPON.magazineSize).toBe(6);
    expect(WEAPON.reloadTimeMs).toBe(1400);
    expect(COMBO.comboWindowMs).toBe(3500);
    expect(COMBO.comboDecayMs).toBe(1200);
    expect(SCORING.perfectRadiusFactor).toBe(0.35);
    expect(SCORING.timeFactorMin).toBeLessThan(SCORING.timeFactorMax);
    expect(ROUND.durationMs).toBe(120_000);
    expect(ROUND.hitstopMs).toBe(30);
    expect(ROUND.screenshakePx).toBe(6);
    expect(ROUND.maxActiveTargets).toBe(24);
  });

  it('pools cover the maximum number of active targets', () => {
    expect(POOLS.targets).toBeGreaterThanOrEqual(ROUND.maxActiveTargets);
    expect(POOLS.particles).toBeGreaterThan(0);
    expect(POOLS.scorePopups).toBeGreaterThan(0);
    expect(BALANCING.pools).toBe(POOLS);
  });
});
