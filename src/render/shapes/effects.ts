/**
 * Effects textures. Crosshair and particles are drawn in white so they can be tinted
 * per settings (crosshairColor) or per hit feedback.
 */
import { offsetPoints, type G, type Point } from './types';

const WHITE = 0xffffff;
const OUTLINE = 0x0b1410;

/** Crosshair 48×48: double ring + ticks + dot, white with dark outline (tintable). */
export function drawCrosshair(g: G): void {
  const passes: readonly (readonly [number, number])[] = [
    [OUTLINE, 2.5],
    [WHITE, 0],
  ];
  for (const [color, extra] of passes) {
    g.lineStyle(2.5 + extra, color, 0.9);
    g.strokeCircle(24, 24, 19);
    g.strokeCircle(24, 24, 13);
    g.lineBetween(24, 15, 24, 20);
    g.lineBetween(24, 28, 24, 33);
    g.lineBetween(15, 24, 20, 24);
    g.lineBetween(28, 24, 33, 24);
  }
  g.fillStyle(OUTLINE, 0.9);
  g.fillCircle(24, 24, 2.6);
  g.fillStyle(WHITE);
  g.fillCircle(24, 24, 1.6);
}

/** Soft round particle 8×8. */
export function drawParticleDot(g: G): void {
  g.fillStyle(WHITE, 0.35);
  g.fillCircle(4, 4, 4);
  g.fillStyle(WHITE, 0.7);
  g.fillCircle(4, 4, 3);
  g.fillStyle(WHITE);
  g.fillCircle(4, 4, 2.5);
}

/** Feather particle 12×8. */
export function drawParticleFeather(g: G): void {
  const FEATHER: readonly Point[] = [
    [1, 4],
    [4, 1],
    [11, 2],
    [8, 6],
    [3, 6],
  ];
  g.fillStyle(WHITE);
  g.fillPoints(offsetPoints(FEATHER, 0), true);
  g.lineStyle(1, 0xb0b0b0, 0.9);
  g.lineBetween(2, 4, 10, 3);
}

/** 4-point star particle 10×10. */
export function drawParticleStar(g: G): void {
  const STAR: readonly Point[] = [
    [5, 0],
    [6, 4],
    [10, 5],
    [6, 6],
    [5, 10],
    [4, 6],
    [0, 5],
    [4, 4],
  ];
  g.fillStyle(WHITE);
  g.fillPoints(offsetPoints(STAR, 0), true);
}

/** Muzzle flash 32×32: two 8-point stars + hot core. */
export function drawMuzzleFlash(g: G): void {
  const star = (outer: number, inner: number, rotation: number): { x: number; y: number }[] => {
    const points: Point[] = [];
    for (let i = 0; i < 16; i++) {
      const radius = i % 2 === 0 ? outer : inner;
      const angle = (i * Math.PI) / 8 - Math.PI / 2 + rotation;
      points.push([16 + Math.cos(angle) * radius, 16 + Math.sin(angle) * radius]);
    }
    return offsetPoints(points, 0);
  };
  g.fillStyle(0xff9a2e, 0.95);
  g.fillPoints(star(16, 5, 0), true);
  g.fillStyle(0xffe66a);
  g.fillPoints(star(10, 3.5, Math.PI / 16), true);
  g.fillStyle(WHITE);
  g.fillCircle(16, 16, 5);
}
