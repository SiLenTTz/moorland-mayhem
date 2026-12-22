import { describe, expect, it } from 'vitest';
import {
  ENDLESS_EVENT_GAP_BASE_MS,
  ENDLESS_EVENT_GAP_MIN_MS,
  ENDLESS_MAX_PHASE,
  ENDLESS_PHASE_MS,
  endlessEventDue,
  endlessPhase,
} from '../src/game/logic/endless';
import { MODES } from '../src/config/modes';

const BASE = 60_000;

describe('endless escalation', () => {
  it('starts in phase 0 with neutral multipliers', () => {
    const phase = endlessPhase(0, BASE);
    expect(phase.index).toBe(0);
    expect(phase.spawnMult).toBe(1);
    expect(phase.speedMult).toBe(1);
    expect(phase.progress).toBe(0);
  });

  it('escalates the phase every 20 s and saturates at the maximum phase', () => {
    expect(endlessPhase(ENDLESS_PHASE_MS - 1, BASE).index).toBe(0);
    expect(endlessPhase(ENDLESS_PHASE_MS, BASE).index).toBe(1);
    expect(endlessPhase(ENDLESS_PHASE_MS * 5, BASE).index).toBe(5);
    const far = endlessPhase(ENDLESS_PHASE_MS * (ENDLESS_MAX_PHASE + 10), BASE);
    expect(far.index).toBe(ENDLESS_MAX_PHASE);
    expect(endlessPhase(far.index * ENDLESS_PHASE_MS + 123_456, BASE)).toEqual(far);
  });

  it('spawn and speed multipliers never decrease and never exceed the final phase', () => {
    let previous = endlessPhase(0, BASE);
    for (
      let t = ENDLESS_PHASE_MS;
      t <= ENDLESS_PHASE_MS * (ENDLESS_MAX_PHASE + 2);
      t += ENDLESS_PHASE_MS
    ) {
      const phase = endlessPhase(t, BASE);
      expect(phase.spawnMult).toBeGreaterThanOrEqual(previous.spawnMult);
      expect(phase.speedMult).toBeGreaterThanOrEqual(previous.speedMult);
      expect(phase.spawnMult).toBeLessThanOrEqual(3);
      expect(phase.speedMult).toBeLessThanOrEqual(3);
      previous = phase;
    }
    expect(previous.spawnMult).toBeGreaterThan(1);
  });

  it('shortens the event gap over time but never below the minimum', () => {
    const gaps = [0, 1, 3, ENDLESS_MAX_PHASE].map(
      (p) => endlessPhase(p * ENDLESS_PHASE_MS, BASE).eventGapMs,
    );
    for (let i = 1; i < gaps.length; i += 1)
      expect(gaps[i] ?? 0).toBeLessThanOrEqual(gaps[i - 1] ?? 0);
    expect(gaps.at(-1)).toBe(ENDLESS_EVENT_GAP_MIN_MS);
    expect(endlessPhase(ENDLESS_PHASE_MS * 50, BASE).eventGapMs).toBe(ENDLESS_EVENT_GAP_MIN_MS);
  });

  it('event planner is deterministic; once due it stays due (gap shrinks with the phase)', () => {
    const lastEnd = 30_000;
    expect(endlessEventDue(lastEnd, lastEnd, BASE)).toBe(false);
    expect(endlessEventDue(10_000, 0, BASE)).toBe(false);
    let firstDue = -1;
    for (let now = lastEnd; now <= lastEnd + 30_000; now += 100) {
      const due = endlessEventDue(now, lastEnd, BASE);
      if (due && firstDue < 0) firstDue = now;
      if (firstDue >= 0) expect(due, `t=${now}`).toBe(true);
    }
    expect(firstDue).toBeGreaterThanOrEqual(lastEnd + ENDLESS_EVENT_GAP_MIN_MS);
    expect(firstDue).toBeLessThanOrEqual(lastEnd + ENDLESS_EVENT_GAP_BASE_MS);
    // the boundary is exact: one millisecond earlier the event is not due yet
    expect(endlessEventDue(firstDue - 1, lastEnd, BASE)).toBe(false);
    expect(endlessEventDue(firstDue, lastEnd, BASE)).toBe(true);
    for (const t of [0, 1_000, 45_000, 600_000]) {
      expect(endlessEventDue(t, lastEnd, BASE)).toBe(endlessEventDue(t, lastEnd, BASE));
      expect(endlessPhase(t, BASE)).toEqual(endlessPhase(t, BASE));
    }
  });

  it('is only used by the endless mode (others have a fixed duration)', () => {
    expect(MODES.endless.endless).toBe(true);
    expect(MODES.endless.durationMs).toBeNull();
    for (const id of ['classic', 'blitz', 'precision', 'daily', 'zen'] as const) {
      expect(MODES[id].endless).toBe(false);
      expect(MODES[id].durationMs).not.toBeNull();
    }
  });
});
