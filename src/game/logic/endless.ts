/**
 * Endless mode escalation – pure and deterministic (same elapsed time → same phase).
 * Every `ENDLESS_PHASE_MS` the phase index rises: more spawns, faster birds, shorter
 * gaps between random events. Values are clamped at `ENDLESS_MAX_PHASE`.
 */

export const ENDLESS_PHASE_MS = 20_000;
export const ENDLESS_MAX_PHASE = 12;
export const ENDLESS_EVENT_GAP_BASE_MS = 22_000;
export const ENDLESS_EVENT_GAP_MIN_MS = 9_000;
export const ENDLESS_EVENT_GAP_STEP_MS = 1_200;

export interface EndlessPhase {
  readonly index: number;
  readonly spawnMult: number;
  readonly speedMult: number;
  /** Time between two random events (ms). */
  readonly eventGapMs: number;
  /** Fraction of the base round used as `progress` (0..1) – drives spawn phases. */
  readonly progress: number;
}

/** Phase for an elapsed time (ms). Negative input is treated as 0. */
export function endlessPhase(elapsedMs: number, baseRoundMs: number): EndlessPhase {
  const elapsed = Math.max(0, elapsedMs);
  const index = Math.min(ENDLESS_MAX_PHASE, Math.floor(elapsed / ENDLESS_PHASE_MS));
  return {
    index,
    spawnMult: 1 + index * 0.12,
    speedMult: 1 + index * 0.04,
    eventGapMs: Math.max(
      ENDLESS_EVENT_GAP_MIN_MS,
      ENDLESS_EVENT_GAP_BASE_MS - index * ENDLESS_EVENT_GAP_STEP_MS,
    ),
    progress: Math.min(1, elapsed / Math.max(1, baseRoundMs * 2)),
  };
}

/** True when the next random event is due (last event ended `lastEventEndMs` on the clock). */
export function endlessEventDue(
  elapsedMs: number,
  lastEventEndMs: number,
  baseRoundMs: number,
): boolean {
  const phase = endlessPhase(elapsedMs, baseRoundMs);
  return elapsedMs >= lastEventEndMs + phase.eventGapMs;
}
