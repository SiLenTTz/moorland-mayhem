import {
  DIFFICULTY_COOLDOWN_MS,
  stepToward,
  targetDifficulty,
  type DifficultyInputs,
} from './logic/difficulty';

/** Stateful wrapper: re-evaluates at most every 5 s and moves in 0.05 steps. */
export class DifficultyDirector {
  private factor = 1;
  private cooldownMs = 0;

  get value(): number {
    return this.factor;
  }

  /** Call once per frame; returns the current factor. */
  update(dtMs: number, inputs: DifficultyInputs, totalMs: number): number {
    this.cooldownMs = Math.max(0, this.cooldownMs - dtMs);
    if (this.cooldownMs > 0) return this.factor;
    const target = targetDifficulty(inputs, totalMs);
    if (target === this.factor) return this.factor;
    this.factor = stepToward(this.factor, target);
    this.cooldownMs = DIFFICULTY_COOLDOWN_MS;
    return this.factor;
  }

  reset(): void {
    this.factor = 1;
    this.cooldownMs = 0;
  }
}
