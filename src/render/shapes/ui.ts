/** HUD textures (DOM-independent, used for in-canvas HUD elements in later phases). */
import type { G } from './types';

/** Bullet icon 12×20: copper tip, brass case, rim. */
export function drawHudBullet(g: G): void {
  g.fillStyle(0xd8734a);
  g.fillTriangle(2, 8, 6, 1, 10, 8);
  g.fillStyle(0xc9a24b);
  g.fillRoundedRect(2, 8, 8, 11, 2);
  g.fillStyle(0x9a7a33);
  g.fillRect(1, 16, 10, 3);
  g.lineStyle(1, 0xffffff, 0.4);
  g.lineBetween(4, 9, 4, 15);
}

/** Score popup background 64×20: dark rounded pill with light border. */
export function drawScorePopupBg(g: G): void {
  g.fillStyle(0x0d1712, 0.85);
  g.fillRoundedRect(0, 0, 64, 20, 8);
  g.lineStyle(1, 0x9db0a6, 0.6);
  g.strokeRoundedRect(0.5, 0.5, 63, 19, 8);
}
