import { COMBO, type ComboConfig } from '../../config/balancing';

export type ComboPhase = 'idle' | 'window' | 'decay';

export interface ComboState {
  readonly count: number;
  readonly multiplier: number;
  readonly perfectStreak: number;
  readonly noMissStreak: number;
  /** Remaining time in the full-combo window (ms). */
  readonly timeLeftMs: number;
  readonly windowMs: number;
  readonly phase: ComboPhase;
  /** 1 = fresh, 0 = about to drop. Drives the HUD bar. */
  readonly fraction: number;
  readonly decayTimeLeftMs: number;
}

/** Hits per multiplier stage. */
export const COMBO_STEP = 5;
/** Maximum multiplier (1 + stages). */
export const COMBO_MAX_MULTIPLIER = 8;
/** From this count on, a miss only halves the combo instead of resetting it. */
export const COMBO_SALVAGE_THRESHOLD = 10;

export function comboMultiplierFor(count: number, step: number = COMBO_STEP): number {
  const stages = Math.floor(Math.max(0, count) / Math.max(1, step));
  return 1 + Math.min(stages, COMBO_MAX_MULTIPLIER - 1);
}

/**
 * Combo counter with a time window that drains slowly:
 * after `comboWindowMs` without a hit the combo does not vanish instantly but decays
 * one multiplier stage per `comboDecayMs` until it is gone. Any hit restores the window.
 */
export class Combo {
  private count = 0;
  private perfectStreak = 0;
  private noMissStreak = 0;
  private timeLeftMs = 0;
  private decayElapsedMs = 0;
  private phase: ComboPhase = 'idle';

  constructor(private readonly config: ComboConfig = COMBO) {}

  get multiplier(): number {
    return comboMultiplierFor(this.count, this.config.step ?? COMBO_STEP);
  }

  get currentCount(): number {
    return this.count;
  }

  get currentPhase(): ComboPhase {
    return this.phase;
  }

  get state(): ComboState {
    const windowMs = this.config.comboWindowMs;
    const decayMs = this.config.comboDecayMs;
    let fraction = 0;
    if (this.phase === 'window') fraction = windowMs > 0 ? this.timeLeftMs / windowMs : 0;
    else if (this.phase === 'decay') fraction = decayMs > 0 ? 1 - this.decayElapsedMs / decayMs : 0;
    return {
      count: this.count,
      multiplier: this.multiplier,
      perfectStreak: this.perfectStreak,
      noMissStreak: this.noMissStreak,
      timeLeftMs: this.timeLeftMs,
      windowMs,
      phase: this.phase,
      fraction: Math.max(0, Math.min(1, fraction)),
      decayTimeLeftMs: this.phase === 'decay' ? Math.max(0, decayMs - this.decayElapsedMs) : 0,
    };
  }

  /** Registers a hit. Perfect hits extend the perfect streak, normal hits break it. */
  hit(perfect: boolean): ComboState {
    this.count += 1;
    this.noMissStreak += 1;
    this.perfectStreak = perfect ? this.perfectStreak + 1 : 0;
    this.timeLeftMs = this.config.comboWindowMs;
    this.decayElapsedMs = 0;
    this.phase = 'window';
    return this.state;
  }

  /**
   * A missed shot damages the combo: at >= COMBO_SALVAGE_THRESHOLD hits only half is lost,
   * otherwise the combo resets completely.
   */
  miss(): ComboState {
    this.perfectStreak = 0;
    this.noMissStreak = 0;
    // Zen mode: misses never destroy the combo.
    if (this.config.keepOnMiss) return this.state;
    if (this.count >= COMBO_SALVAGE_THRESHOLD) {
      this.count = Math.floor(this.count / 2);
      this.timeLeftMs = this.config.comboWindowMs;
      this.decayElapsedMs = 0;
      this.phase = 'window';
    } else {
      this.count = 0;
      this.timeLeftMs = 0;
      this.decayElapsedMs = 0;
      this.phase = 'idle';
    }
    return this.state;
  }

  /** Advances time: window drains first, then the combo decays stage by stage. */
  update(dtMs: number): void {
    if (this.count <= 0 || !(dtMs > 0)) {
      if (this.count <= 0) this.phase = 'idle';
      return;
    }
    let remainingMs = dtMs;
    if (this.phase === 'window') {
      this.timeLeftMs -= dtMs;
      if (this.timeLeftMs > 0) return;
      // Only the time beyond the window counts towards the decay (no double-spending of dt).
      remainingMs = -this.timeLeftMs;
      this.timeLeftMs = 0;
      this.phase = 'decay';
      this.decayElapsedMs = 0;
    }
    if (this.phase === 'decay') {
      this.decayElapsedMs += remainingMs;
      const decayMs = this.config.comboDecayMs;
      while (this.decayElapsedMs >= decayMs && this.count > 0) {
        this.decayElapsedMs -= decayMs;
        this.count = Math.max(0, this.count - (this.config.step ?? COMBO_STEP));
      }
      if (this.count <= 0) {
        this.count = 0;
        this.decayElapsedMs = 0;
        this.phase = 'idle';
      }
    }
  }

  reset(): void {
    this.count = 0;
    this.perfectStreak = 0;
    this.noMissStreak = 0;
    this.timeLeftMs = 0;
    this.decayElapsedMs = 0;
    this.phase = 'idle';
  }
}
