import { describe, expect, it } from 'vitest';
import { EVENTS_BY_ID } from '../src/config/events';
import { MAP_IDS } from '../src/config/maps';
import { Rng } from '../src/core/rng';
import { EventDirector } from '../src/game/EventDirector';

const TOTAL = 120_000;
const serialize = (
  plan: readonly { id: string; startMs: number; endMs: number; bossId: string | null }[],
): string =>
  JSON.stringify(plan.map((p) => [p.id, Math.round(p.startMs), Math.round(p.endMs), p.bossId]));

describe('EventDirector', () => {
  it('produces the same plan for the same seed and map', () => {
    for (const map of MAP_IDS) {
      const a = new EventDirector(new Rng(42).fork('events'), map, TOTAL).planRound();
      const b = new EventDirector(new Rng(42).fork('events'), map, TOTAL).planRound();
      const c = new EventDirector(new Rng(43).fork('events'), map, TOTAL).planRound();
      expect(serialize(b)).toBe(serialize(a));
      expect(a.length).toBeGreaterThan(0);
      expect(
        new Set([serialize(a), serialize(c)]).size,
        `seed 42 vs 43 differ on ${map}`,
      ).toBeGreaterThan(1);
    }
  });

  it('keeps the calm intro free of events', () => {
    for (let seed = 1; seed <= 40; seed += 1) {
      for (const map of MAP_IDS) {
        const plan = new EventDirector(new Rng(seed), map, TOTAL).planRound();
        expect(plan.length, `seed ${seed} ${map}`).toBeGreaterThan(0);
        for (const planned of plan) {
          expect(planned.startMs).toBeGreaterThanOrEqual(0.15 * TOTAL);
          expect(planned.endMs).toBeLessThanOrEqual(TOTAL);
          expect(planned.endMs - planned.startMs).toBeGreaterThan(0);
        }
      }
    }
  });

  it('never overlaps events and only schedules map-allowed events', () => {
    for (let seed = 1; seed <= 25; seed += 1) {
      for (const map of MAP_IDS) {
        const plan = new EventDirector(new Rng(seed), map, TOTAL).planRound();
        for (let i = 1; i < plan.length; i += 1) {
          const prev = plan[i - 1];
          const cur = plan[i];
          expect(prev).toBeDefined();
          expect(cur).toBeDefined();
          expect(cur?.startMs).toBeGreaterThanOrEqual((prev?.endMs ?? 0) + 2_000);
        }
        for (const planned of plan) {
          expect(planned.config.maps).toContain(map);
          expect(EVENTS_BY_ID[planned.id]).toBe(planned.config);
        }
        expect(plan.filter((p) => p.id === 'bossArrival').length).toBeLessThanOrEqual(1);
      }
    }
  });

  it('starts and ends events by elapsed round time and exposes their modifiers', () => {
    const director = new EventDirector(new Rng(7), 'nebelmoor', TOTAL);
    const plan = director.planRound();
    const first = plan[0];
    expect(first).toBeDefined();
    if (!first) return;
    expect(director.update(first.startMs - 10).started).toHaveLength(0);
    const { started } = director.update(20);
    expect(started.map((p) => p.id)).toContain(first.id);
    expect(director.isActive(first.id)).toBe(true);
    expect(director.modifiers().scoreMult).toBeCloseTo(first.config.effects.scoreMult ?? 1);
    expect(director.modifiers().spawnMult).toBeCloseTo(first.config.effects.spawnMult ?? 1);
    const tick = director.update(first.endMs - first.startMs + 10);
    expect(tick.ended.map((p) => p.id)).toContain(first.id);
    expect(director.isActive(first.id)).toBe(false);
  });

  it('returns neutral modifiers and no wind without an active event', () => {
    const director = new EventDirector(new Rng(3), 'sturmklippen', TOTAL);
    director.planRound();
    const m = director.modifiers();
    expect(m.spawnMult).toBe(1);
    expect(m.speedMult).toBe(1);
    expect(m.scoreMult).toBe(1);
    expect(m.windActive).toBe(false);
    expect(m.windX).toBe(0);
    expect(m.slowmo).toBe(1);
    expect(m.comboWindowScale).toBe(1);
    expect(m.bonusTypes).toEqual([]);
    expect(m.musicIntensity).toBeNull();
  });

  it('ends the active event early on endActive() and resets cleanly', () => {
    const director = new EventDirector(new Rng(9), 'mondbruch', TOTAL);
    const plan = director.planRound();
    const first = plan[0];
    if (!first) return;
    director.update(first.startMs + 1);
    expect(director.current?.id).toBe(first.id);
    expect(director.endActive()?.id).toBe(first.id);
    expect(director.current).toBeNull();
    director.reset();
    expect(director.nextUpcoming()).toBeNull();
  });

  it('applies the wind sign to windX while a wind event is active', () => {
    for (let seed = 1; seed <= 30; seed += 1) {
      const director = new EventDirector(new Rng(seed), 'nebelmoor', TOTAL);
      for (const planned of director.planRound()) {
        if (!planned.config.effects.windActive) continue;
        director.update(planned.startMs - director.elapsed + 1);
        const m = director.modifiers();
        expect(m.windActive).toBe(true);
        expect(m.windX).toBeCloseTo((planned.config.effects.windX ?? 0) * planned.windSign);
        return;
      }
    }
  });
});
