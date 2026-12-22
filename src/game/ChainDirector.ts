/**
 * Executes resolved chain effects on the scene and exposes the `onStep` hook that props
 * (Phase 3) call. Until props exist, target-type hits feed chains whose step action is `hit`.
 */
import { audio } from '../audio/audio';
import { chainsForMap, type ChainConfig } from '../config/chains';
import type { MapId } from '../config/maps';
import { appEvents } from '../core/events';
import { t } from '../core/i18n';
import type { GameScene } from './GameScene';
import { ChainTracker, type ChainStepInput, type ChainStepResult } from './logic/chains';
import { noteChainStep } from './logic/roundTrackers';
import { emitTime } from './roundFlow';

export const CHAIN_TRICKSHOT_MS = 3_000;

export class ChainDirector {
  readonly tracker: ChainTracker;
  private scoreMult = 1;
  private multUntilMs = 0;
  private trickshotUntilMs = 0;
  private readonly byId: ReadonlyMap<string, ChainConfig>;

  constructor(
    private readonly scene: GameScene,
    mapId: MapId,
    private readonly onStep?: (result: ChainStepResult) => void,
  ) {
    const chains = chainsForMap(mapId);
    this.tracker = new ChainTracker(chains, mapId);
    this.byId = new Map(chains.map((chain) => [chain.id, chain]));
  }

  /** Prop callback hook – props call this when their station action fires. */
  readonly onStepInput = (input: ChainStepInput): readonly ChainStepResult[] => {
    const results = this.tracker.trigger(input, this.scene.time.now);
    for (const result of results) this.apply(result);
    return results;
  };

  /** Interim bridge: shooting a target type counts as `hit` on a prop of the same id. */
  readonly onTargetHit = (propId: string): void => {
    this.onStepInput({ propId, action: 'hit' });
  };

  /** Resolve stations whose delay elapsed. */
  update(nowMs: number): void {
    for (const result of this.tracker.advance(nowMs)) this.apply(result);
  }

  /** Temporary chain score multiplier (1 when none active). */
  get scoreMultiplier(): number {
    return this.scene.time.now < this.multUntilMs ? this.scoreMult : 1;
  }

  /** Chain payoff → upcoming hits count as trickshots. */
  get trickshotActive(): boolean {
    return this.scene.time.now < this.trickshotUntilMs;
  }

  reset(): void {
    this.tracker.reset();
    this.scoreMult = 1;
    this.multUntilMs = 0;
    this.trickshotUntilMs = 0;
  }

  private apply(result: ChainStepResult): void {
    const scene = this.scene;
    const now = scene.time.now;
    const fx = result.effects;
    const name = t(result.nameKey);
    audio.chainStep(result.stepIndex);
    noteChainStep(scene.stats, result.stepIndex + 1, result.completed);
    appEvents.emit('game:chain', {
      chainId: result.chainId,
      name,
      stepIndex: result.stepIndex,
      totalSteps: result.totalSteps,
      completed: result.completed,
    });
    const cx = scene.bounds.width / 2;
    const cy = scene.bounds.height * 0.62;
    if (fx.points) {
      const points = Math.round(fx.points * this.scoreMultiplier);
      scene.stats.score += points;
      appEvents.emit('game:score', { score: scene.stats.score, gained: points });
      scene.effects?.scorePopup(cx, cy, `+${points}`, true);
    }
    if (fx.spawn) {
      const progress = scene.progress();
      for (let i = 0; i < fx.spawn; i += 1) scene.trySpawn(progress);
    }
    if (fx.goldenSwarm) scene.startGoldenSwarm(now + 8_000);
    if (fx.slowmoMs) scene.slowmoUntil = Math.max(scene.slowmoUntil, now + fx.slowmoMs);
    if (fx.bonusTimeMs) {
      scene.timeLeftMs += fx.bonusTimeMs;
      scene.roundTotalMs += fx.bonusTimeMs;
      emitTime(scene);
      scene.effects?.bonusText(
        cx,
        cy - 40,
        t('boss.reward.time', { seconds: Math.round(fx.bonusTimeMs / 1000) }),
      );
    }
    if (fx.mult && fx.multMs) {
      this.scoreMult = fx.mult;
      this.multUntilMs = now + fx.multMs;
    }
    if (fx.achievementKey) {
      const text = t(fx.achievementKey);
      appEvents.emit('game:achievement', { key: fx.achievementKey, text });
      scene.effects?.bonusText(cx, cy - 70, text);
    }
    if (result.completed || result.trickshot) {
      this.trickshotUntilMs = now + CHAIN_TRICKSHOT_MS;
      scene.effects?.flash();
      scene.effects?.feathersBurst(cx, cy, true);
      scene.effects?.bannerText(t('chain.complete', { name }));
    }
    this.onStep?.(result);
    void this.byId;
  }
}
