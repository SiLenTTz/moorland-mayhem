import type * as Phaser from 'phaser';
import { TARGET_REFERENCE_SIZE, TARGET_TYPES, type TargetTypeId } from '../config/targets';
import { TEXTURE_KEYS } from '../render/textures';
import type { SpawnPlan } from './logic/spawnRules';
import { buildFlightPath, type FlightKind, type FlightPath, type FlightSample } from './logic/trajectories';

export type TargetState = 'flying' | 'falling' | 'gone';

/**
 * A pooled bird: container with a single body image whose scaleX/scaleY oscillate for the
 * wing-flap animation. Hitbox radius scales with depth; a hit sends it into a tumbling fall.
 */
export class Target {
  readonly view: Phaser.GameObjects.Container;
  private readonly body: Phaser.GameObjects.Image;
  private path: FlightPath | null = null;
  private type: TargetTypeConfigLike | null = null;
  private plan: SpawnPlan | null = null;
  private elapsedMs = 0;
  private flapPhase = 0;
  private fallVx = 0;
  private fallVy = 0;
  private spin = 0;
  private baseScale = 1;
  private currentScale = 1;
  private currentDepth = 0.5;
  private hitFlag = false;
  private _state: TargetState = 'gone';

  constructor(private readonly scene: Phaser.Scene) {
    this.body = scene.add.image(0, 0, TEXTURE_KEYS.birdMoorflatterer).setOrigin(0.5);
    this.view = scene.add.container(0, 0, [this.body]).setVisible(false);
  }

  get state(): TargetState {
    return this._state;
  }

  /** True when the bird left the screen without being hit. */
  get escaped(): boolean {
    return this._state === 'gone' && !this.hitFlag && this.plan !== null;
  }

  get typeId(): TargetTypeId | null {
    return this.plan?.typeId ?? null;
  }

  get flightKind(): FlightKind | null {
    return this.path?.kind ?? null;
  }

  /** Depth-scaled speed in px/s. */
  get speed(): number {
    return (this.plan?.speed ?? 0) * this.currentScale;
  }

  get depth(): number {
    return this.currentDepth;
  }

  get scale(): number {
    return this.currentScale;
  }

  get hitRadius(): number {
    return (this.type?.hitRadius ?? 0) * this.currentScale;
  }

  get x(): number {
    return this.view.x;
  }

  get y(): number {
    return this.view.y;
  }

  spawn(plan: SpawnPlan): void {
    this.plan = plan;
    this.type = TARGET_TYPES[plan.typeId];
    this.path = buildFlightPath(plan.flight);
    this.body.setTexture(this.type.textureKey);
    const width = this.body.width;
    this.baseScale = (TARGET_REFERENCE_SIZE / Math.max(1, width)) * this.type.baseScale;
    this.elapsedMs = 0;
    this.flapPhase = 0;
    this.hitFlag = false;
    this._state = 'flying';
    const first = this.path.sample(0);
    this.view.setVisible(true).setAlpha(1).setPosition(first.x, first.y);
    this.applySample(first);
  }

  private applySample(sample: FlightSample): void {
    this.currentScale = sample.scale;
    this.currentDepth = sample.depth;
    const flap = Math.sin(this.flapPhase);
    this.view.setScale(this.baseScale * sample.scale);
    this.view.setRotation(sample.angle + flap * 0.06);
    this.view.setDepth(Math.round(1000 + sample.depth * 500));
    this.body.setScale(1 + flap * 0.14, 1 - flap * 0.08);
  }

  /** Point-in-hitbox test. Precision: 1 = exact center, 0 = edge. */
  hitTest(px: number, py: number): { hit: boolean; precision: number } {
    if (this._state !== 'flying') return { hit: false, precision: 0 };
    const dx = px - this.view.x;
    const dy = py - this.view.y;
    const distance = Math.hypot(dx, dy);
    const radius = this.hitRadius;
    if (distance > radius) return { hit: false, precision: 0 };
    return { hit: true, precision: radius > 0 ? 1 - distance / radius : 1 };
  }

  /** Turns the bird into a tumbling, spinning crash. */
  hit(): void {
    if (this._state !== 'flying') return;
    this.hitFlag = true;
    this._state = 'falling';
    this.fallVx = (Math.random() - 0.5) * 160;
    this.fallVy = -160;
    this.spin = (Math.random() < 0.5 ? -1 : 1) * (5 + Math.random() * 4);
  }

  update(dtMs: number): void {
    if (this._state === 'gone') return;
    if (this._state === 'flying') {
      if (!this.path) return;
      this.elapsedMs += dtMs;
      this.flapPhase += dtMs * 0.011 * (1 + (this.plan?.speed ?? 170) / 400);
      const sample = this.path.sample(this.elapsedMs);
      if (sample.done) {
        this.despawn();
        return;
      }
      this.view.setPosition(sample.x, sample.y);
      this.applySample(sample);
      return;
    }
    const dt = dtMs / 1000;
    this.fallVy += 1500 * dt;
    this.view.x += this.fallVx * dt;
    this.view.y += this.fallVy * dt;
    this.view.rotation += this.spin * dt;
    this.body.setScale(1, 1);
    if (this.view.y > this.scene.scale.height + 160) this.despawn();
  }

  despawn(): void {
    this._state = 'gone';
    this.view.setVisible(false);
  }

  destroy(): void {
    this.view.destroy(true);
  }
}

type TargetTypeConfigLike = (typeof TARGET_TYPES)[TargetTypeId];
