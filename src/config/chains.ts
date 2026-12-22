/**
 * Chain reactions (prop → prop → payoff) per map. Props themselves arrive in Phase 3;
 * until then every chain is driven through `ChainDirector.onStep()` / target-type hits.
 */
import type { TranslationKey } from '../core/i18n';
import { MAP_IDS, type MapId } from './maps';

export interface ChainEffects {
  readonly points?: number;
  /** Number of extra targets to spawn at once. */
  readonly spawn?: number;
  /** Slow-motion duration in ms. */
  readonly slowmoMs?: number;
  readonly bonusTimeMs?: number;
  /** Temporary score multiplier (with `multMs`). */
  readonly mult?: number;
  readonly multMs?: number;
  /** Flag the next hits as trickshots. */
  readonly trickshot?: boolean;
  /** Secret achievement text key. */
  readonly achievementKey?: TranslationKey;
  /** Payoff releases a golden swarm (goldschnabel + schwarmvogel bonus spawns for a while). */
  readonly goldenSwarm?: boolean;
}

export interface ChainStepConfig {
  readonly propId: string;
  readonly action: string;
  /** Time the station needs to react before its effects resolve. */
  readonly delayMs: number;
  /** Fires automatically once eligible (payoff station). */
  readonly auto?: boolean;
  readonly effects?: ChainEffects;
}

export interface ChainConfig {
  readonly id: string;
  readonly nameKey: TranslationKey;
  readonly maps: readonly MapId[];
  /** Time the player has between two stations before the chain resets. */
  readonly timeoutMs?: number;
  readonly steps: readonly ChainStepConfig[];
}

export const CHAIN_DEFAULT_TIMEOUT_MS = 6_000;

export const CHAINS: readonly ChainConfig[] = [
  {
    id: 'seilglocke',
    nameKey: 'chain.name.seilglocke',
    maps: ['nebelmoor'],
    steps: [
      { propId: 'rope', action: 'pull', delayMs: 400, effects: { points: 150 } },
      { propId: 'bucket', action: 'tip', delayMs: 400, effects: { spawn: 2 } },
      {
        propId: 'bell',
        action: 'ring',
        delayMs: 300,
        effects: { points: 300, bonusTimeMs: 2_000 },
      },
      {
        propId: 'bell',
        action: 'resonance',
        delayMs: 600,
        auto: true,
        effects: {
          spawn: 6,
          mult: 2,
          multMs: 6_000,
          goldenSwarm: true,
          achievementKey: 'chain.secret.seilglocke',
        },
      },
    ],
  },
  {
    id: 'schilffrosch',
    nameKey: 'chain.name.schilffrosch',
    maps: ['nebelmoor'],
    steps: [
      { propId: 'reed', action: 'cut', delayMs: 300, effects: { points: 100 } },
      { propId: 'frog', action: 'jump', delayMs: 300, effects: { spawn: 2 } },
      {
        propId: 'dragonfly',
        action: 'catch',
        delayMs: 400,
        effects: { bonusTimeMs: 1_500, achievementKey: 'chain.secret.schilffrosch' },
      },
    ],
  },
  {
    id: 'windfahne',
    nameKey: 'chain.name.windfahne',
    maps: ['sturmklippen'],
    steps: [
      { propId: 'vane', action: 'turn', delayMs: 400, effects: { slowmoMs: 1_500 } },
      { propId: 'kite', action: 'launch', delayMs: 400, effects: { points: 200 } },
      {
        propId: 'rod',
        action: 'strike',
        delayMs: 300,
        effects: { spawn: 4, mult: 1.5, multMs: 4_000, achievementKey: 'chain.secret.windfahne' },
      },
    ],
  },
  {
    id: 'leuchtturm',
    nameKey: 'chain.name.leuchtturm',
    maps: ['sturmklippen'],
    steps: [
      { propId: 'lamp', action: 'on', delayMs: 300, effects: { points: 100 } },
      { propId: 'horn', action: 'sound', delayMs: 400, effects: { spawn: 3 } },
      { propId: 'nest', action: 'tap', delayMs: 300, effects: { points: 250 } },
      {
        propId: 'beam',
        action: 'sweep',
        delayMs: 600,
        auto: true,
        effects: { bonusTimeMs: 2_000, achievementKey: 'chain.secret.leuchtturm' },
      },
    ],
  },
  {
    id: 'mondlinse',
    nameKey: 'chain.name.mondlinse',
    maps: ['mondbruch'],
    steps: [
      { propId: 'lens', action: 'align', delayMs: 400, effects: { slowmoMs: 2_000 } },
      { propId: 'mirror', action: 'tilt', delayMs: 400, effects: { points: 200 } },
      { propId: 'clock', action: 'wind', delayMs: 300, effects: { bonusTimeMs: 1_500 } },
      {
        propId: 'rift',
        action: 'open',
        delayMs: 600,
        auto: true,
        effects: { mult: 2, multMs: 5_000, achievementKey: 'chain.secret.mondlinse' },
      },
    ],
  },
  {
    id: 'klapperfall',
    nameKey: 'chain.name.klapperfall',
    maps: MAP_IDS,
    steps: [
      { propId: 'clapper', action: 'snap', delayMs: 300, effects: { points: 120 } },
      { propId: 'trapdoor', action: 'open', delayMs: 300, effects: { spawn: 5, trickshot: true } },
    ],
  },
  {
    id: 'fledermauskasten',
    nameKey: 'chain.name.fledermauskasten',
    maps: ['mondbruch'],
    steps: [
      { propId: 'batbox', action: 'open', delayMs: 300, effects: { spawn: 2 } },
      { propId: 'owl', action: 'wake', delayMs: 400, effects: { slowmoMs: 1_200 } },
      {
        propId: 'nest',
        action: 'shake',
        delayMs: 300,
        effects: {
          points: 400,
          mult: 1.5,
          multMs: 4_000,
          achievementKey: 'chain.secret.fledermauskasten',
        },
      },
    ],
  },
];

export function chainsForMap(mapId: MapId): readonly ChainConfig[] {
  return CHAINS.filter((chain) => chain.maps.includes(mapId));
}
