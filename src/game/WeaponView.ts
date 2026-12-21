import type * as Phaser from 'phaser';
import { TEXTURE_KEYS } from '../render/textures';

const BODY = 0x2b3a2e;
const BODY_LIGHT = 0x45624d;
const METAL = 0x1f2a22;
const WOOD = 0x8a5a2b;
const WOOD_LIGHT = 0xb07a40;
const BARREL_LENGTH = 150;

/** Procedurally drawn rifle in the bottom-right corner with recoil tween and muzzle fire. */
export class WeaponView {
  private readonly gun: Phaser.GameObjects.Graphics;
  private readonly flash: Phaser.GameObjects.Image;
  private baseX = 0;
  private baseY = 0;
  private readonly baseRotation = -0.55;
  private recoilTween: Phaser.Tweens.Tween | null = null;
  private wasDipping = false;

  constructor(private readonly scene: Phaser.Scene) {
    this.gun = scene.add.graphics().setDepth(5000);
    this.flash = scene.add
      .image(0, 0, TEXTURE_KEYS.muzzleFlash)
      .setOrigin(0.5, 0.5)
      .setDepth(5001)
      .setVisible(false);
    this.draw();
    this.resize(scene.scale.width, scene.scale.height);
  }

  private draw(): void {
    const g = this.gun;
    g.clear();
    g.lineStyle(3, 0x1b3324, 1);
    // barrel
    g.fillStyle(METAL, 1);
    g.fillRoundedRect(-BARREL_LENGTH, -7, 95, 12, 4);
    g.strokeRoundedRect(-BARREL_LENGTH, -7, 95, 12, 4);
    g.fillStyle(BODY_LIGHT, 1);
    g.fillRoundedRect(-BARREL_LENGTH + 4, -6, 80, 3, 2);
    // muzzle ring
    g.fillStyle(0x0f1512, 1);
    g.fillRoundedRect(-BARREL_LENGTH - 6, -9, 8, 16, 3);
    // pump / fore-end
    g.fillStyle(WOOD, 1);
    g.fillRoundedRect(-112, -1, 40, 14, 5);
    g.strokeRoundedRect(-112, -1, 40, 14, 5);
    g.fillStyle(WOOD_LIGHT, 1);
    g.fillRoundedRect(-108, 1, 30, 3, 2);
    // receiver
    g.fillStyle(BODY, 1);
    g.fillRoundedRect(-62, -10, 70, 24, 6);
    g.strokeRoundedRect(-62, -10, 70, 24, 6);
    // scope
    g.fillStyle(0x142019, 1);
    g.fillRoundedRect(-52, -22, 36, 10, 4);
    g.strokeRoundedRect(-52, -22, 36, 10, 4);
    g.fillStyle(0xf5c46b, 1);
    g.fillCircle(-18, -17, 3);
    // trigger guard
    g.lineStyle(3, 0x1b3324, 1);
    g.beginPath();
    g.arc(-2, 16, 9, 0, Math.PI, false);
    g.strokePath();
    // stock
    g.fillStyle(WOOD, 1);
    g.beginPath();
    g.moveTo(6, -8);
    g.lineTo(70, -2);
    g.lineTo(86, 26);
    g.lineTo(40, 30);
    g.lineTo(8, 14);
    g.closePath();
    g.fillPath();
    g.strokePath();
    g.fillStyle(WOOD_LIGHT, 1);
    g.beginPath();
    g.moveTo(14, -4);
    g.lineTo(60, 1);
    g.lineTo(66, 8);
    g.lineTo(18, 4);
    g.closePath();
    g.fillPath();
  }

  resize(width: number, height: number): void {
    this.baseX = width - 60;
    this.baseY = height + 28;
    this.gun.setPosition(this.baseX, this.baseY).setRotation(this.baseRotation);
  }

  /** World position of the muzzle tip (for muzzle flash / smoke placement). */
  muzzleTip(): { x: number; y: number } {
    const lx = -BARREL_LENGTH - 4;
    const ly = -1;
    const cos = Math.cos(this.gun.rotation);
    const sin = Math.sin(this.gun.rotation);
    return { x: this.gun.x + lx * cos - ly * sin, y: this.gun.y + lx * sin + ly * cos };
  }

  fire(): void {
    if (this.recoilTween) this.recoilTween.stop();
    this.gun.setY(this.baseY + 10).setRotation(this.baseRotation + 0.03);
    this.recoilTween = this.scene.tweens.add({
      targets: this.gun,
      y: this.baseY + 26,
      rotation: this.baseRotation + 0.09,
      duration: 60,
      yoyo: true,
      ease: 'Quad.Out',
    });
    const tip = this.muzzleTip();
    this.flash
      .setPosition(tip.x, tip.y)
      .setVisible(true)
      .setAlpha(1)
      .setScale(1 + Math.random() * 0.5)
      .setRotation(Math.random() * Math.PI * 2);
    this.scene.tweens.killTweensOf(this.flash);
    this.scene.tweens.add({
      targets: this.flash,
      alpha: 0,
      duration: 80,
      onComplete: () => this.flash.setVisible(false),
    });
  }

  /** Reload: the gun dips down and tilts while the progress bar fills. */
  update(_dtMs: number, reloadProgress: number, reloading: boolean): void {
    if (!reloading) {
      if (this.wasDipping) {
        this.wasDipping = false;
        if (!this.recoilTween || !this.recoilTween.isPlaying())
          this.gun.setY(this.baseY).setRotation(this.baseRotation);
      }
      return;
    }
    this.wasDipping = true;
    const wave = Math.sin(Math.PI * Math.max(0, Math.min(1, reloadProgress)));
    this.gun.setY(this.baseY + wave * 90);
    this.gun.setRotation(this.baseRotation - wave * 0.3);
  }

  destroy(): void {
    this.gun.destroy();
    this.flash.destroy();
  }
}
