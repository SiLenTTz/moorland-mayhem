import { describe, expect, it } from 'vitest';
import { DIFFICULTY, ROUND } from '../src/config/balancing';
import { TARGET_TYPE_IDS, TARGET_TYPES } from '../src/config/targets';
import { Rng } from '../src/core/rng';
import {
  EDGE_WEIGHTS,
  EDGES,
  buildSpawnPlan,
  chooseEdge,
  difficultyForPhase,
  formationOffset,
  maxActiveTargets,
  pickTargetType,
  spawnIntervalMs,
  totalActive,
  type Bounds,
} from '../src/game/logic/spawnRules';

const bounds: Bounds = { width: 1280, height: 720, margin: 70 };

describe('spawnRules', () => {
  it('chooseEdge reaches all four edges with equal weights', () => {
    const rng = new Rng(7);
    const equal = { top: 1, right: 1, bottom: 1, left: 1 };
    const seen = new Set<string>();
    for (let i = 0; i < 400; i += 1) seen.add(chooseEdge(rng, equal));
    expect([...seen].sort()).toEqual([...EDGES].sort());
  });

  it('chooseEdge respects weights (bottom is rare with default weights)', () => {
    const rng = new Rng(9);
    const counts: Record<string, number> = { top: 0, right: 0, bottom: 0, left: 0 };
    const n = 2000;
    for (let i = 0; i < n; i += 1) {
      const edge = chooseEdge(rng);
      counts[edge] = (counts[edge] ?? 0) + 1;
    }
    const total = Object.values(EDGE_WEIGHTS).reduce((a, b) => a + b, 0);
    for (const edge of EDGES) {
      const expected = ((EDGE_WEIGHTS[edge] ?? 0) / total) * n;
      expect(counts[edge] ?? 0).toBeGreaterThan(expected * 0.7);
      expect(counts[edge] ?? 0).toBeLessThan(expected * 1.3);
    }
    expect(counts.top ?? 0).toBeGreaterThan(counts.bottom ?? 0);
  });

  it('difficulty, spawn interval and target cap follow the phase', () => {
    expect(difficultyForPhase(0)).toBe(DIFFICULTY.start);
    expect(difficultyForPhase(1)).toBeCloseTo(DIFFICULTY.max);
    expect(difficultyForPhase(5)).toBeCloseTo(DIFFICULTY.max);
    const startCap = maxActiveTargets(DIFFICULTY.start);
    expect(startCap).toBeGreaterThanOrEqual(1);
    expect(startCap).toBeLessThan(ROUND.maxActiveTargets);
    expect(maxActiveTargets(DIFFICULTY.max)).toBe(ROUND.maxActiveTargets);
    expect(spawnIntervalMs(1)).toBeLessThan(spawnIntervalMs(0));
  });

  it('pickTargetType gates schnellfeder behind its minPhase and respects the global cap', () => {
    const rng = new Rng(3);
    for (let i = 0; i < 50; i += 1) expect(pickTargetType(rng, 0, {})).toBe('moorflatterer');
    const seen = new Set<string>();
    for (let i = 0; i < 200; i += 1) seen.add(pickTargetType(rng, 1, {}) ?? 'none');
    expect(seen.has('schnellfeder')).toBe(true);
    const full = { moorflatterer: ROUND.maxActiveTargets };
    expect(pickTargetType(rng, 1, full)).toBeNull();
  });

  it('buildSpawnPlan returns null at the per-type limit or before minPhase', () => {
    const rng = new Rng(11);
    const type = TARGET_TYPES.schnellfeder;
    expect(buildSpawnPlan('schnellfeder', rng, bounds, 0, {})).toBeNull();
    expect(
      buildSpawnPlan('schnellfeder', rng, bounds, 1, { schnellfeder: type.maxPerType }),
    ).toBeNull();
    expect(
      buildSpawnPlan('moorflatterer', rng, bounds, 1, { moorflatterer: ROUND.maxActiveTargets }),
    ).toBeNull();
  });

  it('buildSpawnPlan produces plans that start on an edge outside the visible bounds', () => {
    const rng = new Rng(2024);
    for (let i = 0; i < 300; i += 1) {
      const typeId = TARGET_TYPE_IDS[i % TARGET_TYPE_IDS.length] ?? 'moorflatterer';
      const plan = buildSpawnPlan(typeId, rng, bounds, 1, {});
      expect(plan).not.toBeNull();
      if (!plan) continue;
      const { x, y } = plan.position;
      const outside = x < 0 || x > bounds.width || y < 0 || y > bounds.height;
      expect(outside).toBe(true);
      expect(EDGES).toContain(plan.edge);
      expect(plan.flight.from).toEqual(plan.position);
      expect(plan.flight.durationMs).toBeGreaterThan(0);
      expect(plan.depthStart).toBeGreaterThanOrEqual(TARGET_TYPES[typeId].depthMin);
      expect(plan.depthStart).toBeLessThanOrEqual(TARGET_TYPES[typeId].depthMax);
      expect(plan.speed).toBeGreaterThan(0);
    }
  });

  it('is deterministic for the same seed and counts totals', () => {
    const a = buildSpawnPlan('moorflatterer', new Rng(5), bounds, 0.5, {});
    const b = buildSpawnPlan('moorflatterer', new Rng(5), bounds, 0.5, {});
    expect(a).toEqual(b);
    expect(totalActive({ moorflatterer: 3, schnellfeder: 2 })).toBe(5);
    expect(totalActive({})).toBe(0);
    const offset = formationOffset(new Rng(1), 80);
    expect(Number.isFinite(offset.x) && Number.isFinite(offset.y)).toBe(true);
  });
});
