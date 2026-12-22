/**
 * Progression meta-game (pure + deterministic): XP curve, level lookup, Moor Coins and
 * level-gated unlocks (maps, modes, crosshairs, HUD themes, weapon skins, badges).
 * No storage access – callers persist the returned state via the savegame.
 */
import { RANK_ORDER, type Rank } from '../../config/balancing';
import { MAPS, MAP_IDS, type MapId } from '../../config/maps';
import { MODES, MODE_IDS, type ModeId } from '../../config/modes';
import type { TranslationKey } from '../../core/i18n';
import type { Progression } from '../../core/save';
import type { RoundStats } from './roundResult';

export const MAX_LEVEL = 99;
/** XP needed for level 2 (level n needs XP_BASE · (n-1)^XP_EXPONENT in total). */
export const XP_BASE = 150;
export const XP_EXPONENT = 1.35;

export type UnlockKind = 'map' | 'mode' | 'crosshair' | 'hudTheme' | 'weaponSkin' | 'badge';

export interface UnlockDef {
  readonly id: string;
  readonly kind: UnlockKind;
  readonly level: number;
  readonly nameKey: TranslationKey;
}

/** Default cosmetics equipped on a fresh save (all level-1 unlocks). */
export const DEFAULT_EQUIPPED: Readonly<Progression['equipped']> = {
  crosshair: 'crosshair:classic',
  hudTheme: 'hud:moor',
  weaponSkin: 'weapon:oak',
};

/** Unlock table – the single place to rebalance which level gates what. */
export const UNLOCKS: readonly UnlockDef[] = [
  { id: 'map:nebelmoor', kind: 'map', level: 1, nameKey: MAPS.nebelmoor.nameKey },
  { id: 'map:sturmklippen', kind: 'map', level: 2, nameKey: MAPS.sturmklippen.nameKey },
  { id: 'map:mondbruch', kind: 'map', level: 4, nameKey: MAPS.mondbruch.nameKey },

  { id: 'mode:classic', kind: 'mode', level: 1, nameKey: MODES.classic.nameKey },
  { id: 'mode:zen', kind: 'mode', level: 1, nameKey: MODES.zen.nameKey },
  { id: 'mode:daily', kind: 'mode', level: 1, nameKey: MODES.daily.nameKey },
  { id: 'mode:blitz', kind: 'mode', level: 2, nameKey: MODES.blitz.nameKey },
  { id: 'mode:precision', kind: 'mode', level: 3, nameKey: MODES.precision.nameKey },
  { id: 'mode:endless', kind: 'mode', level: 5, nameKey: MODES.endless.nameKey },

  { id: 'crosshair:classic', kind: 'crosshair', level: 1, nameKey: 'unlock.crosshair.classic' },
  { id: 'crosshair:ring', kind: 'crosshair', level: 2, nameKey: 'unlock.crosshair.ring' },
  { id: 'crosshair:dot', kind: 'crosshair', level: 3, nameKey: 'unlock.crosshair.dot' },
  { id: 'crosshair:cross', kind: 'crosshair', level: 5, nameKey: 'unlock.crosshair.cross' },
  { id: 'crosshair:retro', kind: 'crosshair', level: 7, nameKey: 'unlock.crosshair.retro' },
  { id: 'crosshair:hex', kind: 'crosshair', level: 10, nameKey: 'unlock.crosshair.hex' },

  { id: 'hud:moor', kind: 'hudTheme', level: 1, nameKey: 'unlock.hud.moor' },
  { id: 'hud:night', kind: 'hudTheme', level: 4, nameKey: 'unlock.hud.night' },
  { id: 'hud:amber', kind: 'hudTheme', level: 8, nameKey: 'unlock.hud.amber' },

  { id: 'weapon:oak', kind: 'weaponSkin', level: 1, nameKey: 'unlock.weapon.oak' },
  { id: 'weapon:steel', kind: 'weaponSkin', level: 3, nameKey: 'unlock.weapon.steel' },
  { id: 'weapon:moss', kind: 'weaponSkin', level: 6, nameKey: 'unlock.weapon.moss' },
  { id: 'weapon:gold', kind: 'weaponSkin', level: 12, nameKey: 'unlock.weapon.gold' },

  { id: 'badge:firstBlood', kind: 'badge', level: 2, nameKey: 'unlock.badge.firstBlood' },
  { id: 'badge:sharpshooter', kind: 'badge', level: 5, nameKey: 'unlock.badge.sharpshooter' },
  { id: 'badge:combo', kind: 'badge', level: 7, nameKey: 'unlock.badge.combo' },
  { id: 'badge:boss', kind: 'badge', level: 9, nameKey: 'unlock.badge.boss' },
  { id: 'badge:moorlegend', kind: 'badge', level: 10, nameKey: 'unlock.badge.moorlegend' },
  { id: 'badge:collector', kind: 'badge', level: 15, nameKey: 'unlock.badge.collector' },
];

export const UNLOCK_BY_ID: ReadonlyMap<string, UnlockDef> = new Map(
  UNLOCKS.map((unlock) => [unlock.id, unlock]),
);

const RANK_XP: Readonly<Record<Rank, number>> = {
  D: 10,
  C: 25,
  B: 50,
  A: 90,
  S: 150,
  SS: 220,
  SSS: 300,
};
const RANK_COINS: Readonly<Record<Rank, number>> = {
  D: 0,
  C: 5,
  B: 10,
  A: 20,
  S: 40,
  SS: 60,
  SSS: 100,
};
/** Harder maps and the daily challenge grant a little more XP; zen is relaxed → half. */
const MAP_XP_MULT: Readonly<Record<MapId, number>> = {
  nebelmoor: 1,
  sturmklippen: 1.05,
  mondbruch: 1.1,
};
const MODE_XP_MULT: Readonly<Record<ModeId, number>> = {
  classic: 1,
  blitz: 1,
  precision: 1,
  endless: 1,
  daily: 1.1,
  zen: 0.5,
};

/** Total XP required to reach `level` (level 1 → 0, capped at MAX_LEVEL). */
export function xpForLevel(level: number): number {
  const n = Math.min(MAX_LEVEL, Math.max(1, Math.floor(level)));
  return n <= 1 ? 0 : Math.round(XP_BASE * Math.pow(n - 1, XP_EXPONENT));
}

/** Highest level (1..MAX_LEVEL) whose XP requirement is covered by `xp`. */
export function levelForXp(xp: number): number {
  const total = Math.max(0, Math.floor(Number.isFinite(xp) ? xp : 0));
  let level = 1;
  while (level < MAX_LEVEL && xpForLevel(level + 1) <= total) level += 1;
  return level;
}

/** Share of shots that hit (falls back to hits + misses when no shot counter exists). */
export function accuracyOf(stats: RoundStats): number {
  const shots = stats.shots > 0 ? stats.shots : stats.hits + stats.misses;
  return shots > 0 ? Math.min(1, stats.hits / shots) : 0;
}

export function xpForRound(stats: RoundStats, rank: Rank, mode: ModeId, map: MapId): number {
  const base =
    stats.score / 10 + stats.perfectHits * 5 + accuracyOf(stats) * 100 + (RANK_XP[rank] ?? 0);
  return Math.max(1, Math.round(base * (MAP_XP_MULT[map] ?? 1) * (MODE_XP_MULT[mode] ?? 1)));
}

export function coinsForRound(stats: RoundStats, rank: Rank): number {
  return Math.floor(Math.max(0, stats.score) / 100) + (RANK_COINS[rank] ?? 0);
}

/** Every unlock reachable at `level` (ids are stable, order follows the table). */
export function unlocksForLevel(level: number): readonly UnlockDef[] {
  return UNLOCKS.filter((unlock) => unlock.level <= level);
}

export function unlockLevelForMap(map: MapId): number {
  return UNLOCK_BY_ID.get(`map:${map}`)?.level ?? 1;
}

export function unlockLevelForMode(mode: ModeId): number {
  return UNLOCK_BY_ID.get(`mode:${mode}`)?.level ?? 1;
}

export function isUnlocked(progress: Progression, id: string): boolean {
  return progress.unlockedIds.includes(id);
}

export function unlockedMaps(progress: Progression): readonly MapId[] {
  return MAP_IDS.filter((map) => progress.level >= unlockLevelForMap(map));
}

export function unlockedModes(progress: Progression): readonly ModeId[] {
  return MODE_IDS.filter((mode) => progress.level >= unlockLevelForMode(mode));
}

export interface RoundProgress {
  readonly xpGained: number;
  readonly coinsGained: number;
  readonly levelFrom: number;
  /** New level (equals `levelFrom` without a level-up). */
  readonly levelUpTo: number;
  readonly newUnlocks: readonly UnlockDef[];
  readonly progression: Progression;
}

/**
 * Fold one finished round into the progression: XP from score, accuracy, perfect hits and
 * rank; coins from score and rank; level from the XP curve; unlocks granted by level.
 * Pure – returns the next progression instead of mutating the input.
 */
export function applyRoundResult(
  progress: Progression,
  stats: RoundStats,
  mode: ModeId,
  map: MapId,
  rank: Rank,
): RoundProgress {
  const xpGained = xpForRound(stats, rank, mode, map);
  const coinsGained = coinsForRound(stats, rank);
  const levelFrom = Math.min(MAX_LEVEL, Math.max(1, Math.floor(progress.level)));
  const xp = Math.max(0, Math.floor(progress.xp)) + xpGained;
  const levelUpTo = Math.max(levelFrom, levelForXp(xp));

  const owned = new Set(progress.unlockedIds);
  const newUnlocks = unlocksForLevel(levelUpTo).filter((unlock) => !owned.has(unlock.id));
  const newBadges = newUnlocks.filter((unlock) => unlock.kind === 'badge').map((u) => u.id);
  const badgeSet = new Set(progress.badges);

  return {
    xpGained,
    coinsGained,
    levelFrom,
    levelUpTo,
    newUnlocks,
    progression: {
      xp,
      level: levelUpTo,
      coins: Math.max(0, Math.floor(progress.coins)) + coinsGained,
      unlockedIds: [...progress.unlockedIds, ...newUnlocks.map((unlock) => unlock.id)],
      equipped: { ...progress.equipped },
      badges: [...progress.badges, ...newBadges.filter((id) => !badgeSet.has(id))],
      tutorialDone: progress.tutorialDone,
    },
  };
}

/** Rank ordering helper for displays (index in RANK_ORDER, D = 0). */
export function rankIndex(rank: Rank): number {
  return RANK_ORDER.indexOf(rank);
}
