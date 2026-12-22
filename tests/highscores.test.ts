import { describe, expect, it } from 'vitest';
import { createDefaultSave, migrate, type HighscoreEntry } from '../src/core/save';
import {
  HIGHSCORE_CAP,
  bestEntry,
  bestScoreForMode,
  bestScoreOf,
  insertHighscore,
  insertHighscoreEntry,
  type RoundScoreEntry,
} from '../src/game/logic/highscores';
import { buildRoundResults, createRoundStats } from '../src/game/logic/roundResult';

const entry = (score: number, hits = 10): HighscoreEntry => ({
  score,
  rank: 'A',
  date: '2026-12-01',
  hits,
  accuracy: 0.5,
});

const roundEntry = (score: number): RoundScoreEntry => ({
  ...entry(score),
  mode: 'classic',
  map: 'nebelmoor',
});

describe('insertHighscoreEntry', () => {
  it('places the first entry as rank 1', () => {
    const result = insertHighscoreEntry([], entry(100));
    expect(result.placement).toBe(1);
    expect(result.entries.map((e) => e.score)).toEqual([100]);
  });

  it('sorts descending and reports the placement', () => {
    let list: readonly HighscoreEntry[] = [];
    list = insertHighscoreEntry(list, entry(50)).entries;
    list = insertHighscoreEntry(list, entry(120)).entries;
    const third = insertHighscoreEntry(list, entry(80));
    list = third.entries;
    expect(list.map((e) => e.score)).toEqual([120, 80, 50]);
    expect(third.placement).toBe(2);
    expect(insertHighscoreEntry(list, entry(10)).placement).toBe(4);
    expect(insertHighscoreEntry(list, entry(500)).placement).toBe(1);
  });

  it('keeps existing entries ahead of equal scores', () => {
    const list = [entry(100, 1), entry(90)];
    const result = insertHighscoreEntry(list, entry(100, 2));
    expect(result.placement).toBe(2);
    expect(result.entries.map((e) => e.hits)).toEqual([1, 2, 10]);
  });

  it('caps the list at 10 and rejects lower scores', () => {
    let list: readonly HighscoreEntry[] = [];
    for (let i = 1; i <= HIGHSCORE_CAP; i += 1)
      list = insertHighscoreEntry(list, entry(i * 10)).entries;
    expect(list).toHaveLength(HIGHSCORE_CAP);
    const rejected = insertHighscoreEntry(list, entry(5));
    expect(rejected.placement).toBeNull();
    expect(rejected.entries).toHaveLength(HIGHSCORE_CAP);
    const better = insertHighscoreEntry(list, entry(999));
    expect(better.placement).toBe(1);
    expect(better.entries).toHaveLength(HIGHSCORE_CAP);
    expect(better.entries.map((e) => e.score)).toContain(999);
    expect(better.entries.map((e) => e.score)).not.toContain(10);
  });

  it('handles a missing list and a custom cap', () => {
    expect(insertHighscoreEntry(null, entry(1)).placement).toBe(1);
    expect(insertHighscoreEntry(undefined, entry(1)).entries).toHaveLength(1);
    const capped = insertHighscoreEntry([entry(3), entry(2)], entry(1), 2);
    expect(capped.placement).toBeNull();
    expect(capped.entries).toHaveLength(2);
  });
});

describe('best helpers', () => {
  it('returns null for empty lists', () => {
    expect(bestEntry([])).toBeNull();
    expect(bestEntry(undefined)).toBeNull();
    expect(bestScoreOf(null)).toBeNull();
  });

  it('returns the first entry as best', () => {
    expect(bestScoreOf([entry(77), entry(20)])).toBe(77);
    expect(bestEntry([entry(77)])?.score).toBe(77);
  });

  it('computes the best score of a mode over all maps', () => {
    const save = insertHighscore(createDefaultSave(), roundEntry(300)).save;
    const withSecondMap = insertHighscore(save, { ...roundEntry(450), map: 'mondbruch' }).save;
    expect(bestScoreForMode(withSecondMap, 'classic')).toBe(450);
    expect(bestScoreForMode(withSecondMap, 'zen')).toBeNull();
  });
});

describe('insertHighscore (save level)', () => {
  it('writes a Top-10 list without mutating the input save', () => {
    const save = createDefaultSave();
    const result = insertHighscore(save, roundEntry(200));
    expect(result.placement).toBe(1);
    expect(result.save.highscores.classic?.nebelmoor?.map((e) => e.score)).toEqual([200]);
    expect(save.highscores.classic?.nebelmoor).toBeUndefined();
  });

  it('reports the real placement inside an existing list', () => {
    let save = createDefaultSave();
    for (const score of [500, 300, 100]) save = insertHighscore(save, roundEntry(score)).save;
    const result = insertHighscore(save, roundEntry(400));
    expect(result.placement).toBe(2);
    expect(result.save.highscores.classic?.nebelmoor?.map((e) => e.score)).toEqual([
      500, 400, 300, 100,
    ]);
  });
});

describe('buildRoundResults placement', () => {
  it('is a record (placement 1) without previous entries', () => {
    const results = buildRoundResults(
      { ...createRoundStats(), score: 50 },
      { mode: 'classic', map: 'nebelmoor' },
    );
    expect(results.isHighscore).toBe(true);
    expect(results.placement).toBe(1);
  });

  it('uses the Top-10 list to compute the placement', () => {
    let list: readonly HighscoreEntry[] = [];
    for (let i = 1; i <= HIGHSCORE_CAP; i += 1)
      list = insertHighscoreEntry(list, entry(i * 10)).entries;
    const low = buildRoundResults(
      { ...createRoundStats(), score: 5 },
      { mode: 'classic', map: 'nebelmoor', previousBest: list[0] ?? null, previousEntries: list },
    );
    expect(low.isHighscore).toBe(false);
    expect(low.placement).toBeNull();
    const high = buildRoundResults(
      { ...createRoundStats(), score: 1000 },
      { mode: 'classic', map: 'nebelmoor', previousBest: list[0] ?? null, previousEntries: list },
    );
    expect(high.isHighscore).toBe(true);
    expect(high.placement).toBe(1);
  });
});

describe('highscore migration', () => {
  it('turns a v3 single best into a one-entry list', () => {
    const migrated = migrate({
      schemaVersion: 3,
      highscores: { classic: { nebelmoor: { score: 120, rank: 'A', date: '2026-01-01' } } },
    });
    expect(migrated.schemaVersion).toBe(4);
    expect(migrated.highscores.classic?.nebelmoor).toEqual([
      { score: 120, rank: 'A', date: '2026-01-01' },
    ]);
  });

  it('keeps valid list entries and drops broken ones', () => {
    const migrated = migrate({
      schemaVersion: 3,
      highscores: {
        zen: { mondbruch: [{ score: 5, rank: 'D', date: '2026-01-02' }, { nope: true }, 7] },
      },
    });
    expect(migrated.highscores.zen?.mondbruch).toEqual([
      { score: 5, rank: 'D', date: '2026-01-02' },
    ]);
  });

  it('fills empty lists for untouched combinations and keeps the best readable', () => {
    const migrated = migrate({ schemaVersion: 3, highscores: {} });
    expect(migrated.highscores.classic?.sturmklippen).toBeUndefined();
    expect(bestScoreForMode(migrated, 'classic')).toBeNull();
  });
});
