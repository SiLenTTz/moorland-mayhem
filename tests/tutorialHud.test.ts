import { describe, expect, it } from 'vitest';
import { CHALLENGES } from '../src/config/challenges';
import { createDefaultSave, type SaveData } from '../src/core/save';
import {
  createTutorialState,
  currentStep,
  shouldShowTutorial,
  TUTORIAL_STEPS,
  tutorialProgress,
} from '../src/game/logic/tutorialSteps';
import {
  ammoTutorialEvents,
  applyTutorialEvents,
  comboTutorialEvent,
  markTutorialDone,
  nextOpenChallenge,
  phaseTutorialEvent,
} from '../src/ui/tutorialHud';

describe('tutorial HUD glue', () => {
  it('derives shot and reloaded events from ammo snapshots', () => {
    expect(ammoTutorialEvents(null, { ammo: 6, reloading: false })).toEqual([]);
    expect(
      ammoTutorialEvents({ ammo: 6, reloading: false }, { ammo: 5, reloading: false }),
    ).toEqual(['shot']);
    expect(ammoTutorialEvents({ ammo: 1, reloading: false }, { ammo: 0, reloading: true })).toEqual(
      [],
    );
    expect(ammoTutorialEvents({ ammo: 0, reloading: true }, { ammo: 6, reloading: false })).toEqual(
      ['reloaded'],
    );
    expect(
      ammoTutorialEvents({ ammo: 3, reloading: false }, { ammo: 3, reloading: false }),
    ).toEqual([]);
  });

  it('maps combo count and phase to tutorial events', () => {
    expect(comboTutorialEvent(1)).toBeNull();
    expect(comboTutorialEvent(2)).toBe('comboHit');
    expect(phaseTutorialEvent('running')).toBeNull();
    expect(phaseTutorialEvent('ended')).toBeNull();
    expect(phaseTutorialEvent('paused')).toBe('paused');
  });

  it('walks through the whole tutorial in order and ignores unrelated events', () => {
    let state = createTutorialState();
    expect(currentStep(state)?.id).toBe('move');
    state = applyTutorialEvents(state, ['shot', 'reloaded', null]);
    expect(state.stepIndex).toBe(0);
    state = applyTutorialEvents(state, ['moved']);
    expect(currentStep(state)?.id).toBe('shoot');
    state = applyTutorialEvents(state, ['shot']);
    expect(currentStep(state)?.id).toBe('reload');
    state = applyTutorialEvents(state, ['reloaded']);
    expect(currentStep(state)?.id).toBe('combo');
    state = applyTutorialEvents(state, [comboTutorialEvent(4)]);
    expect(currentStep(state)?.id).toBe('pause');
    expect(tutorialProgress(state)).toBeCloseTo(4 / TUTORIAL_STEPS.length, 10);
    state = applyTutorialEvents(state, [phaseTutorialEvent('paused')]);
    expect(state.done).toBe(true);
    expect(currentStep(state)).toBeNull();
    expect(tutorialProgress(state)).toBe(1);
  });

  it('marks the tutorial as done in the save without touching other fields', () => {
    const save = createDefaultSave();
    save.progression.coins = 7;
    const next = markTutorialDone(save);
    expect(next.progression.tutorialDone).toBe(true);
    expect(next.progression.coins).toBe(7);
    expect(save.progression.tutorialDone).toBe(false);
    expect(markTutorialDone(next)).toBe(next);
    expect(shouldShowTutorial(0, true)).toBe(false);
    expect(shouldShowTutorial(1, false)).toBe(false);
  });

  it('picks the next open challenge: started ones first, completed ones never', () => {
    expect(nextOpenChallenge({})).not.toBeNull();
    expect(nextOpenChallenge({})?.def.id).toBe(CHALLENGES[0]?.id);
    const [first, second, third] = CHALLENGES;
    if (!first || !second || !third) throw new Error('expected at least three challenges');
    const save: SaveData['challenges'] = {
      [first.id]: { progress: first.goal, completedAt: '2026-12-22T10:00:00.000Z' },
      [second.id]: { progress: 1, completedAt: null },
      [third.id]: { progress: 0, completedAt: null },
    };
    const open = nextOpenChallenge(save);
    expect(open?.def.id).toBe(second.id);
    expect(open?.progress).toBe(1);
    const allDone = Object.fromEntries(
      CHALLENGES.map((def) => [def.id, { progress: def.goal, completedAt: 'x' }]),
    );
    expect(nextOpenChallenge(allDone)).toBeNull();
  });
});
