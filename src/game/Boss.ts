/**
 * Mini-boss: intro fly-in with banner + sound, HP/armor bar via `game:boss`, phase
 * transitions with pattern change, clear hit feedback, no attacks, and a feather-explosion
 * outro that grants points + bonus time. Decoy illusions (Nachtschatten) punish hits.
 */
import * as Phaser from 'phaser';
import { audio } from '../audio/audio';
import type { BossConfig, BossPattern } from '../config/bosses';
import { bossTextureKey } from '../config/bosses';
import { appEvents } from '../core/events';
import { t } from '../core/i18n';
import { BOSS_FRAMES } from '../render/shapes/bosses';
import type { GameScene } from './GameScene';
import { DECOY_PENALTY, clamp01, isPerfectHit } from './logic/scoring';
import { emitTime } from './roundFlow';
import { noteHit, noteMiss } from './logic/roundTrackers';

export type BossState = 'intro' | 'active' | 'defeated' | 'retreated' | 'gone';

export interface BossHitTest {
  readonly decoy: boolean;
  readonly precision: number;
}

/** Base points per boss hit before precision / combo / event multipliers. */
export const BOSS_HIT_POINTS = 150;
export const BOSS_STAGGER_MS = 350;
export const BOSS_FRAME_MS = 110;
const BOSS_INTRO_Y = -140;

export class Boss {
  readonly view: Phaser.GameObjects.Container;
  private readonly sprite: Phaser.GameObjects.Image;
  private readonly decoys: Phaser.GameObjects.Image[] = [];
  state: BossState = 'intro';
  hp: number;
  phaseIndex = 0;
  private elapsedMs = 0;
  private stateMs = 0;
  private frame = 0;
  private frameAccMs = 0;
  private flashMs = 0;
  private staggerMs = 0;
  private blinkMs = 0;
  private teleportMs = 0;
  private zigAccMs = 0;
  private zigRow = 0;
  private zigDir = 1;
  private targetX: number;
  private targetY: number;
  private readonly cx: number;

  constructor(
    private readonly scene: GameScene,
    readonly config: BossConfig,
    private readonly onDefeated: () => void,
  ) {
    this.hp = config.hp;
    const width = scene.bounds.width;
    this.cx = width / 2;
    this.targetX = this.cx;
    this.targetY = this.centerY;
    this.sprite = scene.add
      .image(this.cx, BOSS_INTRO_Y, bossTextureKey(config.id, this.armorStage, 0))
      .setOrigin(0.5);
    const decoyCount = Math.max(...config.phases.map((phase) => phase.decoys));
    for (let i = 0; i < decoyCount; i += 1) {
      this.decoys.push(
        scene.add.image(this.cx, BOSS_INTRO_Y, this.sprite.texture.key).setOrigin(0.5).setAlpha(0),
      );
    }
    this.view = scene.add.container(0, 0, [this.sprite, ...this.decoys]).setDepth(900);
  }

  /* --------------------------------- getters --------------------------------- */

  get centerY(): number {
    return this.scene.bounds.height * 0.3;
  }

  get maxHp(): number {
    return this.config.hp;
  }

  get isGone(): boolean {
    return this.state === 'gone';
  }

  get phase(): BossConfig['phases'][number] | undefined {
    return this.config.phases[this.phaseIndex];
  }

  get pattern(): BossPattern {
    return this.phase?.pattern ?? 'hover';
  }

  get armorStage(): number {
    return this.phase?.armorStage ?? 1;
  }

  get maxArmorStages(): number {
    return Math.max(...this.config.phases.map((p) => p.armorStage));
  }

  get phaseName(): string {
    return t(this.phase?.nameKey ?? this.config.nameKey);
  }

  /* --------------------------------- lifecycle --------------------------------- */

  begin(): void {
    this.state = 'intro';
    this.stateMs = 0;
    this.elapsedMs = 0;
    audio.bossIntro();
    this.scene.effects?.bannerText(t(this.config.announceKey));
    this.emitState();
  }

  retreat(): void {
    if (this.state === 'gone' || this.state === 'defeated') return;
    this.state = 'retreated';
    this.stateMs = 0;
    this.emitState();
  }

  destroy(): void {
    this.state = 'gone';
    this.view.destroy(true);
  }

  update(dtMs: number): void {
    if (this.state === 'gone') return;
    this.elapsedMs += dtMs;
    this.stateMs += dtMs;
    this.frameAccMs += dtMs;
    if (this.frameAccMs >= BOSS_FRAME_MS) {
      this.frameAccMs = 0;
      this.frame = (this.frame + 1) % BOSS_FRAMES;
      this.applyFrame();
    }
    if (this.flashMs > 0) {
      this.flashMs -= dtMs;
      if (this.flashMs <= 0) this.sprite.clearTint();
    }
    if (this.staggerMs > 0) this.staggerMs -= dtMs;

    switch (this.state) {
      case 'intro': {
        const k = Math.min(1, this.stateMs / this.config.introMs);
        const eased = 1 - (1 - k) * (1 - k);
        this.sprite.setPosition(this.cx, BOSS_INTRO_Y + (this.centerY - BOSS_INTRO_Y) * eased);
        if (k >= 1) {
          this.state = 'active';
          this.stateMs = 0;
          this.targetX = this.cx;
          this.targetY = this.centerY;
          this.emitState();
        }
        break;
      }
      case 'active': {
        this.move(dtMs);
        if (this.staggerMs > 0)
          this.sprite.setAlpha(0.5 + 0.5 * Math.abs(Math.sin(this.elapsedMs * 0.03)));
        else this.applyAlpha();
        break;
      }
      case 'defeated': {
        const k = Math.min(1, this.stateMs / this.config.defeatMs);
        this.sprite
          .setRotation(k * Math.PI * 2)
          .setScale(1 + k * 0.6)
          .setAlpha(1 - k);
        if (k >= 1) this.finishOutro();
        break;
      }
      case 'retreated': {
        const k = Math.min(1, this.stateMs / 900);
        this.sprite.y -= dtMs * 0.6 * (1 + k);
        this.sprite.setAlpha(1 - k);
        if (k >= 1) this.finishOutro();
        break;
      }
      default:
        break;
    }
    this.updateDecoys();
  }

  /* --------------------------------- hit handling --------------------------------- */

  /** Circle hit test; decoys are checked first so illusions soak the shot. */
  hitTest(x: number, y: number): BossHitTest | null {
    if (this.state !== 'active') return null;
    const phase = this.phase;
    const decoyCount = phase?.decoys ?? 0;
    for (let i = 0; i < decoyCount; i += 1) {
      const decoy = this.decoys[i];
      if (!decoy) continue;
      const dist = Phaser.Math.Distance.Between(x, y, decoy.x, decoy.y);
      const radius = this.config.hitRadius * 0.9;
      if (dist <= radius) return { decoy: true, precision: clamp01(1 - dist / radius) };
    }
    const radius = this.config.hitRadius;
    const dist = Phaser.Math.Distance.Between(x, y, this.sprite.x, this.sprite.y);
    if (dist > radius) return null;
    return { decoy: false, precision: clamp01(1 - dist / (radius * 1.15)) };
  }

  /** Apply a confirmed hit: decoy penalty, armor stagger, damage, phase change or defeat. */
  applyHit(hit: BossHitTest, x: number, y: number): void {
    const scene = this.scene;
    const fx = scene.effects;
    if (this.state !== 'active') return;
    if (hit.decoy) {
      scene.missCount += 1;
      noteMiss(scene.stats);
      scene.stats.misses += 1;
      scene.stats.score = Math.max(0, scene.stats.score - DECOY_PENALTY);
      appEvents.emit('game:score', { score: scene.stats.score, gained: -DECOY_PENALTY });
      fx?.floatingText(x, y - 40, t('boss.decoy', { points: DECOY_PENALTY }));
      fx?.feathersBurst(x, y, false);
      audio.emptyClick();
      return;
    }
    if (this.staggerMs > 0) {
      fx?.hitmarker(x, y, false);
      fx?.floatingText(x, y - 40, t('boss.armored'));
      audio.hit();
      return;
    }
    const perfect = isPerfectHit(hit.precision);
    const combo = scene.combo.hit(perfect);
    const gained = Math.round(
      BOSS_HIT_POINTS * (1 + hit.precision) * combo.multiplier * scene.eventMultiplier(),
    );
    scene.stats.hits += 1;
    noteHit(scene.stats);
    scene.stats.score += gained;
    if (perfect) scene.stats.perfectHits += 1;
    scene.stats.bestCombo = Math.max(scene.stats.bestCombo, combo.count);
    scene.stats.bestMultiplier = Math.max(scene.stats.bestMultiplier, combo.multiplier);
    scene.stats.bestPerfectStreak = Math.max(scene.stats.bestPerfectStreak, combo.perfectStreak);
    this.hp = Math.max(0, this.hp - 1);
    this.flashMs = 90;
    this.sprite.setTintFill(0xffffff);
    fx?.shake(0.6);
    fx?.hitmarker(x, y, perfect);
    fx?.scorePopup(x, y - 40, `+${gained}`, perfect);
    fx?.feathersBurst(x, y, perfect);
    if (perfect) audio.perfectHit();
    else audio.hit();

    if (this.hp <= 0) {
      this.defeat();
      return;
    }
    const phaseHp = Math.ceil(this.maxHp / this.config.phases.length);
    const nextPhase = Math.min(
      this.config.phases.length - 1,
      Math.floor((this.maxHp - this.hp) / phaseHp),
    );
    if (nextPhase > this.phaseIndex) this.enterPhase(nextPhase);
    else this.emitState();
  }

  /* --------------------------------- internals --------------------------------- */

  private enterPhase(index: number): void {
    this.phaseIndex = index;
    this.stateMs = 0;
    this.zigAccMs = 0;
    this.teleportMs = 0;
    this.staggerMs = BOSS_STAGGER_MS;
    this.applyFrame();
    this.syncDecoyTextures();
    audio.bossPhase(index + 1);
    this.scene.effects?.flash();
    this.scene.effects?.bannerText(this.phaseName);
    this.scene.effects?.feathersBurst(this.sprite.x, this.sprite.y, true);
    this.emitState();
  }

  private defeat(): void {
    this.state = 'defeated';
    this.stateMs = 0;
    this.sprite.clearTint();
    const reward = this.config.reward;
    const scene = this.scene;
    scene.stats.score += reward.points;
    appEvents.emit('game:score', { score: scene.stats.score, gained: reward.points });
    scene.timeLeftMs += reward.bonusTimeMs;
    scene.roundTotalMs += reward.bonusTimeMs;
    emitTime(scene);
    audio.bossDefeat();
    scene.effects?.flash();
    scene.effects?.shake(1);
    const { x, y } = this.sprite;
    for (let i = 0; i < reward.feathers; i += 3)
      scene.effects?.feathersBurst(
        x + scene.fxRng.range(-70, 70),
        y + scene.fxRng.range(-50, 50),
        i % 2 === 0,
      );
    scene.effects?.bonusText(x, y - 96, t('boss.reward.points', { points: reward.points }));
    scene.effects?.bonusText(
      x,
      y - 72,
      t('boss.reward.time', { seconds: Math.round(reward.bonusTimeMs / 1000) }),
    );
    scene.effects?.bannerText(t('boss.defeated', { name: t(this.config.nameKey) }));
    this.emitState();
    this.onDefeated();
  }

  private finishOutro(): void {
    this.state = 'gone';
    this.view.setVisible(false);
  }

  private move(dtMs: number): void {
    const t = this.elapsedMs / 1000;
    const speed = this.phase?.speed ?? 1;
    const width = this.scene.bounds.width;
    const height = this.scene.bounds.height;
    const marginX = 120;
    const top = height * 0.16;
    const bottom = height * 0.55;
    switch (this.pattern) {
      case 'hover':
        this.sprite.setPosition(
          this.cx + Math.sin(t * 0.9) * width * 0.18,
          this.centerY + Math.sin(t * 1.9) * 26,
        );
        break;
      case 'sweep':
        this.sprite.setPosition(
          this.cx + Math.sin(t * 1.3 * speed) * (width / 2 - marginX),
          (top + bottom) / 2 + Math.sin(t * 3.1) * 40,
        );
        break;
      case 'charge':
        this.sprite.setPosition(
          this.cx + Math.sin(t * 2.2 * speed) * (width / 2 - marginX),
          this.centerY + Math.cos(t * 4.4 * speed) * 70,
        );
        break;
      case 'zigzag': {
        this.zigAccMs += dtMs;
        if (this.zigAccMs >= 650 / speed) {
          this.zigAccMs = 0;
          this.zigRow = this.zigRow === 0 ? 1 : 0;
          this.targetX = Phaser.Math.Clamp(
            this.sprite.x + this.zigDir * width * 0.3,
            marginX,
            width - marginX,
          );
          if (this.targetX <= marginX + 1 || this.targetX >= width - marginX - 1) this.zigDir *= -1;
        }
        this.approach(dtMs, this.targetX, this.zigRow === 0 ? top : bottom, 0.35 * speed);
        break;
      }
      case 'dive': {
        const k = (Math.sin(t * 1.4 * speed - Math.PI / 2) + 1) / 2;
        this.sprite.setPosition(
          this.cx + Math.sin(t * 0.7) * width * 0.25,
          top + (bottom - top + height * 0.3) * k * k,
        );
        break;
      }
      case 'loop': {
        const radius = Math.min(width, height) * 0.22;
        const angle = t * 1.6 * speed;
        this.sprite.setPosition(
          this.cx + Math.cos(angle) * radius,
          this.centerY + 40 + Math.sin(angle) * radius * 0.6,
        );
        break;
      }
      case 'teleport': {
        this.teleportMs -= dtMs;
        if (this.teleportMs <= 0) {
          this.teleportMs = 1300 / speed;
          this.targetX = this.scene.fxRng.range(marginX, width - marginX);
          this.targetY = this.scene.fxRng.range(top, bottom);
          this.blinkMs = 320;
        }
        if (this.blinkMs > 0) {
          this.blinkMs -= dtMs;
          this.sprite.setAlpha(0.25);
        }
        this.approach(dtMs, this.targetX, this.targetY, 0.5);
        break;
      }
      default:
        break;
    }
  }

  private approach(dtMs: number, x: number, y: number, k: number): void {
    const f = Math.min(1, k * (dtMs / 16.67));
    this.sprite.setPosition(
      this.sprite.x + (x - this.sprite.x) * f,
      this.sprite.y + (y - this.sprite.y) * f,
    );
  }

  private applyAlpha(): void {
    const flicker = this.phase?.alphaFlicker ?? false;
    this.sprite.setAlpha(flicker ? 0.55 + 0.45 * Math.abs(Math.sin(this.elapsedMs * 0.011)) : 1);
  }

  private applyFrame(): void {
    this.sprite.setTexture(bossTextureKey(this.config.id, this.armorStage, this.frame));
  }

  private syncDecoyTextures(): void {
    this.decoys.forEach((decoy) => decoy.setTexture(this.sprite.texture.key));
  }

  private updateDecoys(): void {
    const active = this.state === 'active';
    const count = this.phase?.decoys ?? 0;
    const t = this.elapsedMs / 1000;
    this.decoys.forEach((decoy, i) => {
      const visible = active && i < count;
      if (!visible) {
        decoy.setAlpha(0);
        return;
      }
      const angle = t * 1.3 + i * 2.1;
      decoy
        .setPosition(
          this.sprite.x + Math.cos(angle) * 150,
          this.sprite.y + Math.sin(t * 1.7 + i * 2.1) * 60,
        )
        .setAlpha(0.35 + 0.45 * Math.abs(Math.sin(t * 9 + i)))
        .setScale(0.9);
    });
  }

  private emitState(): void {
    appEvents.emit('game:boss', {
      state: this.state,
      bossId: this.config.id,
      hp: this.hp,
      maxHp: this.maxHp,
      phaseIndex: this.phaseIndex,
      phaseCount: this.config.phases.length,
      armorStage: this.armorStage,
      maxArmorStages: this.maxArmorStages,
      name: t(this.config.nameKey),
      phaseName: this.phaseName,
    });
  }
}
