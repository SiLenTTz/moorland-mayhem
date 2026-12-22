/**
 * Lifetime statistics: folds one finished round into the cumulative `Stats` of the savegame.
 * Pure – returns a new object, never mutates the input.
 */
import type { Rank } from '../../config/balancing';
import type { MapId } from '../../config/maps';
import type { ModeId } from '../../config/modes';
import type { Stats } from '../../core/save';
import type { RoundStats } from './roundResult';

const bump = (
  record: Readonly<Record<string, number>>,
  key: string,
  by = 1,
): Record<string, number> => ({ ...record, [key]: (record[key] ?? 0) + by });

export function foldRound(
  cumulative: Stats,
  round: RoundStats,
  meta: {
    readonly mode: ModeId;
    readonly map: MapId;
    readonly rank: Rank;
    readonly completed: boolean;
  },
): Stats {
  let hitsByTarget = { ...cumulative.hitsByTarget };
  for (const [id, count] of Object.entries(round.hitsByTarget))
    hitsByTarget = bump(hitsByTarget, id, count);
  return {
    ...cumulative,
    shotsFired: cumulative.shotsFired + round.shots,
    hits: cumulative.hits + round.hits,
    misses: cumulative.misses + round.misses,
    perfectHits: cumulative.perfectHits + round.perfectHits,
    roundsPlayed: cumulative.roundsPlayed + 1,
    roundsCompleted: cumulative.roundsCompleted + (meta.completed ? 1 : 0),
    totalScore: cumulative.totalScore + round.score,
    bestScore: Math.max(cumulative.bestScore, round.score),
    bestCombo: Math.max(cumulative.bestCombo, round.bestCombo),
    bestStreak: Math.max(cumulative.bestStreak, round.bestHitStreak),
    bestPerfectStreak: Math.max(cumulative.bestPerfectStreak, round.bestPerfectStreak),
    bestHitStreak: Math.max(cumulative.bestHitStreak, round.bestHitStreak),
    multikills: cumulative.multikills + round.multikills,
    bossesDefeated: cumulative.bossesDefeated + round.bossesDefeated,
    chainsCompleted: cumulative.chainsCompleted + round.chainsCompleted,
    bestChainSteps: Math.max(cumulative.bestChainSteps, round.bestChainSteps),
    hiddenFound: cumulative.hiddenFound + round.hiddenFound,
    goldenStorms: cumulative.goldenStorms + (round.goldenInStorm ? 1 : 0),
    targetsHit: cumulative.targetsHit + round.hits,
    playTimeMs: cumulative.playTimeMs + Math.max(0, round.durationMs),
    hitsByTarget,
    eventsSeen: [...new Set([...cumulative.eventsSeen, ...round.eventsSeen])],
    roundsByMap: bump(cumulative.roundsByMap, meta.map),
    roundsByMode: bump(cumulative.roundsByMode, meta.mode),
    rankCounts: bump(cumulative.rankCounts, meta.rank),
  };
}
