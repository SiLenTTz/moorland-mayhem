/**
 * Pure chain-reaction state machine. A chain advances station by station; a triggered
 * station stays *pending* until its `delayMs` elapsed, then resolves its effects and the
 * next station becomes eligible. If the player is too slow (`timeoutMs`) the chain resets.
 */
import {
  CHAIN_DEFAULT_TIMEOUT_MS,
  type ChainConfig,
  type ChainEffects,
  type ChainStepConfig,
} from '../../config/chains';
import type { MapId } from '../../config/maps';

export interface ChainStepInput {
  readonly propId: string;
  readonly action: string;
}

export interface ChainState {
  readonly chainId: string;
  /** Index of the station that is expected next. */
  readonly stepIndex: number;
  /** Set while the last triggered station is still waiting for its `delayMs`. */
  readonly pendingSinceMs: number | null;
  /** When the next station became/will become eligible (null = chain not started). */
  readonly eligibleAtMs: number | null;
  /** Completed at least once since the last reset. */
  readonly completed: boolean;
}

export interface ChainStepResult {
  readonly chainId: string;
  readonly nameKey: ChainConfig['nameKey'];
  readonly stepIndex: number;
  readonly totalSteps: number;
  readonly effects: ChainEffects;
  readonly completed: boolean;
  /** Chain finished (or the station flagged it) → upcoming hits count as trickshots. */
  readonly trickshot: boolean;
}

interface MutableState {
  stepIndex: number;
  pendingSinceMs: number | null;
  pendingSinceMsStep: ChainStepConfig | null;
  eligibleAtMs: number | null;
  completed: boolean;
}

const NO_EFFECTS: ChainEffects = {};

export class ChainTracker {
  private readonly states = new Map<string, MutableState>();
  private readonly configs: readonly ChainConfig[];

  constructor(configs: readonly ChainConfig[], mapId?: MapId) {
    this.configs = mapId ? configs.filter((chain) => chain.maps.includes(mapId)) : configs;
    for (const chain of this.configs) this.states.set(chain.id, this.freshState());
  }

  chains(): readonly ChainConfig[] {
    return this.configs;
  }

  state(chainId: string): ChainState | null {
    const st = this.states.get(chainId);
    if (!st) return null;
    return {
      chainId,
      stepIndex: st.stepIndex,
      pendingSinceMs: st.pendingSinceMs,
      eligibleAtMs: st.eligibleAtMs,
      completed: st.completed,
    };
  }

  /** Feed a prop action. Returns the results that resolved immediately (delayMs = 0). */
  trigger(input: ChainStepInput, nowMs: number): ChainStepResult[] {
    const results: ChainStepResult[] = [];
    for (const chain of this.configs) {
      const st = this.states.get(chain.id);
      if (!st || st.pendingSinceMs !== null) continue;
      if (this.timedOut(chain, st, nowMs)) this.restart(st, chain, nowMs);
      const step = chain.steps[st.stepIndex];
      if (!step || step.auto) continue;
      if (step.propId !== input.propId || step.action !== input.action) continue;
      if (st.eligibleAtMs !== null && nowMs < st.eligibleAtMs) continue;
      this.beginStep(chain, st, step, st.stepIndex, nowMs, results);
      break;
    }
    return results;
  }

  /** Resolve pending stations whose delay elapsed. Returns their effects. */
  advance(nowMs: number): ChainStepResult[] {
    const results: ChainStepResult[] = [];
    for (const chain of this.configs) {
      const st = this.states.get(chain.id);
      if (!st || st.pendingSinceMs === null || !st.pendingSinceMsStep) continue;
      const step = st.pendingSinceMsStep;
      if (nowMs - st.pendingSinceMs < step.delayMs) continue;
      this.resolveStep(chain, st, step, nowMs, results);
    }
    return results;
  }

  reset(): void {
    for (const chain of this.configs) this.states.set(chain.id, this.freshState());
  }

  private freshState(): MutableState {
    return {
      stepIndex: 0,
      pendingSinceMs: null,
      pendingSinceMsStep: null,
      eligibleAtMs: null,
      completed: false,
    };
  }

  private timedOut(chain: ChainConfig, st: MutableState, nowMs: number): boolean {
    if (st.stepIndex === 0 || st.eligibleAtMs === null) return false;
    return nowMs - st.eligibleAtMs > (chain.timeoutMs ?? CHAIN_DEFAULT_TIMEOUT_MS);
  }

  private restart(st: MutableState, chain: ChainConfig, nowMs: number): void {
    const keepCompleted = st.completed;
    this.states.set(chain.id, {
      ...this.freshState(),
      completed: keepCompleted,
      eligibleAtMs: null,
    });
    void nowMs;
  }

  private beginStep(
    chain: ChainConfig,
    st: MutableState,
    step: ChainStepConfig,
    stepIndex: number,
    nowMs: number,
    results: ChainStepResult[],
  ): void {
    st.pendingSinceMs = nowMs;
    st.pendingSinceMsStep = step;
    st.stepIndex = stepIndex + 1;
    if (step.delayMs <= 0) this.resolveStep(chain, st, step, nowMs, results);
  }

  private resolveStep(
    chain: ChainConfig,
    st: MutableState,
    step: ChainStepConfig,
    nowMs: number,
    results: ChainStepResult[],
  ): void {
    const stepIndex = Math.max(0, st.stepIndex - 1);
    st.pendingSinceMs = null;
    st.pendingSinceMsStep = null;
    const finished = st.stepIndex >= chain.steps.length;
    const effects = step.effects ?? NO_EFFECTS;
    if (finished) {
      st.completed = true;
      st.stepIndex = 0;
      st.eligibleAtMs = null;
    } else {
      st.eligibleAtMs = nowMs;
    }
    results.push({
      chainId: chain.id,
      nameKey: chain.nameKey,
      stepIndex,
      totalSteps: chain.steps.length,
      effects,
      completed: finished,
      trickshot: finished || effects.trickshot === true,
    });
    const next = chain.steps[st.stepIndex];
    if (!finished && next?.auto) this.beginStep(chain, st, next, st.stepIndex, nowMs, results);
  }
}
