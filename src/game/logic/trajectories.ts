export type FlightKind =
  'line' | 'sine' | 'bezier' | 'spiral' | 'dive' | 'zigzag' | 'hover' | 'flee';

export interface Point {
  readonly x: number;
  readonly y: number;
}

export interface FlightOptions {
  readonly kind: FlightKind;
  readonly from: Point;
  readonly to: Point;
  readonly durationMs: number;
  /** 0 = far, 1 = near. */
  readonly depthStart: number;
  readonly depthEnd: number;
  /** Sine amplitude, zigzag width, spiral max radius, hover radius or flee distance (px). */
  readonly amplitude?: number;
  /** Sine/hover frequency in cycles per flight. */
  readonly frequency?: number;
  readonly control1?: Point;
  readonly control2?: Point;
  /** Spiral turns / zigzag segments. */
  readonly turns?: number;
  /** Lateral offset applied to start and end (formation flight). */
  readonly formationOffset?: Point;
  /** Point to flee from (kind === 'flee'). */
  readonly fleeFrom?: Point;
}

export interface FlightSample {
  readonly x: number;
  readonly y: number;
  readonly angle: number;
  readonly scale: number;
  readonly depth: number;
  readonly done: boolean;
}

export interface FlightPath {
  readonly kind: FlightKind;
  readonly durationMs: number;
  readonly from: Point;
  readonly to: Point;
  sample(tMs: number): FlightSample;
}

export const DEPTH_SCALE_MIN = 0.45;
export const DEPTH_SCALE_MAX = 1;

/** Near objects (depth 1) are drawn at full size, far ones (depth 0) at DEPTH_SCALE_MIN. */
export function depthScale(depth: number): number {
  return DEPTH_SCALE_MIN + (DEPTH_SCALE_MAX - DEPTH_SCALE_MIN) * clamp01(depth);
}

export function clamp01(value: number): number {
  return Math.max(0, Math.min(1, value));
}

export function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

export function lerpPoint(a: Point, b: Point, t: number): Point {
  return { x: lerp(a.x, b.x, t), y: lerp(a.y, b.y, t) };
}

export function distance(a: Point, b: Point): number {
  return Math.hypot(b.x - a.x, b.y - a.y);
}

function unit(from: Point, to: Point): Point {
  const d = distance(from, to);
  if (d < 1e-6) return { x: 1, y: 0 };
  return { x: (to.x - from.x) / d, y: (to.y - from.y) / d };
}

function perpendicular(v: Point): Point {
  return { x: -v.y, y: v.x };
}

function easeOutCubic(t: number): number {
  return 1 - Math.pow(1 - t, 3);
}

function cubicBezier(p0: Point, p1: Point, p2: Point, p3: Point, t: number): Point {
  const u = 1 - t;
  const a = u * u * u;
  const b = 3 * u * u * t;
  const c = 3 * u * t * t;
  const d = t * t * t;
  return {
    x: a * p0.x + b * p1.x + c * p2.x + d * p3.x,
    y: a * p0.y + b * p1.y + c * p2.y + d * p3.y,
  };
}

/** Default control points for a cubic bezier: a gentle S-curve perpendicular to the main direction. */
export function defaultControls(o: FlightOptions): { control1: Point; control2: Point } {
  const dir = unit(o.from, o.to);
  const perp = perpendicular(dir);
  const amp = o.amplitude ?? 80;
  return {
    control1: {
      x: lerp(o.from.x, o.to.x, 0.33) + perp.x * amp,
      y: lerp(o.from.y, o.to.y, 0.33) + perp.y * amp,
    },
    control2: {
      x: lerp(o.from.x, o.to.x, 0.66) - perp.x * amp,
      y: lerp(o.from.y, o.to.y, 0.66) - perp.y * amp,
    },
  };
}

type PositionFn = (t: number) => Point;

function buildPosition(o: FlightOptions, from: Point, to: Point): PositionFn {
  const amp = o.amplitude ?? 0;
  const freq = o.frequency ?? 1;
  switch (o.kind) {
    case 'line':
      return (t) => lerpPoint(from, to, t);
    case 'sine': {
      const dir = unit(from, to);
      const perp = perpendicular(dir);
      return (t) => {
        const base = lerpPoint(from, to, t);
        const offset = amp * Math.sin(Math.PI * 2 * freq * t);
        return { x: base.x + perp.x * offset, y: base.y + perp.y * offset };
      };
    }
    case 'bezier': {
      const defaults = defaultControls({ ...o, from, to });
      const c1 = o.control1 ?? defaults.control1;
      const c2 = o.control2 ?? defaults.control2;
      return (t) => cubicBezier(from, c1, c2, to, t);
    }
    case 'spiral':
      return (t) => {
        const center = lerpPoint(from, to, t);
        const radius = amp * t;
        const a = Math.PI * 2 * (o.turns ?? 2) * t;
        return { x: center.x + Math.cos(a) * radius, y: center.y + Math.sin(a) * radius };
      };
    case 'dive':
      return (t) => ({ x: lerp(from.x, to.x, t), y: lerp(from.y, to.y, easeOutCubic(t)) });
    case 'zigzag': {
      const dir = unit(from, to);
      const perp = perpendicular(dir);
      const segments = Math.max(1, Math.floor(o.turns ?? 3));
      return (t) => {
        const base = lerpPoint(from, to, t);
        const scaled = t * segments;
        const index = Math.min(segments - 1, Math.floor(scaled));
        const local = scaled - index;
        const triangle = 1 - Math.abs(2 * local - 1);
        const sign = index % 2 === 0 ? -1 : 1;
        const offset = sign * amp * triangle;
        return { x: base.x + perp.x * offset, y: base.y + perp.y * offset };
      };
    }
    case 'hover': {
      const enter = 0.2;
      return (t) => {
        if (t < enter) {
          const k = easeOutCubic(t / enter);
          return lerpPoint(from, to, k);
        }
        const phase = (Math.PI * 2 * freq * (t - enter)) / (1 - enter);
        return { x: to.x + Math.cos(phase) * amp, y: to.y + Math.sin(phase * 0.8) * amp * 0.5 };
      };
    }
    case 'flee': {
      const away = unit(o.fleeFrom ?? { x: to.x, y: to.y }, from);
      const d = amp > 0 ? amp : distance(from, to);
      return (t) => ({
        x: from.x + away.x * d * Math.pow(t, 1.4),
        y: from.y + away.y * d * Math.pow(t, 1.4),
      });
    }
    default:
      return (t) => lerpPoint(from, to, t);
  }
}

/**
 * Builds a deterministic flight path. The result is a pure function of the options:
 * the caller derives the options from a seeded RNG, the path itself never uses randomness.
 */
export function buildFlightPath(o: FlightOptions): FlightPath {
  const off = o.formationOffset ?? { x: 0, y: 0 };
  const from = { x: o.from.x + off.x, y: o.from.y + off.y };
  const to = { x: o.to.x + off.x, y: o.to.y + off.y };
  const durationMs = Math.max(1, o.durationMs);
  const position = buildPosition(o, from, to);

  return {
    kind: o.kind,
    durationMs,
    from,
    to,
    sample(tMs: number): FlightSample {
      const t = clamp01(tMs / durationMs);
      const p = position(t);
      const ahead = position(Math.min(1, t + 0.004));
      const behind = position(Math.max(0, t - 0.004));
      const angle = Math.atan2(ahead.y - behind.y, ahead.x - behind.x);
      const depth = lerp(o.depthStart, o.depthEnd, t);
      return { x: p.x, y: p.y, angle, scale: depthScale(depth), depth, done: tMs >= durationMs };
    },
  };
}
