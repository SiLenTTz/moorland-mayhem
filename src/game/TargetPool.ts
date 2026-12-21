import type Phaser from 'phaser';
import { POOLS } from '../config/balancing';
import type { TargetTypeId } from '../config/targets';
import { Target } from './Target';

/** Fixed-size pool of targets. Acquisition never allocates during play. */
export class TargetPool {
  private readonly all: Target[] = [];
  private readonly free: Target[] = [];
  private readonly live: Target[] = [];

  constructor(scene: Phaser.Scene, size: number = POOLS.targets) {
    for (let i = 0; i < size; i += 1) {
      const target = new Target(scene);
      this.all.push(target);
      this.free.push(target);
    }
  }

  get active(): readonly Target[] {
    return this.live;
  }

  get activeCount(): number {
    return this.live.length;
  }

  get capacity(): number {
    return this.all.length;
  }

  countByType(typeId: TargetTypeId): number {
    let count = 0;
    for (const target of this.live) {
      if (target.typeId === typeId) count += 1;
    }
    return count;
  }

  countsByType(): Partial<Record<TargetTypeId, number>> {
    const counts: Partial<Record<TargetTypeId, number>> = {};
    for (const target of this.live) {
      const id = target.typeId;
      if (id) counts[id] = (counts[id] ?? 0) + 1;
    }
    return counts;
  }

  acquire(): Target | null {
    return this.free.pop() ?? null;
  }

  /** Registers an acquired target as live (called right after spawn). */
  track(target: Target): void {
    if (!this.live.includes(target)) this.live.push(target);
  }

  release(target: Target): void {
    target.despawn();
    const index = this.live.indexOf(target);
    if (index >= 0) this.live.splice(index, 1);
    if (!this.free.includes(target)) this.free.push(target);
  }

  /** Advances all live targets; gone targets are released and reported via onGone. */
  update(dtMs: number, onGone: (target: Target) => void): void {
    for (const target of [...this.live]) {
      target.update(dtMs);
      if (target.state === 'gone') {
        this.release(target);
        onGone(target);
      }
    }
  }

  clear(): void {
    for (const target of [...this.live]) this.release(target);
  }

  destroy(): void {
    this.clear();
    for (const target of this.all) target.destroy();
    this.all.length = 0;
    this.free.length = 0;
  }
}
