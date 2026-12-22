/**
 * Savegame sanitizers: `deepMerge` takes dynamic maps (empty defaults) wholesale, so their
 * entries are validated here – lists of strings, maps of numbers, daily records, highscore
 * entries and the equipped cosmetics.
 */
import type { MapId } from '../config/maps';
import type { ModeId } from '../config/modes';
import type { Rank } from '../config/balancing';
import { DEFAULT_EQUIPPED } from '../game/logic/progression';
import { HIGHSCORE_CAP } from '../game/logic/highscores';
import type { DailyBestEntry, HighscoreEntry, HighscoreTable, SaveData } from './save';

export const stringsOnly = (value: unknown): string[] =>
  Array.isArray(value) ? value.filter((item): item is string => typeof item === 'string') : [];

export const numberMap = (value: unknown): Record<string, number> => {
  const out: Record<string, number> = {};
  if (!isPlainObject(value)) return out;
  for (const [key, item] of Object.entries(value)) {
    if (typeof item === 'number' && Number.isFinite(item)) out[key] = item;
  }
  return out;
};

const isPlainObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

/** Keep only valid daily records ({ score: number, rank: string }) – keys are ISO dates. */
export function sanitizeDailyBest(value: unknown): Record<string, DailyBestEntry> {
  const out: Record<string, DailyBestEntry> = {};
  if (!isPlainObject(value)) return out;
  for (const [key, item] of Object.entries(value)) {
    if (!isPlainObject(item)) continue;
    if (
      typeof item.score === 'number' &&
      Number.isFinite(item.score) &&
      typeof item.rank === 'string'
    ) {
      out[key] = { score: item.score, rank: item.rank as Rank };
    }
  }
  return out;
}

/** Keep only valid highscore entries ({ score: number, rank: string, date: string }). */
export function sanitizeHighscores(value: unknown): HighscoreTable {
  const out: HighscoreTable = {};
  if (!isPlainObject(value)) return out;
  for (const [mode, maps] of Object.entries(value)) {
    if (!isPlainObject(maps)) continue;
    const table: Partial<Record<MapId, HighscoreEntry[]>> = {};
    for (const [map, raw] of Object.entries(maps)) {
      const items: unknown[] = Array.isArray(raw) ? raw : [raw];
      const list: HighscoreEntry[] = [];
      for (const item of items) {
        if (!isPlainObject(item)) continue;
        if (
          typeof item.score === 'number' &&
          Number.isFinite(item.score) &&
          typeof item.rank === 'string' &&
          typeof item.date === 'string'
        ) {
          list.push({
            score: item.score,
            rank: item.rank as Rank,
            date: item.date,
            ...(typeof item.hits === 'number' ? { hits: item.hits } : {}),
            ...(typeof item.accuracy === 'number' ? { accuracy: item.accuracy } : {}),
          });
        }
      }
      list.sort((a, b) => b.score - a.score);
      if (list.length > 0) table[map as MapId] = list.slice(0, HIGHSCORE_CAP);
    }
    out[mode as ModeId] = table;
  }
  return out;
}

/** Validate every dynamic part of a merged save; unknown/invalid entries fall back to defaults. */
export function sanitizeSave(save: SaveData): SaveData {
  const stats = save.stats;
  const equipped = save.progression.equipped;
  const cosmetic = (value: unknown, fallback: string): string =>
    typeof value === 'string' && value.length > 0 ? value : fallback;
  return {
    ...save,
    highscores: sanitizeHighscores(save.highscores),
    dailyBest: sanitizeDailyBest(save.dailyBest),
    stats: {
      ...stats,
      hitsByTarget: numberMap(stats.hitsByTarget),
      eventsSeen: stringsOnly(stats.eventsSeen),
      roundsByMap: numberMap(stats.roundsByMap),
      roundsByMode: numberMap(stats.roundsByMode),
      rankCounts: numberMap(stats.rankCounts),
    },
    progression: {
      ...save.progression,
      tutorialDone: save.progression.tutorialDone === true,
      unlockedIds: stringsOnly(save.progression.unlockedIds),
      badges: stringsOnly(save.progression.badges),
      equipped: {
        crosshair: cosmetic(equipped.crosshair, DEFAULT_EQUIPPED.crosshair),
        hudTheme: cosmetic(equipped.hudTheme, DEFAULT_EQUIPPED.hudTheme),
        weaponSkin: cosmetic(equipped.weaponSkin, DEFAULT_EQUIPPED.weaponSkin),
      },
    },
  };
}
