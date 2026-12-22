import { describe, expect, it } from 'vitest';
import { xpForLevel } from '../src/game/logic/progression';
import {
  formatDuration,
  formatNumber,
  formatPercent,
  keyLabel,
  toFraction,
} from '../src/ui/format';
import {
  coinsGained,
  featherCount,
  levelBarAfter,
  levelProgress,
  xpGained,
} from '../src/ui/resultMath';
import type { Progression } from '../src/core/save';
import { createDefaultProgression } from '../src/core/save';

const progress = (patch: Partial<Progression>): Progression => ({
  ...createDefaultProgression(),
  ...patch,
});

describe('resultMath', () => {
  it('level bar starts empty at level 1', () => {
    const bar = levelProgress(0);
    expect(bar.level).toBe(1);
    expect(bar.current).toBe(0);
    expect(bar.needed).toBe(xpForLevel(2));
    expect(bar.fraction).toBe(0);
  });

  it('level bar counts XP inside the current level', () => {
    const xp = xpForLevel(3) + 10;
    const bar = levelProgress(xp);
    const needed = xpForLevel(4) - xpForLevel(3);
    expect(bar.level).toBe(3);
    expect(bar.current).toBe(10);
    expect(bar.needed).toBe(needed);
    expect(bar.fraction).toBeCloseTo(10 / needed, 10);
  });

  it('level bar is full at the maximum level and tolerates junk', () => {
    expect(levelProgress(1_000_000_000).fraction).toBe(1);
    expect(levelProgress(Number.NaN).level).toBe(1);
    expect(levelProgress(-50).current).toBe(0);
  });

  it('xp and coin deltas never go negative', () => {
    const before = progress({ xp: 500, coins: 20 });
    expect(xpGained(before, progress({ xp: 760, coins: 33 }))).toBe(260);
    expect(coinsGained(before, progress({ xp: 760, coins: 33 }))).toBe(13);
    expect(xpGained(before, progress({ xp: 100, coins: 0 }))).toBe(0);
    expect(coinsGained(before, progress({ xp: 100, coins: 0 }))).toBe(0);
  });

  it('level-up fills the after bar completely', () => {
    const before = progress({ xp: xpForLevel(2) - 10, level: 1 });
    const after = progress({ xp: xpForLevel(2) + 5, level: 2 });
    const bar = levelBarAfter(before, after);
    expect(bar.level).toBe(2);
    expect(bar.fraction).toBe(1);
    const same = levelBarAfter(after, progress({ xp: xpForLevel(2) + 25, level: 2 }));
    expect(same.fraction).toBeCloseTo(25 / (xpForLevel(3) - xpForLevel(2)), 10);
  });

  it('feather rain only for S, SS and SSS (24–30 particles)', () => {
    expect(featherCount('D')).toBe(0);
    expect(featherCount('A')).toBe(0);
    expect(featherCount('B')).toBe(0);
    for (const rank of ['S', 'SS', 'SSS'] as const) {
      expect(featherCount(rank, () => 0)).toBe(24);
      expect(featherCount(rank, () => 0.999)).toBe(30);
      for (let i = 0; i < 20; i += 1) {
        const count = featherCount(rank);
        expect(count).toBeGreaterThanOrEqual(24);
        expect(count).toBeLessThanOrEqual(30);
      }
    }
  });
});

describe('format helpers', () => {
  it('formats percentages with a non-breaking space', () => {
    expect(formatPercent(0.456)).toBe(`46\u00a0%`);
    expect(formatPercent(1)).toBe(`100\u00a0%`);
    expect(formatPercent(-3)).toBe(`0\u00a0%`);
    expect(formatPercent(Number.NaN)).toBe(`0\u00a0%`);
  });

  it('formats numbers without decimals and tolerates junk', () => {
    expect(formatNumber(12.6)).toBe(formatNumber(13));
    expect(formatNumber(Number.NaN)).toBe('0');
    expect(formatNumber(1234.4)).toBe(formatNumber(1234));
  });

  it('maps keyboard codes to short labels', () => {
    expect(keyLabel('KeyR')).toBe('R');
    expect(keyLabel('Digit3')).toBe('3');
    expect(keyLabel('Escape')).toBe('Esc');
    expect(keyLabel('Space')).not.toBe('Space');
    expect(keyLabel('F13')).toBe('F13');
    expect(keyLabel('')).toBe('—');
  });

  it('formats play time in minutes and hours', () => {
    expect(formatDuration(45 * 60_000)).toBe('45 min');
    expect(formatDuration(3 * 3_600_000 + 12 * 60_000)).toContain('h');
    expect(formatDuration(-5)).toBe('0 min');
  });

  it('maps values into the 0..1 slider range', () => {
    expect(toFraction(48, 24, 72)).toBe(0.5);
    expect(toFraction(10, 24, 72)).toBe(0);
    expect(toFraction(99, 24, 72)).toBe(1);
    expect(toFraction(5, 5, 5)).toBe(0);
  });
});
