/// <reference types="vite/client" />
import type * as Phaser from 'phaser';

/** True only in Vite dev builds (import.meta.env.DEV). */
export const IS_DEV: boolean = import.meta.env.DEV;

/** F3 debug overlay (dev builds only): FPS, targets, particles, seed, phase. */
export class DebugOverlay {
  private readonly text: Phaser.GameObjects.Text;
  private visible = false;
  private accumulatorMs = 0;

  constructor(
    scene: Phaser.Scene,
    private readonly getInfo: () => string,
  ) {
    this.text = scene.add
      .text(8, 8, '', {
        fontFamily: 'monospace',
        fontSize: '12px',
        color: '#dfe9e4',
        backgroundColor: '#1b3324cc',
        padding: { x: 6, y: 4 },
      })
      .setOrigin(0, 0)
      .setDepth(9000)
      .setVisible(false);
    scene.input.keyboard?.on('keydown-F3', (event: KeyboardEvent) => {
      event.preventDefault();
      this.toggle();
    });
  }

  toggle(): void {
    this.visible = !this.visible;
    this.text.setVisible(this.visible);
    if (this.visible) this.text.setText(this.getInfo());
  }

  update(dtMs: number): void {
    if (!this.visible) return;
    this.accumulatorMs += dtMs;
    if (this.accumulatorMs < 250) return;
    this.accumulatorMs = 0;
    this.text.setText(this.getInfo());
  }

  destroy(): void {
    this.text.destroy();
  }
}
