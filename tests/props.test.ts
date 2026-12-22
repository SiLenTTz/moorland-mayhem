import { describe, expect, it } from 'vitest';
import { MAP_IDS } from '../src/config/maps';
import { CHAINS, chainsForMap } from '../src/config/chains';
import {
  PROPS,
  PROPS_BY_ID,
  exclusivePropsForMap,
  propById,
  propsForMap,
} from '../src/config/props';
import { de } from '../src/core/locales/de';
import { en } from '../src/core/locales/en';

describe('props', () => {
  it('propById resolves catalogue entries and rejects unknown ids', () => {
    const first = PROPS[0];
    expect(first).toBeDefined();
    if (!first) return;
    expect(propById(first.id)).toBe(first);
    expect(propById('no-such-prop')).toBeNull();
    expect(PROPS_BY_ID.size).toBe(PROPS.length);
  });

  it('prop ids are unique and every prop is valid and translated', () => {
    const ids = PROPS.map((prop) => prop.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(PROPS.length).toBeGreaterThan(0);
    for (const prop of PROPS) {
      expect(prop.maps.length, prop.id).toBeGreaterThan(0);
      for (const map of prop.maps) expect(MAP_IDS).toContain(map);
      expect(prop.cooldownMs, prop.id).toBeGreaterThanOrEqual(0);
      expect(de[prop.nameKey]?.length ?? 0, prop.id).toBeGreaterThan(0);
      expect(en[prop.nameKey]?.length ?? 0, prop.id).toBeGreaterThan(0);
    }
  });

  it('every map places at least 4 props, and exclusive props belong to exactly one map', () => {
    for (const map of MAP_IDS) {
      const placed = propsForMap(map);
      expect(placed.length, map).toBeGreaterThanOrEqual(4);
      expect(placed.every((prop) => prop.maps.includes(map))).toBe(true);
      const exclusive = exclusivePropsForMap(map);
      expect(exclusive.every((prop) => prop.maps.length === 1 && prop.maps[0] === map)).toBe(true);
    }
  });

  it('chains reference only existing stations (stationId + action) placed on every chain map', () => {
    expect(CHAINS.length).toBeGreaterThan(0);
    const ids = CHAINS.map((chain) => chain.id);
    expect(new Set(ids).size).toBe(ids.length);
    const stations = new Map(
      PROPS.filter((prop) => prop.stationId !== undefined).map((prop) => [
        prop.stationId ?? '',
        prop,
      ]),
    );
    expect(stations.size).toBeGreaterThan(0);
    for (const chain of CHAINS) {
      expect(chain.steps.length, chain.id).toBeGreaterThanOrEqual(2);
      for (const step of chain.steps) {
        const prop = stations.get(step.propId);
        expect(prop, `${chain.id} → ${step.propId}`).toBeDefined();
        // manual stations must report the step's action; auto payoff stations fire on their own
        if (step.auto !== true) {
          expect(prop?.chainActions ?? [], `${chain.id} → ${step.propId}`).toContain(step.action);
        }
        // every station must be placed on every map the chain runs on
        for (const map of chain.maps) {
          expect(prop?.maps ?? [], `${chain.id}@${map} → ${step.propId}`).toContain(map);
        }
      }
      expect(chain.maps.length, chain.id).toBeGreaterThan(0);
      expect(de[chain.nameKey]?.length ?? 0).toBeGreaterThan(0);
    }
    for (const map of MAP_IDS) {
      for (const chain of chainsForMap(map)) expect(chain.maps).toContain(map);
    }
  });
});
