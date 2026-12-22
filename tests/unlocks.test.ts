import { describe, expect, it } from 'vitest';
import { MAP_LIST } from '../src/config/maps';
import { MODE_LIST } from '../src/config/modes';
import { createDefaultProgression } from '../src/core/save';
import {
  isMapUnlocked,
  isModeUnlocked,
  lockInfo,
  requiredLevelForMap,
  requiredLevelForMode,
} from '../src/ui/unlocks';
import { UNLOCKS } from '../src/game/logic/progression';

const atLevel = (level: number) => ({ ...createDefaultProgression(), level });

describe('isModeUnlocked', () => {
  it('keeps classic, zen and daily free', () => {
    for (const id of ['classic', 'zen', 'daily'] as const) {
      expect(isModeUnlocked(atLevel(1), id)).toBe(true);
      expect(requiredLevelForMode(id)).toBe(1);
    }
  });

  it('locks blitz and precision until their level', () => {
    expect(isModeUnlocked(atLevel(1), 'blitz')).toBe(false);
    expect(isModeUnlocked(atLevel(2), 'blitz')).toBe(true);
    expect(isModeUnlocked(atLevel(2), 'precision')).toBe(false);
    expect(isModeUnlocked(atLevel(3), 'precision')).toBe(true);
    expect(isModeUnlocked(atLevel(4), 'endless')).toBe(false);
    expect(isModeUnlocked(atLevel(5), 'endless')).toBe(true);
  });

  it('matches the unlock table levels', () => {
    for (const config of MODE_LIST) {
      const def = UNLOCKS.find((unlock) => unlock.id === `mode:${config.id}`);
      expect(requiredLevelForMode(config.id)).toBe(def?.level ?? 1);
      expect(isModeUnlocked(atLevel(99), config.id)).toBe(true);
    }
  });
});

describe('isMapUnlocked', () => {
  it('unlocks maps by level', () => {
    expect(isMapUnlocked(atLevel(1), 'nebelmoor')).toBe(true);
    expect(isMapUnlocked(atLevel(1), 'sturmklippen')).toBe(false);
    expect(isMapUnlocked(atLevel(2), 'sturmklippen')).toBe(true);
    expect(isMapUnlocked(atLevel(3), 'mondbruch')).toBe(false);
    expect(isMapUnlocked(atLevel(4), 'mondbruch')).toBe(true);
  });

  it('matches the unlock table levels', () => {
    for (const config of MAP_LIST) {
      const def = UNLOCKS.find((unlock) => unlock.id === `map:${config.id}`);
      expect(requiredLevelForMap(config.id)).toBe(def?.level ?? 1);
      expect(isMapUnlocked(atLevel(99), config.id)).toBe(true);
    }
  });
});

describe('lockInfo', () => {
  it('reports the required level for locked content', () => {
    expect(lockInfo(atLevel(1), requiredLevelForMode('blitz'))).toEqual({ locked: true, level: 2 });
    expect(lockInfo(atLevel(7), requiredLevelForMap('mondbruch'))).toEqual({
      locked: false,
      level: 4,
    });
  });
});
