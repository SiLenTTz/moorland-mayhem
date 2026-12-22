/** Game mode IDs – central, typed. Names/descriptions live in i18n (`mode.*`). */
import type { TranslationKey } from '../core/i18n';
import { COMBO, WEAPON, type ComboConfig, type WeaponConfig } from './balancing';
import { dailySeedNumber } from '../game/logic/dailySeed';

export const MODE_IDS = ['classic', 'blitz', 'precision', 'endless', 'daily', 'zen'] as const;
export type ModeId = (typeof MODE_IDS)[number];

export const DEFAULT_MODE_ID: ModeId = 'classic';

export interface ModeConfig {
  readonly id: ModeId;
  readonly nameKey: TranslationKey;
  readonly descKey: TranslationKey;
  /** Round length; `null` = endless (no timer, ended via pause menu). */
  readonly durationMs: number | null;
  /** Base spawn rate multiplier. */
  readonly spawnMult: number;
  /** Combo window scale (< 1 = shorter window). */
  readonly comboWindowScale: number;
  /** Hits per multiplier stage (lower = faster multiplier). */
  readonly comboStep: number;
  /** Misses do not destroy the combo (zen). */
  readonly comboKeepsOnMiss: boolean;
  /** Magazine reloads automatically when empty. */
  readonly autoReload: boolean;
  /** Total shots for the whole round (null = unlimited). */
  readonly maxShots: number | null;
  /** Flat score multiplier. */
  readonly scoreMult: number;
  /** Music intensity is capped (zen). */
  readonly calmMusic: boolean;
  /** Round seed is the daily seed. */
  readonly dailySeed: boolean;
  /** Escalating phases + random events, no timer. */
  readonly endless: boolean;
}

export const MODES: Record<ModeId, ModeConfig> = {
  classic: {
    id: 'classic',
    nameKey: 'mode.classic',
    descKey: 'mode.classic.desc',
    durationMs: 120_000,
    spawnMult: 1,
    comboWindowScale: 1,
    comboStep: 5,
    comboKeepsOnMiss: false,
    autoReload: true,
    maxShots: null,
    scoreMult: 1,
    calmMusic: false,
    dailySeed: false,
    endless: false,
  },
  blitz: {
    id: 'blitz',
    nameKey: 'mode.blitz',
    descKey: 'mode.blitz.desc',
    durationMs: 60_000,
    spawnMult: 1.5,
    comboWindowScale: 0.7,
    comboStep: 3,
    comboKeepsOnMiss: false,
    autoReload: true,
    maxShots: null,
    scoreMult: 1,
    calmMusic: false,
    dailySeed: false,
    endless: false,
  },
  precision: {
    id: 'precision',
    nameKey: 'mode.precision',
    descKey: 'mode.precision.desc',
    durationMs: 90_000,
    spawnMult: 1.1,
    comboWindowScale: 1,
    comboStep: 5,
    comboKeepsOnMiss: false,
    autoReload: false,
    maxShots: 40,
    scoreMult: 1.25,
    calmMusic: false,
    dailySeed: false,
    endless: false,
  },
  endless: {
    id: 'endless',
    nameKey: 'mode.endless',
    descKey: 'mode.endless.desc',
    durationMs: null,
    spawnMult: 1,
    comboWindowScale: 1,
    comboStep: 5,
    comboKeepsOnMiss: false,
    autoReload: true,
    maxShots: null,
    scoreMult: 1,
    calmMusic: false,
    dailySeed: false,
    endless: true,
  },
  daily: {
    id: 'daily',
    nameKey: 'mode.daily',
    descKey: 'mode.daily.desc',
    durationMs: 120_000,
    spawnMult: 1,
    comboWindowScale: 1,
    comboStep: 5,
    comboKeepsOnMiss: false,
    autoReload: true,
    maxShots: null,
    scoreMult: 1,
    calmMusic: false,
    dailySeed: true,
    endless: false,
  },
  zen: {
    id: 'zen',
    nameKey: 'mode.zen',
    descKey: 'mode.zen.desc',
    durationMs: 180_000,
    spawnMult: 0.8,
    comboWindowScale: 1.2,
    comboStep: 5,
    comboKeepsOnMiss: true,
    autoReload: true,
    maxShots: null,
    scoreMult: 1,
    calmMusic: true,
    dailySeed: false,
    endless: false,
  },
};

export const MODE_LIST: readonly ModeConfig[] = MODE_IDS.map((id) => MODES[id]);

export function modeConfig(id: ModeId): ModeConfig {
  return MODES[id];
}

/** Weapon tuning for a mode (precision: no auto reload + limited total ammo). */
export function weaponConfigFor(mode: ModeId): WeaponConfig {
  const config = MODES[mode];
  return {
    ...WEAPON,
    autoReloadOnEmpty: config.autoReload,
    ...(config.maxShots !== null ? { maxShots: config.maxShots } : {}),
  };
}

/** Combo tuning for a mode (blitz: shorter window + faster multiplier, zen: no destruction). */
export function comboConfigFor(mode: ModeId): ComboConfig {
  const config = MODES[mode];
  return {
    ...COMBO,
    comboWindowMs: Math.round(COMBO.comboWindowMs * config.comboWindowScale),
    step: config.comboStep,
    keepOnMiss: config.comboKeepsOnMiss,
  };
}

/**
 * Round seed: daily mode always uses the calendar day seed (same round for everyone),
 * every other mode uses the provided random seed.
 */
export function roundSeed(mode: ModeId, now: Date, randomSeed: number): number {
  return MODES[mode].dailySeed ? dailySeedNumber(now) : randomSeed;
}
