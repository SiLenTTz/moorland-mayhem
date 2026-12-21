import type * as Phaser from 'phaser';
import { type CrosshairColor, getSettings } from '../core/settings';
import { TEXTURE_KEYS } from '../render/textures';

const TINTS: Readonly<Record<CrosshairColor, number>> = {
  green: 0x4ade80,
  cyan: 0x22d3ee,
  yellow: 0xfacc15,
  magenta: 0xe879f9,
  white: 0xffffff,
};

/** Pointer-following crosshair with shot pulse and reload arc; color/size come from settings. */
export class Crosshair {
  private readonly image: Phaser.GameObjects.Image;
  private readonly arc: Phaser.GameObjects.Graphics;
  private pulse = 0;
  private reloadProgress = 0;
  private reloading = false;
  private color: number = TINTS.green;
  private radius = 24;
  private visible = true;

  constructor(private readonly scene: Phaser.Scene) {
    this.image = scene.add
      .image(scene.scale.width / 2, scene.scale.height / 2, TEXTURE_KEYS.crosshair)
      .setDepth(6000);
    this.arc = scene.add.graphics().setDepth(5999);
    scene.input.setDefaultCursor('none');
    this.applySettings();
  }

  applySettings(): void {
    const settings = getSettings();
    this.color = TINTS[settings.crosshairColor] ?? TINTS.green;
    this.image.setTint(this.color);
    this.radius = Math.max(12, settings.crosshairSize / 2);
    this.image.setScale(settings.crosshairSize / Math.max(1, this.image.width));
  }

  moveTo(x: number, y: number): void {
    this.image.setPosition(x, y);
  }

  pulseShot(): void {
    this.pulse = 1;
  }

  setReload(progress: number, reloading: boolean): void {
    this.reloadProgress = Math.max(0, Math.min(1, progress));
    this.reloading = reloading;
  }

  setVisible(visible: boolean): void {
    this.visible = visible;
    this.image.setVisible(visible);
    if (!visible) this.arc.clear();
    this.scene.input.setDefaultCursor(visible ? 'none' : 'default');
  }

  update(dtMs: number): void {
    if (this.pulse > 0) {
      this.pulse = Math.max(0, this.pulse - dtMs / 180);
    }
    const settings = getSettings();
    const base = settings.crosshairSize / Math.max(1, this.image.width);
    this.image.setScale(base * (1 + this.pulse * 0.35));
    this.image.setAlpha(this.reloading ? 0.55 : 1);
    this.arc.clear();
    if (!this.visible || !this.reloading || this.reloadProgress <= 0) return;
    const { x, y } = this.image;
    const start = -Math.PI / 2;
    this.arc.lineStyle(3, this.color, 0.9);
    this.arc.beginPath();
    this.arc.arc(x, y, this.radius + 6, start, start + Math.PI * 2 * this.reloadProgress, false);
    this.arc.strokePath();
    this.arc.lineStyle(2, this.color, 0.25);
    this.arc.beginPath();
    this.arc.arc(
      x,
      y,
      this.radius + 6,
      start + Math.PI * 2 * this.reloadProgress,
      start + Math.PI * 2,
      false,
    );
    this.arc.strokePath();
  }

  destroy(): void {
    this.image.destroy();
    this.arc.destroy();
  }
}
