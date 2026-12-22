import { describe, expect, it } from 'vitest';
import {
  CURRENT_SAVE_KEY,
  SCHEMA_VERSION,
  createDefaultProgression,
  createDefaultSave,
  createDefaultStats,
  loadSave,
  migrate,
  saveKey,
  writeSave,
  type SaveData,
  type StorageLike,
} from '../src/core/save';
import { DEFAULT_EQUIPPED, coinsForRound } from '../src/game/logic/progression';
import { createRoundStats } from '../src/game/logic/roundResult';
import { applyRoundToSave, buildRoundResults } from '../src/game/logic/roundResult';
import { foldRound } from '../src/game/logic/cumulativeStats';
import { diffProgress } from '../src/game/progressToast';

class MemoryStorage implements StorageLike {
  readonly store = new Map<string, string>();
  getItem(key: string): string | null {
    return this.store.get(key) ?? null;
  }
  setItem(key: string, value: string): void {
    this.store.set(key, value);
  }
  removeItem(key: string): void {
    this.store.delete(key);
  }
}

const v2Save = (overrides: Record<string, unknown> = {}): Record<string, unknown> => ({
  schemaVersion: 2,
  settings: {},
  highscores: { classic: {} },
  dailyBest: {},
  stats: { shotsFired: 10, hits: 8, misses: 2, perfectHits: 3, roundsPlayed: 1, totalScore: 900 },
  progression: { xp: 500, level: 3, currency: 42, unlocks: ['crosshair:ring'] },
  achievements: { firstBlood: { unlockedAt: '2026-01-01' } },
  challenges: { hits200: { progress: 80, completedAt: null } },
  ...overrides,
});

describe('savegame schema v4: migration', () => {
  it('is at schema version 4 and writes under the versioned key', () => {
    expect(SCHEMA_VERSION).toBe(4);
    const storage = new MemoryStorage();
    expect(writeSave(createDefaultSave(), storage)).toBe(true);
    expect(storage.getItem(CURRENT_SAVE_KEY)).not.toBeNull();
    expect(storage.getItem(saveKey(SCHEMA_VERSION))).not.toBeNull();
  });

  it('migrates a v2 save without progression/stats to the v3 defaults', () => {
    const result = migrate({ schemaVersion: 2, settings: {} });
    expect(result.schemaVersion).toBe(SCHEMA_VERSION);
    expect(result.progression).toEqual(createDefaultProgression());
    expect(result.progression.equipped).toEqual(DEFAULT_EQUIPPED);
    expect(result.progression.coins).toBe(0);
    expect(result.progression.unlockedIds).toEqual([]);
    expect(result.stats).toEqual(createDefaultStats());
    expect(result.highscores.classic).toEqual({});
    expect(result.dailyBest).toEqual({});
  });

  it('keeps v2 values while renaming currency → coins and unlocks → unlockedIds', () => {
    const result = migrate(v2Save());
    expect(result.progression).toEqual({
      xp: 500,
      level: 3,
      coins: 42,
      unlockedIds: ['crosshair:ring'],
      equipped: DEFAULT_EQUIPPED,
      badges: [],
      tutorialDone: false,
    });
    expect(result.stats.shotsFired).toBe(10);
    expect(result.stats.hits).toBe(8);
    expect(result.stats.roundsPlayed).toBe(1);
    expect(result.stats.bestScore).toBe(0);
    expect(result.achievements.firstBlood?.unlockedAt).toBe('2026-01-01');
    expect(result.challenges.hits200).toEqual({ progress: 80, completedAt: null });
  });

  it('migrates a bare v1 save in two steps', () => {
    const result = migrate({
      schemaVersion: 1,
      highscores: { classic: { score: 5, rank: 'D', date: '2025-01-01' } },
    });
    expect(result.schemaVersion).toBe(4);
    expect(result.highscores.classic?.nebelmoor?.[0]?.score).toBe(5);
    expect(result.progression.level).toBe(1);
  });

  it('drops invalid dynamic values (non-strings in lists, non-numbers in maps, bad cosmetics)', () => {
    const result = migrate(
      v2Save({
        stats: {
          hitsByTarget: { goldschnabel: 3, bad: 'x', worse: Number.NaN },
          eventsSeen: ['thunderstorm', 7, null],
          roundsByMode: { daily: 2, zen: 'often' },
        },
      }),
    );
    expect(result.stats.hitsByTarget).toEqual({ goldschnabel: 3 });
    expect(result.stats.eventsSeen).toEqual(['thunderstorm']);
    expect(result.stats.roundsByMode).toEqual({ daily: 2 });

    const badEquipped = migrate({
      ...v2Save(),
      schemaVersion: 3,
      progression: {
        ...createDefaultProgression(),
        equipped: { crosshair: '', hudTheme: 3, weaponSkin: 'weapon:gold' },
      },
    });
    expect(badEquipped.progression.equipped).toEqual({
      ...DEFAULT_EQUIPPED,
      weaponSkin: 'weapon:gold',
    });
  });

  it('sanitizes highscores and daily best entries', () => {
    const result = migrate({
      schemaVersion: 3,
      highscores: {
        classic: {
          nebelmoor: { score: 10, rank: 'D', date: '2026-12-22' },
          sturmklippen: { score: 'x' },
        },
      },
      dailyBest: {
        '2026-12-22': { score: 10, rank: 'D' },
        bad: { score: 1 },
        '2026-12-21': 'nope',
      },
    });
    expect(result.highscores.classic?.nebelmoor?.[0]?.score).toBe(10);
    expect(result.highscores.classic?.sturmklippen).toBeUndefined();
    expect(Object.keys(result.dailyBest)).toEqual(['2026-12-22']);
  });
});

describe('savegame schema v4: round trip', () => {
  it('writes and loads the full save unchanged', () => {
    const storage = new MemoryStorage();
    const save = createDefaultSave();
    save.progression.xp = 1234;
    save.progression.level = 4;
    save.progression.coins = 77;
    save.progression.unlockedIds.push('map:sturmklippen', 'badge:firstBlood');
    save.progression.badges.push('badge:firstBlood');
    save.stats.hitsByTarget.goldschnabel = 3;
    save.stats.eventsSeen.push('thunderstorm');
    save.achievements.firstBlood = { unlockedAt: '2026-12-22T10:00:00.000Z' };
    save.challenges.hits200 = { progress: 150, completedAt: null };
    save.highscores.classic = { nebelmoor: [{ score: 1200, rank: 'B', date: '2026-12-22' }] };
    expect(writeSave(save, storage)).toBe(true);
    expect(loadSave(storage)).toEqual(save);
  });

  it('prefers the current key and migrates an older versioned key', () => {
    const storage = new MemoryStorage();
    storage.setItem(saveKey(2), JSON.stringify(v2Save()));
    const loaded = loadSave(storage);
    expect(loaded.schemaVersion).toBe(4);
    expect(loaded.progression.coins).toBe(42);
    writeSave(loaded, storage);
    expect(storage.getItem(CURRENT_SAVE_KEY)).not.toBeNull();
  });
});

describe('savegame schema v3: folding a round', () => {
  const stats = () => ({
    ...createRoundStats(),
    shots: 12,
    hits: 10,
    misses: 2,
    perfectHits: 4,
    bestCombo: 6,
    bestHitStreak: 7,
    bestChainSteps: 3,
    chainsCompleted: 1,
    hiddenFound: 1,
    bossesDefeated: 1,
    bossNoMiss: true,
    goldenInStorm: true,
    eventsSeen: ['thunderstorm' as const],
    hitsByTarget: { goldschnabel: 2, schwarmvogel: 8 },
    score: 2500,
    durationMs: 60_000,
  });

  it('foldRound accumulates lifetime counters, bests and per-map/mode/target maps', () => {
    const cumulative = foldRound(createDefaultStats(), stats(), {
      mode: 'daily',
      map: 'sturmklippen',
      rank: 'A',
      completed: true,
    });
    expect(cumulative.hits).toBe(10);
    expect(cumulative.roundsPlayed).toBe(1);
    expect(cumulative.bestScore).toBe(2500);
    expect(cumulative.bestHitStreak).toBe(7);
    expect(cumulative.bossesDefeated).toBe(1);
    expect(cumulative.chainsCompleted).toBe(1);
    expect(cumulative.bestChainSteps).toBe(3);
    expect(cumulative.hiddenFound).toBe(1);
    expect(cumulative.goldenStorms).toBe(1);
    expect(cumulative.playTimeMs).toBe(60_000);
    expect(cumulative.hitsByTarget).toEqual({ goldschnabel: 2, schwarmvogel: 8 });
    expect(cumulative.eventsSeen).toEqual(['thunderstorm']);
    expect(cumulative.roundsByMap).toEqual({ sturmklippen: 1 });
    expect(cumulative.roundsByMode).toEqual({ daily: 1 });
    expect(cumulative.rankCounts).toEqual({ A: 1 });
    const twice = foldRound(cumulative, stats(), {
      mode: 'daily',
      map: 'sturmklippen',
      rank: 'S',
      completed: false,
    });
    expect(twice.hits).toBe(20);
    expect(twice.roundsCompleted).toBe(1);
    expect(twice.roundsByMode.daily).toBe(2);
    expect(twice.rankCounts).toEqual({ A: 1, S: 1 });
  });

  it('applyRoundToSave updates stats, progression, achievements, challenges and highscore', () => {
    const save: SaveData = createDefaultSave();
    const results = buildRoundResults(stats(), {
      mode: 'classic',
      map: 'nebelmoor',
      previousBest: null,
      completed: true,
    });
    expect(results.isHighscore).toBe(true);
    const before = structuredClone(save);
    const next = applyRoundToSave(save, results);
    expect(save).toEqual(before);
    expect(next.stats.hits).toBe(10);
    expect(next.stats.roundsByMap.nebelmoor).toBe(1);
    expect(next.progression.xp).toBeGreaterThan(0);
    expect(next.progression.coins).toBe(coinsForRound(results, results.rank));
    expect(next.achievements.firstBlood?.unlockedAt).toBe(results.date);
    expect(Object.keys(next.achievements)).toEqual(
      expect.arrayContaining([
        'firstBlood',
        'firstRound',
        'firstSecret',
        'bossSlayer',
        'bossFlawless',
        'goldenStorm',
        'stormChaser',
        'swarm6',
        'chainComplete',
      ]),
    );
    expect(next.challenges.swarm25?.progress).toBe(8);
    expect(next.challenges.hidden10?.progress).toBe(1);
    expect(next.highscores.classic?.nebelmoor?.[0]?.score).toBe(2500);

    // second, worse round: bests stay, counters grow, achievements not re-stamped
    const worse = buildRoundResults(
      { ...createRoundStats(), shots: 5, hits: 1, misses: 4, score: 10 },
      {
        mode: 'classic',
        map: 'nebelmoor',
        previousBest: next.highscores.classic?.nebelmoor?.[0] ?? null,
        completed: true,
      },
    );
    const after = applyRoundToSave(next, worse);
    expect(after.highscores.classic?.nebelmoor?.[0]?.score).toBe(2500);
    expect(after.stats.bestScore).toBe(2500);
    expect(after.stats.hits).toBe(11);
    expect(after.achievements.firstBlood).toEqual(next.achievements.firstBlood);
    expect(after.progression.level).toBeGreaterThanOrEqual(next.progression.level);
  });

  it('diffProgress reports new unlocks/achievements/challenges and level-ups for the toasts', () => {
    const save = createDefaultSave();
    const results = buildRoundResults(stats(), {
      mode: 'classic',
      map: 'nebelmoor',
      previousBest: null,
      completed: true,
    });
    const next = applyRoundToSave(save, results);
    const summary = diffProgress(save, next);
    expect(summary.achievements).toContain('firstBlood');
    expect(summary.achievements.length).toBeGreaterThan(3);
    expect(summary.challenges).toEqual([]);
    expect(summary.levelUpTo).toBe(next.progression.level > 1 ? next.progression.level : null);
    expect(summary.unlocks).toEqual(next.progression.unlockedIds);
    expect(diffProgress(next, next)).toEqual({
      levelUpTo: null,
      unlocks: [],
      achievements: [],
      challenges: [],
    });
  });
});
