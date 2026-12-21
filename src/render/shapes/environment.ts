/**
 * Environment textures (clouds, hills, reeds, fog). Grayscale so each map tints them
 * via `setTint(hexToInt(palette.x))`.
 */
import { offsetPoints, type G, type Point } from './types';

const CLOUD = 0xffffff;
const HILL_FAR = 0xb8b8b8;
const HILL_NEAR = 0x8a8a8a;
const REED_STEM = 0x8c8c8c;
const REED_HEAD = 0xb4b4b4;
const FOG = 0xffffff;

/** Cloud 160×60: cluster of overlapping circles. */
export function drawCloud(g: G): void {
  g.fillStyle(CLOUD, 0.95);
  const circles: readonly (readonly [number, number, number])[] = [
    [40, 40, 20],
    [72, 30, 26],
    [108, 38, 22],
    [134, 44, 14],
    [58, 46, 16],
    [95, 46, 18],
  ];
  for (const [x, y, r] of circles) g.fillCircle(x, y, r);
}

/** Hill layer 512×160 with transparent sky. Far + near ridge. */
export function drawHillLayer(g: G): void {
  const FAR: readonly Point[] = [
    [0, 112],
    [48, 94],
    [104, 104],
    [160, 76],
    [216, 98],
    [272, 82],
    [328, 108],
    [384, 86],
    [440, 102],
    [512, 90],
    [512, 160],
    [0, 160],
  ];
  const NEAR: readonly Point[] = [
    [0, 138],
    [64, 120],
    [128, 136],
    [192, 112],
    [256, 130],
    [320, 118],
    [384, 134],
    [448, 122],
    [512, 130],
    [512, 160],
    [0, 160],
  ];
  g.fillStyle(HILL_FAR);
  g.fillPoints(offsetPoints(FAR, 0), true);
  g.fillStyle(HILL_NEAR);
  g.fillPoints(offsetPoints(NEAR, 0), true);
}

/** Reeds 128×96: thin stems with seed heads and leaves. */
export function drawReeds(g: G): void {
  const STEMS: readonly (readonly [x: number, height: number, hasHead: boolean])[] = [
    [8, 58, true],
    [24, 80, false],
    [40, 66, true],
    [58, 88, false],
    [76, 60, true],
    [92, 84, true],
    [110, 70, false],
    [122, 52, true],
  ];
  for (const [x, height, hasHead] of STEMS) {
    const top = 96 - height;
    g.fillStyle(REED_STEM);
    g.fillRect(x, top, 2, height);
    g.lineStyle(2, REED_STEM, 0.9);
    g.lineBetween(x + 1, top + height * 0.45, x + 12, top + height * 0.2); // leaf
    if (hasHead) {
      g.fillStyle(REED_HEAD);
      g.fillEllipse(x + 1, top - 4, 5, 14);
    }
  }
}

/** Fog patch 128×48: soft overlapping ellipses. */
export function drawFogPatch(g: G): void {
  const patches: readonly (readonly [number, number, number, number, number])[] = [
    [32, 30, 56, 22, 0.45],
    [64, 24, 64, 26, 0.55],
    [98, 30, 54, 20, 0.45],
    [78, 18, 40, 16, 0.35],
  ];
  for (const [x, y, w, h, alpha] of patches) {
    g.fillStyle(FOG, alpha);
    g.fillEllipse(x, y, w, h);
  }
}
