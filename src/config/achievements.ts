/**
 * Achievement catalogue: every condition is a pure function over the round statistics,
 * the cumulative (lifetime) statistics and a small round context. Texts live in the
 * locales (`ach.<id>.name` / `ach.<id>.desc`).
 */
import type { Rank } from './balancing';
import { EVENT_IDS } from './events';
import { MAP_IDS, type MapId } from './maps';
import { MODE_IDS, type ModeId } from './modes';
import { TARGET_TYPE_IDS } from './targets';
import type { Stats } from '../core/save';
import type { TranslationKey } from '../core/i18n';
import { accuracyOf, rankIndex } from '../game/logic/progression';
import type { RoundStats } from '../game/logic/roundResult';

export interface AchievementContext {
  /** Statistics of the round that just ended. */
  readonly stats: RoundStats;
  /** Lifetime statistics including the current round. */
  readonly cumulative: Stats;
  readonly mode: ModeId;
  readonly map: MapId;
  readonly rank: Rank;
  /** Number of secret props placed on the map. */
  readonly hiddenTotal: number;
}

export interface AchievementDef {
  readonly id: string;
  readonly nameKey: TranslationKey;
  readonly descKey: TranslationKey;
  readonly test: (ctx: AchievementContext) => boolean;
}

const atLeastRank = (rank: Rank, min: Rank): boolean => rankIndex(rank) >= rankIndex(min);
const hasHit = (hitsByTarget: Readonly<Record<string, number>>, id: string): number =>
  hitsByTarget[id] ?? 0;
const hitsAll = (keys: readonly string[], record: Readonly<Record<string, number>>): boolean =>
  keys.every((key) => (record[key] ?? 0) > 0);

export const ACHIEVEMENTS: readonly AchievementDef[] = [
  // --- first steps -----------------------------------------------------------------------
  {
    id: 'firstBlood',
    nameKey: 'ach.firstBlood.name',
    descKey: 'ach.firstBlood.desc',
    test: ({ stats }) => stats.hits >= 1,
  },
  {
    id: 'firstRound',
    nameKey: 'ach.firstRound.name',
    descKey: 'ach.firstRound.desc',
    test: ({ cumulative }) => cumulative.roundsPlayed >= 1,
  },
  {
    id: 'firstSecret',
    nameKey: 'ach.firstSecret.name',
    descKey: 'ach.firstSecret.desc',
    test: ({ cumulative }) => cumulative.hiddenFound >= 1,
  },
  // --- accuracy ---------------------------------------------------------------------------
  {
    id: 'sharpshooter',
    nameKey: 'ach.sharpshooter.name',
    descKey: 'ach.sharpshooter.desc',
    test: ({ stats }) => stats.hits + stats.misses >= 20 && accuracyOf(stats) >= 0.8,
  },
  {
    id: 'deadeye',
    nameKey: 'ach.deadeye.name',
    descKey: 'ach.deadeye.desc',
    test: ({ stats }) => stats.hits + stats.misses >= 30 && accuracyOf(stats) >= 0.95,
  },
  {
    id: 'streak20',
    nameKey: 'ach.streak20.name',
    descKey: 'ach.streak20.desc',
    test: ({ stats }) => stats.bestHitStreak >= 20,
  },
  {
    id: 'streak50',
    nameKey: 'ach.streak50.name',
    descKey: 'ach.streak50.desc',
    test: ({ stats }) => stats.bestHitStreak >= 50,
  },
  // --- precision --------------------------------------------------------------------------
  {
    id: 'perfect5',
    nameKey: 'ach.perfect5.name',
    descKey: 'ach.perfect5.desc',
    test: ({ stats }) => stats.bestPerfectStreak >= 5,
  },
  {
    id: 'perfect10',
    nameKey: 'ach.perfect10.name',
    descKey: 'ach.perfect10.desc',
    test: ({ stats }) => stats.bestPerfectStreak >= 10,
  },
  {
    id: 'perfect100',
    nameKey: 'ach.perfect100.name',
    descKey: 'ach.perfect100.desc',
    test: ({ cumulative }) => cumulative.perfectHits >= 100,
  },
  // --- swarms & target variety --------------------------------------------------------------
  {
    id: 'swarm6',
    nameKey: 'ach.swarm6.name',
    descKey: 'ach.swarm6.desc',
    test: ({ stats }) => hasHit(stats.hitsByTarget, 'schwarmvogel') >= 6,
  },
  {
    id: 'zooKeeper',
    nameKey: 'ach.zooKeeper.name',
    descKey: 'ach.zooKeeper.desc',
    test: ({ stats }) => hitsAll(TARGET_TYPE_IDS, stats.hitsByTarget),
  },
  {
    id: 'hits1000',
    nameKey: 'ach.hits1000.name',
    descKey: 'ach.hits1000.desc',
    test: ({ cumulative }) => cumulative.hits >= 1000,
  },
  {
    id: 'hits5000',
    nameKey: 'ach.hits5000.name',
    descKey: 'ach.hits5000.desc',
    test: ({ cumulative }) => cumulative.hits >= 5000,
  },
  // --- bosses & chains ----------------------------------------------------------------------
  {
    id: 'bossSlayer',
    nameKey: 'ach.bossSlayer.name',
    descKey: 'ach.bossSlayer.desc',
    test: ({ stats }) => stats.bossesDefeated >= 1,
  },
  {
    id: 'bossFlawless',
    nameKey: 'ach.bossFlawless.name',
    descKey: 'ach.bossFlawless.desc',
    test: ({ stats }) => stats.bossNoMiss,
  },
  {
    id: 'bossHunter',
    nameKey: 'ach.bossHunter.name',
    descKey: 'ach.bossHunter.desc',
    test: ({ cumulative }) => cumulative.bossesDefeated >= 10,
  },
  {
    id: 'chain5',
    nameKey: 'ach.chain5.name',
    descKey: 'ach.chain5.desc',
    test: ({ stats }) => stats.bestChainSteps >= 5,
  },
  {
    id: 'chainComplete',
    nameKey: 'ach.chainComplete.name',
    descKey: 'ach.chainComplete.desc',
    test: ({ stats }) => stats.chainsCompleted >= 1,
  },
  // --- events, secrets & weather ---------------------------------------------------------
  {
    id: 'hiddenAll',
    nameKey: 'ach.hiddenAll.name',
    descKey: 'ach.hiddenAll.desc',
    test: ({ stats, hiddenTotal }) => hiddenTotal > 0 && stats.hiddenFound >= hiddenTotal,
  },
  {
    id: 'goldenStorm',
    nameKey: 'ach.goldenStorm.name',
    descKey: 'ach.goldenStorm.desc',
    test: ({ stats }) => stats.goldenInStorm,
  },
  {
    id: 'stormChaser',
    nameKey: 'ach.stormChaser.name',
    descKey: 'ach.stormChaser.desc',
    test: ({ stats }) => stats.eventsSeen.includes('thunderstorm'),
  },
  {
    id: 'eventAll',
    nameKey: 'ach.eventAll.name',
    descKey: 'ach.eventAll.desc',
    test: ({ cumulative }) => EVENT_IDS.every((id) => cumulative.eventsSeen.includes(id)),
  },
  // --- combos & score ----------------------------------------------------------------------
  {
    id: 'combo25',
    nameKey: 'ach.combo25.name',
    descKey: 'ach.combo25.desc',
    test: ({ stats }) => stats.bestCombo >= 25,
  },
  {
    id: 'combo100',
    nameKey: 'ach.combo100.name',
    descKey: 'ach.combo100.desc',
    test: ({ stats }) => stats.bestCombo >= 100,
  },
  {
    id: 'score10k',
    nameKey: 'ach.score10k.name',
    descKey: 'ach.score10k.desc',
    test: ({ stats }) => stats.score >= 10_000,
  },
  // --- ranks & dedication ------------------------------------------------------------------
  {
    id: 'firstS',
    nameKey: 'ach.firstS.name',
    descKey: 'ach.firstS.desc',
    test: ({ rank }) => atLeastRank(rank, 'S'),
  },
  {
    id: 'firstSSS',
    nameKey: 'ach.firstSSS.name',
    descKey: 'ach.firstSSS.desc',
    test: ({ rank }) => rank === 'SSS',
  },
  {
    id: 'rounds10',
    nameKey: 'ach.rounds10.name',
    descKey: 'ach.rounds10.desc',
    test: ({ cumulative }) => cumulative.roundsPlayed >= 10,
  },
  {
    id: 'rounds50',
    nameKey: 'ach.rounds50.name',
    descKey: 'ach.rounds50.desc',
    test: ({ cumulative }) => cumulative.roundsPlayed >= 50,
  },
  {
    id: 'everyMap',
    nameKey: 'ach.everyMap.name',
    descKey: 'ach.everyMap.desc',
    test: ({ cumulative }) => hitsAll(MAP_IDS, cumulative.roundsByMap),
  },
  {
    id: 'everyMode',
    nameKey: 'ach.everyMode.name',
    descKey: 'ach.everyMode.desc',
    test: ({ cumulative }) => hitsAll(MODE_IDS, cumulative.roundsByMode),
  },
];

export const ACHIEVEMENT_BY_ID: ReadonlyMap<string, AchievementDef> = new Map(
  ACHIEVEMENTS.map((achievement) => [achievement.id, achievement]),
);
