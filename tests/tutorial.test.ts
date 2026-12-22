import { describe, expect, it } from 'vitest';
import {
  TUTORIAL_STEPS,
  applyTutorialEvent,
  createTutorialState,
  currentStep,
  shouldShowTutorial,
  skipTutorial,
  tutorialProgress,
  type TutorialEvent,
} from '../src/game/logic/tutorialSteps';

describe('tutorial steps', () => {
  it('follows the fixed order move → shoot → reload → combo → pause', () => {
    expect(TUTORIAL_STEPS.map((step) => step.id)).toEqual([
      'move',
      'shoot',
      'reload',
      'combo',
      'pause',
    ]);
    expect(TUTORIAL_STEPS.map((step) => step.doneOn)).toEqual([
      'moved',
      'shot',
      'reloaded',
      'comboHit',
      'paused',
    ]);
  });

  it('starts at the first step', () => {
    const state = createTutorialState();
    expect(state.done).toBe(false);
    expect(state.skipped).toBe(false);
    expect(currentStep(state)?.id).toBe('move');
    expect(tutorialProgress(state)).toBe(0);
  });

  it('ignores events that do not match the current step', () => {
    const state = createTutorialState();
    expect(applyTutorialEvent(state, 'shot')).toBe(state);
    expect(applyTutorialEvent(state, 'paused')).toBe(state);
    expect(currentStep(state)?.id).toBe('move');
  });

  it('advances only through the matching event of each step', () => {
    const order: readonly TutorialEvent[] = ['moved', 'shot', 'reloaded', 'comboHit', 'paused'];
    let state = createTutorialState();
    order.forEach((event, index) => {
      state = applyTutorialEvent(state, event);
      if (index < order.length - 1) {
        expect(state.done).toBe(false);
        expect(currentStep(state)?.id).toBe(TUTORIAL_STEPS[index + 1]?.id);
      }
    });
    expect(state.done).toBe(true);
    expect(state.skipped).toBe(false);
    expect(currentStep(state)).toBeNull();
    expect(tutorialProgress(state)).toBe(1);
  });

  it('does not react once done', () => {
    let state = createTutorialState();
    for (const step of TUTORIAL_STEPS) state = applyTutorialEvent(state, step.doneOn);
    expect(applyTutorialEvent(state, 'moved')).toBe(state);
  });

  it('is skippable and flagged as skipped', () => {
    const skipped = skipTutorial(applyTutorialEvent(createTutorialState(), 'moved'));
    expect(skipped.done).toBe(true);
    expect(skipped.skipped).toBe(true);
    expect(currentStep(skipped)).toBeNull();
    expect(skipTutorial(skipped)).toBe(skipped);
  });

  it('tracks progress as a 0..1 share', () => {
    const half = applyTutorialEvent(applyTutorialEvent(createTutorialState(), 'moved'), 'shot');
    expect(tutorialProgress(half)).toBeCloseTo(2 / TUTORIAL_STEPS.length);
  });
});

describe('shouldShowTutorial', () => {
  it('only runs for the very first round', () => {
    expect(shouldShowTutorial(0, false)).toBe(true);
    expect(shouldShowTutorial(0, true)).toBe(false);
    expect(shouldShowTutorial(1, false)).toBe(false);
    expect(shouldShowTutorial(3, true)).toBe(false);
  });
});
