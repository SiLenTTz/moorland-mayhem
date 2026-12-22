/**
 * Versioned savegame: schema, migrations, deep-merge against defaults and localStorage I/O.
 * Storage key per PLAN: `moorland-mayhem.save.v{n}` (n = schemaVersion); the bare legacy key
 * `moorland-mayhem.save` and older version keys are still read and migrated.
 */
import type { MapId } from '../config/maps';
import { DEFAULT_MAP_ID } from '../config/maps';
import type { ModeId } from '../config/modes';
import { MODE_IDS } from '../config/modes';
import type { Rank } from '../config/balancing';
import { DEFAULT_SETTINGS, QUALITY_LEVELS, type SaveStore, type Settings } from './settings';
import { DEFAULT_EQUIPPED } from '../game/logic/progression';
import { sanitizeSave, stringsOnly } from './saveSanitize';
import { appEvents } from './events';

export const SCHEMA_VERSION = 4;
export const SAVE_KEY = 'moorland-mayhem.save';
export const saveKey = (version: number): string => `${SAVE_KEY}.v${version}`;
export const CURRENT_SAVE_KEY = saveKey(SCHEMA_VERSION);

export interface HighscoreEntry {
  score: number;
  rank: Rank;
  /** ISO date 'YYYY-MM-DD' */
  date: string;
  /** Hits of that round (optional for migrated legacy entries). */
  hits?: number;
  /** 0..1 (optional for migrated legacy entries). */
  accuracy?: number;
}
/** highscores[mode][map] – Top-10 list per combination, sorted by score (entries[0] = best). */
export type HighscoreTable = Partial<Record<ModeId, Partial<Record<MapId, HighscoreEntry[]>>>>;

export interface DailyBestEntry {
  score: number;
  rank: Rank;
}

/** Lifetime statistics (folded from every finished round, see game/logic/cumulativeStats). */
export interface Stats {
  shotsFired: number;
  hits: number;
  misses: number;
  perfectHits: number;
  roundsPlayed: number;
  roundsCompleted: number;
  totalScore: number;
  bestScore: number;
  bestCombo: number;
  bestStreak: number;
  bestPerfectStreak: number;
  bestHitStreak: number;
  multikills: number;
  bossesDefeated: number;
  chainsCompleted: number;
  bestChainSteps: number;
  hiddenFound: number;
  goldenStorms: number;
  targetsHit: number;
  playTimeMs: number;
  /** hitsByTarget[targetTypeId] */
  hitsByTarget: Record<string, number>;
  /** Event ids ever played through. */
  eventsSeen: string[];
  /** roundsByMap[mapId] */
  roundsByMap: Record<string, number>;
  /** roundsByMode[modeId] */
  roundsByMode: Record<string, number>;
  /** rankCounts[rank] */
  rankCounts: Record<string, number>;
}

export interface EquippedCosmetics {
  /** Unlock id 'crosshair:<name>' */
  crosshair: string;
  /** Unlock id 'hud:<name>' */
  hudTheme: string;
  /** Unlock id 'weapon:<name>' */
  weaponSkin: string;
}

export interface Progression {
  xp: number;
  level: number;
  /** "Moor Coins" – earned per round, spent on cosmetics. */
  coins: number;
  /** Unlock ids (maps, modes, crosshairs, HUD themes, weapon skins, badges). */
  unlockedIds: string[];
  equipped: EquippedCosmetics;
  /** Subset of unlockedIds with kind 'badge'. */
  badges: string[];
  /** First-round tutorial finished (or skipped) – never shown again. */
  tutorialDone: boolean;
}

export interface AchievementState {
  /** ISO date of unlock */
  unlockedAt: string;
}

export interface ChallengeState {
  progress: number;
  completedAt: string | null;
}

export interface SaveData {
  schemaVersion: number;
  settings: Settings;
  highscores: HighscoreTable;
  /** dailyBest['YYYY-MM-DD'] */
  dailyBest: Record<string, DailyBestEntry>;
  stats: Stats;
  progression: Progression;
  /** achievements[id] */
  achievements: Record<string, AchievementState>;
  /** challenges[id] */
  challenges: Record<string, ChallengeState>;
}

export function createDefaultStats(): Stats {
  return {
    shotsFired: 0,
    hits: 0,
    misses: 0,
    perfectHits: 0,
    roundsPlayed: 0,
    roundsCompleted: 0,
    totalScore: 0,
    bestScore: 0,
    bestCombo: 0,
    bestStreak: 0,
    bestPerfectStreak: 0,
    bestHitStreak: 0,
    multikills: 0,
    bossesDefeated: 0,
    chainsCompleted: 0,
    bestChainSteps: 0,
    hiddenFound: 0,
    goldenStorms: 0,
    targetsHit: 0,
    playTimeMs: 0,
    hitsByTarget: {},
    eventsSeen: [],
    roundsByMap: {},
    roundsByMode: {},
    rankCounts: {},
  };
}

export function createDefaultProgression(): Progression {
  return {
    xp: 0,
    level: 1,
    coins: 0,
    unlockedIds: [],
    equipped: { ...DEFAULT_EQUIPPED },
    badges: [],
    tutorialDone: false,
  };
}

export function createDefaultHighscores(): HighscoreTable {
  const table: HighscoreTable = {};
  for (const mode of MODE_IDS) table[mode] = {};
  return table;
}

export function createDefaultSave(): SaveData {
  return {
    schemaVersion: SCHEMA_VERSION,
    settings: structuredCloneSettings(),
    highscores: createDefaultHighscores(),
    dailyBest: {},
    stats: createDefaultStats(),
    progression: createDefaultProgression(),
    achievements: {},
    challenges: {},
  };
}

/** Mutable copy of the default settings (volumes/keybindings are nested objects). */
function structuredCloneSettings(): Settings {
  const d = DEFAULT_SETTINGS;
  return {
    ...d,
    volumes: { ...d.volumes },
    keybindings: { ...d.keybindings },
  };
}

/* ---------------------------------- migrations ---------------------------------- */

export type RawSave = Record<string, unknown>;

export interface Migration {
  from: number;
  to: number;
  migrate: (data: RawSave) => RawSave;
}

/**
 * v1 → v2: highscores gained a per-map dimension (v1 had one entry per mode → map Nebelmoor),
 * dailyBest, progression, achievements and challenges were added.
 */
const migrateV1ToV2 = (data: RawSave): RawSave => {
  const { highscores: legacy, ...rest } = data;
  const legacyScores = isPlainObject(legacy) ? legacy : {};
  const highscores: Record<string, Record<string, unknown>> = {};
  for (const mode of MODE_IDS) {
    const entry = legacyScores[mode];
    if (isPlainObject(entry)) highscores[mode] = { [DEFAULT_MAP_ID]: entry };
    else highscores[mode] = {};
  }
  return {
    ...rest,
    schemaVersion: 2,
    highscores,
    dailyBest: {},
    progression: createDefaultProgression(),
    achievements: {},
    challenges: {},
  };
};

/**
 * v2 → v3: progression was renamed/extended (`currency` → `coins`, `unlocks` → `unlockedIds`,
 * plus `equipped` cosmetics and `badges`); stats gained bests, bosses, chains, secrets and
 * per-target/per-map/per-mode counters. Existing values are kept, missing ones default.
 */
const migrateV2ToV3 = (data: RawSave): RawSave => {
  const { progression, ...rest } = data;
  const legacy = isPlainObject(progression) ? progression : {};
  return {
    ...rest,
    schemaVersion: 3,
    progression: {
      xp: legacy.xp,
      level: legacy.level,
      coins: legacy.currency,
      unlockedIds: stringsOnly(legacy.unlocks),
      equipped: {},
      badges: [],
    },
  };
};

/** v3 → v4: the single best entry per mode + map becomes a Top-10 list (entries[0] = old best). */
const migrateV3ToV4 = (data: RawSave): RawSave => {
  const { highscores, ...rest } = data;
  const table = isPlainObject(highscores) ? highscores : {};
  const next: Record<string, Record<string, unknown>> = {};
  for (const mode of MODE_IDS) {
    const maps = isPlainObject(table[mode]) ? table[mode] : {};
    const lists: Record<string, unknown> = {};
    for (const mapId of Object.keys(maps)) {
      lists[mapId] = toEntryList(maps[mapId]);
    }
    next[mode] = lists;
  }
  return { ...rest, schemaVersion: 4, highscores: next };
};
const toEntryList = (value: unknown): Record<string, unknown>[] => {
  const items: unknown[] = Array.isArray(value) ? value : [value];
  return items.filter(
    (item): item is Record<string, unknown> =>
      isPlainObject(item) && typeof item.score === 'number' && Number.isFinite(item.score),
  );
};
export const MIGRATIONS: readonly Migration[] = [
  { from: 1, to: 2, migrate: migrateV1ToV2 },
  { from: 2, to: 3, migrate: migrateV2ToV3 },
  { from: 3, to: 4, migrate: migrateV3ToV4 },
];

/* ----------------------------------- merge ----------------------------------- */

const isPlainObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

/**
 * Merge loaded data over defaults: fills missing fields, keeps only known keys,
 * drops values whose type differs from the default. Empty default objects are treated as
 * dynamic maps (dailyBest, achievements, …) and taken from `patch` wholesale.
 */
export function deepMerge<T>(base: T, patch: unknown): T {
  if (isPlainObject(base)) {
    if (!isPlainObject(patch)) return base;
    const keys = Object.keys(base) as (keyof T)[];
    if (keys.length === 0) return patch as T;
    const out: Record<string, unknown> = { ...(base as Record<string, unknown>) };
    for (const key of keys) {
      const patchValue = patch[key as string];
      if (patchValue === undefined) continue;
      out[key as string] = deepMerge(base[key], patchValue);
    }
    return out as T;
  }
  if (Array.isArray(base)) return (Array.isArray(patch) ? patch : base) as T;
  if (patch === undefined || typeof patch !== typeof base) return base;
  // NaN/Infinity share typeof 'number' with the default but are never valid save values.
  if (typeof base === 'number' && !Number.isFinite(patch as number)) return base;
  return patch as T;
}

/** Turn unknown raw data (already parsed JSON) into a valid current-version SaveData. */
export function migrate(raw: unknown): SaveData {
  const defaults = createDefaultSave();
  if (!isPlainObject(raw)) return defaults;
  const version = raw.schemaVersion;
  if (typeof version !== 'number' || !Number.isInteger(version)) return defaults;
  if (version < 1 || version > SCHEMA_VERSION) return defaults;

  let data: RawSave = raw;
  let v = version;
  while (v < SCHEMA_VERSION) {
    const step = MIGRATIONS.find((m) => m.from === v);
    if (!step) return defaults;
    data = step.migrate(data);
    data.schemaVersion = step.to;
    v = step.to;
  }
  const merged = deepMerge(defaults, data);
  // deepMerge only compares typeof; string unions need an explicit membership check.
  if (!QUALITY_LEVELS.includes(merged.settings.quality)) {
    merged.settings.quality = defaults.settings.quality;
  }
  return sanitizeSave(merged);
}

/* ----------------------------------- storage ----------------------------------- */

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

function resolveStorage(): StorageLike | null {
  try {
    if (typeof localStorage === 'undefined') return null;
    return localStorage;
  } catch {
    return null; // access denied (privacy mode)
  }
}

/** Load and migrate the savegame; falls back to defaults on missing/corrupt data. */
export function loadSave(storage: StorageLike | null = resolveStorage()): SaveData {
  try {
    for (let v = SCHEMA_VERSION; v >= 1; v--) {
      const raw = storage?.getItem(saveKey(v));
      if (raw !== null && raw !== undefined) return migrate(JSON.parse(raw));
    }
    const legacy = storage?.getItem(SAVE_KEY);
    if (legacy !== null && legacy !== undefined) return migrate(JSON.parse(legacy));
  } catch {
    return createDefaultSave(); // corrupt JSON or quota issues → fresh save
  }
  return createDefaultSave();
}

/** Persist the savegame under the current version key. Returns false on failure. */
export function writeSave(save: SaveData, storage: StorageLike | null = resolveStorage()): boolean {
  try {
    storage?.setItem(CURRENT_SAVE_KEY, JSON.stringify({ ...save, schemaVersion: SCHEMA_VERSION }));
  } catch {
    return false;
  }
  appEvents.emit('save:written', { save });
  return true;
}

export function clearSave(storage: StorageLike | null = resolveStorage()): void {
  try {
    for (let v = 1; v <= SCHEMA_VERSION; v++) storage?.removeItem(saveKey(v));
    storage?.removeItem(SAVE_KEY);
  } catch {
    // ignore storage errors
  }
}

/** SaveStore implementation for settings.ts (kept here so settings.ts has no runtime dep on storage). */
export const saveStore: SaveStore = {
  load: () => loadSave(),
  write: (save) => {
    writeSave(save);
  },
};
