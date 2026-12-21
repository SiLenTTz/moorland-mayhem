import { describe, expect, it } from 'vitest';
import {
  ROUND_PHASE_COUNT,
  TARGET_TYPE_IDS,
  TARGET_TYPE_LIST,
  TARGET_TYPES,
} from '../src/config/targets';
import { setLanguage, t, type Language } from '../src/core/i18n';

const LANGUAGES: readonly Language[] = ['de', 'en'];

describe('target configuration', () => {
  it('defines exactly the ten required target types', () => {
    expect(TARGET_TYPE_IDS).toHaveLength(10);
    expect(new Set(TARGET_TYPE_IDS).size).toBe(10);
    expect(TARGET_TYPE_LIST).toHaveLength(10);
    expect(TARGET_TYPE_IDS).toEqual(
      expect.arrayContaining([
        'moorflatterer',
        'schnellfeder',
        'korkenzieher',
        'panzerpelz',
        'goldschnabel',
        'nebelfluesterer',
        'taeuscher',
        'schwarmvogel',
        'kurvensegler',
        'sturmvogel',
      ]),
    );
  });

  it('has valid, configurable parameters for every type', () => {
    for (const id of TARGET_TYPE_IDS) {
      const type = TARGET_TYPES[id];
      expect(type.basePoints, `${id} basePoints`).toBeGreaterThan(0);
      expect(type.hitRadius, `${id} hitRadius`).toBeGreaterThan(0);
      expect(type.speedMin, `${id} speedMin`).toBeGreaterThan(0);
      expect(type.speedMin, `${id} speed range`).toBeLessThanOrEqual(type.speedMax);
      expect(type.phaseWeights, `${id} phaseWeights`).toHaveLength(ROUND_PHASE_COUNT);
      for (const w of type.phaseWeights) expect(w, `${id} weight`).toBeGreaterThanOrEqual(0);
      expect(type.maxActive, `${id} maxActive`).toBeGreaterThanOrEqual(1);
      expect(type.flightKinds.length, `${id} flightKinds`).toBeGreaterThan(0);
      expect(type.textureKey.startsWith('bird_'), `${id} textureKey`).toBe(true);
      expect(type.silhouette.length, `${id} silhouette`).toBeGreaterThan(0);
    }
  });

  it('gives every type its own look (silhouette + colour)', () => {
    const looks = new Set(TARGET_TYPE_LIST.map((type) => `${type.silhouette}|${type.color}`));
    expect(looks.size).toBe(10);
  });

  it('wires the signature behaviours to the right types', () => {
    expect(TARGET_TYPES.sturmvogel.flags.needsWind).toBe(true);
    expect(TARGET_TYPES.panzerpelz.armorHp).toBe(3);
    expect(TARGET_TYPES.goldschnabel.flags.slowmoOnHit).toBe(true);
    expect(TARGET_TYPES.taeuscher.flags.decoy).toBe(true);
    expect(TARGET_TYPES.schwarmvogel.flags.swarmMember).toBe(true);
    expect(TARGET_TYPES.sturmvogel.flags.formation).toBe(true);
    expect(TARGET_TYPE_LIST.some((type) => type.flags.formation)).toBe(true);
    expect(TARGET_TYPES.kurvensegler.flags.depthOscillation).toBe(true);
    expect(TARGET_TYPES.nebelfluesterer.flags.fogVeil).toBe(true);
    expect(TARGET_TYPES.goldschnabel.basePoints).toBeGreaterThan(
      TARGET_TYPES.moorflatterer.basePoints,
    );
  });

  it('has translated quips for every type in both languages', () => {
    for (const lang of LANGUAGES) {
      setLanguage(lang);
      for (const id of TARGET_TYPE_IDS) {
        const key = TARGET_TYPES[id].quipKeys.hit;
        expect(t(key), `${lang}:${id}`).not.toBe(key);
        expect(t(key).length, `${lang}:${id}`).toBeGreaterThan(2);
      }
    }
  });
});
