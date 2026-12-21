import { TARGET_TYPES, clampSpeed, type TargetTypeId } from '../config/targets';
import type { Rng } from '../core/rng';
import { intervalScale, speedScale } from './logic/difficulty';
import {
  buildSpawnPlan,
  difficultyForPhase,
  formationOffset,
  formationSize,
  maxActiveTargets,
  pickTargetType,
  spawnIntervalMs,
  type SpawnPlan,
} from './logic/spawnRules';

type Bounds = Parameters<typeof buildSpawnPlan>[2];

export interface SpawnHost {
  spawn(plan: SpawnPlan): void;
  counts(): Readonly<Partial<Record<TargetTypeId, number>>>;
  bounds(): Bounds;
}

export const WIND_FIRST_DELAY_MS = 18_000;
export const WIND_MIN_GAP_MS = 22_000;
export const WIND_MAX_GAP_MS = 38_000;
export const WIND_DURATION_MS = 9_000;
export const SPAWN_CATCHUP_CAP = 3;

/**
 * Owns spawn cadence, type choice, formations and the wind cycle.
 * Difficulty factor > 1 → shorter intervals and faster birds.
 */
export class SpawnDirector {
  windActive = false;
  windVector = { x: 0, y: 0 };
  private windTimerMs = WIND_FIRST_DELAY_MS;
  private accMs = 0;

  constructor(
    private readonly rng: Rng,
    private readonly host: SpawnHost,
  ) {}

  intervalMs(progress: number, difficulty: number): number {
    return spawnIntervalMs(progress) * intervalScale(difficulty);
  }

  maxActive(progress: number, difficulty: number): number {
    return Math.max(
      1,
      Math.round(maxActiveTargets(difficultyForPhase(progress)) * (0.85 + 0.15 * difficulty)),
    );
  }

  /** Full cadence (used when the scene delegates spawning entirely). */
  update(dtMs: number, progress: number, difficulty: number, active: number): void {
    this.updateWind(dtMs);
    const interval = this.intervalMs(progress, difficulty);
    this.accMs += dtMs;
    if (this.accMs > interval * SPAWN_CATCHUP_CAP) this.accMs = interval;
    let guard = 0;
    while (this.accMs >= interval && guard < SPAWN_CATCHUP_CAP) {
      this.accMs -= interval;
      this.trySpawn(progress, difficulty, active + guard);
      guard += 1;
    }
  }

  /** Wind cycle: off for 22–38 s, then on for 9 s (Sturmvogel window). */
  updateWind(dtMs: number): void {
    this.windTimerMs -= dtMs;
    if (this.windTimerMs > 0) return;
    if (this.windActive) {
      this.windActive = false;
      this.windVector = { x: 0, y: 0 };
      this.windTimerMs = this.rng.range(WIND_MIN_GAP_MS, WIND_MAX_GAP_MS);
      return;
    }
    this.windActive = true;
    this.windTimerMs = WIND_DURATION_MS;
    this.windVector = {
      x: (this.rng.chance(0.5) ? 1 : -1) * this.rng.range(60, 140),
      y: this.rng.range(-20, 20),
    };
  }

  /** Picks a type and spawns it (plus formation / flock siblings). */
  trySpawn(progress: number, difficulty: number, active: number): void {
    if (active >= this.maxActive(progress, difficulty)) return;
    const typeId = pickTargetType(this.rng, progress, this.host.counts(), {
      windActive: this.windActive,
    });
    if (!typeId) return;
    const type = TARGET_TYPES[typeId];
    const size = formationSize(type, this.rng);
    const offset = formationOffset(this.rng, 72);
    for (let i = 0; i < size; i++) {
      const plan = buildSpawnPlan(
        typeId,
        this.rng,
        this.host.bounds(),
        progress,
        this.host.counts(),
      );
      if (!plan) break;
      this.host.spawn({
        ...plan,
        speed: clampSpeed(type, plan.speed * speedScale(difficulty)),
        flight:
          i === 0
            ? plan.flight
            : { ...plan.flight, formationOffset: { x: offset.x * i, y: offset.y * i } },
      });
    }
  }

  reset(): void {
    this.windActive = false;
    this.windVector = { x: 0, y: 0 };
    this.windTimerMs = WIND_FIRST_DELAY_MS;
    this.accMs = 0;
  }
}
