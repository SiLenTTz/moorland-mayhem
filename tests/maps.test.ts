import { describe, expect, it } from 'vitest';
import { EVENT_IDS } from '../src/config/events';
import { MAP_IDS, MAP_LIST, MAPS, PARALLAX_LAYER_IDS, mapConfig } from '../src/config/maps';
import { CHAINS } from '../src/config/chains';
import { propById } from '../src/config/props';
import { TARGET_TYPES } from '../src/config/targets';
import { de } from '../src/core/locales/de';
import { MAP_PALETTES } from '../src/render/palette';

describe('maps config (phase 3)', () => {
  it('defines exactly the three maps', () => {
    expect([...MAP_IDS]).toEqual(['nebelmoor', 'sturmklippen', 'mondbruch']);
    expect(MAP_LIST).toHaveLength(3);
    for (const id of MAP_IDS) expect(mapConfig(id).id).toBe(id);
  });

  it('gives every map its own palette', () => {
    const palettes = MAP_LIST.map((map) => MAP_PALETTES[map.id]);
    const skyTops = new Set(palettes.map((p) => p.skyTop));
    const fogs = new Set(palettes.map((p) => p.fog));
    expect(skyTops.size).toBe(3);
    expect(fogs.size).toBe(3);
  });

  it('has all parallax layers in a consistent depth order', () => {
    for (const map of MAP_LIST) {
      const ids = map.parallax.map((layer) => layer.id);
      for (const layer of PARALLAX_LAYER_IDS) expect(ids).toContain(layer);
      for (let i = 1; i < map.parallax.length; i += 1)
        expect(map.parallax[i]?.depth).toBeGreaterThanOrEqual(map.parallax[i - 1]?.depth ?? 0);
    }
  });

  it('lists at least four exclusive props per map that really exist', () => {
    for (const map of MAP_LIST) {
      expect(map.exclusiveProps.length).toBeGreaterThanOrEqual(4);
      for (const propId of map.exclusiveProps) {
        const prop = propById(propId);
        expect(prop, `prop ${propId} exists`).not.toBeNull();
        expect(prop?.maps, `prop ${propId} map list`).toContain(map.id);
      }
    }
  });

  it('references an existing special event and secret chain per map', () => {
    for (const map of MAP_LIST) {
      expect(EVENT_IDS).toContain(map.specialEvent);
      expect(CHAINS.some((chain) => chain.id === map.secretChain)).toBe(true);
      expect(de[map.nameKey]).toBeTruthy();
      expect(de[map.descKey]).toBeTruthy();
    }
  });

  it('only boosts target variants that exist', () => {
    for (const map of MAP_LIST)
      for (const [typeId, weight] of Object.entries(map.weightOverrides)) {
        expect(TARGET_TYPES[typeId as keyof typeof TARGET_TYPES], typeId).toBeDefined();
        expect(weight).toBeGreaterThanOrEqual(0);
      }
  });

  it('keeps nebelmoor as the default with reeds + water + fog', () => {
    const moor = MAPS.nebelmoor;
    expect(moor.weather.fogDensity).toBeGreaterThan(0.2);
    expect(moor.parallax.map((l) => l.id)).toContain('water');
    expect(moor.parallax.map((l) => l.id)).toContain('reeds');
  });
});
