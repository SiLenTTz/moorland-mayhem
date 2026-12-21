import { describe, expect, it } from 'vitest';
import { HIT_FACTORS, SCORING } from '../src/config/balancing';
import { computeHit, isPerfectHit } from '../src/game/logic/scoring';

function input(
  overrides: Partial<Parameters<typeof computeHit>[0]> = {},
): Parameters<typeof computeHit>[0] {
  return {
    speed: HIT_FACTORS.speedRefPx / 2,
    depth: 1,
    sizeFactor: 0,
    precision: 0,
    comboCount: 0,
    perfectStreak: 0,
    multikill: 1,
    swarm: false,
    longshot: false,
    trickshot: false,
    ...overrides,
  };
}

describe('computeHit', () => {
  it('a minimal edge hit on a near, big, slow target is exactly the base score', () => {
    const result = computeHit(input());
    expect(result.total).toBe(SCORING.baseHitScore);
    expect(result).toMatchObject({
      base: SCORING.baseHitScore,
      speed: 0,
      depth: 0,
      size: 0,
      precision: 0,
      perfect: 0,
      combo: 0,
      streak: 0,
      multikill: 0,
      swarm: 0,
      longshot: 0,
      trickshot: 0,
      eventMult: 1,
      isPerfect: false,
    });
  });

  it('is deterministic', () => {
    const a = computeHit(
      input({
        speed: 400,
        depth: 0.2,
        precision: 0.9,
        comboCount: 17,
        perfectStreak: 4,
        multikill: 3,
        swarm: true,
        longshot: true,
        trickshot: true,
      }),
    );
    const b = computeHit(
      input({
        speed: 400,
        depth: 0.2,
        precision: 0.9,
        comboCount: 17,
        perfectStreak: 4,
        multikill: 3,
        swarm: true,
        longshot: true,
        trickshot: true,
      }),
    );
    expect(a).toEqual(b);
  });

  it('every bonus adds to the total and all parts are integers', () => {
    const plain = computeHit(input({ precision: 0.5 }));
    const loaded = computeHit(
      input({
        precision: 0.5,
        speed: 600,
        depth: 0,
        sizeFactor: 1,
        comboCount: 20,
        perfectStreak: 5,
        multikill: 2,
        swarm: true,
        longshot: true,
        trickshot: true,
      }),
    );
    expect(loaded.total).toBeGreaterThan(plain.total);
    for (const value of Object.values(loaded)) {
      if (typeof value === 'number' && value !== loaded.eventMult)
        expect(Number.isInteger(value)).toBe(true);
    }
    expect(loaded.subtotal).toBe(
      loaded.base +
        loaded.speed +
        loaded.depth +
        loaded.size +
        loaded.precision +
        loaded.perfect +
        loaded.combo +
        loaded.streak +
        loaded.multikill +
        loaded.swarm +
        loaded.longshot +
        loaded.trickshot,
    );
    expect(loaded.total).toBe(loaded.subtotal);
  });

  it('perfect hits add the perfect bonus', () => {
    expect(isPerfectHit(1 - SCORING.perfectRadiusFactor)).toBe(true);
    expect(isPerfectHit(0.6)).toBe(false);
    const perfect = computeHit(input({ precision: 1 }));
    expect(perfect.isPerfect).toBe(true);
    expect(perfect.perfect).toBe(SCORING.perfectBonus);
    expect(perfect.precision).toBe(Math.round(SCORING.baseHitScore * HIT_FACTORS.precisionWeight));
  });

  it('combo multiplier and streak scale with the combo count', () => {
    const c0 = computeHit(input({ comboCount: 0 }));
    const c5 = computeHit(input({ comboCount: 5 }));
    const c20 = computeHit(input({ comboCount: 20 }));
    expect(c5.combo).toBeGreaterThan(c0.combo);
    expect(c20.combo).toBeGreaterThan(c5.combo);
    const streak = computeHit(input({ perfectStreak: 3 }));
    expect(streak.streak).toBe(3 * HIT_FACTORS.streakBonus);
    expect(computeHit(input({ perfectStreak: 50 })).streak).toBe(
      HIT_FACTORS.streakMax * HIT_FACTORS.streakBonus,
    );
  });

  it('multikill, swarm, longshot and trickshot pay flat bonuses', () => {
    expect(computeHit(input({ multikill: 3 })).multikill).toBe(2 * HIT_FACTORS.multikillBonus);
    expect(computeHit(input({ swarm: true })).swarm).toBe(HIT_FACTORS.swarmBonus);
    expect(computeHit(input({ longshot: true })).longshot).toBe(HIT_FACTORS.longshotBonus);
    expect(computeHit(input({ trickshot: true })).trickshot).toBe(HIT_FACTORS.trickshotBonus);
  });

  it('eventMult scales the subtotal and clamps negative input', () => {
    const base = computeHit(input({ precision: 1 }));
    const boosted = computeHit(input({ precision: 1, eventMult: 1.5 }));
    expect(boosted.total).toBe(Math.round(base.subtotal * 1.5));
    expect(boosted.subtotal).toBe(base.subtotal);
    expect(computeHit(input({ eventMult: -3 })).total).toBe(0);
  });

  it('clamps out-of-range inputs', () => {
    const result = computeHit(input({ precision: 5, depth: -2, sizeFactor: 3, speed: -100 }));
    expect(result.isPerfect).toBe(true);
    expect(result.speed).toBeLessThanOrEqual(0);
    expect(result.depth).toBe(Math.round(SCORING.baseHitScore * HIT_FACTORS.depthWeight));
    expect(result.size).toBeGreaterThan(0);
    expect(result.size).toBeLessThanOrEqual(
      Math.round(SCORING.baseHitScore * HIT_FACTORS.sizeWeight),
    );
    expect(Number.isInteger(result.total)).toBe(true);
  });
});
