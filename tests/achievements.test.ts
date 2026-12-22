import { describe, expect, it } from 'vitest';
import {
  ACHIEVEMENTS,
  ACHIEVEMENT_BY_ID,
  type AchievementContext,
} from '../src/config/achievements';
import { CHALLENGES, CHALLENGE_BY_ID } from '../src/config/challenges';
import { EVENT_IDS } from '../src/config/events';
import { MAP_IDS } from '../src/config/maps';
import { MODE_IDS } from '../src/config/modes';
import { TARGET_TYPE_IDS } from '../src/config/targets';
import { de } from '../src/core/locales/de';
import { en } from '../src/core/locales/en';
import { createDefaultStats } from '../src/core/save';
import {
  evaluateAchievements,
  markAchievements,
  updateChallenges,
} from '../src/game/logic/achievements';
import { createRoundStats } from '../src/game/logic/roundResult';

const ctx = (overrides: Partial<AchievementContext> = {}): AchievementContext => ({
  stats: createRoundStats(),
  cumulative: createDefaultStats(),
  mode: 'classic',
  map: 'nebelmoor',
  rank: 'D',
  hiddenTotal: 0,
  ...overrides,
});
const round = (overrides: Partial<ReturnType<typeof createRoundStats>> = {}) => ({
  ...createRoundStats(),
  ...overrides,
});
const evaluate = (
  context: AchievementContext,
  unlocked: Record<string, { unlockedAt: string }> = {},
) => new Set(evaluateAchievements(unlocked, context));

describe('achievements catalogue', () => {
  it('defines at least 20 achievements with unique ids and texts in both languages', () => {
    expect(ACHIEVEMENTS.length).toBeGreaterThanOrEqual(20);
    const ids = ACHIEVEMENTS.map((achievement) => achievement.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(ACHIEVEMENT_BY_ID.size).toBe(ids.length);
    for (const def of ACHIEVEMENTS) {
      expect(def.nameKey in de, def.id).toBe(true);
      expect(def.descKey in de, def.id).toBe(true);
      expect(en[def.nameKey]?.length ?? 0).toBeGreaterThan(0);
      expect(en[def.descKey]?.length ?? 0).toBeGreaterThan(0);
    }
  });

  it('defines at least 10 challenges with unique ids, goals and texts', () => {
    expect(CHALLENGES.length).toBeGreaterThanOrEqual(10);
    const ids = CHALLENGES.map((challenge) => challenge.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(CHALLENGE_BY_ID.size).toBe(ids.length);
    for (const def of CHALLENGES) {
      expect(def.goal).toBeGreaterThan(0);
      expect(def.nameKey in de, def.id).toBe(true);
      expect(def.descKey in en, def.id).toBe(true);
    }
  });
});

describe('achievements conditions', () => {
  it('streak20: 20 hits without a miss (positive and negative)', () => {
    expect(evaluate(ctx({ stats: round({ bestHitStreak: 20 }) })).has('streak20')).toBe(true);
    expect(evaluate(ctx({ stats: round({ bestHitStreak: 19 }) })).has('streak20')).toBe(false);
  });

  it('sharpshooter: at least 80% accuracy over 20+ shots', () => {
    expect(evaluate(ctx({ stats: round({ hits: 16, misses: 4 }) })).has('sharpshooter')).toBe(true);
    expect(evaluate(ctx({ stats: round({ hits: 15, misses: 5 }) })).has('sharpshooter')).toBe(
      false,
    );
    expect(evaluate(ctx({ stats: round({ hits: 10, misses: 0 }) })).has('sharpshooter')).toBe(
      false,
    );
    expect(evaluate(ctx({ stats: round({ hits: 28, misses: 2 }) })).has('deadeye')).toBe(false);
    expect(evaluate(ctx({ stats: round({ hits: 30, misses: 0 }) })).has('deadeye')).toBe(true);
  });

  it('perfect5: 5 perfect hits in a row', () => {
    expect(evaluate(ctx({ stats: round({ bestPerfectStreak: 5 }) })).has('perfect5')).toBe(true);
    expect(evaluate(ctx({ stats: round({ bestPerfectStreak: 4 }) })).has('perfect5')).toBe(false);
  });

  it('bossFlawless requires a defeat without any miss; bossSlayer only a defeat', () => {
    const slain = round({ bossesDefeated: 1 });
    expect(evaluate(ctx({ stats: slain })).has('bossSlayer')).toBe(true);
    expect(evaluate(ctx({ stats: slain })).has('bossFlawless')).toBe(false);
    expect(
      evaluate(ctx({ stats: round({ bossesDefeated: 1, bossNoMiss: true }) })).has('bossFlawless'),
    ).toBe(true);
  });

  it('hiddenAll: every secret of the map must be found (and the map must have one)', () => {
    expect(
      evaluate(ctx({ stats: round({ hiddenFound: 2 }), hiddenTotal: 2 })).has('hiddenAll'),
    ).toBe(true);
    expect(
      evaluate(ctx({ stats: round({ hiddenFound: 1 }), hiddenTotal: 2 })).has('hiddenAll'),
    ).toBe(false);
    expect(
      evaluate(ctx({ stats: round({ hiddenFound: 0 }), hiddenTotal: 0 })).has('hiddenAll'),
    ).toBe(false);
    expect(
      evaluate(ctx({ cumulative: { ...createDefaultStats(), hiddenFound: 1 } })).has('firstSecret'),
    ).toBe(true);
  });

  it('chain5: chain reaction with 5 stations; chainComplete needs a finished chain', () => {
    expect(evaluate(ctx({ stats: round({ bestChainSteps: 5 }) })).has('chain5')).toBe(true);
    expect(evaluate(ctx({ stats: round({ bestChainSteps: 4 }) })).has('chain5')).toBe(false);
    expect(
      evaluate(ctx({ stats: round({ bestChainSteps: 3, chainsCompleted: 1 }) })).has(
        'chainComplete',
      ),
    ).toBe(true);
  });

  it('firstS / firstSSS use the rank order', () => {
    expect(evaluate(ctx({ rank: 'S' })).has('firstS')).toBe(true);
    expect(evaluate(ctx({ rank: 'SS' })).has('firstS')).toBe(true);
    expect(evaluate(ctx({ rank: 'A' })).has('firstS')).toBe(false);
    expect(evaluate(ctx({ rank: 'SSS' })).has('firstSSS')).toBe(true);
    expect(evaluate(ctx({ rank: 'SS' })).has('firstSSS')).toBe(false);
  });

  it('hits1000 and bossHunter read the cumulative statistics', () => {
    const almost = { ...createDefaultStats(), hits: 999, bossesDefeated: 9 };
    expect(evaluate(ctx({ cumulative: almost })).has('hits1000')).toBe(false);
    expect(evaluate(ctx({ cumulative: almost })).has('bossHunter')).toBe(false);
    const reached = { ...almost, hits: 1000, bossesDefeated: 10 };
    expect(evaluate(ctx({ cumulative: reached })).has('hits1000')).toBe(true);
    expect(evaluate(ctx({ cumulative: reached })).has('bossHunter')).toBe(true);
  });

  it('goldenStorm and zooKeeper inspect per-target hits', () => {
    const hitsByTarget: Record<string, number> = {};
    for (const id of TARGET_TYPE_IDS) hitsByTarget[id] = id === 'schwarmvogel' ? 6 : 1;
    const stats = round({ hitsByTarget, goldenInStorm: true });
    const result = evaluate(ctx({ stats }));
    expect(result.has('goldenStorm')).toBe(true);
    expect(result.has('zooKeeper')).toBe(true);
    expect(result.has('swarm6')).toBe(true);
    const partial = { ...hitsByTarget };
    delete partial.sturmvogel;
    expect(evaluate(ctx({ stats: round({ hitsByTarget: partial }) })).has('zooKeeper')).toBe(false);
  });

  it('eventAll / everyMap / everyMode need the complete set', () => {
    const cumulative = {
      ...createDefaultStats(),
      eventsSeen: [...EVENT_IDS],
      roundsByMap: Object.fromEntries(MAP_IDS.map((id) => [id, 1])),
      roundsByMode: Object.fromEntries(MODE_IDS.map((id) => [id, 1])),
    };
    const result = evaluate(ctx({ cumulative }));
    expect(result.has('eventAll')).toBe(true);
    expect(result.has('everyMap')).toBe(true);
    expect(result.has('everyMode')).toBe(true);
    const missingOne = { ...cumulative, eventsSeen: EVENT_IDS.slice(1) };
    expect(evaluate(ctx({ cumulative: missingOne })).has('eventAll')).toBe(false);
  });

  it('combo25 / score10k / rounds10 thresholds', () => {
    expect(
      evaluate(
        ctx({
          stats: round({ bestCombo: 25, score: 10_000 }),
          cumulative: { ...createDefaultStats(), roundsPlayed: 10 },
        }),
      ).has('combo25'),
    ).toBe(true);
    expect(
      evaluate(
        ctx({
          stats: round({ bestCombo: 24, score: 9_999 }),
          cumulative: { ...createDefaultStats(), roundsPlayed: 9 },
        }),
      ).has('combo25'),
    ).toBe(false);
  });
});

describe('achievements state transitions', () => {
  it('never reports an already unlocked achievement again', () => {
    const context = ctx({ stats: round({ hits: 1 }) });
    const first = evaluateAchievements({}, context);
    expect(first).toContain('firstBlood');
    const unlocked = markAchievements({}, first, '2026-12-22T10:00:00.000Z');
    expect(unlocked.firstBlood?.unlockedAt).toBe('2026-12-22T10:00:00.000Z');
    expect(evaluateAchievements(unlocked, context)).toEqual([]);
    // markAchievements keeps the first unlock date
    expect(markAchievements(unlocked, ['firstBlood'], '2027-01-01')?.firstBlood?.unlockedAt).toBe(
      '2026-12-22T10:00:00.000Z',
    );
  });

  it('is deterministic (same context → same result in catalogue order)', () => {
    const context = ctx({
      stats: round({ hits: 30, misses: 0, bestHitStreak: 30, bestCombo: 40 }),
    });
    expect(evaluateAchievements({}, context)).toEqual(evaluateAchievements({}, context));
    const ids = evaluateAchievements({}, context);
    const order = ACHIEVEMENTS.map((achievement) => achievement.id);
    expect(ids).toEqual([...ids].sort((a, b) => order.indexOf(a) - order.indexOf(b)));
  });
});

describe('challenges progress', () => {
  it('advances counters, caps at the goal and completes exactly once', () => {
    const stats = { ...createDefaultStats(), hits: 150 };
    const first = updateChallenges({}, stats, '2026-12-22');
    expect(first.state.hits200?.progress).toBe(150);
    expect(first.state.hits200?.completedAt).toBeNull();
    expect(first.newlyCompleted).not.toContain('hits200');

    const done = updateChallenges(first.state, { ...stats, hits: 260 }, '2026-12-23');
    expect(done.state.hits200?.progress).toBe(200);
    expect(done.state.hits200?.completedAt).toBe('2026-12-23');
    expect(done.newlyCompleted).toContain('hits200');

    const again = updateChallenges(done.state, { ...stats, hits: 900 }, '2026-12-24');
    expect(again.state.hits200?.completedAt).toBe('2026-12-23');
    expect(again.newlyCompleted).not.toContain('hits200');
  });

  it('progress never decreases', () => {
    const state = updateChallenges({}, { ...createDefaultStats(), bestCombo: 30 }, 'd1').state;
    expect(state.combo30?.progress).toBe(30);
    const lower = updateChallenges(state, { ...createDefaultStats(), bestCombo: 3 }, 'd2').state;
    expect(lower.combo30?.progress).toBe(30);
  });

  it('reads per-target, per-map and per-mode counters', () => {
    const stats = {
      ...createDefaultStats(),
      hitsByTarget: { goldschnabel: 10, schwarmvogel: 25 },
      roundsByMap: { sturmklippen: 5 },
      roundsByMode: { daily: 3 },
    };
    const result = updateChallenges({}, stats, '2026-12-22');
    expect(result.newlyCompleted).toEqual(
      expect.arrayContaining(['golden10', 'swarm25', 'daily3', 'sturmklippen5']),
    );
    expect(result.newlyCompleted).not.toContain('hits200');
  });
});
