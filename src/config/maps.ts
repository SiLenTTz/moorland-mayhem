/** Map (location) configs – central, typed. Names/descriptions live in i18n (`map.*`). */
import type { TranslationKey } from '../core/i18n';
import type { EventId } from './events';
import type { TargetTypeId } from './targets';

export const MAP_IDS = ['nebelmoor', 'sturmklippen', 'mondbruch'] as const;
export type MapId = (typeof MAP_IDS)[number];

export const DEFAULT_MAP_ID: MapId = 'nebelmoor';

/**
 * Parallax layers, back → front. Targets render at depth 1000–1175
 * (see `Target.setDepth`), so the reeds / foreground layers sit above them and
 * partially cover birds flying low.
 */
export const PARALLAX_LAYER_IDS = [
  'sky',
  'sun',
  'hillsFar',
  'hillsNear',
  'mid',
  'water',
  'reeds',
  'foreground',
] as const;
export type ParallaxLayerId = (typeof PARALLAX_LAYER_IDS)[number];

export const PARALLAX_DEPTHS: Readonly<Record<ParallaxLayerId, number>> = {
  sky: -100,
  sun: -96,
  hillsFar: -92,
  hillsNear: -88,
  mid: -70,
  water: -60,
  reeds: 1380,
  foreground: 1400,
};

export interface ParallaxLayerSpec {
  readonly id: ParallaxLayerId;
  readonly depth: number;
  /** Response to wind / drift (0 = fixed, 1 = full sway). */
  readonly drift: number;
}

export type WeatherKind = 'fog' | 'rain' | 'fireflies';

export interface WeatherSpec {
  readonly kind: WeatherKind;
  /** Base density 0–1 (rain drops, fog layers, fireflies) – scaled by `settings.quality`. */
  readonly intensity: number;
  /** Permanent wind (drift applied to targets; events add on top). */
  readonly windX: number;
  readonly rain: boolean;
  /** Map may show lightning flashes while a storm event runs. */
  readonly lightning: boolean;
  /** Base fog alpha 0–1. */
  readonly fogDensity: number;
}

export interface MapConfig {
  readonly id: MapId;
  readonly nameKey: TranslationKey;
  readonly descKey: TranslationKey;
  /** Ambience profile id (`AMBIENCE_PROFILES[ambienceId]`). */
  readonly ambienceId: MapId;
  readonly parallax: readonly ParallaxLayerSpec[];
  readonly weather: WeatherSpec;
  /** Exclusive target variants: spawn weight overrides (0 = never spawns here). */
  readonly weightOverrides: Readonly<Partial<Record<TargetTypeId, number>>>;
  readonly exclusiveTargets: readonly TargetTypeId[];
  /** Props that exist only on this map (≥ 4). */
  readonly exclusiveProps: readonly string[];
  /** Event that can only be scheduled on this map. */
  readonly specialEvent: EventId;
  /** Chain whose payoff station is the map's secret chain reaction. */
  readonly secretChain: string;
}

function layers(drift: Partial<Record<ParallaxLayerId, number>>): ParallaxLayerSpec[] {
  return PARALLAX_LAYER_IDS.map((id) => ({
    id,
    depth: PARALLAX_DEPTHS[id],
    drift: drift[id] ?? 0,
  }));
}

export const MAPS: Record<MapId, MapConfig> = {
  // Warm evening light, reeds, water, drifting fog banks, rotten wooden huts.
  nebelmoor: {
    id: 'nebelmoor',
    nameKey: 'map.nebelmoor',
    descKey: 'map.nebelmoor.desc',
    ambienceId: 'nebelmoor',
    parallax: layers({
      sun: 0.04,
      hillsFar: 0.12,
      hillsNear: 0.22,
      mid: 0.4,
      water: 0.25,
      reeds: 1,
      foreground: 1.25,
    }),
    weather: {
      kind: 'fog',
      intensity: 0.6,
      windX: 22,
      rain: false,
      lightning: false,
      fogDensity: 0.34,
    },
    weightOverrides: { taeuscher: 7, sturmvogel: 0, nebelfluesterer: 0, moorflatterer: 9 },
    exclusiveTargets: ['taeuscher'],
    exclusiveProps: ['reedBundle', 'bucket', 'rope', 'frog', 'dragonfly'],
    specialEvent: 'reedBurst',
    secretChain: 'schilffrosch',
  },
  // Coast, lighthouse, waves, rain fronts, strong wind.
  sturmklippen: {
    id: 'sturmklippen',
    nameKey: 'map.sturmklippen',
    descKey: 'map.sturmklippen.desc',
    ambienceId: 'sturmklippen',
    parallax: layers({
      sun: 0.04,
      hillsFar: 0.18,
      hillsNear: 0.3,
      mid: 0.5,
      water: 0.6,
      reeds: 1.4,
      foreground: 1.7,
    }),
    weather: {
      kind: 'rain',
      intensity: 0.7,
      windX: 85,
      rain: true,
      lightning: true,
      fogDensity: 0.14,
    },
    weightOverrides: { sturmvogel: 9, kurvensegler: 7, taeuscher: 0, nebelfluesterer: 0 },
    exclusiveTargets: ['sturmvogel', 'kurvensegler'],
    exclusiveProps: ['kite', 'rod', 'horn', 'nest', 'beam'],
    specialEvent: 'thunderstorm',
    secretChain: 'leuchtturm',
  },
  // Full moon, fireflies, glowing plants, ghost lights.
  mondbruch: {
    id: 'mondbruch',
    nameKey: 'map.mondbruch',
    descKey: 'map.mondbruch.desc',
    ambienceId: 'mondbruch',
    parallax: layers({
      sun: 0.02,
      hillsFar: 0.08,
      hillsNear: 0.16,
      mid: 0.3,
      water: 0.2,
      reeds: 0.8,
      foreground: 1,
    }),
    weather: {
      kind: 'fireflies',
      intensity: 0.5,
      windX: 14,
      rain: false,
      lightning: false,
      fogDensity: 0.42,
    },
    weightOverrides: { nebelfluesterer: 9, taeuscher: 0, sturmvogel: 0 },
    exclusiveTargets: ['nebelfluesterer'],
    exclusiveProps: [
      'lens',
      'mirror',
      'clock',
      'rift',
      'batbox',
      'owl',
      'fireflies',
      'ghostlights',
    ],
    specialEvent: 'fullMoon',
    secretChain: 'mondlinse',
  },
};

export const MAP_LIST: readonly MapConfig[] = MAP_IDS.map((id) => MAPS[id]);

export function mapConfig(id: MapId): MapConfig {
  return MAPS[id];
}

/** Depth of one parallax layer on a map. */
export function parallaxDepth(map: MapConfig, id: ParallaxLayerId): number {
  return map.parallax.find((layer) => layer.id === id)?.depth ?? PARALLAX_DEPTHS[id];
}
