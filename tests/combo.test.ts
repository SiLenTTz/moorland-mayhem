import { describe, expect, it } from 'vitest';
import { COMBO } from '../src/config/balancing';
import {
  COMBO_MAX_MULTIPLIER,
  COMBO_SALVAGE_THRESHOLD,
  COMBO_STEP,
  Combo,
  comboMultiplierFor,
} from '../src/game/logic/combo';

describe('Combo', () => {
  it('starts idle with multiplier 1', () => {
    const combo = new Combo();
    expect(combo.state).toMatchObject({ count: 0, multiplier: 1, phase: 'idle', fraction: 0 });
  });

  it('increments on hits and steps the multiplier every COMBO_STEP hits', () => {
    const combo = new Combo();
    for (let i = 1; i <= COMBO_STEP; i += 1) combo.hit(false);
    expect(combo.state.count).toBe(COMBO_STEP);
    expect(combo.state.multiplier).toBe(2);
    expect(combo.state.phase).toBe('window');
    expect(combo.state.timeLeftMs).toBe(COMBO.comboWindowMs);
    expect(combo.state.fraction).toBe(1);
  });

  it('caps the multiplier', () => {
    const combo = new Combo();
    for (let i = 0; i < 100; i += 1) combo.hit(false);
    expect(combo.multiplier).toBe(COMBO_MAX_MULTIPLIER);
    expect(comboMultiplierFor(999)).toBe(COMBO_MAX_MULTIPLIER);
  });

  it('tracks perfect streaks and resets them on a normal hit', () => {
    const combo = new Combo();
    combo.hit(true);
    combo.hit(true);
    expect(combo.state.perfectStreak).toBe(2);
    expect(combo.state.noMissStreak).toBe(2);
    combo.hit(false);
    expect(combo.state.perfectStreak).toBe(0);
    expect(combo.state.noMissStreak).toBe(3);
  });

  it('resets below the salvage threshold on a miss', () => {
    const combo = new Combo();
    for (let i = 0; i < COMBO_SALVAGE_THRESHOLD - 1; i += 1) combo.hit(false);
    combo.miss();
    expect(combo.state.count).toBe(0);
    expect(combo.state.multiplier).toBe(1);
    expect(combo.state.phase).toBe('idle');
  });

  it('only halves the combo on a miss at >= 10', () => {
    const combo = new Combo();
    for (let i = 0; i < 12; i += 1) combo.hit(false);
    const state = combo.miss();
    expect(state.count).toBe(6);
    expect(state.multiplier).toBe(2);
    expect(state.phase).toBe('window');
  });

  it('drains the window slowly and then decays stage by stage', () => {
    const combo = new Combo();
    for (let i = 0; i < 10; i += 1) combo.hit(false);
    combo.update(COMBO.comboWindowMs - 10);
    expect(combo.currentPhase).toBe('window');
    expect(combo.state.fraction).toBeCloseTo(10 / COMBO.comboWindowMs, 5);
    combo.update(10);
    expect(combo.currentPhase).toBe('decay');
    expect(combo.currentCount).toBe(10);
    combo.update(COMBO.comboDecayMs);
    expect(combo.currentCount).toBe(5);
    combo.update(COMBO.comboDecayMs);
    expect(combo.currentCount).toBe(0);
    expect(combo.currentPhase).toBe('idle');
  });

  it('a hit during decay restores the full window but keeps the reduced count', () => {
    const combo = new Combo();
    for (let i = 0; i < 10; i += 1) combo.hit(false);
    combo.update(COMBO.comboWindowMs);
    combo.update(COMBO.comboDecayMs);
    expect(combo.currentCount).toBe(5);
    const state = combo.hit(true);
    expect(state.count).toBe(6);
    expect(state.phase).toBe('window');
    expect(state.timeLeftMs).toBe(COMBO.comboWindowMs);
  });

  it('ignores time while idle', () => {
    const combo = new Combo();
    combo.update(10_000);
    expect(combo.state.phase).toBe('idle');
    expect(combo.state.count).toBe(0);
  });
});
