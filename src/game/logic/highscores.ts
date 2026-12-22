/** Top-10 highscore lists per mode + map (pure logic, no storage dependency). */
import type { MapId } from '../../config/maps';
import type { ModeId } from '../../config/modes';
import type { HighscoreEntry, SaveData } from '../../core/save';

/** Maximum number of entries kept per mode + map. */
export const HIGHSCORE_CAP = 10;

export interface Scored {
  readonly score: number;
}

/** Entry as stored in the table – carries mode + map so lists can be shown standalone. */
export type RoundScoreEntry = HighscoreEntry & {
  readonly mode: ModeId;
  readonly map: MapId;
};

export interface InsertResult<T> {
  /** New list sorted by score (descending), at most `cap` entries. */
  readonly entries: readonly T[];
  /** 1-based place inside the list (1 = new record) or null if the score did not make it. */
  readonly placement: number | null;
}

/**
 * Inserts `entry` into a descending score list. Existing entries win ties (the new one is
 * placed after equal scores). Returns the trimmed list and the placement (null = not Top-N).
 */
export function insertHighscoreEntry<T extends Scored>(
  entries: readonly T[] | null | undefined,
  entry: T,
  cap = HIGHSCORE_CAP,
): InsertResult<T> {
  const list = [...(entries ?? [])];
  let index = list.findIndex((existing) => existing.score < entry.score);
  if (index === -1) index = list.length;
  list.splice(index, 0, entry);
  const limit = Math.max(0, Math.floor(cap));
  return {
    entries: list.slice(0, limit),
    placement: index < limit ? index + 1 : null,
  };
}

/** Best entry of a list (= entries[0]) or null when the list is empty. */
export function bestEntry<T>(entries: readonly T[] | null | undefined): T | null {
  return entries?.[0] ?? null;
}

/** Best score of a list or null when empty. */
export function bestScoreOf(entries: readonly Scored[] | null | undefined): number | null {
  return entries?.[0]?.score ?? null;
}

/** Best score of a mode over all its maps (null if never played). */
export function bestScoreForMode(save: SaveData, mode: ModeId): number | null {
  const scores = Object.values(save.highscores[mode] ?? {}).flatMap((list) => {
    const best = bestScoreOf(list);
    return best === null ? [] : [best];
  });
  return scores.length > 0 ? Math.max(...scores) : null;
}

/** Save-level insert: folds `entry` into the Top-10 list of its mode + map (no mutation). */
export function insertHighscore(
  save: SaveData,
  entry: RoundScoreEntry,
): { readonly save: SaveData; readonly placement: number | null } {
  const maps = save.highscores[entry.mode] ?? {};
  const result = insertHighscoreEntry<HighscoreEntry>(maps[entry.map], entry);
  return {
    save: {
      ...save,
      highscores: {
        ...save.highscores,
        [entry.mode]: { ...maps, [entry.map]: [...result.entries] },
      },
    },
    placement: result.placement,
  };
}
