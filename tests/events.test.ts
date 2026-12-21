import { describe, expect, it } from 'vitest';
import { EVENT_IDS, EVENTS, EVENTS_BY_ID, ROUND_PHASES } from '../src/config/events';
import { MAP_IDS } from '../src/config/maps';
import { TARGET_TYPE_IDS } from '../src/config/targets';
import { de } from '../src/core/locales/de';
import { en } from '../src/core/locales/en';

describe('events config', () => {
  it('defines all 13 events exactly once', () => {
    expect(EVENT_IDS).toHaveLength(13);
    expect(new Set(EVENTS.map((event) => event.id)).size).toBe(EVENT_IDS.length);
    for (const id of EVENT_IDS) expect(EVENTS_BY_ID[id]?.id).toBe(id);
  });

  it('every event has a positive duration, weight and translated announce key', () => {
    for (const event of EVENTS) {
      expect(event.durationMs).toBeGreaterThan(0);
      expect(event.weight).toBeGreaterThan(0);
      expect(event.announceKey in de, event.id).toBe(true);
      expect(event.announceKey in en, event.id).toBe(true);
    }
  });

  it('every event restricts itself to known maps and round phases', () => {
    const phaseIds = new Set(ROUND_PHASES.map((phase) => phase.id));
    for (const event of EVENTS) {
      expect(event.maps.length, event.id).toBeGreaterThan(0);
      for (const map of event.maps) expect(MAP_IDS).toContain(map);
      expect(event.phases.length, event.id).toBeGreaterThan(0);
      for (const phase of event.phases) expect(phaseIds.has(phase), event.id).toBe(true);
    }
  });

  it('keeps effect values sane', () => {
    for (const event of EVENTS) {
      const fx = event.effects;
      for (const key of ['spawnMult', 'speedMult', 'scoreMult', 'comboWindowScale'] as const) {
        const value = fx[key];
        if (value !== undefined) expect(value, `${event.id}.${key}`).toBeGreaterThan(0);
      }
      if (fx.slowmo !== undefined) {
        expect(fx.slowmo).toBeGreaterThan(0);
        expect(fx.slowmo).toBeLessThanOrEqual(1);
      }
      if (fx.windX !== undefined) expect(Math.abs(fx.windX)).toBeGreaterThan(0);
      if (fx.fogDensity !== undefined) expect(fx.fogDensity).toBeGreaterThan(0);
      if (fx.musicIntensity !== undefined) expect(fx.musicIntensity).toBeLessThanOrEqual(1);
      if (fx.bonusTimeMs !== undefined) expect(fx.bonusTimeMs).toBeGreaterThan(0);
      for (const typeId of fx.bonusTypes ?? []) expect(TARGET_TYPE_IDS).toContain(typeId);
      if (fx.windActive && fx.windX === undefined) expect(fx.windX, event.id).toBeDefined();
    }
  });

  it('keeps the intro phase calm and the finale intense', () => {
    const intro = ROUND_PHASES[0];
    const finale = ROUND_PHASES[ROUND_PHASES.length - 1];
    expect(intro?.eventChance).toBe(0);
    expect(intro?.intensities).toHaveLength(0);
    expect(finale?.intensities).toEqual(['heavy']);
    for (let i = 1; i < ROUND_PHASES.length; i += 1) {
      const prev = ROUND_PHASES[i - 1];
      const cur = ROUND_PHASES[i];
      expect(cur?.start).toBeCloseTo(prev?.end ?? -1);
    }
  });

  it('offers at least four events on every map', () => {
    for (const map of MAP_IDS)
      expect(EVENTS.filter((event) => event.maps.includes(map)).length).toBeGreaterThanOrEqual(4);
  });
});
