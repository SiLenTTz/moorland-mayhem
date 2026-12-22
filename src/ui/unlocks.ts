/** Unlock gating for selection views (pure helpers on top of the progression table). */
import type { MapId } from '../config/maps';
import type { ModeId } from '../config/modes';
import type { Progression } from '../core/save';
import { unlockLevelForMap, unlockLevelForMode } from '../game/logic/progression';

/** Level needed to play `mode` (1 = free). */
export function requiredLevelForMode(mode: ModeId): number {
  return unlockLevelForMode(mode);
}

/** Level needed to play `map` (1 = free). */
export function requiredLevelForMap(map: MapId): number {
  return unlockLevelForMap(map);
}

export function isModeUnlocked(progress: Progression, mode: ModeId): boolean {
  return progress.level >= requiredLevelForMode(mode);
}

export function isMapUnlocked(progress: Progression, map: MapId): boolean {
  return progress.level >= requiredLevelForMap(map);
}

/** Lock label parts for locked cards: true when a lock badge must be shown. */
export function lockInfo(
  progress: Progression,
  requiredLevel: number,
): { locked: boolean; level: number } {
  return { locked: progress.level < requiredLevel, level: requiredLevel };
}
