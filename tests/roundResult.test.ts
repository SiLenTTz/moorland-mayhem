import { describe, expect, it } from 'vitest';
import { noteHitStats } from '../src/game/logic/roundTrackers';
import { createRoundStats } from '../src/game/logic/roundResult';

describe('createRoundStats', () => {
  it('starts with neutral hit-detail defaults', () => {
    const stats = createRoundStats();
    expect(stats.bestHitPoints).toBe(0);
    expect(stats.bestHitTarget).toBeNull();
    expect(stats.reactionMsSum).toBe(0);
    expect(stats.hits).toBe(0);
  });
});

describe('noteHitStats', () => {
  it('records the first hit as best hit and sums reaction time', () => {
    const stats = createRoundStats();
    noteHitStats(stats, 100, 'moorflatterer', 820);
    expect(stats.bestHitPoints).toBe(100);
    expect(stats.bestHitTarget).toBe('moorflatterer');
    expect(stats.reactionMsSum).toBe(820);
  });

  it('keeps the better hit when a weaker one follows', () => {
    const stats = createRoundStats();
    noteHitStats(stats, 100, 'moorflatterer', 820);
    noteHitStats(stats, 50, 'schnellfeder', 300);
    expect(stats.bestHitPoints).toBe(100);
    expect(stats.bestHitTarget).toBe('moorflatterer');
    expect(stats.reactionMsSum).toBe(1120);
  });

  it('replaces the best hit on a higher score and yields the average reaction', () => {
    const stats = createRoundStats();
    noteHitStats(stats, 100, 'moorflatterer', 800);
    noteHitStats(stats, 250, 'goldschnabel', 400);
    stats.hits = 2;
    expect(stats.bestHitPoints).toBe(250);
    expect(stats.bestHitTarget).toBe('goldschnabel');
    expect(stats.reactionMsSum / stats.hits).toBe(600);
  });

  it('ignores negative and rounds fractional reaction times', () => {
    const stats = createRoundStats();
    noteHitStats(stats, 10, 'moorflatterer', -5);
    noteHitStats(stats, 10, 'moorflatterer', 123.6);
    expect(stats.bestHitTarget).toBe('moorflatterer');
    expect(stats.reactionMsSum).toBe(124);
  });
});
