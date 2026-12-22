/**
 * Plans and runs round events deterministically from the round seed.
 *
 * Planning walks the round phases (calm intro → ramp → mid → recovery → final → finale),
 * rolls one event per phase and places it inside the phase window without overlap.
 * While an event is active `modifiers()` exposes its effects to SpawnDirector / scoring /
 * audio; `timeRift` additionally applies slow motion through `modifiers().slowmo`.
 */
import {
  EMPTY_BONUS_TYPES,
  EVENTS,
  ROUND_PHASES,
  type EventAmbience,
  type EventId,
  type GameEventConfig,
} from '../config/events';
import { BOSSES, type BossId } from '../config/bosses';
import { ROUND } from '../config/balancing';
import type { MapId } from '../config/maps';
import type { TargetTypeId } from '../config/targets';
import type { Rng } from '../core/rng';

export interface PlannedEvent {
  readonly id: EventId;
  readonly config: GameEventConfig;
  readonly startMs: number;
  readonly endMs: number;
  /** Wind direction rolled at plan time (±1). */
  readonly windSign: 1 | -1;
  readonly bossId: BossId | null;
}

export interface EventModifiers {
  readonly spawnMult: number;
  readonly speedMult: number;
  readonly scoreMult: number;
  readonly windActive: boolean;
  readonly windX: number;
  readonly fogDensity: number;
  readonly rain: boolean;
  readonly comboWindowScale: number;
  readonly slowmo: number;
  readonly musicIntensity: number | null;
  readonly bonusTypes: readonly TargetTypeId[];
  readonly ambience: EventAmbience | null;
}

export interface EventUpdate {
  readonly started: readonly PlannedEvent[];
  readonly ended: readonly PlannedEvent[];
}

/** Breathing room between two events and after a phase start. */
export const EVENT_GAP_MS = 2_500;
export const EVENT_PHASE_LEAD_MS = 1_200;
export const EVENT_PHASE_TAIL_MS = 2_500;

const NEUTRAL: EventModifiers = {
  spawnMult: 1,
  speedMult: 1,
  scoreMult: 1,
  windActive: false,
  windX: 0,
  fogDensity: 0,
  rain: false,
  comboWindowScale: 1,
  slowmo: 1,
  musicIntensity: null,
  bonusTypes: EMPTY_BONUS_TYPES,
  ambience: null,
};

function pickWeighted(candidates: readonly GameEventConfig[], roll: number): GameEventConfig {
  const total = candidates.reduce((sum, candidate) => sum + Math.max(0, candidate.weight), 0);
  let cursor = roll * total;
  for (const candidate of candidates) {
    cursor -= Math.max(0, candidate.weight);
    if (cursor <= 0) return candidate;
  }
  const last = candidates[candidates.length - 1];
  if (!last) throw new Error('pickWeighted: no candidates');
  return last;
}

export class EventDirector {
  private plan: PlannedEvent[] = [];
  private active: PlannedEvent | null = null;
  private elapsedMs = 0;
  private cursor = 0;

  constructor(
    private readonly rng: Rng,
    private readonly mapId: MapId,
    private readonly totalMs: number = ROUND.durationMs,
  ) {}

  /** Deterministic per-round schedule (same seed + map → same plan). */
  planRound(): readonly PlannedEvent[] {
    const plan: PlannedEvent[] = [];
    let bossPlanned = false;
    for (const phase of ROUND_PHASES) {
      if (phase.eventChance <= 0) continue;
      if (phase.eventChance < 1 && !this.rng.chance(phase.eventChance)) continue;
      const candidates = EVENTS.filter(
        (event) =>
          event.phases.includes(phase.id) &&
          phase.intensities.includes(event.intensity) &&
          event.maps.includes(this.mapId) &&
          !(event.id === 'bossArrival' && bossPlanned),
      );
      if (candidates.length === 0) continue;
      const config = pickWeighted(candidates, this.rng.nextFloat());
      const phaseStart = phase.start * this.totalMs;
      const phaseEnd = phase.end * this.totalMs;
      const duration = Math.min(
        config.durationMs,
        Math.max(3_000, phaseEnd - phaseStart - EVENT_PHASE_TAIL_MS),
      );
      const earliest = phaseStart + EVENT_PHASE_LEAD_MS;
      const latest = Math.max(earliest, phaseEnd - duration - 800);
      let startMs = this.rng.range(earliest, latest);
      const previous = plan[plan.length - 1];
      if (previous && startMs < previous.endMs + EVENT_GAP_MS)
        startMs = previous.endMs + EVENT_GAP_MS;
      if (startMs + duration > phaseEnd) continue;
      const windSign: 1 | -1 = this.rng.chance(0.5) ? 1 : -1;
      let bossId: BossId | null = null;
      if (config.id === 'bossArrival') {
        const bosses = BOSSES.filter((boss) => boss.maps.includes(this.mapId));
        const boss = bosses[this.rng.int(0, Math.max(0, bosses.length - 1))];
        if (!boss) continue;
        bossId = boss.id;
        bossPlanned = true;
      }
      plan.push({ id: config.id, config, startMs, endMs: startMs + duration, windSign, bossId });
    }
    this.plan = plan;
    this.cursor = 0;
    this.active = null;
    this.elapsedMs = 0;
    return plan;
  }

  /**
   * Endless mode: appends one random event (any phase, this map, no boss) starting at
   * `startMs` (must be after every planned event). Deterministic via the director rng.
   */
  planEndlessEvent(startMs: number): PlannedEvent | null {
    const last = this.plan[this.plan.length - 1];
    if (last && startMs < last.startMs) return null;
    const candidates = EVENTS.filter(
      (event) => event.maps.includes(this.mapId) && event.id !== 'bossArrival',
    );
    if (candidates.length === 0) return null;
    const config = pickWeighted(candidates, this.rng.nextFloat());
    const windSign: 1 | -1 = this.rng.chance(0.5) ? 1 : -1;
    const planned: PlannedEvent = {
      id: config.id,
      config,
      startMs,
      endMs: startMs + config.durationMs,
      windSign,
      bossId: null,
    };
    this.plan = [...this.plan, planned];
    return planned;
  }

  /** Advance round time; returns events that started / ended in this tick. */
  update(dtMs: number): EventUpdate {
    const started: PlannedEvent[] = [];
    const ended: PlannedEvent[] = [];
    this.elapsedMs += Math.max(0, dtMs);
    while (this.cursor < this.plan.length) {
      const next = this.plan[this.cursor];
      if (!next || next.startMs > this.elapsedMs) break;
      this.cursor += 1;
      if (this.active) ended.push(this.active);
      this.active = next;
      started.push(next);
    }
    if (this.active && this.elapsedMs >= this.active.endMs) {
      ended.push(this.active);
      this.active = null;
    }
    return { started, ended };
  }

  /** End the active event early (e.g. boss defeated). Returns the ended event. */
  endActive(): PlannedEvent | null {
    const current = this.active;
    this.active = null;
    return current;
  }

  get current(): PlannedEvent | null {
    return this.active;
  }

  get elapsed(): number {
    return this.elapsedMs;
  }

  isActive(id: EventId): boolean {
    return this.active?.id === id;
  }

  nextUpcoming(): PlannedEvent | null {
    return this.plan[this.cursor] ?? null;
  }

  /** Active event effects merged into neutral defaults (all 1 / off when nothing runs). */
  modifiers(): EventModifiers {
    if (!this.active) return NEUTRAL;
    const fx = this.active.config.effects;
    return {
      spawnMult: fx.spawnMult ?? 1,
      speedMult: fx.speedMult ?? 1,
      scoreMult: fx.scoreMult ?? 1,
      windActive: fx.windActive ?? false,
      windX: (fx.windX ?? 0) * this.active.windSign,
      fogDensity: fx.fogDensity ?? 0,
      rain: fx.rain ?? false,
      comboWindowScale: fx.comboWindowScale ?? 1,
      slowmo: fx.slowmo ?? 1,
      musicIntensity: fx.musicIntensity ?? null,
      bonusTypes: fx.bonusTypes ?? EMPTY_BONUS_TYPES,
      ambience: fx.ambience ?? null,
    };
  }

  reset(): void {
    this.plan = [];
    this.active = null;
    this.elapsedMs = 0;
    this.cursor = 0;
  }
}
