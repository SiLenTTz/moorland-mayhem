/**
 * Target catalogue — "Moorland Mayhem – Featherstorm" (Phase 2a).
 *
 * Ten bird species, each with its own silhouette, colour, size, base points,
 * speed range, hit radius, movement set, per-phase spawn weights, activity
 * limits, armour stages, sound variant, quip i18n keys and behaviour flags.
 *
 * Pure data + tiny helpers. The only import is a type import, so both the
 * render layer and the game logic can depend on this module without cycles.
 */
import type { FlightKind } from '../game/logic/trajectories';
import type { TranslationKey } from '../core/i18n';
import type { TextureKey } from '../render/textures';

export const TARGET_TYPE_IDS = [
  'moorflatterer',
  'schnellfeder',
  'korkenzieher',
  'panzerpelz',
  'goldschnabel',
  'nebelfluesterer',
  'taeuscher',
  'schwarmvogel',
  'kurvensegler',
  'sturmvogel',
] as const;
export type TargetTypeId = (typeof TARGET_TYPE_IDS)[number];

/** Reference frame width (px) every bird frame is normalised to. */
export const TARGET_REFERENCE_SIZE = 96;
/** Wing frames per bird texture sheet (`bird_<id>_<frame>`). */
export const BIRD_FRAME_COUNT = 4;
/** Number of round phases used for spawn weights (early / mid / late). */
export const ROUND_PHASE_COUNT = 3;

export type BirdTextureKey = `bird_${string}_${number}`;

/** Texture key of a single wing frame, e.g. `bird_korkenzieher_2` or `bird_panzerpelz_a2_1`. */
export function birdTextureKey(id: string, frame: number, variant = ''): BirdTextureKey {
  return `bird_${id}${variant ? `_${variant}` : ''}_${frame}` as BirdTextureKey;
}

/** Armour variant suffix used by Panzerpelz textures (`` for bare, `a1`…`a3`). */
export function armorVariant(armorHp: number): string {
  return armorHp > 0 ? `a${armorHp}` : '';
}

/** Texture key for a given armour stage (frame 0 by default). */
export function armorTextureKey(id: TargetTypeId, armorHp: number, frame = 0): BirdTextureKey {
  return birdTextureKey(id, frame, armorVariant(armorHp));
}

/** Maps round progress (0..1) to the spawn-weight phase index. */
export function phaseIndex(progress: number): 0 | 1 | 2 {
  if (!(progress > 0)) return 0;
  return progress < 1 / ROUND_PHASE_COUNT ? 0 : progress < 2 / ROUND_PHASE_COUNT ? 1 : 2;
}

export type SoundVariant =
  'soft' | 'sharp' | 'heavy' | 'chime' | 'whoosh' | 'honk' | 'flutter' | 'glide' | 'storm';

export interface TargetFlags {
  /** Goldschnabel: brief slow-motion on hit. */
  readonly slowmoOnHit: boolean;
  /** Nebelflüsterer: alpha oscillates 0.15–1, only hittable above 0.5. */
  readonly fogVeil: boolean;
  /** Täuscher: wooden decoy — a hit triggers the HONK penalty instead of a kill. */
  readonly decoy: boolean;
  /** Schwarmvogel: spawns in flocks of 5–8, swarm bonus for ≥4 hits in 3 s. */
  readonly swarmMember: boolean;
  /** Kurvensegler: scale oscillates 0.6–1.4 (depth); speed and points follow depth. */
  readonly depthOscillation: boolean;
  /** Sturmvogel: only spawns while `windActive` and drifts with the wind. */
  readonly needsWind: boolean;
  /** Flies with a wingman and flees after a near miss. */
  readonly formation: boolean;
}

export interface TargetTypeConfig {
  readonly id: TargetTypeId;
  /** Frame-0 texture key (`bird_<id>_0`). */
  readonly textureKey: TextureKey;
  readonly silhouette: string;
  /** Dominant body colour (0xRRGGBB). */
  readonly color: number;
  /** Display scale at depth 1 (relative to a 96 px reference). */
  readonly baseScale: number;
  /** Hit radius in px at depth 1 (before scale). */
  readonly hitRadius: number;
  /** Nominal speed in px/s. */
  readonly speed: number;
  /** Relative speed variance (0.2 = ±20 %). */
  readonly speedVariance: number;
  /** Hard speed range (px/s) used by the SpawnDirector. */
  readonly speedMin: number;
  readonly speedMax: number;
  readonly depthMin: number;
  readonly depthMax: number;
  /** Multiplier on base points (small = worth more). */
  readonly sizeFactor: number;
  /** Base points for a plain centre hit. */
  readonly basePoints: number;
  /** Average spawn weight (legacy; phase weights are authoritative). */
  readonly weight: number;
  /** Spawn weights per phase [early, mid, late]. */
  readonly phaseWeights: readonly [number, number, number];
  /** Max simultaneously active birds of this type. */
  readonly maxPerType: number;
  /** Desired minimum active birds (spawn pressure). */
  readonly minActive: number;
  /** Absolute cap of active birds of this type. */
  readonly maxActive: number;
  /** Round progress from which the type may appear (0..1). */
  readonly minPhase: number;
  /** Movement patterns the flight planner may choose from. */
  readonly flightKinds: FlightKind[];
  /** Armour hit points (Panzerpelz = 3): a hit only counts on the last stage. */
  readonly armorHp: number;
  readonly soundVariant: SoundVariant;
  /** i18n keys used for hit / perfect quips. */
  readonly quipKeys: Readonly<{ hit: TranslationKey; perfect: TranslationKey }>;
  readonly flags: TargetFlags;
}

interface TypeDef extends Omit<
  TargetTypeConfig,
  'speedMin' | 'speedMax' | 'weight' | 'quipKeys' | 'armorHp' | 'flags'
> {
  readonly weight?: number;
  readonly armorHp?: number;
  readonly flags?: Partial<TargetFlags>;
}

const NO_FLAGS: TargetFlags = {
  slowmoOnHit: false,
  fogVeil: false,
  decoy: false,
  swarmMember: false,
  depthOscillation: false,
  needsWind: false,
  formation: false,
};

function define(d: TypeDef): TargetTypeConfig {
  const [early, mid, late] = d.phaseWeights;
  return {
    ...d,
    speedMin: Math.round(d.speed * (1 - d.speedVariance)),
    speedMax: Math.round(d.speed * (1 + d.speedVariance)),
    weight: d.weight ?? (early + mid + late) / ROUND_PHASE_COUNT,
    armorHp: d.armorHp ?? 0,
    flags: { ...NO_FLAGS, ...d.flags },
    quipKeys: {
      hit: `target.${d.id}.quip` as TranslationKey,
      perfect: `target.${d.id}.perfect` as TranslationKey,
    },
  };
}

export const MOORFLATTERER: TargetTypeConfig = define({
  id: 'moorflatterer',
  textureKey: birdTextureKey('moorflatterer', 0),
  silhouette: 'bird',
  color: 0x8a5a3c,
  baseScale: 1.0,
  hitRadius: 22,
  speed: 170,
  speedVariance: 0.2,
  depthMin: 0.35,
  depthMax: 0.9,
  sizeFactor: 1.0,
  basePoints: 100,
  phaseWeights: [8, 5, 3],
  maxPerType: 4,
  minActive: 1,
  maxActive: 4,
  minPhase: 0,
  flightKinds: ['line', 'sine', 'bezier'],
  armorHp: 0,
  soundVariant: 'soft',
  flags: { formation: true },
});

export const SCHNELLFEDER: TargetTypeConfig = define({
  id: 'schnellfeder',
  textureKey: birdTextureKey('schnellfeder', 0),
  silhouette: 'bird',
  color: 0x2f6db3,
  baseScale: 0.8,
  hitRadius: 16,
  speed: 320,
  speedVariance: 0.15,
  depthMin: 0.2,
  depthMax: 0.7,
  sizeFactor: 0.85,
  basePoints: 150,
  phaseWeights: [3, 6, 8],
  maxPerType: 3,
  minActive: 0,
  maxActive: 3,
  minPhase: 0.15,
  flightKinds: ['line', 'zigzag', 'dive'],
  armorHp: 0,
  soundVariant: 'sharp',
  flags: {},
});

export const KORKENZIEHER: TargetTypeConfig = define({
  id: 'korkenzieher',
  textureKey: birdTextureKey('korkenzieher', 0),
  silhouette: 'bird',
  color: 0x3f8f5a,
  baseScale: 0.95,
  hitRadius: 20,
  speed: 190,
  speedVariance: 0.2,
  depthMin: 0.3,
  depthMax: 0.85,
  sizeFactor: 0.95,
  basePoints: 180,
  phaseWeights: [2, 5, 7],
  maxPerType: 2,
  minActive: 0,
  maxActive: 2,
  minPhase: 0.15,
  flightKinds: ['spiral', 'bezier'],
  armorHp: 0,
  soundVariant: 'flutter',
  flags: {},
});

export const PANZERPELZ: TargetTypeConfig = define({
  id: 'panzerpelz',
  textureKey: birdTextureKey('panzerpelz', 0),
  silhouette: 'bird',
  color: 0x5a5f6e,
  baseScale: 1.25,
  hitRadius: 28,
  speed: 130,
  speedVariance: 0.15,
  depthMin: 0.45,
  depthMax: 1.0,
  sizeFactor: 1.2,
  basePoints: 300,
  phaseWeights: [3, 5, 5],
  maxPerType: 2,
  minActive: 0,
  maxActive: 2,
  minPhase: 0.1,
  flightKinds: ['line', 'sine'],
  armorHp: 3,
  soundVariant: 'heavy',
  flags: {},
});

export const GOLDSCHNABEL: TargetTypeConfig = define({
  id: 'goldschnabel',
  textureKey: birdTextureKey('goldschnabel', 0),
  silhouette: 'bird',
  color: 0xd4a017,
  baseScale: 0.9,
  hitRadius: 18,
  speed: 260,
  speedVariance: 0.2,
  depthMin: 0.25,
  depthMax: 0.8,
  sizeFactor: 0.9,
  basePoints: 500,
  phaseWeights: [1, 1, 2],
  maxPerType: 1,
  minActive: 0,
  maxActive: 1,
  minPhase: 0.25,
  flightKinds: ['bezier', 'dive'],
  armorHp: 0,
  soundVariant: 'chime',
  flags: { slowmoOnHit: true },
});

export const NEBELFLUESTERER: TargetTypeConfig = define({
  id: 'nebelfluesterer',
  textureKey: birdTextureKey('nebelfluesterer', 0),
  silhouette: 'bird',
  color: 0x9fb4c7,
  baseScale: 0.95,
  hitRadius: 20,
  speed: 180,
  speedVariance: 0.2,
  depthMin: 0.3,
  depthMax: 0.9,
  sizeFactor: 1.0,
  basePoints: 250,
  phaseWeights: [2, 5, 5],
  maxPerType: 2,
  minActive: 0,
  maxActive: 2,
  minPhase: 0.2,
  flightKinds: ['sine', 'line'],
  armorHp: 0,
  soundVariant: 'whoosh',
  flags: { fogVeil: true },
});

export const TAEUSCHER: TargetTypeConfig = define({
  id: 'taeuscher',
  textureKey: birdTextureKey('taeuscher', 0),
  silhouette: 'bird',
  color: 0xb0713a,
  baseScale: 1.0,
  hitRadius: 22,
  speed: 150,
  speedVariance: 0.1,
  depthMin: 0.4,
  depthMax: 0.9,
  sizeFactor: 1.0,
  basePoints: 50,
  phaseWeights: [2, 3, 4],
  maxPerType: 2,
  minActive: 0,
  maxActive: 2,
  minPhase: 0.1,
  flightKinds: ['line', 'bezier'],
  armorHp: 0,
  soundVariant: 'honk',
  flags: { decoy: true },
});

export const SCHWARMVOGEL: TargetTypeConfig = define({
  id: 'schwarmvogel',
  textureKey: birdTextureKey('schwarmvogel', 0),
  silhouette: 'bird',
  color: 0x444a52,
  baseScale: 0.6,
  hitRadius: 13,
  speed: 240,
  speedVariance: 0.1,
  depthMin: 0.2,
  depthMax: 0.6,
  sizeFactor: 0.7,
  basePoints: 80,
  phaseWeights: [4, 5, 5],
  maxPerType: 8,
  minActive: 0,
  maxActive: 8,
  minPhase: 0.1,
  flightKinds: ['line', 'zigzag'],
  armorHp: 0,
  soundVariant: 'flutter',
  flags: { swarmMember: true },
});

export const KURVENSEGLER: TargetTypeConfig = define({
  id: 'kurvensegler',
  textureKey: birdTextureKey('kurvensegler', 0),
  silhouette: 'bird',
  color: 0x7a4ea3,
  baseScale: 1.0,
  hitRadius: 21,
  speed: 200,
  speedVariance: 0.15,
  depthMin: 0.1,
  depthMax: 1.0,
  sizeFactor: 1.0,
  basePoints: 220,
  phaseWeights: [2, 5, 5],
  maxPerType: 3,
  minActive: 0,
  maxActive: 3,
  minPhase: 0.2,
  flightKinds: ['bezier', 'sine'],
  armorHp: 0,
  soundVariant: 'glide',
  flags: { depthOscillation: true },
});

export const STURMVOGEL: TargetTypeConfig = define({
  id: 'sturmvogel',
  textureKey: birdTextureKey('sturmvogel', 0),
  silhouette: 'bird',
  color: 0x1f2a44,
  baseScale: 1.1,
  hitRadius: 24,
  speed: 300,
  speedVariance: 0.2,
  depthMin: 0.3,
  depthMax: 0.9,
  sizeFactor: 1.05,
  basePoints: 400,
  phaseWeights: [0, 0, 4],
  maxPerType: 2,
  minActive: 0,
  maxActive: 2,
  minPhase: 0.3,
  flightKinds: ['dive', 'zigzag', 'line'],
  armorHp: 0,
  soundVariant: 'storm',
  flags: { needsWind: true, formation: true },
});

export const TARGET_TYPES: Readonly<Record<TargetTypeId, TargetTypeConfig>> = {
  moorflatterer: MOORFLATTERER,
  schnellfeder: SCHNELLFEDER,
  korkenzieher: KORKENZIEHER,
  panzerpelz: PANZERPELZ,
  goldschnabel: GOLDSCHNABEL,
  nebelfluesterer: NEBELFLUESTERER,
  taeuscher: TAEUSCHER,
  schwarmvogel: SCHWARMVOGEL,
  kurvensegler: KURVENSEGLER,
  sturmvogel: STURMVOGEL,
};

export const TARGET_TYPE_LIST: readonly TargetTypeConfig[] = [
  MOORFLATTERER,
  SCHNELLFEDER,
  KORKENZIEHER,
  PANZERPELZ,
  GOLDSCHNABEL,
  NEBELFLUESTERER,
  TAEUSCHER,
  SCHWARMVOGEL,
  KURVENSEGLER,
  STURMVOGEL,
];

export function clampSpeed(type: TargetTypeConfig, speed: number): number {
  return Math.min(type.speedMax, Math.max(type.speedMin, Math.round(speed)));
}
