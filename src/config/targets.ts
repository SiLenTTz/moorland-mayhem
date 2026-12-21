import { TEXTURE_KEYS, type TextureKey } from '../render/textures';
import type { FlightKind } from '../game/logic/trajectories';

export const TARGET_TYPE_IDS = ['moorflatterer', 'schnellfeder'] as const;
export type TargetTypeId = (typeof TARGET_TYPE_IDS)[number];

export interface TargetTypeConfig {
  readonly id: TargetTypeId;
  readonly textureKey: TextureKey;
  /** Display scale at depth 1 (relative to a 96px reference). */
  readonly baseScale: number;
  /** Hit radius in px at depth 1. */
  readonly hitRadius: number;
  /** Flight speed in px/s at depth 1. */
  readonly speed: number;
  readonly speedVariance: number;
  readonly depthMin: number;
  readonly depthMax: number;
  /** Scoring: 0 = big/easy, 1 = small/hard. */
  readonly sizeFactor: number;
  readonly weight: number;
  readonly maxPerType: number;
  /** Round progress (0..1) at which the type starts to appear. */
  readonly minPhase: number;
  readonly flightKinds: readonly FlightKind[];
}

/** The moorflatterer: slow, plump, generous hitbox - the bread-and-butter target. */
const MOORFLATTERER: TargetTypeConfig = {
  id: 'moorflatterer',
  textureKey: TEXTURE_KEYS.birdMoorflatterer,
  baseScale: 1,
  hitRadius: 36,
  speed: 170,
  speedVariance: 0.25,
  depthMin: 0.25,
  depthMax: 0.95,
  sizeFactor: 0.3,
  weight: 3,
  maxPerType: 16,
  minPhase: 0,
  flightKinds: ['line', 'sine', 'bezier', 'hover', 'flee'],
};

/** The schnellfeder: fast, small, erratic - worth a lot more. */
const SCHNELLFEDER: TargetTypeConfig = {
  id: 'schnellfeder',
  textureKey: TEXTURE_KEYS.birdSchnellfeder,
  baseScale: 0.8,
  hitRadius: 24,
  speed: 330,
  speedVariance: 0.3,
  depthMin: 0.1,
  depthMax: 0.6,
  sizeFactor: 0.8,
  weight: 1,
  maxPerType: 8,
  minPhase: 0.15,
  flightKinds: ['line', 'zigzag', 'dive', 'spiral', 'flee'],
};

export const TARGET_TYPES: Readonly<Record<TargetTypeId, TargetTypeConfig>> = {
  moorflatterer: MOORFLATTERER,
  schnellfeder: SCHNELLFEDER,
};

export const TARGET_TYPE_LIST: readonly TargetTypeConfig[] = [MOORFLATTERER, SCHNELLFEDER];

/** Reference width used to normalize bird textures of different sizes. */
export const TARGET_REFERENCE_SIZE = 96;
