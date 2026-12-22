/** Pure math for the results screen: XP/coin deltas and level bar (before → after). */
import type { Progression } from '../core/save';
import type { Rank } from '../config/balancing';
import { MAX_LEVEL, levelForXp, rankIndex, xpForLevel } from '../game/logic/progression';

export interface LevelBar {
  readonly level: number;
  /** XP already earned inside the current level. */
  readonly current: number;
  /** XP the current level needs in total. */
  readonly needed: number;
  /** 0..1 fill of the level bar. */
  readonly fraction: number;
}

/** Level bar for a total XP value (full bar at MAX_LEVEL). */
export function levelProgress(xp: number): LevelBar {
  const total = Math.max(0, Number.isFinite(xp) ? xp : 0);
  const level = levelForXp(total);
  if (level >= MAX_LEVEL) return { level, current: total, needed: total, fraction: 1 };
  const base = xpForLevel(level);
  const needed = xpForLevel(level + 1) - base;
  const current = total - base;
  return { level, current, needed, fraction: needed > 0 ? Math.min(1, current / needed) : 1 };
}

/** XP earned between two saves (never negative). */
export function xpGained(before: Progression, after: Progression): number {
  return Math.max(0, after.xp - before.xp);
}

/** Moor coins earned between two saves (never negative). */
export function coinsGained(before: Progression, after: Progression): number {
  return Math.max(0, after.coins - before.coins);
}

/** Fill of the level bar for display: a level-up shows a full bar on the new level. */
export function levelBarAfter(before: Progression, after: Progression): LevelBar {
  const bar = levelProgress(after.xp);
  if (after.level > before.level) return { ...bar, fraction: 1 };
  return bar;
}

/** Feather rain: number of CSS particles for a rank (0 below S, 24–30 for S/SS/SSS). Pure. */
export const RAIN_MIN = 24;
export const RAIN_EXTRA = 7;

export function featherCount(rank: Rank, random: () => number = Math.random): number {
  if (rankIndex(rank) < rankIndex('S')) return 0;
  return RAIN_MIN + Math.floor(random() * RAIN_EXTRA);
}
