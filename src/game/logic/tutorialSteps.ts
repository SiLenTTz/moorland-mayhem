/** Tutorial for the very first round – pure step logic (no DOM, no Phaser). */
import type { TranslationKey } from '../../core/i18n';

export type TutorialStepId = 'move' | 'shoot' | 'reload' | 'combo' | 'pause';
/** Gameplay events the HUD reports to the tutorial. */
export type TutorialEvent = 'moved' | 'shot' | 'reloaded' | 'comboHit' | 'paused';

export interface TutorialStep {
  readonly id: TutorialStepId;
  readonly titleKey: TranslationKey;
  readonly textKey: TranslationKey;
  /** Event that completes this step. */
  readonly doneOn: TutorialEvent;
}

/** Fixed order: move → shoot → reload → combo → pause. */
export const TUTORIAL_STEPS: readonly TutorialStep[] = [
  {
    id: 'move',
    titleKey: 'tutorial.move.title',
    textKey: 'tutorial.move.text',
    doneOn: 'moved',
  },
  {
    id: 'shoot',
    titleKey: 'tutorial.shoot.title',
    textKey: 'tutorial.shoot.text',
    doneOn: 'shot',
  },
  {
    id: 'reload',
    titleKey: 'tutorial.reload.title',
    textKey: 'tutorial.reload.text',
    doneOn: 'reloaded',
  },
  {
    id: 'combo',
    titleKey: 'tutorial.combo.title',
    textKey: 'tutorial.combo.text',
    doneOn: 'comboHit',
  },
  {
    id: 'pause',
    titleKey: 'tutorial.pause.title',
    textKey: 'tutorial.pause.text',
    doneOn: 'paused',
  },
];

export interface TutorialState {
  /** Index of the current step (TUTORIAL_STEPS.length once done). */
  readonly stepIndex: number;
  readonly done: boolean;
  readonly skipped: boolean;
}

export function createTutorialState(): TutorialState {
  return { stepIndex: 0, done: false, skipped: false };
}

/** Only the very first round (no finished rounds, tutorial not completed yet). */
export function shouldShowTutorial(roundsPlayed: number, tutorialDone: boolean): boolean {
  return roundsPlayed === 0 && !tutorialDone;
}

export function currentStep(state: TutorialState): TutorialStep | null {
  if (state.done) return null;
  return TUTORIAL_STEPS[state.stepIndex] ?? null;
}

/** Advances to the next step when `event` matches the current step; ignores everything else. */
export function applyTutorialEvent(state: TutorialState, event: TutorialEvent): TutorialState {
  const step = currentStep(state);
  if (!step || step.doneOn !== event) return state;
  const stepIndex = state.stepIndex + 1;
  return stepIndex >= TUTORIAL_STEPS.length
    ? { ...state, stepIndex, done: true }
    : { ...state, stepIndex };
}

/** Skips the rest of the tutorial (counts as completed, flagged as skipped). */
export function skipTutorial(state: TutorialState): TutorialState {
  if (state.done) return state;
  return { ...state, stepIndex: TUTORIAL_STEPS.length, done: true, skipped: true };
}

/** 0..1 share of completed steps. */
export function tutorialProgress(state: TutorialState): number {
  if (state.done) return 1;
  return TUTORIAL_STEPS.length === 0 ? 1 : state.stepIndex / TUTORIAL_STEPS.length;
}
