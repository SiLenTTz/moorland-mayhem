/** Pure glue between live game events and the tutorial/challenge HUD widgets. */
import { CHALLENGES, type ChallengeDef } from '../config/challenges';
import type { SaveData } from '../core/save';
import type { GamePhase } from '../game/logic/roundResult';
import {
  applyTutorialEvent,
  type TutorialEvent,
  type TutorialState,
} from '../game/logic/tutorialSteps';

export interface AmmoSnapshot {
  readonly ammo: number;
  readonly reloading: boolean;
}

/**
 * Derives tutorial events from two consecutive ammo snapshots:
 * a finished reload → 'reloaded', a consumed round → 'shot'.
 */
export function ammoTutorialEvents(
  previous: AmmoSnapshot | null,
  next: AmmoSnapshot,
): TutorialEvent[] {
  if (!previous) return [];
  if (previous.reloading && !next.reloading) return ['reloaded'];
  if (!next.reloading && next.ammo < previous.ammo) return ['shot'];
  return [];
}

/** 'comboHit' once the combo reaches two hits. */
export function comboTutorialEvent(count: number): TutorialEvent | null {
  return count >= 2 ? 'comboHit' : null;
}

/** 'paused' when the round pauses (resume is irrelevant for the tutorial). */
export function phaseTutorialEvent(phase: GamePhase): TutorialEvent | null {
  return phase === 'paused' ? 'paused' : null;
}

/** Applies every matching event in order (non-matching events are ignored). */
export function applyTutorialEvents(
  state: TutorialState,
  events: readonly (TutorialEvent | null)[],
): TutorialState {
  let next = state;
  for (const event of events) if (event) next = applyTutorialEvent(next, event);
  return next;
}

/** Marks the tutorial as done in the save (pure – returns a new save). */
export function markTutorialDone(save: SaveData): SaveData {
  if (save.progression.tutorialDone) return save;
  return {
    ...save,
    progression: { ...save.progression, tutorialDone: true },
  };
}

export interface OpenChallenge {
  readonly def: ChallengeDef;
  readonly progress: number;
}

/** Next open challenge: the started one with the highest fill, else the first untouched. */
export function nextOpenChallenge(
  challenges: SaveData['challenges'],
  list: readonly ChallengeDef[] = CHALLENGES,
): OpenChallenge | null {
  let best: OpenChallenge | null = null;
  let bestFraction = -1;
  for (const def of list) {
    const entry = challenges[def.id];
    if (entry?.completedAt != null) continue;
    const progress = Math.max(0, entry?.progress ?? 0);
    const fraction = def.goal > 0 ? progress / def.goal : 1;
    if (fraction > bestFraction) {
      best = { def, progress };
      bestFraction = fraction;
    }
  }
  return best;
}
