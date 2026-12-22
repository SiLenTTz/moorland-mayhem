/**
 * Achievement + challenge evaluation (pure, deterministic): reads the current unlock state,
 * the round context and the lifetime statistics and returns what is newly unlocked.
 */
import {
  ACHIEVEMENTS,
  type AchievementContext,
  type AchievementDef,
} from '../../config/achievements';
import { CHALLENGES, type ChallengeDef } from '../../config/challenges';
import type { AchievementState, ChallengeState, Stats } from '../../core/save';

/** Ids of achievements whose condition holds and that are not unlocked yet (catalogue order). */
export function evaluateAchievements(
  unlocked: Readonly<Record<string, AchievementState>>,
  ctx: AchievementContext,
  defs: readonly AchievementDef[] = ACHIEVEMENTS,
): string[] {
  const fresh: string[] = [];
  for (const def of defs) {
    if (unlocked[def.id] !== undefined) continue;
    if (def.test(ctx)) fresh.push(def.id);
  }
  return fresh;
}

/** Returns a new unlock map with `ids` stamped (existing entries are never overwritten). */
export function markAchievements(
  state: Readonly<Record<string, AchievementState>>,
  ids: readonly string[],
  isoDate: string,
): Record<string, AchievementState> {
  const next: Record<string, AchievementState> = { ...state };
  for (const id of ids) {
    if (next[id] === undefined) next[id] = { unlockedAt: isoDate };
  }
  return next;
}

export interface ChallengeUpdate {
  readonly state: Record<string, ChallengeState>;
  readonly newlyCompleted: readonly string[];
}

/** Advance every challenge counter from the lifetime statistics; progress never decreases. */
export function updateChallenges(
  state: Readonly<Record<string, ChallengeState>>,
  cumulative: Stats,
  isoDate: string,
  defs: readonly ChallengeDef[] = CHALLENGES,
): ChallengeUpdate {
  const next: Record<string, ChallengeState> = { ...state };
  const newlyCompleted: string[] = [];
  for (const def of defs) {
    const current = next[def.id] ?? { progress: 0, completedAt: null };
    if (current.completedAt !== null) continue;
    const value = Math.max(
      current.progress,
      Math.min(def.goal, Math.floor(def.counter(cumulative))),
    );
    const done = value >= def.goal;
    next[def.id] = { progress: value, completedAt: done ? isoDate : null };
    if (done) newlyCompleted.push(def.id);
  }
  return { state: next, newlyCompleted };
}
