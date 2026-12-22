/**
 * Interactive props (Phase 3): windmill, lanterns, cans on a fence, rotten sign, bell,
 * scarecrow, pumpkins, spore mushrooms, water, hanging bucket, tree hollow, reed bundle,
 * abandoned cart, weather vane, hidden bottles, fireflies, ghost lights – plus the
 * secret chain stations (rope, frog, dragonfly, kite, rod, horn, nest, beam, lens,
 * mirror, clock, rift, bat box, owl).
 *
 * Pure data. Each prop has a hit reaction (points / effects), a cooldown and optionally
 * the chain station it reports when hit (`stationId` + `chainActions`).
 */
import type { TranslationKey } from '../core/i18n';
import { MAP_IDS, type MapId } from './maps';

export type PropShape =
  | 'windmill'
  | 'lantern'
  | 'cans'
  | 'sign'
  | 'bell'
  | 'scarecrow'
  | 'pumpkin'
  | 'mushroom'
  | 'water'
  | 'bucket'
  | 'hollow'
  | 'reed'
  | 'cart'
  | 'vane'
  | 'bottle'
  | 'fireflies'
  | 'ghost'
  | 'rope'
  | 'frog'
  | 'dragonfly'
  | 'kite'
  | 'rod'
  | 'horn'
  | 'nest'
  | 'beam'
  | 'lens'
  | 'mirror'
  | 'clock'
  | 'rift'
  | 'batbox'
  | 'owl';

export type PropEffectKind =
  | 'hiddenTarget'
  | 'slowmo'
  | 'bonusTime'
  | 'multiplier'
  | 'scareBirds'
  | 'wind'
  | 'achievement'
  | 'humor';

export interface PropEffect {
  readonly kind: PropEffectKind;
  /** Points / ms / factor / count depending on kind. */
  readonly value?: number;
  /** Duration of multiplier / wind effects (ms). */
  readonly durationMs?: number;
  /** Humor quip or achievement text key. */
  readonly textKey?: TranslationKey;
}

export interface PropLook {
  readonly shape: PropShape;
  readonly body: string;
  readonly accent: string;
  /** Draw height in px. */
  readonly size: number;
  /** Foreground props sit above the targets (depth 1450) and partially cover them. */
  readonly front: boolean;
}

export interface PropConfig {
  readonly id: string;
  readonly nameKey: TranslationKey;
  readonly maps: readonly MapId[];
  readonly look: PropLook;
  readonly points: number;
  readonly cooldownMs: number;
  readonly effects: readonly PropEffect[];
  /** Chain station reported on hit (`ChainStepConfig.propId`). */
  readonly stationId?: string;
  /** Chain action(s) reported on hit. */
  readonly chainActions?: readonly string[];
  /** Secret chain station – drawn small and dim. */
  readonly secret?: boolean;
}

const ALL: readonly MapId[] = MAP_IDS;

export const PROPS: readonly PropConfig[] = [
  {
    id: 'windmill',
    nameKey: 'prop.windmill',
    maps: ['nebelmoor', 'sturmklippen'],
    look: { shape: 'windmill', body: '#5a4632', accent: '#e8dcc3', size: 150, front: false },
    points: 40,
    cooldownMs: 4_000,
    effects: [
      { kind: 'wind', value: 160, durationMs: 6_000 },
      { kind: 'humor', textKey: 'prop.quip.windmill' },
    ],
  },
  {
    id: 'lantern',
    nameKey: 'prop.lantern',
    maps: ['sturmklippen', 'mondbruch'],
    look: { shape: 'lantern', body: '#3b3630', accent: '#ffd27a', size: 80, front: true },
    points: 30,
    cooldownMs: 2_500,
    effects: [{ kind: 'hiddenTarget', value: 1 }],
    stationId: 'lamp',
    chainActions: ['on'],
  },
  {
    id: 'cans',
    nameKey: 'prop.cans',
    maps: ALL,
    look: { shape: 'cans', body: '#9aa3a8', accent: '#d9713c', size: 44, front: true },
    points: 50,
    cooldownMs: 3_000,
    effects: [{ kind: 'humor', textKey: 'prop.quip.cans' }],
  },
  {
    id: 'sign',
    nameKey: 'prop.sign',
    maps: ALL,
    look: { shape: 'sign', body: '#6b5236', accent: '#3f2f1c', size: 90, front: true },
    points: 20,
    cooldownMs: 3_000,
    effects: [{ kind: 'humor', textKey: 'prop.quip.sign' }],
  },
  {
    id: 'bell',
    nameKey: 'prop.bell',
    maps: ALL,
    look: { shape: 'bell', body: '#c9a24a', accent: '#fff1c9', size: 64, front: true },
    points: 60,
    cooldownMs: 1_500,
    effects: [{ kind: 'scareBirds', value: 1 }],
    stationId: 'bell',
    chainActions: ['ring'],
  },
  {
    id: 'scarecrow',
    nameKey: 'prop.scarecrow',
    maps: ALL,
    look: { shape: 'scarecrow', body: '#7a6a4a', accent: '#d9713c', size: 150, front: false },
    points: 30,
    cooldownMs: 5_000,
    effects: [{ kind: 'scareBirds', value: 3 }],
    stationId: 'clapper',
    chainActions: ['snap'],
  },
  {
    id: 'pumpkin',
    nameKey: 'prop.pumpkin',
    maps: ['nebelmoor', 'mondbruch'],
    look: { shape: 'pumpkin', body: '#d9713c', accent: '#3f2f1c', size: 48, front: true },
    points: 35,
    cooldownMs: 3_000,
    effects: [{ kind: 'humor', textKey: 'prop.quip.pumpkin' }],
  },
  {
    id: 'mushroom',
    nameKey: 'prop.mushroom',
    maps: ['nebelmoor', 'mondbruch'],
    look: { shape: 'mushroom', body: '#8a6cf0', accent: '#bff2ff', size: 44, front: true },
    points: 40,
    cooldownMs: 6_000,
    effects: [{ kind: 'slowmo', value: 1_200 }],
  },
  {
    id: 'water',
    nameKey: 'prop.water',
    maps: ALL,
    look: { shape: 'water', body: '#4f6b7a', accent: '#dff3ff', size: 40, front: false },
    points: 15,
    cooldownMs: 1_200,
    effects: [{ kind: 'scareBirds', value: 2 }],
  },
  {
    id: 'bucket',
    nameKey: 'prop.bucket',
    maps: ['nebelmoor'],
    look: { shape: 'bucket', body: '#5c5a45', accent: '#9aa3a8', size: 56, front: true },
    points: 50,
    cooldownMs: 3_000,
    effects: [{ kind: 'hiddenTarget', value: 1 }],
    stationId: 'bucket',
    chainActions: ['tip'],
  },
  {
    id: 'hollow',
    nameKey: 'prop.hollow',
    maps: ALL,
    look: { shape: 'hollow', body: '#3f2f1c', accent: '#0f1620', size: 130, front: false },
    points: 40,
    cooldownMs: 5_000,
    effects: [{ kind: 'hiddenTarget', value: 1 }],
    stationId: 'trapdoor',
    chainActions: ['open'],
  },
  {
    id: 'reedBundle',
    nameKey: 'prop.reedBundle',
    maps: ['nebelmoor'],
    look: { shape: 'reed', body: '#8c7a4b', accent: '#d9c3a8', size: 80, front: true },
    points: 25,
    cooldownMs: 2_500,
    effects: [{ kind: 'scareBirds', value: 2 }],
    stationId: 'reed',
    chainActions: ['cut'],
  },
  {
    id: 'cart',
    nameKey: 'prop.cart',
    maps: ['nebelmoor', 'sturmklippen'],
    look: { shape: 'cart', body: '#5a4632', accent: '#2a221c', size: 100, front: false },
    points: 40,
    cooldownMs: 6_000,
    effects: [
      { kind: 'multiplier', value: 1.5, durationMs: 4_000 },
      { kind: 'humor', textKey: 'prop.quip.cart' },
    ],
  },
  {
    id: 'vane',
    nameKey: 'prop.vane',
    maps: ALL,
    look: { shape: 'vane', body: '#3b3630', accent: '#c9a24a', size: 90, front: false },
    points: 30,
    cooldownMs: 3_000,
    effects: [{ kind: 'wind', value: 120, durationMs: 5_000 }],
    stationId: 'vane',
    chainActions: ['turn'],
  },
  {
    id: 'bottles',
    nameKey: 'prop.bottles',
    maps: ALL,
    look: { shape: 'bottle', body: '#2f6b4a', accent: '#bff2ff', size: 34, front: true },
    points: 150,
    cooldownMs: 8_000,
    effects: [{ kind: 'achievement', textKey: 'prop.secret.bottles' }],
    secret: true,
  },
  {
    id: 'fireflies',
    nameKey: 'prop.fireflies',
    maps: ['mondbruch'],
    look: { shape: 'fireflies', body: '#5ee1d0', accent: '#f0e68c', size: 40, front: true },
    points: 40,
    cooldownMs: 5_000,
    effects: [{ kind: 'bonusTime', value: 1_500 }],
  },
  {
    id: 'ghostlights',
    nameKey: 'prop.ghostlights',
    maps: ['mondbruch'],
    look: { shape: 'ghost', body: '#8a6cf0', accent: '#e9f1ec', size: 70, front: true },
    points: 80,
    cooldownMs: 6_000,
    effects: [
      { kind: 'multiplier', value: 2, durationMs: 5_000 },
      { kind: 'humor', textKey: 'prop.quip.ghostlights' },
    ],
  },
  // ---- secret chain stations -------------------------------------------------------
  {
    id: 'rope',
    nameKey: 'prop.rope',
    maps: ['nebelmoor'],
    look: { shape: 'rope', body: '#8c7a4b', accent: '#d9c3a8', size: 110, front: true },
    points: 20,
    cooldownMs: 1_500,
    effects: [],
    stationId: 'rope',
    chainActions: ['pull'],
    secret: true,
  },
  {
    id: 'frog',
    nameKey: 'prop.frog',
    maps: ['nebelmoor'],
    look: { shape: 'frog', body: '#5f8a62', accent: '#e9f1ec', size: 34, front: false },
    points: 20,
    cooldownMs: 1_500,
    effects: [],
    stationId: 'frog',
    chainActions: ['jump'],
    secret: true,
  },
  {
    id: 'dragonfly',
    nameKey: 'prop.dragonfly',
    maps: ['nebelmoor'],
    look: { shape: 'dragonfly', body: '#5ee1d0', accent: '#e9f1ec', size: 28, front: false },
    points: 20,
    cooldownMs: 1_500,
    effects: [],
    stationId: 'dragonfly',
    chainActions: ['catch'],
    secret: true,
  },
  {
    id: 'kite',
    nameKey: 'prop.kite',
    maps: ['sturmklippen'],
    look: { shape: 'kite', body: '#d9713c', accent: '#e9f1ec', size: 56, front: false },
    points: 20,
    cooldownMs: 1_500,
    effects: [],
    stationId: 'kite',
    chainActions: ['launch'],
    secret: true,
  },
  {
    id: 'rod',
    nameKey: 'prop.rod',
    maps: ['sturmklippen'],
    look: { shape: 'rod', body: '#9aa3a8', accent: '#fff1c9', size: 120, front: false },
    points: 20,
    cooldownMs: 1_500,
    effects: [],
    stationId: 'rod',
    chainActions: ['strike'],
    secret: true,
  },
  {
    id: 'horn',
    nameKey: 'prop.horn',
    maps: ['sturmklippen'],
    look: { shape: 'horn', body: '#7a6a4a', accent: '#c9a24a', size: 48, front: true },
    points: 20,
    cooldownMs: 1_500,
    effects: [],
    stationId: 'horn',
    chainActions: ['sound'],
    secret: true,
  },
  {
    id: 'nest',
    nameKey: 'prop.nest',
    maps: ['sturmklippen', 'mondbruch'],
    look: { shape: 'nest', body: '#8c7a4b', accent: '#d9c3a8', size: 44, front: false },
    points: 20,
    cooldownMs: 1_500,
    effects: [],
    stationId: 'nest',
    chainActions: ['tap', 'shake'],
    secret: true,
  },
  {
    id: 'beam',
    nameKey: 'prop.beam',
    maps: ['sturmklippen'],
    look: { shape: 'beam', body: '#fff1c9', accent: '#ffe9a8', size: 80, front: false },
    points: 20,
    cooldownMs: 1_500,
    effects: [],
    stationId: 'beam',
    chainActions: ['sweep'],
    secret: true,
  },
  {
    id: 'lens',
    nameKey: 'prop.lens',
    maps: ['mondbruch'],
    look: { shape: 'lens', body: '#bff2ff', accent: '#5ee1d0', size: 60, front: true },
    points: 20,
    cooldownMs: 1_500,
    effects: [],
    stationId: 'lens',
    chainActions: ['align'],
    secret: true,
  },
  {
    id: 'mirror',
    nameKey: 'prop.mirror',
    maps: ['mondbruch'],
    look: { shape: 'mirror', body: '#e9f1ec', accent: '#8a6cf0', size: 70, front: true },
    points: 20,
    cooldownMs: 1_500,
    effects: [],
    stationId: 'mirror',
    chainActions: ['tilt'],
    secret: true,
  },
  {
    id: 'clock',
    nameKey: 'prop.clock',
    maps: ['mondbruch'],
    look: { shape: 'clock', body: '#3b3630', accent: '#c9a24a', size: 60, front: false },
    points: 20,
    cooldownMs: 1_500,
    effects: [],
    stationId: 'clock',
    chainActions: ['wind'],
    secret: true,
  },
  {
    id: 'rift',
    nameKey: 'prop.rift',
    maps: ['mondbruch'],
    look: { shape: 'rift', body: '#8a6cf0', accent: '#bff2ff', size: 90, front: false },
    points: 20,
    cooldownMs: 1_500,
    effects: [],
    stationId: 'rift',
    chainActions: ['open'],
    secret: true,
  },
  {
    id: 'batbox',
    nameKey: 'prop.batbox',
    maps: ['mondbruch'],
    look: { shape: 'batbox', body: '#3f2f1c', accent: '#0f1620', size: 60, front: false },
    points: 20,
    cooldownMs: 1_500,
    effects: [],
    stationId: 'batbox',
    chainActions: ['open'],
    secret: true,
  },
  {
    id: 'owl',
    nameKey: 'prop.owl',
    maps: ['mondbruch'],
    look: { shape: 'owl', body: '#7a6a4a', accent: '#ffd27a', size: 50, front: false },
    points: 20,
    cooldownMs: 1_500,
    effects: [],
    stationId: 'owl',
    chainActions: ['wake'],
    secret: true,
  },
];

export const PROPS_BY_ID: ReadonlyMap<string, PropConfig> = new Map(
  PROPS.map((prop) => [prop.id, prop]),
);

export function propById(id: string): PropConfig | null {
  return PROPS_BY_ID.get(id) ?? null;
}

/** Props placed on a map, in catalogue order. */
export function propsForMap(mapId: MapId): readonly PropConfig[] {
  return PROPS.filter((prop) => prop.maps.includes(mapId));
}

/** Props flagged as exclusive to a map (declared in `MapConfig.exclusiveProps`). */
export function exclusivePropsForMap(mapId: MapId): readonly PropConfig[] {
  return PROPS.filter((prop) => prop.maps.length === 1 && prop.maps[0] === mapId);
}
