/**
 * Landscape + prop drawings (Phase 3). Every texture is generated procedurally per map
 * (`generateTexture`) – no external assets. Layers are drawn back-to-front by
 * `MapRenderer`; vegetation textures exist as tile layers (sway via tilePosition) and as
 * single reeds (sway via rotation).
 */
import type { MapId } from '../../config/maps';
import type { PropLook } from '../../config/props';
import { hexToInt, MAP_PALETTES } from '../palette';
import type { G, Point } from './types';

export const LAND_TILE_WIDTH = 512;
export const LAND_SUN_SIZE = 160;
export const LAND_REED_WIDTH = 24;
export const LAND_REED_HEIGHT = 96;

type P = { x: number; y: number };

/** Deterministic 0–1 noise from an integer index + seed. */
function noise(index: number, seed: number): number {
  const value = Math.sin(index * 12.9898 + seed * 78.233) * 43758.5453;
  return value - Math.floor(value);
}

/** Accepts both `[x, y]` tuples and `{ x, y }` points. */
const pts = (points: readonly (Point | P)[]): P[] =>
  points.map((p) => ('x' in p ? { x: p.x, y: p.y } : { x: p[0], y: p[1] }));

function polygon(g: G, points: readonly (Point | P)[], color: number, alpha = 1): void {
  g.fillStyle(color, alpha);
  g.fillPoints(pts(points), true, true);
}

function ridge(
  g: G,
  width: number,
  height: number,
  baseY: number,
  amplitude: number,
  jag: number,
  seed: number,
  color: number,
  alpha = 1,
): void {
  const points: P[] = [{ x: 0, y: height }];
  const steps = 28;
  for (let i = 0; i <= steps; i += 1) {
    const x = (i / steps) * width;
    const wave = Math.sin(i * 0.8 + seed) * 0.5 + Math.sin(i * 2.1 + seed * 2) * 0.3;
    points.push({ x, y: baseY - amplitude * (0.55 + wave * 0.45) - noise(i, seed) * jag });
  }
  points.push({ x: width, y: height });
  polygon(g, points, color, alpha);
}

function deadTree(g: G, x: number, groundY: number, height: number, color: number): void {
  g.fillStyle(color, 1);
  g.fillRect(x - 2, groundY - height, 4, height);
  g.lineStyle(3, color, 1);
  g.lineBetween(x, groundY - height * 0.6, x - height * 0.3, groundY - height * 0.95);
  g.lineBetween(x, groundY - height * 0.7, x + height * 0.28, groundY - height);
  g.lineBetween(x, groundY - height * 0.85, x - height * 0.12, groundY - height * 1.1);
}

/** Sun (nebelmoor / sturmklippen) or full moon (mondbruch) with soft glow rings. */
export function drawSunDisc(g: G, mapId: MapId): void {
  const palette = MAP_PALETTES[mapId];
  const color = hexToInt(palette.sun);
  const size = LAND_SUN_SIZE;
  for (let ring = 5; ring >= 1; ring -= 1) {
    g.fillStyle(color, 0.045 * ring);
    g.fillCircle(size / 2, size / 2, 34 + ring * 10);
  }
  g.fillStyle(color, 0.95);
  g.fillCircle(size / 2, size / 2, mapId === 'mondbruch' ? 42 : 36);
  if (mapId === 'mondbruch') {
    g.fillStyle(hexToInt(palette.skyTop), 0.25);
    g.fillCircle(size / 2 - 12, size / 2 - 10, 9);
    g.fillCircle(size / 2 + 14, size / 2 + 8, 6);
    g.fillCircle(size / 2 - 4, size / 2 + 16, 4);
  }
}

/** Far ridge: soft hills (nebelmoor), jagged cliffs (sturmklippen), low night hills (mondbruch). */
export function drawHillsFar(g: G, mapId: MapId): void {
  const palette = MAP_PALETTES[mapId];
  const color = hexToInt(palette.hillsFar);
  if (mapId === 'sturmklippen') {
    ridge(g, LAND_TILE_WIDTH, 160, 150, 70, 26, 3, color, 0.9);
    ridge(g, LAND_TILE_WIDTH, 160, 160, 40, 14, 9, color, 0.95);
    return;
  }
  ridge(g, LAND_TILE_WIDTH, 160, 150, mapId === 'mondbruch' ? 34 : 46, 6, 4, color, 0.9);
  ridge(g, LAND_TILE_WIDTH, 160, 160, 28, 4, 11, color, 0.95);
}

/** Near ridge with landmark silhouettes: dead trees, lighthouse, glowing rocks. */
export function drawHillsNear(g: G, mapId: MapId): void {
  const palette = MAP_PALETTES[mapId];
  const color = hexToInt(palette.hillsNear);
  if (mapId === 'sturmklippen') {
    ridge(g, LAND_TILE_WIDTH, 160, 120, 50, 12, 7, color, 1);
    // Lighthouse on the cliff (x≈400, top of the ridge).
    const bx = 400;
    const by = 70;
    polygon(
      g,
      [
        [bx - 22, by + 70],
        [bx + 22, by + 70],
        [bx + 14, by],
        [bx - 14, by],
      ],
      hexToInt('#e9e1d3'),
    );
    g.fillStyle(hexToInt(palette.accent), 1);
    g.fillRect(bx - 20, by + 18, 40, 10);
    g.fillRect(bx - 17, by + 44, 34, 10);
    g.fillStyle(hexToInt('#fff1c9'), 1);
    g.fillRect(bx - 9, by - 16, 18, 16);
    g.fillStyle(hexToInt('#1b2027'), 1);
    g.fillTriangle(bx - 12, by - 16, bx + 12, by - 16, bx, by - 30);
    return;
  }
  ridge(g, LAND_TILE_WIDTH, 160, 130, 40, 8, 5, color, 1);
  const tree = mapId === 'mondbruch' ? hexToInt('#0b1220') : hexToInt('#2a221c');
  for (const [x, h] of [
    [60, 60],
    [150, 78],
    [310, 54],
    [460, 70],
  ] as const)
    deadTree(g, x, 110, h, tree);
  if (mapId === 'mondbruch') {
    // Glowing rocks.
    g.fillStyle(hexToInt(palette.accent), 0.7);
    g.fillEllipse(220, 112, 18, 6);
    g.fillEllipse(390, 108, 12, 5);
  }
}

/** Mid layer (transparent sky): rotten huts + pier, fence + breakwater, glowing plants. */
export function drawMidLayer(g: G, mapId: MapId): void {
  const palette = MAP_PALETTES[mapId];
  const h = 220;
  const w = LAND_TILE_WIDTH;
  const ground = hexToInt(palette.ground);
  g.fillStyle(ground, 1);
  g.fillRect(0, h - 26, w, 26);
  if (mapId === 'nebelmoor') {
    // Rotten plank hut with a collapsed roof.
    const wood = hexToInt('#5a4632');
    const dark = hexToInt('#2a221c');
    g.fillStyle(wood, 1);
    g.fillRect(70, h - 110, 110, 84);
    g.fillStyle(dark, 1);
    for (let i = 0; i < 6; i += 1) g.fillRect(74 + i * 18, h - 106, 3, 76);
    polygon(
      g,
      [
        [58, h - 110],
        [125, h - 150],
        [192, h - 112],
        [150, h - 104],
      ],
      dark,
    );
    g.fillStyle(dark, 0.9);
    g.fillRect(100, h - 70, 22, 44);
    // Pier over the water.
    g.fillStyle(wood, 1);
    g.fillRect(300, h - 48, 150, 6);
    for (const x of [312, 352, 392, 432]) g.fillRect(x, h - 42, 5, 30);
    // Fence posts.
    for (const x of [230, 250, 270, 480, 500]) g.fillRect(x, h - 52, 4, 28);
    g.fillRect(226, h - 46, 50, 3);
    g.fillRect(476, h - 46, 32, 3);
    return;
  }
  if (mapId === 'sturmklippen') {
    // Leaning fence + breakwater boulders.
    const wood = hexToInt('#3b3630');
    for (const [x, lean] of [
      [40, -6],
      [66, 4],
      [92, -2],
      [120, 8],
    ] as const) {
      // Leaning post: rotate the corner points manually (Graphics has no transform stack).
      const a = (lean * Math.PI) / 180;
      const rot = (px: number, py: number): [number, number] => [
        x + px * Math.cos(a) - py * Math.sin(a),
        h - 26 + px * Math.sin(a) + py * Math.cos(a),
      ];
      polygon(g, [rot(-2, 0), rot(2, 0), rot(2, -46), rot(-2, -46)], wood);
    }
    g.fillStyle(wood, 1);
    g.fillRect(30, h - 62, 100, 3);
    const rock = hexToInt('#434c56');
    for (const [x, r] of [
      [200, 18],
      [240, 24],
      [290, 16],
      [420, 22],
      [470, 14],
    ] as const) {
      g.fillStyle(rock, 1);
      g.fillEllipse(x, h - 18, r * 2, r);
    }
    return;
  }
  // mondbruch: glowing plants and mushrooms.
  const plant = hexToInt('#3f5a66');
  const glow = hexToInt(palette.accent);
  for (const [x, hgt] of [
    [50, 50],
    [140, 70],
    [260, 44],
    [360, 64],
    [470, 56],
  ] as const) {
    g.lineStyle(3, plant, 1);
    g.lineBetween(x, h - 26, x, h - 26 - hgt);
    g.lineBetween(x, h - 26 - hgt * 0.6, x - 16, h - 26 - hgt);
    g.lineBetween(x, h - 26 - hgt * 0.7, x + 14, h - 26 - hgt * 1.1);
    g.fillStyle(glow, 0.85);
    g.fillCircle(x, h - 26 - hgt, 4);
    g.fillCircle(x - 16, h - 26 - hgt, 3);
    g.fillCircle(x + 14, h - 26 - hgt * 1.1, 3);
  }
  for (const [x, r] of [
    [110, 10],
    [320, 8],
    [410, 12],
  ] as const) {
    g.fillStyle(hexToInt('#8a6cf0'), 0.9);
    g.fillEllipse(x, h - 34, r * 2, r * 1.3);
    g.fillStyle(hexToInt('#0f1620'), 1);
    g.fillRect(x - 3, h - 34, 6, 10);
  }
}

/** Water band with sparkles (tinted per map by palette.water). */
export function drawWater(g: G, mapId: MapId): void {
  const palette = MAP_PALETTES[mapId];
  const w = 256;
  const h = 64;
  g.fillStyle(hexToInt(palette.water), 0.85);
  g.fillRect(0, 0, w, h);
  g.fillStyle(hexToInt(palette.water), 0.5);
  g.fillRect(0, 0, w, 6);
  const sparkle = hexToInt('#ffffff');
  for (let i = 0; i < 46; i += 1) {
    const x = noise(i, 2) * w;
    const y = 6 + noise(i, 5) * (h - 10);
    g.fillStyle(sparkle, 0.25 + noise(i, 9) * 0.45);
    g.fillRect(x, y, 2 + noise(i, 4) * 6, 1);
  }
  if (mapId === 'sturmklippen') {
    // Foam arcs = rolling waves.
    for (let i = 0; i < 7; i += 1) {
      const x = 14 + i * 36 + noise(i, 3) * 10;
      const y = 10 + noise(i, 6) * 40;
      g.lineStyle(2, sparkle, 0.6);
      g.beginPath();
      g.arc(x, y, 10, Math.PI * 1.1, Math.PI * 1.9);
      g.strokePath();
    }
  }
}

/** Front reed silhouettes (tile layer above the targets → partial cover). */
export function drawReedsFront(g: G, mapId: MapId): void {
  const palette = MAP_PALETTES[mapId];
  const stem = hexToInt(palette.reeds);
  const head = hexToInt(palette.hillsNear);
  const h = 120;
  for (let i = 0; i < 34; i += 1) {
    const x = 4 + i * 15 + noise(i, 7) * 8;
    const height = 40 + noise(i, 8) * 70;
    const top = h - height;
    const lean = (noise(i, 11) - 0.5) * 18;
    g.lineStyle(2, stem, 0.9);
    g.lineBetween(x, h, x + lean, top);
    if (noise(i, 13) > 0.45) {
      g.fillStyle(head, 0.95);
      g.fillEllipse(x + lean, top - 5, 5, 16);
    }
  }
}

/** Very foreground blades at the bottom edge (darkest layer). */
export function drawForeground(g: G, mapId: MapId): void {
  const palette = MAP_PALETTES[mapId];
  const color = hexToInt(palette.uiOverlay);
  const w = LAND_TILE_WIDTH;
  const h = 100;
  g.fillStyle(color, 0.92);
  g.fillRect(0, h - 14, w, 14);
  for (let i = 0; i < 48; i += 1) {
    const x = i * 11 + noise(i, 17) * 6;
    const height = 20 + noise(i, 19) * 60;
    const lean = (noise(i, 23) - 0.5) * 30;
    polygon(
      g,
      [
        [x - 3, h],
        [x + 3, h],
        [x + lean, h - height],
      ],
      color,
      0.9,
    );
  }
}

/** A single reed (rotated by the renderer to sway in the wind). */
export function drawSingleReed(g: G, mapId: MapId): void {
  const palette = MAP_PALETTES[mapId];
  const w = LAND_REED_WIDTH;
  const h = LAND_REED_HEIGHT;
  g.lineStyle(3, hexToInt(palette.reeds), 1);
  g.lineBetween(w / 2, h, w / 2, 18);
  g.lineStyle(2, hexToInt(palette.reeds), 0.9);
  g.lineBetween(w / 2, h * 0.6, 2, h * 0.3);
  g.fillStyle(hexToInt(palette.hillsNear), 1);
  g.fillEllipse(w / 2, 12, 6, 20);
}

/** Procedural prop sprite (anchored bottom-centre by the renderer). */
export function drawProp(g: G, look: PropLook): { width: number; height: number } {
  const body = hexToInt(look.body);
  const accent = hexToInt(look.accent);
  const s = look.size;
  const w = Math.max(24, Math.round(s * 0.9));
  const h = s;
  const cx = w / 2;
  const ground = h;
  const rect = (x: number, y: number, rw: number, rh: number, color = body): void => {
    g.fillStyle(color, 1);
    g.fillRect(x, y, rw, rh);
  };
  switch (look.shape) {
    case 'windmill': {
      polygon(
        g,
        [
          [cx - 22, ground],
          [cx + 22, ground],
          [cx + 12, 14],
          [cx - 12, 14],
        ],
        body,
      );
      rect(cx - 16, 10, 32, 8, accent);
      for (let i = 0; i < 4; i += 1) {
        const angle = (i * Math.PI) / 2 + Math.PI / 4;
        g.lineStyle(5, accent, 1);
        g.lineBetween(cx, 14, cx + Math.cos(angle) * s * 0.42, 14 + Math.sin(angle) * s * 0.42);
      }
      g.fillStyle(accent, 1);
      g.fillCircle(cx, 14, 5);
      break;
    }
    case 'lantern': {
      rect(cx - 2, ground * 0.3, 4, ground * 0.7);
      rect(cx - 9, ground * 0.3 - 22, 18, 24, accent);
      polygon(
        g,
        [
          [cx - 12, ground * 0.3 - 22],
          [cx + 12, ground * 0.3 - 22],
          [cx, ground * 0.3 - 34],
        ],
        body,
      );
      break;
    }
    case 'cans': {
      rect(0, ground - 6, w, 4, accent);
      for (let i = 0; i < 3; i += 1) {
        rect(2 + i * 13, ground - 20, 10, 14);
        rect(2 + i * 13, ground - 20, 10, 3, accent);
      }
      break;
    }
    case 'sign': {
      rect(cx - 3, ground * 0.45, 6, ground * 0.55);
      // Slightly tilted board (corner points rotated by hand, see above).
      const a = 0.18;
      const rot = (px: number, py: number): [number, number] => [
        cx + px * Math.cos(a) - py * Math.sin(a),
        ground * 0.42 + px * Math.sin(a) + py * Math.cos(a),
      ];
      const box = (x0: number, y0: number, bw: number, bh: number): [number, number][] => [
        rot(x0, y0),
        rot(x0 + bw, y0),
        rot(x0 + bw, y0 + bh),
        rot(x0, y0 + bh),
      ];
      polygon(g, box(-s * 0.42, -10, s * 0.84, 24), body);
      polygon(g, box(-s * 0.3, -3, s * 0.45, 3), accent);
      break;
    }
    case 'bell': {
      rect(cx - 14, 2, 28, 5, accent);
      polygon(
        g,
        [
          [cx - 4, 6],
          [cx + 4, 6],
          [cx + 16, ground - 10],
          [cx - 16, ground - 10],
        ],
        body,
      );
      g.fillStyle(accent, 1);
      g.fillCircle(cx, ground - 8, 6);
      break;
    }
    case 'scarecrow': {
      rect(cx - 3, 10, 6, ground - 10);
      rect(cx - s * 0.38, s * 0.36, s * 0.76, 5);
      g.fillStyle(accent, 1);
      g.fillCircle(cx, 14, 12);
      polygon(
        g,
        [
          [cx - 18, 6],
          [cx + 18, 6],
          [cx, -2],
        ],
        body,
      );
      g.fillStyle(body, 1);
      g.fillRect(cx - 14, s * 0.45, 28, 18);
      break;
    }
    case 'pumpkin': {
      g.fillStyle(body, 1);
      g.fillEllipse(cx, ground - s * 0.35, s * 0.8, s * 0.7);
      g.fillEllipse(cx, ground - s * 0.35, s * 0.4, s * 0.7);
      rect(cx - 3, ground - s * 0.78, 6, 10, accent);
      g.fillStyle(accent, 1);
      g.fillTriangle(
        cx - 10,
        ground - s * 0.42,
        cx - 4,
        ground - s * 0.42,
        cx - 7,
        ground - s * 0.32,
      );
      g.fillTriangle(
        cx + 4,
        ground - s * 0.42,
        cx + 10,
        ground - s * 0.42,
        cx + 7,
        ground - s * 0.32,
      );
      break;
    }
    case 'mushroom': {
      rect(cx - 5, ground * 0.5, 10, ground * 0.5, accent);
      g.fillStyle(body, 1);
      g.fillEllipse(cx, ground * 0.55, s * 0.8, s * 0.5);
      g.fillStyle(accent, 0.8);
      g.fillCircle(cx - 6, ground * 0.45, 2);
      g.fillCircle(cx + 5, ground * 0.5, 2);
      break;
    }
    case 'water': {
      g.fillStyle(body, 0.6);
      g.fillEllipse(cx, ground - 6, w, 14);
      g.fillStyle(accent, 0.8);
      g.fillEllipse(cx, ground - 8, w * 0.6, 4);
      break;
    }
    case 'bucket': {
      g.lineStyle(2, accent, 1);
      g.lineBetween(cx, 0, cx, ground * 0.4);
      polygon(
        g,
        [
          [cx - 14, ground * 0.4],
          [cx + 14, ground * 0.4],
          [cx + 10, ground - 4],
          [cx - 10, ground - 4],
        ],
        body,
      );
      rect(cx - 14, ground * 0.4, 28, 4, accent);
      break;
    }
    case 'hollow': {
      rect(cx - s * 0.2, 0, s * 0.4, ground);
      g.fillStyle(body, 1);
      g.fillEllipse(cx, 6, s * 0.9, 24);
      g.fillStyle(accent, 1);
      g.fillEllipse(cx, ground * 0.62, s * 0.26, s * 0.34);
      break;
    }
    case 'reed': {
      for (let i = 0; i < 6; i += 1) {
        const x = cx - 16 + i * 6;
        g.lineStyle(3, body, 1);
        g.lineBetween(x, ground, x + (i - 3) * 3, 8);
        g.fillStyle(accent, 1);
        g.fillEllipse(x + (i - 3) * 3, 6, 5, 12);
      }
      rect(cx - 12, ground * 0.55, 24, 5, accent);
      break;
    }
    case 'cart': {
      rect(0, ground * 0.5, w, ground * 0.2);
      rect(4, ground * 0.3, w - 30, ground * 0.2);
      g.fillStyle(accent, 1);
      g.fillCircle(12, ground - 8, 9);
      g.fillCircle(w - 12, ground - 8, 11);
      g.lineStyle(3, body, 1);
      g.lineBetween(w - 2, ground * 0.56, w + 14, ground * 0.4);
      break;
    }
    case 'vane': {
      rect(cx - 2, 10, 4, ground - 10);
      polygon(
        g,
        [
          [cx, 4],
          [cx + 26, 14],
          [cx, 24],
          [cx - 10, 14],
        ],
        accent,
      );
      g.fillStyle(body, 1);
      g.fillCircle(cx, 14, 4);
      break;
    }
    case 'bottle': {
      rect(cx - 6, ground * 0.35, 12, ground * 0.65, body);
      rect(cx - 2, 0, 4, ground * 0.4, body);
      rect(cx - 6, ground * 0.5, 12, 6, accent);
      break;
    }
    case 'fireflies': {
      for (let i = 0; i < 7; i += 1) {
        g.fillStyle(i % 2 === 0 ? accent : body, 0.95);
        g.fillCircle(6 + noise(i, 3) * (w - 12), 6 + noise(i, 4) * (h - 12), 2.5);
      }
      break;
    }
    case 'ghost': {
      g.fillStyle(body, 0.45);
      g.fillEllipse(cx, ground * 0.6, w, h * 0.8);
      g.fillStyle(accent, 0.9);
      g.fillEllipse(cx, ground * 0.5, w * 0.5, h * 0.45);
      g.fillStyle(body, 1);
      g.fillCircle(cx - 6, ground * 0.45, 3);
      g.fillCircle(cx + 6, ground * 0.45, 3);
      break;
    }
    case 'rope': {
      g.lineStyle(3, body, 1);
      g.beginPath();
      g.moveTo(cx, 0);
      g.lineTo(cx + 6, ground * 0.5);
      g.lineTo(cx - 4, ground - 10);
      g.strokePath();
      g.fillStyle(accent, 1);
      g.fillCircle(cx - 4, ground - 8, 6);
      break;
    }
    case 'frog': {
      g.fillStyle(body, 1);
      g.fillEllipse(cx, ground - 8, w * 0.8, 16);
      g.fillStyle(accent, 1);
      g.fillCircle(cx - 7, ground - 16, 5);
      g.fillCircle(cx + 7, ground - 16, 5);
      g.fillStyle(body, 1);
      g.fillCircle(cx - 7, ground - 16, 2);
      g.fillCircle(cx + 7, ground - 16, 2);
      break;
    }
    case 'dragonfly': {
      g.fillStyle(body, 1);
      g.fillRect(cx - 2, 4, 4, h - 8);
      g.fillStyle(accent, 0.6);
      g.fillEllipse(cx - 10, 12, 18, 7);
      g.fillEllipse(cx + 10, 12, 18, 7);
      break;
    }
    case 'kite': {
      polygon(
        g,
        [
          [cx, 2],
          [cx + 20, ground * 0.4],
          [cx, ground - 4],
          [cx - 20, ground * 0.4],
        ],
        body,
      );
      g.lineStyle(2, accent, 1);
      g.lineBetween(cx, ground - 4, cx - 16, ground);
      g.lineBetween(cx - 16, ground, cx - 4, ground - 6);
      break;
    }
    case 'rod': {
      rect(cx - 2, 6, 4, ground - 6);
      g.fillStyle(accent, 1);
      g.fillCircle(cx, 4, 5);
      g.fillTriangle(cx, 14, cx, 30, cx + 10, 22);
      break;
    }
    case 'horn': {
      polygon(
        g,
        [
          [2, ground - 10],
          [w - 4, ground - 22],
          [w - 4, ground - 2],
          [2, ground - 4],
        ],
        body,
      );
      g.fillStyle(accent, 1);
      g.fillEllipse(w - 4, ground - 12, 6, 20);
      break;
    }
    case 'nest': {
      g.fillStyle(body, 1);
      g.fillEllipse(cx, ground - 8, w, 16);
      g.fillStyle(accent, 1);
      g.fillEllipse(cx, ground - 12, w * 0.5, 8);
      break;
    }
    case 'beam': {
      polygon(
        g,
        [
          [0, ground * 0.5],
          [w, 4],
          [w, h - 4],
        ],
        accent,
      );
      g.fillStyle(body, 0.5);
      g.fillCircle(2, ground * 0.5, 6);
      break;
    }
    case 'lens': {
      g.fillStyle(body, 0.55);
      g.fillCircle(cx, ground * 0.5, w * 0.45);
      g.lineStyle(3, accent, 1);
      g.strokeCircle(cx, ground * 0.5, w * 0.45);
      rect(cx - 2, ground * 0.85, 4, ground * 0.15);
      break;
    }
    case 'mirror': {
      g.fillStyle(accent, 1);
      g.fillEllipse(cx, ground * 0.45, w * 0.7, h * 0.7);
      g.fillStyle(body, 0.9);
      g.fillEllipse(cx, ground * 0.45, w * 0.55, h * 0.58);
      rect(cx - 3, ground * 0.8, 6, ground * 0.2);
      break;
    }
    case 'clock': {
      rect(cx - 3, ground * 0.75, 6, ground * 0.25);
      g.fillStyle(body, 1);
      g.fillCircle(cx, ground * 0.45, w * 0.45);
      g.fillStyle(accent, 1);
      g.fillCircle(cx, ground * 0.45, w * 0.36);
      g.fillStyle(body, 1);
      g.fillCircle(cx, ground * 0.45, w * 0.3);
      g.lineStyle(2, accent, 1);
      g.lineBetween(cx, ground * 0.45, cx, ground * 0.45 - w * 0.25);
      g.lineBetween(cx, ground * 0.45, cx + w * 0.18, ground * 0.45);
      break;
    }
    case 'rift': {
      polygon(
        g,
        [
          [cx, 0],
          [cx + 12, ground * 0.4],
          [cx + 4, ground * 0.7],
          [cx + 16, ground],
          [cx - 2, ground - 20],
          [cx - 10, ground * 0.5],
        ],
        body,
      );
      g.lineStyle(2, accent, 1);
      g.lineBetween(cx, 0, cx + 4, ground * 0.7);
      break;
    }
    case 'batbox': {
      rect(cx - 14, ground * 0.4, 28, ground * 0.6);
      polygon(
        g,
        [
          [cx - 18, ground * 0.4],
          [cx + 18, ground * 0.4],
          [cx, ground * 0.4 - 12],
        ],
        accent,
      );
      g.fillStyle(accent, 1);
      g.fillEllipse(cx, ground * 0.7, 10, 14);
      break;
    }
    case 'owl': {
      g.fillStyle(body, 1);
      g.fillEllipse(cx, ground * 0.6, w * 0.7, h * 0.8);
      polygon(
        g,
        [
          [cx - 12, ground * 0.28],
          [cx - 6, ground * 0.36],
          [cx - 18, ground * 0.38],
        ],
        body,
      );
      polygon(
        g,
        [
          [cx + 12, ground * 0.28],
          [cx + 6, ground * 0.36],
          [cx + 18, ground * 0.38],
        ],
        body,
      );
      g.fillStyle(accent, 1);
      g.fillCircle(cx - 7, ground * 0.5, 5);
      g.fillCircle(cx + 7, ground * 0.5, 5);
      g.fillStyle(body, 1);
      g.fillCircle(cx - 7, ground * 0.5, 2);
      g.fillCircle(cx + 7, ground * 0.5, 2);
      break;
    }
    default:
      rect(cx - 6, ground * 0.5, 12, ground * 0.5);
  }
  return { width: w, height: h };
}

export function landscapeTextureKey(mapId: MapId, layer: string): string {
  return `land_${mapId}_${layer}`;
}

export function propTextureKey(id: string): string {
  return `prop_${id}`;
}
