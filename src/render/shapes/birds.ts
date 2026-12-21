/**
 * Bird sprite sheets: 4 wing frames (up, mid, down, mid) drawn side by side.
 * Drawn opaque in natural colors (no tinting needed for targets).
 */
import { offsetPoints, type G, type Point } from './types';

export const BIRD_FRAMES = 4;

/* ------------------------------ Moorflatterer (32×24) ------------------------------ */

const MOOR_BODY = 0x8a5a3c;
const MOOR_BODY_DARK = 0x5e3b26;
const MOOR_WING = 0xa66d45;
const MOOR_BELLY = 0xd9b79a;
const MOOR_HEAD = 0x7a4d33;
const BEAK = 0xe8a03c;
const EYE_WHITE = 0xffffff;
const EYE_PUPIL = 0x101010;

const MOOR_WINGS: readonly (readonly Point[])[] = [
  [
    [10, 11],
    [15, 2],
    [22, 9],
    [15, 13],
  ], // up
  [
    [9, 10],
    [20, 7],
    [25, 12],
    [14, 14],
  ], // mid
  [
    [9, 13],
    [16, 22],
    [23, 13],
    [14, 11],
  ], // down
  [
    [9, 10],
    [20, 8],
    [25, 13],
    [14, 14],
  ], // mid (slightly lower)
];
const MOOR_DEFAULT_WING: readonly Point[] = MOOR_WINGS[1] ?? [];

function drawMoorFrame(g: G, ox: number, wing: readonly Point[]): void {
  g.fillStyle(MOOR_BODY_DARK);
  g.fillPoints(
    offsetPoints(
      [
        [5, 12],
        [0, 7],
        [1, 16],
      ],
      ox,
    ),
    true,
  ); // tail
  g.fillStyle(MOOR_BODY);
  g.fillEllipse(ox + 16, 13, 18, 10);
  g.fillStyle(MOOR_BELLY, 0.7);
  g.fillEllipse(ox + 17, 16, 10, 4);
  g.fillStyle(MOOR_HEAD);
  g.fillCircle(ox + 24, 10, 5);
  g.fillStyle(BEAK);
  g.fillTriangle(ox + 27, 9, ox + 31, 11, ox + 27, 12);
  g.fillStyle(EYE_WHITE);
  g.fillCircle(ox + 25, 9, 2);
  g.fillStyle(EYE_PUPIL);
  g.fillCircle(ox + 25.7, 9, 1);
  g.fillStyle(MOOR_BODY_DARK, 0.9);
  g.fillPoints(offsetPoints(wing, ox + 1, 1), true); // wing shadow
  g.fillStyle(MOOR_WING);
  g.fillPoints(offsetPoints(wing, ox), true);
}

export function drawBirdMoorflatterer(g: G): void {
  for (let f = 0; f < BIRD_FRAMES; f++) {
    drawMoorFrame(g, f * 32, MOOR_WINGS[f] ?? MOOR_DEFAULT_WING);
  }
}

/* ------------------------------ Schnellfeder (20×16) ------------------------------ */

const FAST_BODY = 0x4f6b8a;
const FAST_WING = 0x7f9bb8;
const FAST_BELLY = 0xc9d6e3;
const FAST_TAIL = 0x3a4f66;

const FAST_WINGS: readonly (readonly Point[])[] = [
  [
    [4, 8],
    [9, 1],
    [14, 7],
    [9, 10],
  ],
  [
    [3, 7],
    [13, 4],
    [17, 9],
    [8, 10],
  ],
  [
    [3, 9],
    [9, 15],
    [15, 8],
    [8, 8],
  ],
  [
    [3, 7],
    [13, 5],
    [17, 10],
    [8, 10],
  ],
];
const FAST_DEFAULT_WING: readonly Point[] = FAST_WINGS[1] ?? [];

function drawFastFrame(g: G, ox: number, wing: readonly Point[]): void {
  g.fillStyle(FAST_TAIL);
  g.fillPoints(
    offsetPoints(
      [
        [3, 8],
        [0, 5],
        [0, 11],
      ],
      ox,
    ),
    true,
  );
  g.fillStyle(FAST_BODY);
  g.fillEllipse(ox + 10, 9, 12, 6);
  g.fillStyle(FAST_BELLY, 0.8);
  g.fillEllipse(ox + 10, 11, 7, 2.5);
  g.fillStyle(FAST_BODY);
  g.fillCircle(ox + 16, 7, 3);
  g.fillStyle(BEAK);
  g.fillTriangle(ox + 18, 6.5, ox + 20, 7.5, ox + 18, 8);
  g.fillStyle(EYE_PUPIL);
  g.fillCircle(ox + 16.5, 6.5, 0.9);
  g.fillStyle(FAST_TAIL, 0.9);
  g.fillPoints(offsetPoints(wing, ox + 0.5, 0.5), true);
  g.fillStyle(FAST_WING);
  g.fillPoints(offsetPoints(wing, ox), true);
}

export function drawBirdSchnellfeder(g: G): void {
  for (let f = 0; f < BIRD_FRAMES; f++) {
    drawFastFrame(g, f * 20, FAST_WINGS[f] ?? FAST_DEFAULT_WING);
  }
}
