import type * as Phaser from 'phaser';
import {
  BIRD_FRAME_COUNT,
  TARGET_REFERENCE_SIZE,
  TARGET_TYPES,
  armorTextureKey,
  birdTextureKey,
  type TargetTypeConfig,
  type TargetTypeId,
} from '../config/targets';
import type { SpawnPlan } from './logic/spawnRules';
import {
  buildFlightPath,
  type FlightKind,
  type FlightPath,
  type FlightSample,
} from './logic/trajectories';

export type TargetState = 'flying' | 'falling' | 'gone';

/** Result of `hit()`: armoured birds absorb hits until the last stage. */
export interface HitOutcome {
  counted: boolean;
  armorStage: number;
}

/**
 * A pooled bird: container with a single body image whose scaleX/scaleY oscillate for the
 * wing-flap animation. Hitbox radius scales with depth; a hit sends it into a tumbling fall.
 */
export class Target {
  readonly view: Phaser.GameObjects.Container;
  private readonly body: Phaser.GameObjects.Image;
  private path: FlightPath | null = null;
  private type: TargetTypeConfig | null = null;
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
  private armorHp = 0;
  private alphaPhase = 0;
  private depthOscMs = 0;
  private wingClock = 0;
  private flashMs = 0;
  private lastFrame = -1;
  private fleeX = 0;
  private fleeY = 0;
  private fleeVx = 0;
  private fleeVy = 0;
  private driftX = 0;
  windDrift = 0;
  private _state: TargetState = 'gone';

  constructor(private readonly scene: Phaser.Scene) {
    this.body = scene.add.image(0, 0, birdTextureKey('moorflatterer', 0)).setOrigin(0.5);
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

  /** Scene time (ms) at which this target was (re)activated; 0 = never spawned. */
  spawnedAtMs = 0;

  spawn(plan: SpawnPlan): void {
    this.plan = plan;
    this.type = TARGET_TYPES[plan.typeId];
    this.armorHp = this.type.armorHp;
    this.alphaPhase = 0;
    this.depthOscMs = 0;
    this.wingClock = 0;
    this.flashMs = 0;
    this.lastFrame = -1;
    this.fleeX = this.fleeY = this.fleeVx = this.fleeVy = 0;
    this.driftX = 0;
    this.body.clearTint();
    this.path = buildFlightPath(plan.flight);
    this.body.setTexture(armorTextureKey(this.type.id, this.armorHp));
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
    let scale = sample.scale;
    let depth = sample.depth;
    if (this.type?.flags.depthOscillation) {
      const t = 0.5 + 0.5 * Math.sin(this.depthOscMs * 0.0025);
      scale = 0.6 + 0.8 * t;
      depth = t;
    }
    this.currentScale = scale;
    this.currentDepth = depth;
    const flap = Math.sin(this.flapPhase);
    this.view.setScale(this.baseScale * this.currentScale);
    this.view.setRotation(sample.angle + flap * 0.06);
    this.view.setDepth(Math.round(1000 + this.currentDepth * 500));
    this.body.setScale(1 + flap * 0.14, 1 - flap * 0.08);
    this.applyBehaviour();
  }

  /** Point-in-hitbox test. Precision: 1 = exact center, 0 = edge. */
  hitTest(px: number, py: number): { hit: boolean; precision: number } {
    if (this.type?.flags.fogVeil && this.view.alpha <= 0.5) return { hit: false, precision: 0 };
    if (this._state !== 'flying') return { hit: false, precision: 0 };
    const dx = px - this.view.x;
    const dy = py - this.view.y;
    const distance = Math.hypot(dx, dy);
    const radius = this.hitRadius;
    if (distance > radius) return { hit: false, precision: 0 };
    return { hit: true, precision: radius > 0 ? 1 - distance / radius : 1 };
  }

  /** Turns the bird into a tumbling, spinning crash. */
  hit(): HitOutcome {
    if (this._state !== 'flying') return { counted: false, armorStage: this.armorHp };
    if (this.armorHp > 0) {
      this.armorHp -= 1;
      this.lastFrame = -1;
      this.flashMs = 110;
      this.body.setTintFill(0xffffff);
      return { counted: false, armorStage: this.armorHp };
    }
    this.hitFlag = true;
    this._state = 'falling';
    this.fallVx = (Math.random() - 0.5) * 160;
    this.fallVy = -160;
    this.spin = (Math.random() < 0.5 ? -1 : 1) * (5 + Math.random() * 4);
    this.view.setAlpha(1);
    this.body.clearTint();
    return { counted: true, armorStage: 0 };
  }

  get armor(): number {
    return this.armorHp;
  }

  get alpha(): number {
    return this.view.alpha;
  }

  /** Formation birds dodge away from a near miss. */
  flee(px: number, py: number, radius = 200): void {
    if (this._state !== 'flying' || !this.type?.flags.formation) return;
    const dx = this.view.x - px;
    const dy = this.view.y - py;
    const d = Math.hypot(dx, dy);
    if (d > radius) return;
    const k = (1 - d / radius) * 420;
    this.fleeVx = (dx / (d || 1)) * k;
    this.fleeVy = (dy / (d || 1)) * k;
  }

  private frameKey(frame: number): string {
    return this.type
      ? birdTextureKey(this.type.id, frame, this.armorHp > 0 ? `a${this.armorHp}` : '')
      : this.body.texture.key;
  }

  private applyBehaviour(): void {
    const type = this.type;
    if (!type) return;
    const frame = Math.min(
      BIRD_FRAME_COUNT - 1,
      Math.max(0, Math.floor(this.wingClock / (Math.PI / 2)) % BIRD_FRAME_COUNT),
    );
    if (frame !== this.lastFrame) {
      this.lastFrame = frame;
      this.body.setTexture(this.frameKey(frame));
    }
    if (this.flashMs > 0) {
      this.flashMs -= 16;
      if (this.flashMs <= 0) this.body.clearTint();
    }
    if (type.flags.fogVeil) this.view.setAlpha(0.575 + 0.425 * Math.sin(this.alphaPhase));
  }

  update(dtMs: number): void {
    if (this._state === 'gone') return;
    if (this._state === 'flying') {
      if (!this.path) return;
      this.elapsedMs += dtMs;
      this.flapPhase += dtMs * 0.011 * (1 + (this.plan?.speed ?? 170) / 400);
      const dt = dtMs / 1000;
      this.depthOscMs += dtMs;
      this.alphaPhase += dtMs * 0.004;
      this.wingClock += dtMs * 0.02;
      this.fleeX += this.fleeVx * dt;
      this.fleeY += this.fleeVy * dt;
      this.fleeVx *= 0.96;
      this.fleeVy *= 0.96;
      this.driftX = Math.max(-90, Math.min(90, this.driftX + this.windDrift * dt));
      const sample = this.path.sample(this.elapsedMs);
      if (sample.done) {
        this.despawn();
        return;
      }
      this.view.setPosition(sample.x + this.fleeX + this.driftX, sample.y + this.fleeY);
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
