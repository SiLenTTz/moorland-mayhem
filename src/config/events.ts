/**
 * Data-driven round events for Moorland Mayhem – Featherstorm.
 *
 * Pure config: when an event may happen (round phases / maps), how long it lasts and which
 * modifiers it applies while active. `EventDirector` turns this into a deterministic per-round
 * plan; nothing here touches Phaser.
 */
import type { TranslationKey } from '../core/i18n';
import { MAP_IDS, type MapId } from './maps';
import type { TargetTypeId } from './targets';

export const EVENT_IDS = [
  'denseFog',
  'sideWind',
  'thunderstorm',
  'goldenSwarm',
  'fullMoon',
  'reedBurst',
  'bonusBalloons',
  'rainFront',
  'frogConcert',
  'fireflyNight',
  'timeRift',
  'bossArrival',
  'featherstorm',
] as const;

export type EventId = (typeof EVENT_IDS)[number];

/** Ambient layer swap requested by an event (mapped onto existing ambience profiles). */
export type EventAmbience = 'rain' | 'storm' | 'night' | 'fireflies' | 'frogs';

/** How disruptive an event is – drives which round phase may schedule it. */
export type EventIntensity = 'light' | 'medium' | 'heavy';

/** Round arc: calm intro → ramp-up → mid event → recovery → intense final phase → finale. */
export type RoundPhaseId = 'intro' | 'ramp' | 'mid' | 'recover' | 'final' | 'finale';

export interface RoundPhaseConfig {
  readonly id: RoundPhaseId;
  /** Progress window (0–1 of the round). */
  readonly start: number;
  readonly end: number;
  /** Probability that this phase schedules an event at all (0 = never). */
  readonly eventChance: number;
  /** Event intensities allowed in this phase. Empty = no events at all. */
  readonly intensities: readonly EventIntensity[];
}

export const ROUND_PHASES: readonly RoundPhaseConfig[] = [
  { id: 'intro', start: 0, end: 0.15, eventChance: 0, intensities: [] },
  { id: 'ramp', start: 0.15, end: 0.35, eventChance: 1, intensities: ['light'] },
  { id: 'mid', start: 0.35, end: 0.55, eventChance: 1, intensities: ['light', 'medium', 'heavy'] },
  { id: 'recover', start: 0.55, end: 0.7, eventChance: 0.35, intensities: ['light'] },
  { id: 'final', start: 0.7, end: 0.875, eventChance: 1, intensities: ['medium', 'heavy'] },
  { id: 'finale', start: 0.875, end: 1, eventChance: 0.75, intensities: ['heavy'] },
];

export interface EventEffects {
  /** Spawn interval divisor (>1 = more spawns). */
  readonly spawnMult?: number;
  /** Target flight speed multiplier. */
  readonly speedMult?: number;
  /** Score multiplier applied on top of the phase multiplier. */
  readonly scoreMult?: number;
  /** Force wind while the event is active. */
  readonly windActive?: boolean;
  /** Wind strength in px/s (sign is rolled by the director). */
  readonly windX?: number;
  /** Fog tile alpha (0–1). */
  readonly fogDensity?: number;
  /** Visual rain front. */
  readonly rain?: boolean;
  /** Music intensity bias 0–1 (null = no change). */
  readonly musicIntensity?: number;
  /** Target types that get an extra spawn chance. */
  readonly bonusTypes?: readonly TargetTypeId[];
  /** Combo window scale (>1 = more forgiving). */
  readonly comboWindowScale?: number;
  /** Time scale while active (<1 = slow motion, e.g. time rift). */
  readonly slowmo?: number;
  /** One-time round time bonus granted when the event starts. */
  readonly bonusTimeMs?: number;
  /** Ambience layer requested while active. */
  readonly ambience?: EventAmbience;
}

export interface GameEventConfig {
  readonly id: EventId;
  /** HUD banner text key. */
  readonly announceKey: TranslationKey;
  /** Short display name (results view). */
  readonly nameKey: TranslationKey;
  readonly durationMs: number;
  readonly intensity: EventIntensity;
  /** Selection weight inside a phase. */
  readonly weight: number;
  /** Round phases that may schedule this event. */
  readonly phases: readonly RoundPhaseId[];
  readonly effects: EventEffects;
  /** Maps on which the event may occur. */
  readonly maps: readonly MapId[];
}

export const EVENTS: readonly GameEventConfig[] = [
  {
    id: 'denseFog',
    announceKey: 'event.denseFog',
    nameKey: 'views.event.denseFog',
    durationMs: 12_000,
    intensity: 'light',
    weight: 5,
    phases: ['ramp', 'mid', 'recover'],
    maps: ['nebelmoor', 'mondbruch'],
    effects: { fogDensity: 0.9, speedMult: 0.9, musicIntensity: 0.3 },
  },
  {
    id: 'sideWind',
    announceKey: 'event.sideWind',
    nameKey: 'views.event.sideWind',
    durationMs: 10_000,
    intensity: 'light',
    weight: 6,
    phases: ['ramp', 'mid', 'recover'],
    maps: MAP_IDS,
    effects: { windActive: true, windX: 130, spawnMult: 1.1, musicIntensity: 0.5 },
  },
  {
    id: 'thunderstorm',
    announceKey: 'event.thunderstorm',
    nameKey: 'views.event.thunderstorm',
    durationMs: 14_000,
    intensity: 'heavy',
    weight: 3,
    phases: ['mid', 'final', 'finale'],
    maps: ['sturmklippen'],
    effects: {
      rain: true,
      windActive: true,
      windX: 170,
      spawnMult: 1.25,
      speedMult: 1.2,
      musicIntensity: 0.9,
      ambience: 'storm',
      comboWindowScale: 0.9,
    },
  },
  {
    id: 'goldenSwarm',
    announceKey: 'event.goldenSwarm',
    nameKey: 'views.event.goldenSwarm',
    durationMs: 8_000,
    intensity: 'medium',
    weight: 4,
    phases: ['mid', 'final'],
    maps: MAP_IDS,
    effects: {
      bonusTypes: ['goldschnabel', 'schwarmvogel'],
      spawnMult: 1.6,
      scoreMult: 1.25,
      musicIntensity: 0.7,
    },
  },
  {
    id: 'fullMoon',
    announceKey: 'event.fullMoon',
    nameKey: 'views.event.fullMoon',
    durationMs: 15_000,
    intensity: 'light',
    weight: 4,
    phases: ['ramp', 'mid', 'recover'],
    maps: ['mondbruch'],
    effects: {
      bonusTypes: ['nebelfluesterer'],
      scoreMult: 1.5,
      musicIntensity: 0.5,
      ambience: 'night',
      fogDensity: 0.5,
    },
  },
  {
    id: 'reedBurst',
    announceKey: 'event.reedBurst',
    nameKey: 'views.event.reedBurst',
    durationMs: 6_000,
    intensity: 'medium',
    weight: 4,
    phases: ['mid', 'final'],
    maps: ['nebelmoor'],
    effects: { spawnMult: 2, speedMult: 1.1, musicIntensity: 0.8 },
  },
  {
    id: 'bonusBalloons',
    announceKey: 'event.bonusBalloons',
    nameKey: 'views.event.bonusBalloons',
    durationMs: 10_000,
    intensity: 'light',
    weight: 5,
    phases: ['ramp', 'mid', 'recover'],
    maps: MAP_IDS,
    effects: {
      bonusTypes: ['goldschnabel'],
      bonusTimeMs: 3_000,
      comboWindowScale: 1.5,
      scoreMult: 1.2,
      musicIntensity: 0.6,
    },
  },
  {
    id: 'rainFront',
    announceKey: 'event.rainFront',
    nameKey: 'views.event.rainFront',
    durationMs: 12_000,
    intensity: 'light',
    weight: 5,
    phases: ['ramp', 'mid', 'recover'],
    maps: MAP_IDS,
    effects: {
      rain: true,
      speedMult: 0.85,
      spawnMult: 0.9,
      fogDensity: 0.5,
      musicIntensity: 0.4,
      ambience: 'rain',
    },
  },
  {
    id: 'frogConcert',
    announceKey: 'event.frogConcert',
    nameKey: 'views.event.frogConcert',
    durationMs: 10_000,
    intensity: 'light',
    weight: 4,
    phases: ['ramp', 'mid', 'recover'],
    maps: ['nebelmoor'],
    effects: { ambience: 'frogs', musicIntensity: 0.3, comboWindowScale: 1.3, scoreMult: 1.1 },
  },
  {
    id: 'fireflyNight',
    announceKey: 'event.fireflyNight',
    nameKey: 'views.event.fireflyNight',
    durationMs: 12_000,
    intensity: 'medium',
    weight: 4,
    phases: ['mid', 'final'],
    maps: ['nebelmoor', 'mondbruch'],
    effects: { ambience: 'fireflies', fogDensity: 0.4, scoreMult: 1.3, musicIntensity: 0.45 },
  },
  {
    id: 'timeRift',
    announceKey: 'event.timeRift',
    nameKey: 'views.event.timeRift',
    durationMs: 7_000,
    intensity: 'medium',
    weight: 4,
    phases: ['mid', 'final'],
    maps: MAP_IDS,
    effects: { slowmo: 0.45, scoreMult: 1.75, spawnMult: 1.3, musicIntensity: 0.6 },
  },
  {
    id: 'bossArrival',
    announceKey: 'event.bossArrival',
    nameKey: 'views.event.bossArrival',
    durationMs: 20_000,
    intensity: 'heavy',
    weight: 2,
    phases: ['mid', 'final'],
    maps: MAP_IDS,
    effects: { spawnMult: 0.5, musicIntensity: 1 },
  },
  {
    id: 'featherstorm',
    announceKey: 'event.featherstorm',
    nameKey: 'views.event.featherstorm',
    durationMs: 12_000,
    intensity: 'heavy',
    weight: 5,
    phases: ['final', 'finale'],
    maps: MAP_IDS,
    effects: {
      spawnMult: 2.2,
      speedMult: 1.25,
      scoreMult: 1.5,
      musicIntensity: 1,
      windActive: true,
      windX: 90,
      comboWindowScale: 0.8,
    },
  },
];

export const EVENTS_BY_ID: Readonly<Record<EventId, GameEventConfig>> = Object.fromEntries(
  EVENTS.map((event) => [event.id, event]),
) as Record<EventId, GameEventConfig>;

export const EMPTY_BONUS_TYPES: readonly TargetTypeId[] = [];
