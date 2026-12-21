import { describe, expect, it } from 'vitest';
import { Rng } from '../src/core/rng';
import {
  buildFlightPath,
  defaultControls,
  depthScale,
  type FlightKind,
  type FlightOptions,
} from '../src/game/logic/trajectories';

const base: FlightOptions = {
  kind: 'line',
  from: { x: 0, y: 100 },
  to: { x: 1000, y: 100 },
  durationMs: 2000,
  depthStart: 1,
  depthEnd: 1,
};

describe('FlightPath', () => {
  it('line starts at from and ends at to, marks done', () => {
    const path = buildFlightPath(base);
    const start = path.sample(0);
    const end = path.sample(2000);
    expect(start.x).toBeCloseTo(0);
    expect(start.y).toBeCloseTo(100);
    expect(start.done).toBe(false);
    expect(end.x).toBeCloseTo(1000);
    expect(end.y).toBeCloseTo(100);
    expect(end.done).toBe(true);
    expect(path.sample(5000).done).toBe(true);
    expect(path.sample(5000).x).toBeCloseTo(1000);
  });

  it('is deterministic and samples linearly by time', () => {
    const path = buildFlightPath(base);
    const mid = path.sample(1000);
    expect(mid.x).toBeCloseTo(500);
    expect(path.sample(1000)).toEqual(mid);
    expect(path.sample(1000).angle).toBeCloseTo(0, 5);
  });

  it('sine oscillates around the base line within the amplitude', () => {
    const path = buildFlightPath({ ...base, kind: 'sine', amplitude: 60, frequency: 2 });
    let maxY = -Infinity;
    let minY = Infinity;
    for (let t = 0; t <= 2000; t += 10) {
      const sample = path.sample(t);
      maxY = Math.max(maxY, sample.y);
      minY = Math.min(minY, sample.y);
    }
    expect(maxY).toBeLessThanOrEqual(160.001);
    expect(minY).toBeGreaterThanOrEqual(39.999);
    expect(maxY).toBeGreaterThan(150);
    expect(minY).toBeLessThan(50);
    expect(path.sample(0).x).toBeCloseTo(0);
    expect(path.sample(2000).x).toBeCloseTo(1000);
  });

  it('cubic bezier passes through both end points and respects custom controls', () => {
    const path = buildFlightPath({
      ...base,
      kind: 'bezier',
      control1: { x: 0, y: 500 },
      control2: { x: 1000, y: 500 },
    });
    expect(path.sample(0).y).toBeCloseTo(100);
    expect(path.sample(2000).y).toBeCloseTo(100);
    expect(path.sample(1000).y).toBeCloseTo(400);
    const defaults = defaultControls({ ...base, kind: 'bezier', amplitude: 80 });
    expect(Number.isFinite(defaults.control1.y) && Number.isFinite(defaults.control2.y)).toBe(true);
    expect(
      Math.abs(defaults.control1.y - 100) + Math.abs(defaults.control2.y - 100),
    ).toBeGreaterThan(0);
  });

  it('spiral starts at from and winds around the drifting center', () => {
    const path = buildFlightPath({ ...base, kind: 'spiral', amplitude: 100, turns: 3 });
    const start = path.sample(0);
    expect(start.x).toBeCloseTo(0);
    expect(start.y).toBeCloseTo(100);
    const q = path.sample(1500);
    const centerX = 750;
    const radius = 100 * 0.75;
    expect(Math.hypot(q.x - centerX, q.y - 100)).toBeCloseTo(radius, 5);
  });

  it('dive, zigzag, hover and flee stay inside sane bounds and finish', () => {
    const kinds: FlightKind[] = ['dive', 'zigzag', 'hover', 'flee'];
    for (const kind of kinds) {
      const path = buildFlightPath({
        ...base,
        kind,
        to: { x: 500, y: 400 },
        amplitude: 80,
        turns: 4,
        fleeFrom: { x: 500, y: 300 },
      });
      let finite = true;
      for (let t = 0; t <= 2000; t += 50) {
        const s = path.sample(t);
        finite = finite && Number.isFinite(s.x) && Number.isFinite(s.y) && Number.isFinite(s.angle);
      }
      expect(finite).toBe(true);
      expect(path.sample(2000).done).toBe(true);
    }
    const zig = buildFlightPath({ ...base, kind: 'zigzag', amplitude: 80, turns: 4 });
    const signs = new Set<number>();
    let maxOffset = 0;
    for (let t = 0; t <= 2000; t += 25) {
      const offset = zig.sample(t).y - 100;
      signs.add(Math.sign(offset));
      maxOffset = Math.max(maxOffset, Math.abs(offset));
    }
    expect(signs.has(-1)).toBe(true);
    expect(signs.has(1)).toBe(true);
    expect(maxOffset).toBeGreaterThan(10);
    expect(maxOffset).toBeLessThanOrEqual(80.001);
    const flee = buildFlightPath({
      ...base,
      kind: 'flee',
      amplitude: 300,
      fleeFrom: { x: 500, y: 500 },
    });
    const fleeEnd = flee.sample(2000);
    expect(Math.hypot(fleeEnd.x - 500, fleeEnd.y - 500)).toBeGreaterThan(
      Math.hypot(0 - 500, 100 - 500),
    );
  });

  it('applies depth scaling and formation offsets', () => {
    expect(depthScale(0)).toBe(0.45);
    expect(depthScale(1)).toBe(1);
    const path = buildFlightPath({
      ...base,
      depthStart: 0,
      depthEnd: 1,
      formationOffset: { x: 10, y: 20 },
    });
    const start = path.sample(0);
    expect(start.x).toBeCloseTo(10);
    expect(start.y).toBeCloseTo(120);
    expect(start.scale).toBeCloseTo(0.45);
    const end = path.sample(2000);
    expect(end.scale).toBeCloseTo(1);
    expect(end.depth).toBeCloseTo(1);
    expect(path.sample(1000).scale).toBeCloseTo(0.725);
  });

  it('derives identical options from the same seeded RNG', () => {
    const derive = (rng: Rng): FlightOptions => ({
      ...base,
      kind: 'sine',
      amplitude: rng.range(10, 100),
      frequency: rng.range(0.5, 2),
      durationMs: rng.range(1000, 3000),
    });
    const a = derive(new Rng(42));
    const b = derive(new Rng(42));
    expect(a).toEqual(b);
    expect(buildFlightPath(a).sample(777)).toEqual(buildFlightPath(b).sample(777));
  });
});
