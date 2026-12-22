import type * as Phaser from 'phaser';
import { POOLS, ROUND } from '../config/balancing';
import { getSettings } from '../core/settings';
import { TEXTURE_KEYS } from '../render/textures';
import { hitMarkerStyle, particleDensityFor } from './settingsApply';

const FONT = 'Inter, "Segoe UI", system-ui, sans-serif';
const AMBER = '#f5c46b';
const PERFECT = '#fff1c2';
const INK = '#1b3324';

class TextPool {
  private readonly free: Phaser.GameObjects.Text[] = [];

  constructor(
    private readonly scene: Phaser.Scene,
    size: number,
    private readonly style: Phaser.Types.GameObjects.Text.TextStyle,
    private readonly depth: number,
  ) {
    for (let i = 0; i < size; i += 1) {
      this.free.push(
        scene.add.text(0, 0, '', style).setOrigin(0.5).setDepth(depth).setVisible(false),
      );
    }
  }

  acquire(): Phaser.GameObjects.Text {
    const item = this.free.shift();
    if (item) return item;
    const spare = this.scene.add
      .text(0, 0, '', this.style)
      .setOrigin(0.5)
      .setDepth(this.depth)
      .setVisible(false);
    return spare;
  }

  release(item: Phaser.GameObjects.Text): void {
    item.setVisible(false);
    if (!this.free.includes(item)) this.free.push(item);
  }

  destroy(): void {
    for (const item of this.free) item.destroy();
    this.free.length = 0;
  }
}

/**
 * All visual feedback: particle bursts (density from settings), muzzle flash + smoke,
 * hitmarkers, pooled score popups and quips, combo banner, hitstop (freezeTimer),
 * screenshake (× settings.screenshake) and reduced-flash camera flashes.
 */
export class Effects {
  private readonly feathers: Phaser.GameObjects.Particles.ParticleEmitter;
  private readonly dots: Phaser.GameObjects.Particles.ParticleEmitter;
  private readonly stars: Phaser.GameObjects.Particles.ParticleEmitter;
  private readonly smoke: Phaser.GameObjects.Particles.ParticleEmitter;
  private readonly popups: TextPool;
  private readonly quips: TextPool;
  private readonly bonuses: TextPool;
  private readonly banner: Phaser.GameObjects.Text;
  private readonly muzzleImage: Phaser.GameObjects.Image;
  private bannerTween: Phaser.Tweens.Tween | null = null;
  private freezeMs = 0;

  constructor(private readonly scene: Phaser.Scene) {
    this.feathers = this.emitter(TEXTURE_KEYS.particleFeather, {
      speed: { min: 80, max: 240 },
      angle: { min: 200, max: 340 },
      gravityY: 320,
      lifespan: { min: 450, max: 950 },
      scale: { start: 0.9, end: 0.2 },
      rotate: { min: 0, max: 360 },
      alpha: { start: 1, end: 0 },
    });
    this.dots = this.emitter(TEXTURE_KEYS.particleDot, {
      speed: { min: 60, max: 200 },
      angle: { min: 0, max: 360 },
      gravityY: 200,
      lifespan: { min: 200, max: 450 },
      scale: { start: 0.6, end: 0 },
      alpha: { start: 0.9, end: 0 },
    });
    this.stars = this.emitter(TEXTURE_KEYS.particleStar, {
      speed: { min: 120, max: 300 },
      angle: { min: 0, max: 360 },
      lifespan: { min: 350, max: 700 },
      scale: { start: 0.8, end: 0.1 },
      rotate: { start: 0, end: 180 },
      alpha: { start: 1, end: 0 },
    });
    this.smoke = this.emitter(TEXTURE_KEYS.particleDot, {
      speed: { min: 10, max: 40 },
      angle: { min: 240, max: 300 },
      lifespan: { min: 300, max: 700 },
      scale: { start: 0.5, end: 1.4 },
      alpha: { start: 0.35, end: 0 },
      tint: 0xdfe9e4,
    });
    this.popups = new TextPool(
      scene,
      POOLS.scorePopups,
      {
        fontFamily: FONT,
        fontSize: '24px',
        color: AMBER,
        stroke: INK,
        strokeThickness: 5,
        fontStyle: 'bold',
      },
      3000,
    );
    this.bonuses = new TextPool(
      scene,
      POOLS.scorePopups,
      {
        fontFamily: FONT,
        fontSize: '15px',
        color: PERFECT,
        stroke: INK,
        strokeThickness: 4,
        fontStyle: 'bold',
      },
      2999,
    );
    this.quips = new TextPool(
      scene,
      POOLS.floatingTexts,
      {
        fontFamily: FONT,
        fontSize: '16px',
        color: '#ffffff',
        stroke: INK,
        strokeThickness: 4,
        fontStyle: 'italic',
      },
      2998,
    );
    this.banner = scene.add
      .text(scene.scale.width / 2, scene.scale.height * 0.22, '', {
        fontFamily: FONT,
        fontSize: '40px',
        color: AMBER,
        stroke: INK,
        strokeThickness: 8,
        fontStyle: 'bold',
      })
      .setOrigin(0.5)
      .setDepth(4000)
      .setVisible(false);
    this.muzzleImage = scene.add
      .image(0, 0, TEXTURE_KEYS.muzzleFlash)
      .setOrigin(0.5)
      .setDepth(2500)
      .setVisible(false);
  }

  private emitter(
    texture: string,
    config: Phaser.Types.GameObjects.Particles.ParticleEmitterConfig,
  ): Phaser.GameObjects.Particles.ParticleEmitter {
    return this.scene.add.particles(0, 0, texture, { ...config, emitting: false }).setDepth(2000);
  }

  private get density(): number {
    return particleDensityFor(getSettings());
  }

  /** Returns the time the world may advance this frame (0 while hitstop is active). */
  beginFrame(dtMs: number): number {
    if (this.freezeMs <= 0) return dtMs;
    this.freezeMs -= dtMs;
    return 0;
  }

  get frozen(): boolean {
    return this.freezeMs > 0;
  }

  hitstop(ms: number = ROUND.hitstopMs): void {
    if (getSettings().reducedMotion) return;
    this.freezeMs = Math.max(this.freezeMs, ms);
  }

  shake(intensity: number = 1): void {
    const settings = getSettings();
    if (settings.screenshake <= 0 || settings.reducedMotion) return;
    this.scene.cameras.main.shake(
      90,
      (ROUND.screenshakePx / 300) * intensity * settings.screenshake,
    );
  }

  flash(): void {
    const settings = getSettings();
    if (settings.reducedMotion) return;
    this.scene.cameras.main.flash(settings.reducedFlash ? 40 : 110, 255, 244, 214, false);
  }

  feathersBurst(x: number, y: number, perfect: boolean): void {
    const d = this.density;
    if (d <= 0) return;
    this.feathers.explode(Math.round((perfect ? 24 : 9) * d), x, y);
    this.dots.explode(Math.round(6 * d), x, y);
    if (perfect) this.stars.explode(Math.round(10 * d), x, y);
  }

  muzzle(x: number, y: number): void {
    this.muzzleImage
      .setPosition(x, y)
      .setVisible(true)
      .setAlpha(1)
      .setScale(0.8 + Math.random() * 0.5)
      .setRotation(Math.random() * Math.PI * 2);
    this.scene.tweens.killTweensOf(this.muzzleImage);
    this.scene.tweens.add({
      targets: this.muzzleImage,
      alpha: 0,
      duration: 70,
      onComplete: () => this.muzzleImage.setVisible(false),
    });
    if (this.density > 0) this.smoke.explode(Math.max(1, Math.round(2 * this.density)), x, y - 8);
  }

  dustPuff(x: number, y: number): void {
    if (this.density > 0) this.smoke.explode(Math.max(1, Math.round(3 * this.density)), x, y);
  }

  hitmarker(x: number, y: number, perfect: boolean): void {
    const g = this.scene.add.graphics().setDepth(3500);
    const { color, width } = hitMarkerStyle(perfect, getSettings());
    const r0 = perfect ? 10 : 7;
    const r1 = perfect ? 22 : 15;
    g.lineStyle(width, color, 1);
    for (let i = 0; i < 4; i += 1) {
      const a = (Math.PI / 2) * i + Math.PI / 4;
      g.beginPath();
      g.moveTo(x + Math.cos(a) * r0, y + Math.sin(a) * r0);
      g.lineTo(x + Math.cos(a) * r1, y + Math.sin(a) * r1);
      g.strokePath();
    }
    this.scene.tweens.add({
      targets: g,
      alpha: 0,
      duration: perfect ? 220 : 150,
      onComplete: () => g.destroy(),
    });
  }

  scorePopup(x: number, y: number, text: string, perfect: boolean): void {
    const item = this.popups.acquire();
    item
      .setText(text)
      .setPosition(x, y)
      .setColor(perfect ? PERFECT : AMBER)
      .setFontSize(perfect ? '30px' : '24px')
      .setAlpha(1)
      .setScale(perfect ? 1.4 : 1.15)
      .setVisible(true);
    this.scene.tweens.killTweensOf(item);
    this.scene.tweens.add({
      targets: item,
      y: y - 46,
      alpha: 0,
      scale: 1,
      duration: 750,
      ease: 'Quad.Out',
      onComplete: () => this.popups.release(item),
    });
  }

  floatingText(x: number, y: number, text: string): void {
    if (!text) return;
    const item = this.quips.acquire();
    item.setText(text).setPosition(x, y).setAlpha(1).setScale(0.9).setVisible(true);
    this.scene.tweens.killTweensOf(item);
    this.scene.tweens.add({
      targets: item,
      y: y - 28,
      alpha: 0,
      scale: 1,
      duration: 900,
      ease: 'Quad.Out',
      onComplete: () => this.quips.release(item),
    });
  }

  bonusText(x: number, y: number, text: string): void {
    if (!text) return;
    const item = this.bonuses.acquire();
    item
      .setText(text)
      .setPosition(x + 36, y + 8)
      .setAlpha(1)
      .setScale(1)
      .setVisible(true);
    this.scene.tweens.killTweensOf(item);
    this.scene.tweens.add({
      targets: item,
      x: x + 60,
      alpha: 0,
      duration: 850,
      ease: 'Quad.Out',
      onComplete: () => this.bonuses.release(item),
    });
  }

  bannerText(text: string): void {
    if (this.bannerTween) this.bannerTween.stop();
    this.banner.setText(text).setVisible(true).setAlpha(0).setScale(1.5);
    this.bannerTween = this.scene.tweens.add({
      targets: this.banner,
      alpha: 1,
      scale: 1,
      duration: 200,
      ease: 'Back.Out',
      onComplete: () => {
        this.scene.tweens.add({
          targets: this.banner,
          alpha: 0,
          delay: 650,
          duration: 350,
          onComplete: () => this.banner.setVisible(false),
        });
      },
    });
  }

  resize(width: number, height: number): void {
    this.banner.setPosition(width / 2, height * 0.22);
  }

  get aliveParticles(): number {
    return (
      this.feathers.getAliveParticleCount() +
      this.dots.getAliveParticleCount() +
      this.stars.getAliveParticleCount() +
      this.smoke.getAliveParticleCount()
    );
  }

  destroy(): void {
    this.popups.destroy();
    this.quips.destroy();
    this.bonuses.destroy();
  }
}
