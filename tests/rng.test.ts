import { describe, expect, it } from 'vitest';
import { Rng, hashString } from '../src/core/rng';

const sequence = (rng: Rng, n = 50): number[] => Array.from({ length: n }, () => rng.nextUint32());

describe('Rng (mulberry32)', () => {
  it('produces identical sequences for identical seeds', () => {
    expect(sequence(new Rng(42))).toEqual(sequence(new Rng(42)));
  });

  it('produces different sequences for different seeds', () => {
    expect(sequence(new Rng(42))).not.toEqual(sequence(new Rng(43)));
  });

  it('nextUint32 stays inside uint32 and uses the range broadly', () => {
    const rng = new Rng(1);
    let min = 0xffffffff;
    let max = 0;
    for (let i = 0; i < 2000; i++) {
      const v = rng.nextUint32();
      expect(Number.isInteger(v)).toBe(true);
      expect(v).toBeGreaterThanOrEqual(0);
      expect(v).toBeLessThanOrEqual(0xffffffff);
      min = Math.min(min, v);
      max = Math.max(max, v);
    }
    expect(min).toBeLessThan(0x10000000);
    expect(max).toBeGreaterThan(0xf0000000);
  });

  it('nextFloat is in [0, 1)', () => {
    const rng = new Rng(7);
    for (let i = 0; i < 2000; i++) {
      const v = rng.nextFloat();
      expect(v).toBeGreaterThanOrEqual(0);
      expect(v).toBeLessThan(1);
    }
  });

  it('range respects its bounds', () => {
    const rng = new Rng(123);
    let low = Infinity;
    let high = -Infinity;
    for (let i = 0; i < 4000; i++) {
      const v = rng.range(2.5, 7.5);
      expect(v).toBeGreaterThanOrEqual(2.5);
      expect(v).toBeLessThan(7.5);
      low = Math.min(low, v);
      high = Math.max(high, v);
    }
    expect(low).toBeLessThan(3);
    expect(high).toBeGreaterThan(7);
  });

  it('range returns min when min === max and throws on reversed bounds', () => {
    expect(new Rng(1).range(3, 3)).toBe(3);
    expect(() => new Rng(1).range(5, 1)).toThrow(RangeError);
  });

  it('int is inclusive and covers every value', () => {
    const rng = new Rng(99);
    const seen = new Set<number>();
    for (let i = 0; i < 4000; i++) {
      const v = rng.int(1, 6);
      expect(Number.isInteger(v)).toBe(true);
      expect(v).toBeGreaterThanOrEqual(1);
      expect(v).toBeLessThanOrEqual(6);
      seen.add(v);
    }
    expect([...seen].sort()).toEqual([1, 2, 3, 4, 5, 6]);
    expect(rng.int(4, 4)).toBe(4);
  });

  it('pick returns only members and throws on empty arrays', () => {
    const items = ['moor', 'cliff', 'moon'] as const;
    const rng = new Rng(5);
    for (let i = 0; i < 100; i++) expect(items).toContain(rng.pick(items));
    expect(() => rng.pick([])).toThrow(RangeError);
  });

  it('chance handles 0, 1 and intermediate probabilities', () => {
    const rng = new Rng(11);
    for (let i = 0; i < 50; i++) expect(rng.chance(0)).toBe(false);
    for (let i = 0; i < 50; i++) expect(rng.chance(1)).toBe(true);
    let hits = 0;
    for (let i = 0; i < 4000; i++) if (rng.chance(0.5)) hits++;
    expect(hits / 4000).toBeGreaterThan(0.4);
    expect(hits / 4000).toBeLessThan(0.6);
  });

  it('fork derives deterministic streams per seed and label', () => {
    expect(sequence(new Rng(7).fork('spawn'))).toEqual(sequence(new Rng(7).fork('spawn')));
    expect(sequence(new Rng(7).fork('spawn'))).not.toEqual(sequence(new Rng(7).fork('weather')));
    expect(sequence(new Rng(7).fork('spawn'))).not.toEqual(sequence(new Rng(8).fork('spawn')));
    expect(new Rng(7).fork('spawn')).toBeInstanceOf(Rng);
  });

  it('hashString is deterministic, uint32 and distinguishes inputs', () => {
    expect(hashString('moor')).toBe(hashString('moor'));
    expect(hashString('moor')).not.toBe(hashString('moor!'));
    expect(hashString('')).toBe(0x811c9dc5);
    for (const s of ['a', 'nebelmoor', 'sturmklippen', 'mondbruch', '😀']) {
      const h = hashString(s);
      expect(Number.isInteger(h)).toBe(true);
      expect(h).toBeGreaterThanOrEqual(0);
      expect(h).toBeLessThanOrEqual(0xffffffff);
    }
  });
});
