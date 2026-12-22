/**
 * Progress toasts: after a round was saved, announce everything the player just earned
 * (level-up, unlocks, achievements, completed challenges) over the existing HUD toast event.
 */
import { ACHIEVEMENT_BY_ID } from '../config/achievements';
import { CHALLENGE_BY_ID } from '../config/challenges';
import { appEvents } from '../core/events';
import { t } from '../core/i18n';
import type { SaveData } from '../core/save';
import { UNLOCK_BY_ID } from './logic/progression';

export interface ProgressSummary {
  readonly levelUpTo: number | null;
  readonly unlocks: readonly string[];
  readonly achievements: readonly string[];
  readonly challenges: readonly string[];
}

/** Diffs two saves (before/after a round) – pure, used by tests and the toast emitter. */
export function diffProgress(previous: SaveData, next: SaveData): ProgressSummary {
  const unlocks = next.progression.unlockedIds.filter(
    (id) => !previous.progression.unlockedIds.includes(id),
  );
  const achievements = Object.keys(next.achievements).filter(
    (id) => previous.achievements[id] === undefined,
  );
  const challenges = Object.keys(next.challenges).filter((id) => {
    const before = previous.challenges[id]?.completedAt ?? null;
    return next.challenges[id]?.completedAt != null && before === null;
  });
  return {
    levelUpTo: next.progression.level > previous.progression.level ? next.progression.level : null,
    unlocks,
    achievements,
    challenges,
  };
}

const toast = (key: string, text: string): void =>
  appEvents.emit('game:achievement', { key, text });

/** Emits one toast per new progression item (order: level, unlocks, achievements, challenges). */
export function announceProgress(previous: SaveData, next: SaveData): void {
  const summary = diffProgress(previous, next);
  if (summary.levelUpTo !== null) {
    toast('progress:level', t('progress.levelUp', { level: summary.levelUpTo }));
  }
  for (const id of summary.unlocks) {
    const def = UNLOCK_BY_ID.get(id);
    if (def) toast(`progress:unlock:${id}`, t('progress.unlocked', { name: t(def.nameKey) }));
  }
  for (const id of summary.achievements) {
    const def = ACHIEVEMENT_BY_ID.get(id);
    if (def) toast(`achievement:${id}`, t('achievement.unlocked', { name: t(def.nameKey) }));
  }
  for (const id of summary.challenges) {
    const def = CHALLENGE_BY_ID.get(id);
    if (def) toast(`challenge:${id}`, t('challenge.completed', { name: t(def.nameKey) }));
  }
}
