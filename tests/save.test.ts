import { describe, expect, it } from 'vitest';
import {
  CURRENT_SAVE_KEY,
  MIGRATIONS,
  SAVE_KEY,
  SCHEMA_VERSION,
  clearSave,
  createDefaultSave,
  deepMerge,
  loadSave,
  migrate,
  saveKey,
  writeSave,
  type StorageLike,
} from '../src/core/save';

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

describe('savegame', () => {
  it('exposes a v1→current migration chain', () => {
    expect(SCHEMA_VERSION).toBeGreaterThanOrEqual(2);
    expect(MIGRATIONS.map((m) => [m.from, m.to])).toContainEqual([1, 2]);
  });

  it('fills missing fields with defaults and keeps present ones', () => {
    const result = migrate({
      schemaVersion: SCHEMA_VERSION,
      stats: { hits: 5 },
      progression: { xp: 120 },
    });
    expect(result.stats.hits).toBe(5);
    expect(result.stats.shotsFired).toBe(createDefaultSave().stats.shotsFired);
    expect(result.progression.xp).toBe(120);
    expect(result.progression.level).toBe(createDefaultSave().progression.level);
    expect(result.settings.volumes.master).toBe(createDefaultSave().settings.volumes.master);
  });

  it('returns defaults for unknown, newer or invalid versions', () => {
    const defaults = createDefaultSave();
    expect(migrate({ schemaVersion: 99, stats: { hits: 5 } })).toEqual(defaults);
    expect(migrate({ schemaVersion: 0, stats: { hits: 5 } })).toEqual(defaults);
    expect(migrate({ schemaVersion: -1 })).toEqual(defaults);
    expect(migrate({ schemaVersion: 'two' })).toEqual(defaults);
    expect(migrate({ stats: { hits: 1 } })).toEqual(defaults);
    expect(migrate('garbage')).toEqual(defaults);
    expect(migrate(null)).toEqual(defaults);
    expect(migrate(undefined)).toEqual(defaults);
  });

  it('migrates v1 → current: per-mode highscores move under the default map', () => {
    const v1 = {
      schemaVersion: 1,
      highscores: {
        classic: { score: 1234, rank: 'B', date: '2025-01-01' },
        blitz: { score: 10, rank: 'D', date: '2025-01-02' },
      },
      stats: { hits: 3, shotsFired: 10 },
      settings: { fullscreen: true },
    };
    const result = migrate(v1);
    expect(result.schemaVersion).toBe(SCHEMA_VERSION);
    expect(result.highscores.classic?.nebelmoor?.[0]?.score).toBe(1234);
    expect(result.highscores.classic?.nebelmoor?.[0]?.rank).toBe('B');
    expect(result.highscores.blitz?.nebelmoor?.[0]?.score).toBe(10);
    expect(result.highscores.endless).toEqual({});
    expect(result.stats.hits).toBe(3);
    expect(result.stats.shotsFired).toBe(10);
    expect(result.settings.fullscreen).toBe(true);
    expect(result.dailyBest).toEqual({});
    expect(result.progression).toEqual(createDefaultSave().progression);
    expect(result.achievements).toEqual({});
    expect(result.challenges).toEqual({});
  });

  it('drops values whose type differs from the default', () => {
    const result = migrate({
      schemaVersion: SCHEMA_VERSION,
      stats: { hits: 'many', shotsFired: Number.NaN },
      progression: { unlockedIds: 'all' },
      settings: { quality: 'ultra', fullscreen: 'yes', volumes: { master: 2 } },
    });
    expect(result.stats.hits).toBe(0);
    expect(result.stats.shotsFired).toBe(0);
    expect(result.progression.unlockedIds).toEqual([]);
    expect(result.settings.quality).toBe('high');
    expect(result.settings.fullscreen).toBe(false);
    // raw merge keeps the number; sanitisation/clamping happens in settings.ts
    expect(result.settings.volumes.master).toBe(2);
  });

  it('keeps dynamic maps (dailyBest, achievements) wholesale', () => {
    const result = migrate({
      schemaVersion: SCHEMA_VERSION,
      dailyBest: { '2026-12-21': { score: 900, rank: 'A' } },
      achievements: { first_blood: { unlockedAt: '2026-12-21' } },
    });
    expect(result.dailyBest['2026-12-21']?.score).toBe(900);
    expect(result.achievements.first_blood?.unlockedAt).toBe('2026-12-21');
  });

  it('deepMerge replaces arrays, recurses objects and ignores undefined', () => {
    const base = { a: 1, list: [1, 2], nested: { x: 1, y: 2 } };
    expect(deepMerge(base, { a: 5, list: [9], nested: { y: 3 }, extra: true })).toEqual({
      a: 5,
      list: [9],
      nested: { x: 1, y: 3 },
    });
    expect(deepMerge(base, { a: undefined })).toEqual(base);
    expect(deepMerge(base, null)).toBe(base);
    expect(deepMerge(3, 'x')).toBe(3);
  });

  it('round-trips through a storage under the versioned key', () => {
    const storage = new MemoryStorage();
    const save = createDefaultSave();
    save.stats.hits = 9;
    save.highscores.classic = { nebelmoor: [{ score: 500, rank: 'C', date: '2026-12-21' }] };
    expect(writeSave(save, storage)).toBe(true);
    expect(storage.store.has(CURRENT_SAVE_KEY)).toBe(true);
    expect(storage.store.has(saveKey(SCHEMA_VERSION))).toBe(true);
    const loaded = loadSave(storage);
    expect(loaded.stats.hits).toBe(9);
    expect(loaded.highscores.classic?.nebelmoor?.[0]?.score).toBe(500);
    expect(loaded.schemaVersion).toBe(SCHEMA_VERSION);
  });

  it('loads legacy keys (bare key, older versions) and migrates them', () => {
    const storage = new MemoryStorage();
    storage.setItem(SAVE_KEY, JSON.stringify({ schemaVersion: 1, stats: { hits: 4 } }));
    expect(loadSave(storage).stats.hits).toBe(4);
    expect(loadSave(storage).schemaVersion).toBe(SCHEMA_VERSION);

    const older = new MemoryStorage();
    older.setItem(saveKey(1), JSON.stringify({ schemaVersion: 1, stats: { hits: 6 } }));
    expect(loadSave(older).stats.hits).toBe(6);
  });

  it('prefers the current version key over legacy keys', () => {
    const storage = new MemoryStorage();
    storage.setItem(saveKey(1), JSON.stringify({ schemaVersion: 1, stats: { hits: 1 } }));
    storage.setItem(CURRENT_SAVE_KEY, JSON.stringify({ schemaVersion: 2, stats: { hits: 2 } }));
    expect(loadSave(storage).stats.hits).toBe(2);
  });

  it('returns defaults on corrupt JSON or missing storage', () => {
    const storage = new MemoryStorage();
    storage.setItem(CURRENT_SAVE_KEY, '{not json');
    expect(loadSave(storage)).toEqual(createDefaultSave());
    expect(loadSave(null)).toEqual(createDefaultSave());
    expect(loadSave(new MemoryStorage())).toEqual(createDefaultSave());
    expect(writeSave(createDefaultSave(), null)).toBe(true);
  });

  it('clearSave removes all versioned keys and the bare key', () => {
    const storage = new MemoryStorage();
    storage.setItem(saveKey(1), '{}');
    storage.setItem(CURRENT_SAVE_KEY, '{}');
    storage.setItem(SAVE_KEY, '{}');
    clearSave(storage);
    expect(storage.store.size).toBe(0);
  });
});
