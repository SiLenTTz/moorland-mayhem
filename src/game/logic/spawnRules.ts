import { DIFFICULTY, ROUND } from '../../config/balancing';
import {
  TARGET_TYPES,
  TARGET_TYPE_LIST,
  type TargetTypeId,
  phaseIndex,
  type TargetTypeConfig,
} from '../../config/targets';
import type { Rng } from '../../core/rng';
import { clamp01 } from './trajectories';
import type { FlightKind, FlightOptions, Point } from './trajectories';

export const EDGES = ['top', 'right', 'bottom', 'left'] as const;
export type Edge = (typeof EDGES)[number];

export interface Bounds {
  readonly width: number;
  readonly height: number;
  /** How far outside the visible area targets spawn/leave (px). */
  readonly margin: number;
}

export const EDGE_WEIGHTS: Readonly<Record<Edge, number>> = {
  top: 2,
  right: 1,
  bottom: 0.5,
  left: 1,
};

export interface SpawnPlan {
  readonly typeId: TargetTypeId;
  readonly edge: Edge;
  readonly position: Point;
  readonly exit: Point;
  readonly flight: FlightOptions;
  readonly depthStart: number;
  readonly depthEnd: number;
  readonly speed: number;
}

export function difficultyForPhase(phase: number): number {
  const t = clamp01(phase);
  return DIFFICULTY.start + (DIFFICULTY.max - DIFFICULTY.start) * t;
}

/** Active-target cap for a given difficulty (0.7 at start -> ~11, 1.6 at the end -> 24). */
export function maxActiveTargets(difficulty: number): number {
  const d = Math.max(DIFFICULTY.min, Math.min(DIFFICULTY.max, difficulty));
  const cap = Math.round((ROUND.maxActiveTargets * d) / DIFFICULTY.max);
  return Math.max(4, Math.min(ROUND.maxActiveTargets, cap));
}

/** Spawn interval shrinks as the round progresses and difficulty rises. */
export function spawnIntervalMs(phase: number): number {
  const difficulty = difficultyForPhase(phase);
  return Math.max(320, 1500 - 900 * clamp01(phase) - 200 * (difficulty - DIFFICULTY.start));
}

/** Picks an edge by weight. All four edges are reachable; top is most likely. */
export function chooseEdge(rng: Rng, weights: Readonly<Record<Edge, number>> = EDGE_WEIGHTS): Edge {
  const total = EDGES.reduce((sum, edge) => sum + Math.max(0, weights[edge]), 0);
  let roll = rng.nextFloat() * total;
  for (const edge of EDGES) {
    roll -= Math.max(0, weights[edge]);
    if (roll <= 0) return edge;
  }
  return EDGES[EDGES.length - 1] ?? 'top';
}

export function totalActive(activeCount: Readonly<Partial<Record<TargetTypeId, number>>>): number {
  return TARGET_TYPE_LIST.reduce((sum, type) => sum + (activeCount[type.id] ?? 0), 0);
}

function typeAllowed(
  typeId: TargetTypeId,
  phase: number,
  activeCount: Readonly<Partial<Record<TargetTypeId, number>>>,
): boolean {
  const type = TARGET_TYPES[typeId];
  if (phase < type.minPhase) return false;
  if ((activeCount[typeId] ?? 0) >= type.maxPerType) return false;
  return true;
}

/** Weighted, phase-gated choice of the next target type. Returns null when nothing may spawn. */
export interface SpawnContext {
  /** Sturmvogel only appears while the wind blows. */
  readonly windActive?: boolean;
  /** Map-exclusive target variants: spawn weight overrides per type. */
  readonly weightOverrides?: Readonly<Partial<Record<TargetTypeId, number>>>;
}

/** True if the type may spawn now: phase gate, per-type limit and wind gate. */
export function isTypeAvailable(
  type: TargetTypeConfig,
  progress: number,
  activeCount: Readonly<Partial<Record<TargetTypeId, number>>>,
  ctx: SpawnContext = {},
): boolean {
  if (progress < type.minPhase) return false;
  if (type.maxActive <= 0) return false;
  if ((activeCount[type.id] ?? 0) >= Math.min(type.maxPerType, type.maxActive)) return false;
  if (type.flags.needsWind && ctx.windActive !== true) return false;
  return true;
}

/** Phase-aware spawn weight of a type (map overrides win). */
export function typeWeight(
  type: TargetTypeConfig,
  progress: number,
  overrides?: Readonly<Partial<Record<TargetTypeId, number>>>,
): number {
  const override = overrides?.[type.id];
  return Math.max(0, override ?? type.phaseWeights[phaseIndex(progress)] ?? type.weight);
}

export function pickTargetType(
  rng: Rng,
  progress: number,
  activeCount: Readonly<Partial<Record<TargetTypeId, number>>>,
  ctx: SpawnContext = {},
): TargetTypeId | null {
  if (totalActive(activeCount) >= maxActiveTargets(difficultyForPhase(progress))) return null;
  const candidates = TARGET_TYPE_LIST.filter((t) => isTypeAvailable(t, progress, activeCount, ctx));
  if (candidates.length === 0) return null;
  const total = candidates.reduce(
    (sum, t) => sum + typeWeight(t, progress, ctx.weightOverrides),
    0,
  );
  if (total <= 0) return null;
  let r = rng.nextFloat() * total;
  for (const t of candidates) {
    r -= typeWeight(t, progress, ctx.weightOverrides);
    if (r <= 0) return t.id;
  }
  return candidates.at(-1)?.id ?? null;
}

/** Birds spawned per pick: flocks of 5–8, formations of 2 (50 %), otherwise 1. */
export function formationSize(type: TargetTypeConfig, rng: Rng): number {
  if (type.flags.swarmMember) return 5 + Math.floor(rng.nextFloat() * 4);
  if (type.flags.formation && rng.chance(0.5)) return 2;
  return 1;
}

function edgePoint(edge: Edge, rng: Rng, b: Bounds): Point {
  const { width: w, height: h, margin: m } = b;
  switch (edge) {
    case 'top':
      return { x: rng.range(w * 0.1, w * 0.9), y: -m };
    case 'right':
      return { x: w + m, y: rng.range(h * 0.1, h * 0.6) };
    case 'bottom':
      return { x: rng.range(w * 0.15, w * 0.85), y: h + m };
    case 'left':
      return { x: -m, y: rng.range(h * 0.1, h * 0.6) };
    default:
      return { x: -m, y: h * 0.3 };
  }
}

const OPPOSITE: Readonly<Record<Edge, Edge>> = {
  top: 'bottom',
  bottom: 'top',
  left: 'right',
  right: 'left',
};

function exitEdgeFor(edge: Edge, rng: Rng): Edge {
  const others = EDGES.filter((e) => e !== edge);
  const opposite = others.indexOf(OPPOSITE[edge]);
  // 60% opposite edge, 40% one of the two adjacent edges.
  if (rng.chance(0.6) && opposite >= 0) return OPPOSITE[edge];
  const adjacent = others.filter((e) => e !== OPPOSITE[edge]);
  return adjacent[rng.int(0, Math.max(0, adjacent.length - 1))] ?? OPPOSITE[edge];
}

function pickKind(type: TargetTypeId, rng: Rng, edge: Edge): FlightKind {
  const kinds = TARGET_TYPES[type].flightKinds;
  const hovered = rng.chance(0.18) && edge !== 'bottom';
  if (hovered) return 'hover';
  return kinds[rng.int(0, kinds.length - 1)] ?? 'line';
}

/**
 * Builds a complete, deterministic spawn plan for one target.
 * Returns null when the phase does not allow the type or a limit is reached.
 */
export function buildSpawnPlan(
  typeId: TargetTypeId,
  rng: Rng,
  bounds: Bounds,
  phase: number,
  activeCount: Readonly<Partial<Record<TargetTypeId, number>>>,
): SpawnPlan | null {
  if (!typeAllowed(typeId, phase, activeCount)) return null;
  if (totalActive(activeCount) >= maxActiveTargets(difficultyForPhase(phase))) return null;

  const type = TARGET_TYPES[typeId];
  const edge = chooseEdge(rng);
  const position = edgePoint(edge, rng, bounds);
  const depthStart = rng.range(type.depthMin, type.depthMax);
  const depthEnd = Math.max(0, Math.min(1, depthStart + rng.range(-0.25, 0.25)));
  const depthMid = (depthStart + depthEnd) / 2;
  const speed =
    type.speed * (1 + rng.range(-type.speedVariance, type.speedVariance)) * (0.6 + 0.4 * depthMid);

  const kind = pickKind(typeId, rng, edge);
  const exitEdge = exitEdgeFor(edge, rng);
  const { width: w, height: h } = bounds;
  const center: Point = { x: w * 0.5, y: h * 0.45 };
  let exit: Point;
  if (kind === 'hover') {
    exit = { x: rng.range(w * 0.2, w * 0.8), y: rng.range(h * 0.15, h * 0.6) };
  } else if (kind === 'flee') {
    exit = {
      x: position.x + (position.x < center.x ? -w * 0.4 : w * 0.4),
      y: position.y - h * 0.2,
    };
  } else {
    exit = edgePoint(exitEdge, rng, bounds);
  }

  const travel = Math.max(120, Math.hypot(exit.x - position.x, exit.y - position.y));
  const hoverShare = kind === 'hover' ? 1.6 : 1;
  const durationMs = Math.max(900, (travel / Math.max(40, speed)) * 1000 * hoverShare);

  const flight: FlightOptions = {
    kind,
    from: position,
    to: exit,
    durationMs,
    depthStart,
    depthEnd,
    amplitude:
      kind === 'sine' || kind === 'zigzag'
        ? rng.range(30, 90) * (0.5 + depthMid)
        : kind === 'spiral'
          ? rng.range(40, 110) * (0.5 + depthMid)
          : kind === 'hover'
            ? rng.range(18, 50)
            : kind === 'bezier'
              ? rng.range(60, 140)
              : kind === 'flee'
                ? travel
                : 0,
    frequency: rng.range(0.8, 2.2),
    turns: rng.int(2, 4),
    fleeFrom: center,
  };

  return { typeId, edge, position, exit, flight, depthStart, depthEnd, speed };
}

/** Formation offset for a wingman: lateral displacement from the leader's path. */
export function formationOffset(rng: Rng, spacing: number): Point {
  const side = rng.chance(0.5) ? -1 : 1;
  return { x: rng.range(0.6, 1.4) * spacing * -0.6, y: side * rng.range(0.6, 1.2) * spacing };
}
