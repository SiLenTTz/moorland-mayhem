import { describe, expect, it } from 'vitest';
import { MODES, MODE_IDS, MODE_LIST } from '../src/config/modes';
import { MAP_IDS, MAPS, MAP_LIST } from '../src/config/maps';
import { UNLOCK_BY_ID, unlockedModes } from '../src/game/logic/progression';
import { createDefaultProgression } from '../src/core/save';
import { de } from '../src/core/locales/de';
import { en } from '../src/core/locales/en';

describe('modes', () => {
  it('defines exactly the six modes in the documented order', () => {
    expect(MODE_IDS).toEqual(['classic', 'blitz', 'precision', 'endless', 'daily', 'zen']);
    expect(MODE_LIST.map((mode) => mode.id)).toEqual([...MODE_IDS]);
    for (const id of MODE_IDS) expect(MODES[id]).toBeDefined();
  });

  it('every mode has valid durations/flags and translated texts', () => {
    for (const mode of MODE_LIST) {
      expect(mode.durationMs === null || mode.durationMs > 0, mode.id).toBe(true);
      expect(mode.endless).toBe(mode.id === 'endless');
      expect(mode.dailySeed).toBe(mode.id === 'daily');
      if (mode.endless) expect(mode.durationMs).toBeNull();
      else expect(mode.durationMs).toBeGreaterThan(0);
      expect(mode.spawnMult).toBeGreaterThan(0);
      expect(mode.comboWindowScale).toBeGreaterThan(0);
      expect(mode.comboStep).toBeGreaterThan(0);
      expect(mode.scoreMult).toBeGreaterThan(0);
      expect(mode.maxShots === null || mode.maxShots > 0, mode.id).toBe(true);
      expect(de[mode.nameKey].length).toBeGreaterThan(0);
      expect(en[mode.descKey].length).toBeGreaterThan(0);
    }
    expect(MODES.endless.endless).toBe(true);
    expect(MODES.precision.maxShots).not.toBeNull();
  });

  it('every mode and map has an unlock entry matching the progression gates', () => {
    const expected: Record<string, number> = {
      classic: 1,
      zen: 1,
      daily: 1,
      blitz: 2,
      precision: 3,
      endless: 5,
    };
    for (const id of MODE_IDS) {
      expect(UNLOCK_BY_ID.get(`mode:${id}`)?.level, id).toBe(expected[id]);
    }
    for (const id of MAP_IDS) expect(UNLOCK_BY_ID.has(`map:${id}`), id).toBe(true);
    expect(UNLOCK_BY_ID.get('map:nebelmoor')?.level).toBe(1);
    expect(UNLOCK_BY_ID.get('map:sturmklippen')?.level).toBe(2);
    expect(UNLOCK_BY_ID.get('map:mondbruch')?.level).toBe(4);
  });

  it('a fresh save can play classic, daily and zen on nebelmoor', () => {
    const progress = createDefaultProgression();
    expect(unlockedModes(progress)).toEqual(['classic', 'daily', 'zen']);
    expect(unlockedModes({ ...progress, level: 5 })).toEqual([...MODE_IDS]);
  });

  it('maps: three maps with unique ids and texts', () => {
    expect(MAP_IDS).toEqual(['nebelmoor', 'sturmklippen', 'mondbruch']);
    expect(MAP_LIST.length).toBe(3);
    for (const id of MAP_IDS) {
      expect(de[MAPS[id].nameKey].length).toBeGreaterThan(0);
      expect(en[MAPS[id].nameKey].length).toBeGreaterThan(0);
    }
  });
});
