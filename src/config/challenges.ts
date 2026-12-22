/**
 * Challenges: goals with a progress counter over the lifetime statistics. `scope: 'total'`
 * counts everything ever done (progress = cumulative value), `scope: 'best'` tracks the
 * best single-round value (progress = lifetime maximum). Texts: `chal.<id>.name/desc`.
 */
import type { Stats } from '../core/save';
import type { TranslationKey } from '../core/i18n';

export type ChallengeScope = 'total' | 'best';

export interface ChallengeDef {
  readonly id: string;
  readonly nameKey: TranslationKey;
  readonly descKey: TranslationKey;
  readonly goal: number;
  readonly scope: ChallengeScope;
  /** Lifetime counter the progress is read from. */
  readonly counter: (stats: Stats) => number;
}

const byTarget =
  (id: string) =>
  (stats: Stats): number =>
    stats.hitsByTarget[id] ?? 0;
const byMap =
  (id: string) =>
  (stats: Stats): number =>
    stats.roundsByMap[id] ?? 0;
const byMode =
  (id: string) =>
  (stats: Stats): number =>
    stats.roundsByMode[id] ?? 0;

export const CHALLENGES: readonly ChallengeDef[] = [
  {
    id: 'hits200',
    nameKey: 'chal.hits200.name',
    descKey: 'chal.hits200.desc',
    goal: 200,
    scope: 'total',
    counter: (s) => s.hits,
  },
  {
    id: 'perfect50',
    nameKey: 'chal.perfect50.name',
    descKey: 'chal.perfect50.desc',
    goal: 50,
    scope: 'total',
    counter: (s) => s.perfectHits,
  },
  {
    id: 'rounds10',
    nameKey: 'chal.rounds10.name',
    descKey: 'chal.rounds10.desc',
    goal: 10,
    scope: 'total',
    counter: (s) => s.roundsPlayed,
  },
  {
    id: 'combo30',
    nameKey: 'chal.combo30.name',
    descKey: 'chal.combo30.desc',
    goal: 30,
    scope: 'best',
    counter: (s) => s.bestCombo,
  },
  {
    id: 'streak15',
    nameKey: 'chal.streak15.name',
    descKey: 'chal.streak15.desc',
    goal: 15,
    scope: 'best',
    counter: (s) => s.bestHitStreak,
  },
  {
    id: 'perfectStreak5',
    nameKey: 'chal.perfectStreak5.name',
    descKey: 'chal.perfectStreak5.desc',
    goal: 5,
    scope: 'best',
    counter: (s) => s.bestPerfectStreak,
  },
  {
    id: 'boss5',
    nameKey: 'chal.boss5.name',
    descKey: 'chal.boss5.desc',
    goal: 5,
    scope: 'total',
    counter: (s) => s.bossesDefeated,
  },
  {
    id: 'chain3',
    nameKey: 'chal.chain3.name',
    descKey: 'chal.chain3.desc',
    goal: 3,
    scope: 'total',
    counter: (s) => s.chainsCompleted,
  },
  {
    id: 'score5k',
    nameKey: 'chal.score5k.name',
    descKey: 'chal.score5k.desc',
    goal: 5000,
    scope: 'best',
    counter: (s) => s.bestScore,
  },
  {
    id: 'hidden10',
    nameKey: 'chal.hidden10.name',
    descKey: 'chal.hidden10.desc',
    goal: 10,
    scope: 'total',
    counter: (s) => s.hiddenFound,
  },
  {
    id: 'golden10',
    nameKey: 'chal.golden10.name',
    descKey: 'chal.golden10.desc',
    goal: 10,
    scope: 'total',
    counter: byTarget('goldschnabel'),
  },
  {
    id: 'swarm25',
    nameKey: 'chal.swarm25.name',
    descKey: 'chal.swarm25.desc',
    goal: 25,
    scope: 'total',
    counter: byTarget('schwarmvogel'),
  },
  {
    id: 'daily3',
    nameKey: 'chal.daily3.name',
    descKey: 'chal.daily3.desc',
    goal: 3,
    scope: 'total',
    counter: byMode('daily'),
  },
  {
    id: 'sturmklippen5',
    nameKey: 'chal.sturmklippen5.name',
    descKey: 'chal.sturmklippen5.desc',
    goal: 5,
    scope: 'total',
    counter: byMap('sturmklippen'),
  },
];

export const CHALLENGE_BY_ID: ReadonlyMap<string, ChallengeDef> = new Map(
  CHALLENGES.map((challenge) => [challenge.id, challenge]),
);
