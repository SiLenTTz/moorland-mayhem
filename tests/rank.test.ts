import { describe, expect, it } from 'vitest';
import { RANK_ORDER, RANK_THRESHOLDS } from '../src/config/balancing';
import { rankFor, rankProgress } from '../src/game/logic/rank';

describe('rankFor', () => {
  it('returns D for zero and negative scores', () => {
    expect(rankFor(0)).toBe('D');
    expect(rankFor(-500)).toBe('D');
  });

  it('hits every threshold boundary exactly', () => {
    for (const rank of RANK_ORDER) {
      expect(rankFor(RANK_THRESHOLDS[rank])).toBe(rank);
      if (rank !== 'D') expect(rankFor(RANK_THRESHOLDS[rank] - 1)).not.toBe(rank);
    }
  });

  it('returns SSS for very high scores', () => {
    const top = RANK_ORDER[RANK_ORDER.length - 1];
    if (top) expect(rankFor(RANK_THRESHOLDS[top])).toBe(top);
    expect(rankFor(10_000_000)).toBe('SSS');
  });

  it('works with custom thresholds independent of key order', () => {
    expect(rankFor(150, { S: 500, D: 0, A: 100 })).toBe('A');
    expect(rankFor(50, { S: 500, D: 0, A: 100 })).toBe('D');
    expect(rankFor(999, { S: 500, D: 0, A: 100 })).toBe('S');
  });

  it('rankProgress reports the next threshold and progress', () => {
    for (let i = 0; i < RANK_ORDER.length - 1; i += 1) {
      const rank = RANK_ORDER[i];
      const next = RANK_ORDER[i + 1];
      if (!rank || !next) continue;
      const low = RANK_THRESHOLDS[rank];
      const high = RANK_THRESHOLDS[next];
      const info = rankProgress(low);
      expect(info.rank).toBe(rank);
      expect(info.next).toBe(next);
      expect(info.nextThreshold).toBe(high);
      expect(info.progress).toBe(0);
      expect(rankProgress((low + high) / 2).progress).toBeCloseTo(0.5, 5);
    }
    const last = RANK_ORDER[RANK_ORDER.length - 1];
    if (last) expect(rankProgress(RANK_THRESHOLDS[last] + 1).rank).toBe(last);
    const max = rankProgress(10_000_000);
    expect(max.rank).toBe(last);
    expect(max.next).toBeNull();
    expect(max.nextThreshold).toBeNull();
    expect(max.progress).toBe(1);
  });
});
