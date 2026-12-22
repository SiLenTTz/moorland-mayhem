import { describe, expect, it } from 'vitest';
import type { Progression } from '../src/core/save';
import { createDefaultProgression } from '../src/core/save';
import { createRoundStats } from '../src/game/logic/roundResult';
import {
  MAX_LEVEL,
  UNLOCKS,
  UNLOCK_BY_ID,
  accuracyOf,
  applyRoundResult,
  coinsForRound,
  isUnlocked,
  levelForXp,
  unlockedMaps,
  unlockedModes,
  unlocksForLevel,
  xpForLevel,
  xpForRound,
} from '../src/game/logic/progression';

const round = (overrides: Partial<ReturnType<typeof createRoundStats>> = {}) => ({
  ...createRoundStats(),
  ...overrides,
});

describe('progression: XP curve', () => {
  it('starts at level 1 with 0 XP and is strictly monotonic up to the cap', () => {
    expect(xpForLevel(1)).toBe(0);
    for (let level = 2; level <= MAX_LEVEL; level += 1) {
      expect(xpForLevel(level)).toBeGreaterThan(xpForLevel(level - 1));
    }
  });

  it('follows the documented formula (150 · (n-1)^1.35, rounded)', () => {
    expect(xpForLevel(2)).toBe(150);
    expect(xpForLevel(3)).toBe(Math.round(150 * Math.pow(2, 1.35)));
    expect(xpForLevel(10)).toBe(Math.round(150 * Math.pow(9, 1.35)));
  });

  it('caps at level 99', () => {
    expect(xpForLevel(100)).toBe(xpForLevel(99));
    expect(xpForLevel(1000)).toBe(xpForLevel(99));
    expect(levelForXp(Number.MAX_SAFE_INTEGER)).toBe(MAX_LEVEL);
  });

  it('levelForXp is the inverse of xpForLevel', () => {
    expect(levelForXp(0)).toBe(1);
    expect(levelForXp(-5)).toBe(1);
    for (let level = 1; level <= MAX_LEVEL; level += 1) {
      expect(levelForXp(xpForLevel(level))).toBe(level);
      if (level < MAX_LEVEL) expect(levelForXp(xpForLevel(level + 1) - 1)).toBe(level);
    }
  });
});

describe('progression: round rewards', () => {
  it('computes accuracy from shots (fallback to hits + misses)', () => {
    expect(accuracyOf(round({ shots: 0, hits: 0, misses: 0 }))).toBe(0);
    expect(accuracyOf(round({ shots: 10, hits: 7, misses: 3 }))).toBeCloseTo(0.7);
    expect(accuracyOf(round({ shots: 0, hits: 3, misses: 1 }))).toBeCloseTo(0.75);
  });

  it('awards at least 1 XP and coins = floor(score / 100) + rank bonus', () => {
    const stats = round({ shots: 1, hits: 1, score: 0 });
    expect(xpForRound(stats, 'D', 'classic', 'nebelmoor')).toBeGreaterThanOrEqual(1);
    expect(coinsForRound(round({ score: 1234 }), 'D')).toBe(12);
    expect(coinsForRound(round({ score: 1234 }), 'S')).toBe(52);
    expect(coinsForRound(round({ score: 99 }), 'C')).toBe(5);
  });

  it('zen mode earns less XP than classic for the same round', () => {
    const stats = round({ shots: 20, hits: 18, misses: 2, perfectHits: 5, score: 2000 });
    expect(xpForRound(stats, 'B', 'zen', 'nebelmoor')).toBeLessThan(
      xpForRound(stats, 'B', 'classic', 'nebelmoor'),
    );
    expect(xpForRound(stats, 'B', 'classic', 'mondbruch')).toBeGreaterThan(
      xpForRound(stats, 'B', 'classic', 'nebelmoor'),
    );
  });

  it('applyRoundResult is deterministic, pure and adds XP/coins', () => {
    const progress: Progression = { ...createDefaultProgression(), xp: 100, coins: 7, level: 1 };
    const stats = round({ shots: 10, hits: 9, misses: 1, perfectHits: 3, score: 1500 });
    const before = structuredClone(progress);
    const a = applyRoundResult(progress, stats, 'classic', 'nebelmoor', 'A');
    const b = applyRoundResult(progress, stats, 'classic', 'nebelmoor', 'A');
    expect(a).toEqual(b);
    expect(progress).toEqual(before);
    expect(a.xpGained).toBe(xpForRound(stats, 'A', 'classic', 'nebelmoor'));
    expect(a.coinsGained).toBe(coinsForRound(stats, 'A'));
    expect(a.progression.xp).toBe(100 + a.xpGained);
    expect(a.progression.coins).toBe(7 + a.coinsGained);
    expect(a.levelFrom).toBe(1);
    expect(a.progression.level).toBe(a.levelUpTo);
  });

  it('grants the level-2 unlocks once the XP curve crosses level 2', () => {
    const progress = { ...createDefaultProgression(), xp: xpForLevel(2) - 1, level: 1 };
    const stats = round({ shots: 5, hits: 5, perfectHits: 2, score: 600 });
    const result = applyRoundResult(progress, stats, 'classic', 'nebelmoor', 'S');
    expect(result.levelUpTo).toBeGreaterThanOrEqual(2);
    const ids = result.newUnlocks.map((unlock) => unlock.id);
    expect(ids).toEqual(
      expect.arrayContaining([
        'map:sturmklippen',
        'mode:blitz',
        'crosshair:ring',
        'badge:firstBlood',
      ]),
    );
    expect(result.progression.unlockedIds).toEqual(expect.arrayContaining(ids));
    expect(result.progression.badges).toContain('badge:firstBlood');
    expect(isUnlocked(result.progression, 'map:sturmklippen')).toBe(true);
    expect(isUnlocked(result.progression, 'map:mondbruch')).toBe(false);

    // A second round at the same level grants no level-2 unlock twice and no duplicate ids.
    const again = applyRoundResult(result.progression, stats, 'classic', 'nebelmoor', 'S');
    expect(again.newUnlocks.map((unlock) => unlock.id)).not.toContain('map:sturmklippen');
    expect(again.newUnlocks.every((unlock) => unlock.level > 2)).toBe(true);
    const allIds = again.progression.unlockedIds;
    expect(new Set(allIds).size).toBe(allIds.length);
    expect(allIds.slice(0, result.progression.unlockedIds.length)).toEqual(
      result.progression.unlockedIds,
    );
    expect(new Set(again.progression.badges).size).toBe(again.progression.badges.length);
  });

  it('never lowers the stored level even if the save is inconsistent', () => {
    const progress = { ...createDefaultProgression(), xp: 0, level: 7 };
    const result = applyRoundResult(progress, round({ score: 10 }), 'classic', 'nebelmoor', 'D');
    expect(result.levelUpTo).toBe(7);
  });
});

describe('progression: unlock table', () => {
  it('has unique ids and the required minimum counts per kind', () => {
    const ids = UNLOCKS.map((unlock) => unlock.id);
    expect(new Set(ids).size).toBe(ids.length);
    const count = (kind: string): number => UNLOCKS.filter((unlock) => unlock.kind === kind).length;
    expect(count('crosshair')).toBeGreaterThanOrEqual(5);
    expect(count('hudTheme')).toBeGreaterThanOrEqual(3);
    expect(count('weaponSkin')).toBeGreaterThanOrEqual(4);
    expect(count('badge')).toBeGreaterThanOrEqual(6);
    expect(count('map')).toBe(3);
    expect(count('mode')).toBe(6);
  });

  it('gates maps at 1/2/4 and modes at 1/2/3/5 as specified', () => {
    expect(UNLOCK_BY_ID.get('map:nebelmoor')?.level).toBe(1);
    expect(UNLOCK_BY_ID.get('map:sturmklippen')?.level).toBe(2);
    expect(UNLOCK_BY_ID.get('map:mondbruch')?.level).toBe(4);
    expect(UNLOCK_BY_ID.get('mode:classic')?.level).toBe(1);
    expect(UNLOCK_BY_ID.get('mode:zen')?.level).toBe(1);
    expect(UNLOCK_BY_ID.get('mode:daily')?.level).toBe(1);
    expect(UNLOCK_BY_ID.get('mode:blitz')?.level).toBe(2);
    expect(UNLOCK_BY_ID.get('mode:precision')?.level).toBe(3);
    expect(UNLOCK_BY_ID.get('mode:endless')?.level).toBe(5);
  });

  it('unlocksForLevel grows with the level and only contains reachable entries', () => {
    const l1 = unlocksForLevel(1).length;
    const l5 = unlocksForLevel(5).length;
    const l99 = unlocksForLevel(99).length;
    expect(l1).toBeLessThan(l5);
    expect(l5).toBeLessThanOrEqual(l99);
    expect(l99).toBe(UNLOCKS.length);
    expect(unlocksForLevel(5).every((unlock) => unlock.level <= 5)).toBe(true);
  });

  it('derives available maps/modes from the level', () => {
    const level1 = { ...createDefaultProgression(), level: 1 };
    expect(unlockedMaps(level1)).toEqual(['nebelmoor']);
    expect(unlockedModes(level1)).toEqual(['classic', 'daily', 'zen']);
    const level5 = { ...createDefaultProgression(), level: 5 };
    expect(unlockedMaps(level5)).toEqual(['nebelmoor', 'sturmklippen', 'mondbruch']);
    expect(unlockedModes(level5)).toEqual([
      'classic',
      'blitz',
      'precision',
      'endless',
      'daily',
      'zen',
    ]);
  });
});
