import type { MapId } from '../../config/maps';
import type { ModeId } from '../../config/modes';
import type { HighscoreEntry, SaveData } from '../../core/save';
import { rankProgress, type RankProgress } from './rank';
import type { EventId } from '../../config/events';
import {
  insertHighscore,
  insertHighscoreEntry,
  type RoundScoreEntry,
  type Scored,
} from './highscores';
import { propsForMap } from '../../config/props';
import { evaluateAchievements, markAchievements, updateChallenges } from './achievements';
import { foldRound } from './cumulativeStats';
import { applyRoundResult } from './progression';

export type GamePhase = 'running' | 'paused' | 'ended';

export interface RoundStats {
  shots: number;
  hits: number;
  misses: number;
  perfectHits: number;
  escaped: number;
  bestCombo: number;
  bestMultiplier: number;
  bestPerfectStreak: number;
  multikills: number;
  score: number;
  durationMs: number;
  /** Running streak of consecutive hits (reset by every miss). */
  hitStreak: number;
  bestHitStreak: number;
  /** hitsByTarget[targetTypeId] – birds hit per species this round. */
  hitsByTarget: Record<string, number>;
  bossesDefeated: number;
  /** A boss was defeated without a single miss in the round. */
  bossNoMiss: boolean;
  chainsCompleted: number;
  /** Longest chain reaction (stations hit) this round. */
  bestChainSteps: number;
  bestHitPoints: number;
  bestHitTarget: string | null;
  reactionMsSum: number;
  hiddenFound: number;
  /** A goldschnabel was hit while the thunderstorm event was active. */
  goldenInStorm: boolean;
  /** Events that started this round. */
  eventsSeen: EventId[];
  /** Currently active event (null between events). */
  activeEventId: EventId | null;
}

export function createRoundStats(): RoundStats {
  return {
    shots: 0,
    hits: 0,
    misses: 0,
    perfectHits: 0,
    escaped: 0,
    bestCombo: 0,
    bestMultiplier: 1,
    bestPerfectStreak: 0,
    multikills: 0,
    score: 0,
    durationMs: 0,
    hitStreak: 0,
    bestHitStreak: 0,
    hitsByTarget: {},
    bossesDefeated: 0,
    bossNoMiss: false,
    chainsCompleted: 0,
    bestChainSteps: 0,
    bestHitPoints: 0,
    bestHitTarget: null,
    reactionMsSum: 0,
    hiddenFound: 0,
    goldenInStorm: false,
    eventsSeen: [],
    activeEventId: null,
  };
}

export interface RoundResults extends RoundStats, RankProgress {
  /** 0..1 */
  accuracy: number;
  isHighscore: boolean;
  /** 1-based place in the mode + map Top-10 (1 = new record), null if not listed. */
  placement: number | null;
  previousBest: HighscoreEntry | null;
  mode: ModeId;
  map: MapId;
  date: string;
  completed: boolean;
}

export interface RoundResultsOptions {
  readonly mode: ModeId;
  readonly map: MapId;
  readonly previousBest?: HighscoreEntry | null;
  /** Current Top-10 list of the mode + map (enables the real placement). */
  readonly previousEntries?: readonly HighscoreEntry[] | null;
  readonly date?: string;
  readonly completed?: boolean;
}

/** Pure aggregation of a finished round: rank, accuracy and record check. */
export function buildRoundResults(stats: RoundStats, options: RoundResultsOptions): RoundResults {
  const previousBest = options.previousBest ?? null;
  const previousEntries = options.previousEntries ?? null;
  const placement = previousEntries
    ? insertHighscoreEntry<Scored>(previousEntries, { score: stats.score }).placement
    : previousBest === null
      ? stats.score > 0
        ? 1
        : null
      : stats.score > previousBest.score
        ? 1
        : null;
  const isHighscore = placement !== null;
  const accuracy = stats.shots > 0 ? stats.hits / stats.shots : 0;
  return {
    ...stats,
    ...rankProgress(stats.score),
    accuracy,
    isHighscore,
    placement,
    previousBest,
    mode: options.mode,
    map: options.map,
    date: options.date ?? new Date().toISOString(),
    completed: options.completed ?? true,
  };
}

export function toHighscoreEntry(results: RoundResults): RoundScoreEntry {
  return {
    score: results.score,
    rank: results.rank,
    date: results.date,
    hits: results.hits,
    accuracy: results.accuracy,
    mode: results.mode,
    map: results.map,
  };
}

/** Returns a new save with the round folded into stats, progression, achievements,
 * challenges and the highscore table (does not mutate the input). */
export function applyRoundToSave(save: SaveData, results: RoundResults): SaveData {
  const meta = {
    mode: results.mode,
    map: results.map,
    rank: results.rank,
    completed: results.completed,
  };
  const stats = foldRound(save.stats, results, meta);
  const roundProgress = applyRoundResult(
    save.progression,
    results,
    results.mode,
    results.map,
    results.rank,
  );
  const hiddenTotal = propsForMap(results.map).filter((prop) => prop.secret === true).length;
  const fresh = evaluateAchievements(save.achievements, {
    stats: results,
    cumulative: stats,
    mode: results.mode,
    map: results.map,
    rank: results.rank,
    hiddenTotal,
  });
  const achievements = markAchievements(save.achievements, fresh, results.date);
  const challenges = updateChallenges(save.challenges, stats, results.date).state;
  const next: SaveData = {
    ...save,
    stats,
    progression: roundProgress.progression,
    achievements,
    challenges,
  };
  if (!results.isHighscore) return next;
  return insertHighscore(next, toHighscoreEntry(results)).save;
}
