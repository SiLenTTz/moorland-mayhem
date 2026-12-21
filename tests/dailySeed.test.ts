import { describe, expect, it } from 'vitest';
import { dailySeedNumber, dateToDailySeed, todayDailySeed } from '../src/game/logic/dailySeed';

describe('dailySeed', () => {
  it('formats the local date as YYYY-MM-DD with zero padding', () => {
    expect(dateToDailySeed(new Date(2026, 0, 5))).toBe('2026-01-05');
    expect(dateToDailySeed(new Date(2026, 11, 21, 15, 30))).toBe('2026-12-21');
  });

  it('yields the same seed for the same calendar day (independent of time)', () => {
    const morning = new Date(2026, 11, 21, 0, 5);
    const evening = new Date(2026, 11, 21, 23, 59);
    expect(dateToDailySeed(morning)).toBe(dateToDailySeed(evening));
    expect(dailySeedNumber(morning)).toBe(dailySeedNumber(evening));
  });

  it('yields different seeds for different days', () => {
    const a = new Date(2026, 11, 21);
    const b = new Date(2026, 11, 22);
    expect(dateToDailySeed(a)).not.toBe(dateToDailySeed(b));
    expect(dailySeedNumber(a)).not.toBe(dailySeedNumber(b));
  });

  it('dailySeedNumber is a deterministic uint32', () => {
    const d = new Date(2026, 11, 21);
    const n = dailySeedNumber(d);
    expect(Number.isInteger(n)).toBe(true);
    expect(n).toBeGreaterThanOrEqual(0);
    expect(n).toBeLessThanOrEqual(0xffffffff);
    expect(dailySeedNumber(new Date(2026, 11, 21, 3))).toBe(n);
  });

  it('todayDailySeed matches dateToDailySeed for the same instant', () => {
    const now = new Date(2026, 5, 9, 12);
    expect(todayDailySeed(now)).toBe(dateToDailySeed(now));
  });
});
