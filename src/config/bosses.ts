/** Mini-boss definitions: armored tank, acrobat and illusionist. Pure data, no Phaser. */
import type { TranslationKey } from '../core/i18n';
import { MAP_IDS, type MapId } from './maps';

export const BOSS_IDS = ['brachvogelKoloss', 'blitzschwingen', 'nachtschatten'] as const;
export type BossId = (typeof BOSS_IDS)[number];

/** Movement pattern of a phase (the boss never attacks – it only dodges and soaks hits). */
export type BossPattern = 'hover' | 'sweep' | 'charge' | 'zigzag' | 'dive' | 'loop' | 'teleport';

export interface BossPhaseConfig {
  readonly nameKey: TranslationKey;
  readonly pattern: BossPattern;
  /** Movement speed multiplier (1 = base). */
  readonly speed: number;
  /** Armor stage shown in the HUD and used for the texture set. */
  readonly armorStage: number;
  /** Number of decoy illusions flying alongside (0 = none). */
  readonly decoys: number;
  /** Alpha flicker on the boss body. */
  readonly alphaFlicker: boolean;
}

export interface BossReward {
  readonly points: number;
  readonly bonusTimeMs: number;
  readonly feathers: number;
}

export interface BossSound {
  readonly intro: 'bossIntro';
  readonly phase: 'bossPhase';
  readonly defeat: 'bossDefeat';
}

export interface BossConfig {
  readonly id: BossId;
  readonly nameKey: TranslationKey;
  readonly titleKey: TranslationKey;
  readonly announceKey: TranslationKey;
  /** Total hits needed (spread evenly over the phases). */
  readonly hp: number;
  /** Hit radius in px. */
  readonly hitRadius: number;
  readonly frameWidth: number;
  readonly frameHeight: number;
  /** Fly-in duration. */
  readonly introMs: number;
  /** Outro duration (feather explosion). */
  readonly defeatMs: number;
  readonly phases: readonly BossPhaseConfig[];
  readonly reward: BossReward;
  readonly sound: BossSound;
  readonly maps: readonly MapId[];
}

export const BOSS_FRAMES = 4;

export const BOSSES: readonly BossConfig[] = [
  {
    id: 'brachvogelKoloss',
    nameKey: 'boss.brachvogelKoloss.name',
    titleKey: 'boss.brachvogelKoloss.title',
    announceKey: 'boss.brachvogelKoloss.announce',
    hp: 9,
    hitRadius: 46,
    frameWidth: 96,
    frameHeight: 72,
    introMs: 1_800,
    defeatMs: 1_100,
    phases: [
      {
        nameKey: 'boss.brachvogelKoloss.phase0',
        pattern: 'hover',
        speed: 0.8,
        armorStage: 3,
        decoys: 0,
        alphaFlicker: false,
      },
      {
        nameKey: 'boss.brachvogelKoloss.phase1',
        pattern: 'sweep',
        speed: 1,
        armorStage: 2,
        decoys: 0,
        alphaFlicker: false,
      },
      {
        nameKey: 'boss.brachvogelKoloss.phase2',
        pattern: 'charge',
        speed: 1.4,
        armorStage: 1,
        decoys: 0,
        alphaFlicker: false,
      },
    ],
    reward: { points: 1_500, bonusTimeMs: 4_000, feathers: 42 },
    sound: { intro: 'bossIntro', phase: 'bossPhase', defeat: 'bossDefeat' },
    maps: MAP_IDS,
  },
  {
    id: 'blitzschwingen',
    nameKey: 'boss.blitzschwingen.name',
    titleKey: 'boss.blitzschwingen.title',
    announceKey: 'boss.blitzschwingen.announce',
    hp: 6,
    hitRadius: 34,
    frameWidth: 80,
    frameHeight: 64,
    introMs: 1_500,
    defeatMs: 1_000,
    phases: [
      {
        nameKey: 'boss.blitzschwingen.phase0',
        pattern: 'zigzag',
        speed: 1,
        armorStage: 1,
        decoys: 0,
        alphaFlicker: false,
      },
      {
        nameKey: 'boss.blitzschwingen.phase1',
        pattern: 'dive',
        speed: 1.2,
        armorStage: 1,
        decoys: 0,
        alphaFlicker: false,
      },
      {
        nameKey: 'boss.blitzschwingen.phase2',
        pattern: 'loop',
        speed: 1.5,
        armorStage: 1,
        decoys: 0,
        alphaFlicker: false,
      },
    ],
    reward: { points: 1_200, bonusTimeMs: 3_000, feathers: 32 },
    sound: { intro: 'bossIntro', phase: 'bossPhase', defeat: 'bossDefeat' },
    maps: MAP_IDS,
  },
  {
    id: 'nachtschatten',
    nameKey: 'boss.nachtschatten.name',
    titleKey: 'boss.nachtschatten.title',
    announceKey: 'boss.nachtschatten.announce',
    hp: 6,
    hitRadius: 40,
    frameWidth: 88,
    frameHeight: 66,
    introMs: 1_600,
    defeatMs: 1_000,
    phases: [
      {
        nameKey: 'boss.nachtschatten.phase0',
        pattern: 'sweep',
        speed: 0.9,
        armorStage: 1,
        decoys: 2,
        alphaFlicker: true,
      },
      {
        nameKey: 'boss.nachtschatten.phase1',
        pattern: 'teleport',
        speed: 1,
        armorStage: 1,
        decoys: 2,
        alphaFlicker: true,
      },
      {
        nameKey: 'boss.nachtschatten.phase2',
        pattern: 'hover',
        speed: 1.3,
        armorStage: 1,
        decoys: 2,
        alphaFlicker: true,
      },
    ],
    reward: { points: 1_000, bonusTimeMs: 3_000, feathers: 30 },
    sound: { intro: 'bossIntro', phase: 'bossPhase', defeat: 'bossDefeat' },
    maps: MAP_IDS,
  },
];

export const BOSS_BY_ID: Readonly<Record<BossId, BossConfig>> = Object.fromEntries(
  BOSSES.map((boss) => [boss.id, boss]),
) as Record<BossId, BossConfig>;

export function bossesForMap(mapId: MapId): readonly BossConfig[] {
  return BOSSES.filter((boss) => boss.maps.includes(mapId));
}

/** Texture key of a boss frame for a given armor stage (stage is part of the key). */
export function bossTextureKey(id: BossId, armorStage: number, frame: number): string {
  return `boss_${id}_a${Math.max(1, Math.round(armorStage))}_${frame}`;
}
