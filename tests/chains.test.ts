import { describe, expect, it } from 'vitest';
import { CHAINS, chainsForMap, type ChainConfig } from '../src/config/chains';
import { MAP_IDS } from '../src/config/maps';
import { de } from '../src/core/locales/de';
import { en } from '../src/core/locales/en';
import { ChainTracker, type ChainStepResult } from '../src/game/logic/chains';

const testChain: ChainConfig = {
  id: 'test',
  nameKey: 'app.title',
  maps: MAP_IDS,
  timeoutMs: 1_000,
  steps: [
    { propId: 'rope', action: 'pull', delayMs: 500, effects: { points: 100 } },
    { propId: 'bucket', action: 'tip', delayMs: 0, effects: { spawn: 2 } },
    {
      propId: 'bell',
      action: 'ring',
      delayMs: 0,
      effects: { mult: 2, multMs: 1_000, achievementKey: 'chain.secret.seilglocke' },
    },
  ],
};

describe('chains config', () => {
  it('defines at least five chains with 2–5 stations each', () => {
    expect(CHAINS.length).toBeGreaterThanOrEqual(5);
    for (const chain of CHAINS) {
      expect(chain.steps.length, chain.id).toBeGreaterThanOrEqual(2);
      expect(chain.steps.length, chain.id).toBeLessThanOrEqual(5);
      expect(chain.maps.length, chain.id).toBeGreaterThan(0);
      expect(chain.nameKey in de, chain.nameKey).toBe(true);
      expect(chain.nameKey in en, chain.nameKey).toBe(true);
      for (const step of chain.steps) {
        expect(step.delayMs, chain.id).toBeGreaterThanOrEqual(0);
        if (step.effects?.achievementKey) {
          expect(step.effects.achievementKey in de).toBe(true);
          expect(step.effects.achievementKey in en).toBe(true);
        }
      }
    }
  });

  it('covers every map with at least two chains and includes the rope→bucket→bell→golden swarm example', () => {
    for (const map of MAP_IDS) expect(chainsForMap(map).length).toBeGreaterThanOrEqual(2);
    const seilglocke = CHAINS.find((chain) => chain.id === 'seilglocke');
    expect(seilglocke?.steps.map((step) => step.propId)).toEqual([
      'rope',
      'bucket',
      'bell',
      'bell',
    ]);
    expect(seilglocke?.steps[3]?.auto).toBe(true);
    expect(seilglocke?.steps[3]?.effects?.spawn).toBeGreaterThan(0);
  });
});

describe('ChainTracker', () => {
  it('only progresses a station after its delayMs elapsed', () => {
    const tracker = new ChainTracker([testChain]);
    expect(tracker.trigger({ propId: 'rope', action: 'pull' }, 1_000)).toEqual([]);
    expect(tracker.state('test')?.pendingSinceMs).toBe(1_000);
    expect(tracker.state('test')?.stepIndex).toBe(1);
    expect(tracker.advance(1_400)).toEqual([]);
    const resolved = tracker.advance(1_500);
    expect(resolved).toHaveLength(1);
    expect(resolved[0]?.stepIndex).toBe(0);
    expect(resolved[0]?.effects.points).toBe(100);
    expect(resolved[0]?.completed).toBe(false);
    expect(tracker.state('test')?.pendingSinceMs).toBeNull();
  });

  it('ignores wrong or out-of-order stations', () => {
    const tracker = new ChainTracker([testChain]);
    expect(tracker.trigger({ propId: 'bucket', action: 'tip' }, 0)).toEqual([]);
    expect(tracker.trigger({ propId: 'rope', action: 'cut' }, 0)).toEqual([]);
    expect(tracker.state('test')?.stepIndex).toBe(0);
    tracker.trigger({ propId: 'rope', action: 'pull' }, 0);
    expect(tracker.trigger({ propId: 'bucket', action: 'tip' }, 100)).toEqual([]);
    expect(tracker.state('test')?.stepIndex).toBe(1);
  });

  it('resolves immediate effects, completes the chain and flags a trickshot', () => {
    const tracker = new ChainTracker([testChain]);
    tracker.trigger({ propId: 'rope', action: 'pull' }, 0);
    tracker.advance(500);
    const second = tracker.trigger({ propId: 'bucket', action: 'tip' }, 600);
    expect(second[0]?.effects.spawn).toBe(2);
    expect(second[0]?.trickshot).toBe(false);
    const third = tracker.trigger({ propId: 'bell', action: 'ring' }, 700);
    expect(third).toHaveLength(1);
    expect(third[0]?.completed).toBe(true);
    expect(third[0]?.trickshot).toBe(true);
    expect(third[0]?.effects.achievementKey).toBe('chain.secret.seilglocke');
    expect(tracker.state('test')?.completed).toBe(true);
    expect(tracker.state('test')?.stepIndex).toBe(0);
  });

  it('resets progress when the player is too slow', () => {
    const tracker = new ChainTracker([testChain]);
    tracker.trigger({ propId: 'rope', action: 'pull' }, 0);
    tracker.advance(500);
    expect(tracker.trigger({ propId: 'bucket', action: 'tip' }, 2_000)).toEqual([]);
    expect(tracker.state('test')?.stepIndex).toBe(0);
    expect(tracker.trigger({ propId: 'rope', action: 'pull' }, 2_100)).toEqual([]);
    expect(tracker.state('test')?.stepIndex).toBe(1);
  });

  it('fires auto payoff stations without extra input', () => {
    const chain: ChainConfig = {
      ...testChain,
      steps: [
        { propId: 'a', action: 'x', delayMs: 0 },
        { propId: 'b', action: 'y', delayMs: 200, auto: true, effects: { bonusTimeMs: 1_000 } },
      ],
    };
    const tracker = new ChainTracker([chain]);
    const first: ChainStepResult[] = tracker.trigger({ propId: 'a', action: 'x' }, 0);
    expect(first).toHaveLength(1);
    expect(tracker.advance(199)).toEqual([]);
    const payoff = tracker.advance(200);
    expect(payoff).toHaveLength(1);
    expect(payoff[0]?.stepIndex).toBe(1);
    expect(payoff[0]?.effects.bonusTimeMs).toBe(1_000);
    expect(payoff[0]?.completed).toBe(true);
  });

  it('filters chains by map and resets cleanly', () => {
    const tracker = new ChainTracker(CHAINS, 'mondbruch');
    expect(tracker.chains().every((chain) => chain.maps.includes('mondbruch'))).toBe(true);
    tracker.trigger({ propId: 'clapper', action: 'hit' }, 0);
    tracker.advance(1_000);
    tracker.reset();
    for (const chain of tracker.chains()) expect(tracker.state(chain.id)?.stepIndex).toBe(0);
  });
});
