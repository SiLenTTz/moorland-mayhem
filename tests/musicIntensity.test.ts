import { describe, expect, it } from 'vitest';
import { computeMusicIntensity } from '../src/game/logic/intensity';

describe('computeMusicIntensity', () => {
  it('stays calm at round start without combo or event', () => {
    expect(
      computeMusicIntensity({
        progress: 0,
        comboCount: 0,
        eventIntensity: null,
        bossActive: false,
      }),
    ).toBe(0);
  });

  it('rises with progress, combo and event bias', () => {
    const calm = computeMusicIntensity({
      progress: 0.2,
      comboCount: 2,
      eventIntensity: null,
      bossActive: false,
    });
    const busy = computeMusicIntensity({
      progress: 0.8,
      comboCount: 10,
      eventIntensity: 0.9,
      bossActive: false,
    });
    expect(busy).toBeGreaterThan(calm);
    expect(busy).toBeLessThanOrEqual(1);
  });

  it('forces at least 0.8 while a boss is active', () => {
    expect(
      computeMusicIntensity({ progress: 0, comboCount: 0, eventIntensity: null, bossActive: true }),
    ).toBe(0.8);
  });

  it('clamps out-of-range inputs', () => {
    expect(
      computeMusicIntensity({ progress: 5, comboCount: 99, eventIntensity: 4, bossActive: true }),
    ).toBe(1);
  });
});
