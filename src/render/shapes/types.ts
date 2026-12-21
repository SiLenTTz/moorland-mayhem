/** Shared type alias for the Phaser Graphics handle used by all drawing helpers. */
import type Phaser from 'phaser';

export type G = Phaser.GameObjects.Graphics;

export type Point = readonly [x: number, y: number];

/** Offset a list of points (for multi-frame sheets drawn side by side). */
export function offsetPoints(
  points: readonly Point[],
  dx: number,
  dy = 0,
): { x: number; y: number }[] {
  return points.map(([x, y]) => ({ x: x + dx, y: y + dy }));
}
