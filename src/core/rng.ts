/**
 * Deterministic mulberry32 PRNG. Pure module, no Phaser.
 * Same seed → same sequence, which is the basis for daily seeds and replays.
 */

const UINT32_RANGE = 0x1_0000_0000; // 2^32

/** FNV-1a 32-bit string hash → uint32 seed. */
export function hashString(str: string): number {
  let hash = 0x811c9dc5;
  for (let i = 0; i < str.length; i++) {
    hash ^= str.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return hash >>> 0;
}

function mulberry32(seed: number): () => number {
  let state = seed >>> 0;
  return (): number => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return (t ^ (t >>> 14)) >>> 0;
  };
}

function assertOrdered(min: number, max: number): void {
  if (!Number.isFinite(min) || !Number.isFinite(max) || min > max) {
    throw new RangeError(`Rng: expected min <= max, got ${min}..${max}`);
  }
}

export class Rng {
  private readonly next: () => number;

  constructor(seed: number) {
    this.next = mulberry32(seed >>> 0);
  }

  /** Raw uint32 draw. */
  nextUint32(): number {
    return this.next();
  }

  /** Float in [0, 1). */
  nextFloat(): number {
    return this.nextUint32() / UINT32_RANGE;
  }

  /** Float in [min, max). */
  range(min: number, max: number): number {
    assertOrdered(min, max);
    return min + this.nextFloat() * (max - min);
  }

  /** Integer in [min, max] (inclusive). */
  int(min: number, max: number): number {
    assertOrdered(Math.ceil(min), Math.floor(max));
    return Math.ceil(min) + Math.floor(this.nextFloat() * (Math.floor(max) - Math.ceil(min) + 1));
  }

  /** Random element of a non-empty array. */
  pick<T>(items: readonly T[]): T {
    if (items.length === 0) throw new RangeError('Rng.pick: array is empty');
    return items[this.int(0, items.length - 1)] as T;
  }

  /** True with probability p (clamped to [0, 1]). */
  chance(probability: number): boolean {
    if (probability <= 0) return false;
    if (probability >= 1) return true;
    return this.nextFloat() < probability;
  }

  /**
   * Derive a child RNG deterministically from this RNG's state and a label,
   * e.g. `rng.fork('spawn')` / `rng.fork('weather')` for independent streams.
   */
  fork(label: string): Rng {
    const mixed = (Math.imul(this.nextUint32(), 0x9e3779b1) ^ hashString(label)) >>> 0;
    return new Rng(mixed);
  }
}
