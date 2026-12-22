/**
 * Round trackers: tiny pure helpers that keep the extended `RoundStats` counters in sync
 * (hit streaks, per-target hits, events, bosses, chains, secrets). Every gameplay site calls
 * exactly one of these so achievements always see the same, deterministic numbers.
 */
import type { EventId } from '../../config/events';
import type { RoundStats } from './roundResult';

/** A shot connected (bird, boss or prop) – extends the streak without a miss. */
export function noteHit(stats: RoundStats): void {
  stats.hitStreak += 1;
  if (stats.hitStreak > stats.bestHitStreak) stats.bestHitStreak = stats.hitStreak;
}

/** A shot missed – breaks the streak and invalidates a flawless boss kill. */
export function noteMiss(stats: RoundStats): void {
  stats.hitStreak = 0;
}

/** A bird of `targetId` was hit (drives per-species achievements and challenges). */
export function noteTargetHit(stats: RoundStats, targetId: string): void {
  noteHit(stats);
  stats.hitsByTarget[targetId] = (stats.hitsByTarget[targetId] ?? 0) + 1;
  if (targetId === 'goldschnabel' && stats.activeEventId === 'thunderstorm') {
    stats.goldenInStorm = true;
  }
}

export function noteEventStart(stats: RoundStats, eventId: EventId): void {
  if (!stats.eventsSeen.includes(eventId)) stats.eventsSeen.push(eventId);
  stats.activeEventId = eventId;
}

export function noteEventEnd(stats: RoundStats, eventId: EventId): void {
  if (stats.activeEventId === eventId) stats.activeEventId = null;
}

/** `flawless` = no miss in the whole round up to this defeat. */
export function noteBossDefeated(stats: RoundStats, flawless: boolean): void {
  stats.bossesDefeated += 1;
  if (flawless) stats.bossNoMiss = true;
}

/** `stepsDone` = stations hit in the current chain (1-based), `completed` = chain finished. */
export function noteChainStep(stats: RoundStats, stepsDone: number, completed: boolean): void {
  if (stepsDone > stats.bestChainSteps) stats.bestChainSteps = stepsDone;
  if (completed) stats.chainsCompleted += 1;
}

export function noteSecretFound(stats: RoundStats): void {
  stats.hiddenFound += 1;
}

/**
 * Per-hit detail tracker for the results view.
 *
 * - Keeps the best single hit (points + target type id).
 * - Accumulates the reaction time (hit time − target spawn time, in ms) so the
 *   average reaction can be derived as `reactionMsSum / hits`.
 *
 * Pure function (no scene access) → trivially testable.
 */
export function noteHitStats(
  stats: RoundStats,
  points: number,
  targetId: string,
  reactionMs: number,
): void {
  if (points > stats.bestHitPoints) {
    stats.bestHitPoints = points;
    stats.bestHitTarget = targetId;
  }
  stats.reactionMsSum += Math.max(0, Math.round(reactionMs));
}
