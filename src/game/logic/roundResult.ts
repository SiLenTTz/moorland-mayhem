import type { MapId } from '../../config/maps';
import type { ModeId } from '../../config/modes';
import type { HighscoreEntry, SaveData } from '../../core/save';
import { rankProgress, type RankProgress } from './rank';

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
  };
}

export interface RoundResults extends RoundStats, RankProgress {
  /** 0..1 */
  accuracy: number;
  isHighscore: boolean;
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
  readonly date?: string;
  readonly completed?: boolean;
}

/** Pure aggregation of a finished round: rank, accuracy and record check. */
export function buildRoundResults(stats: RoundStats, options: RoundResultsOptions): RoundResults {
  const previousBest = options.previousBest ?? null;
  const isHighscore = previousBest === null ? stats.score > 0 : stats.score > previousBest.score;
  const accuracy = stats.shots > 0 ? stats.hits / stats.shots : 0;
  return {
    ...stats,
    ...rankProgress(stats.score),
    accuracy,
    isHighscore,
    previousBest,
    mode: options.mode,
    map: options.map,
    date: options.date ?? new Date().toISOString(),
    completed: options.completed ?? true,
  };
}

export function toHighscoreEntry(results: RoundResults): HighscoreEntry {
  return { score: results.score, rank: results.rank, date: results.date };
}

/** Returns a new save with the round folded into stats and highscore table (does not mutate the input). */
export function applyRoundToSave(save: SaveData, results: RoundResults): SaveData {
  const stats = save.stats;
  const nextStats = {
    ...stats,
    shotsFired: stats.shotsFired + results.shots,
    hits: stats.hits + results.hits,
    misses: stats.misses + results.misses,
    perfectHits: stats.perfectHits + results.perfectHits,
    roundsPlayed: stats.roundsPlayed + 1,
    roundsCompleted: stats.roundsCompleted + (results.completed ? 1 : 0),
    totalScore: stats.totalScore + results.score,
    bestCombo: Math.max(stats.bestCombo, results.bestCombo),
    bestStreak: Math.max(stats.bestStreak, results.bestPerfectStreak),
    targetsHit: stats.targetsHit + results.hits,
    playTimeMs: stats.playTimeMs + results.durationMs,
  };
  const modeTable = save.highscores[results.mode] ?? {};
  const current = modeTable[results.map] ?? null;
  const highscores = {
    ...save.highscores,
    [results.mode]: {
      ...modeTable,
      [results.map]:
        current !== null && current.score >= results.score ? current : toHighscoreEntry(results),
    },
  };
  return { ...save, stats: nextStats, highscores };
}
