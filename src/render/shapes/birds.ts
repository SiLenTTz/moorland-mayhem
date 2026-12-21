/** Procedural bird sprites for all ten target types (4 wing frames each). */
import type * as Phaser from 'phaser';

type G = Phaser.GameObjects.Graphics;

export const BIRD_FRAMES = 4;
export const BIRD_FRAME_W = 32;
export const BIRD_FRAME_H = 24;

/** Wing-tip offset per frame: up → mid → down → mid. */
const WING_LIFT = [7, 2, -5, 2];

export interface BirdLook {
  readonly body: number;
  readonly wing: number;
  readonly belly: number;
  readonly beak: number;
  readonly eye?: number;
  readonly bodyW: number;
  readonly bodyH: number;
  readonly wingLen: number;
  readonly wingWidth: number;
  /** 0 = broad glider wings, 1 = fully swept-back dart wings. */
  readonly sweep: number;
  readonly tail: 'short' | 'long' | 'fan' | 'fork' | 'cork' | 'none';
  readonly crest?: boolean;
  readonly flash?: number;
  readonly mist?: boolean;
  readonly wooden?: boolean;
  /** Panzerpelz armour stage (0 = bare). */
  readonly armor?: 0 | 1 | 2 | 3;
}

const MOORFLATTERER: BirdLook = {
  body: 0x8a5a3c,
  wing: 0x6b4330,
  belly: 0xc9a27c,
  beak: 0xe0a030,
  bodyW: 18,
  bodyH: 15,
  wingLen: 10,
  wingWidth: 4,
  sweep: 0x0,
  tail: 'short',
};
const SCHNELLFEDER: BirdLook = {
  body: 0x2f6db3,
  wing: 0x1f4a80,
  belly: 0xdfe8f5,
  beak: 0xf0c040,
  bodyW: 20,
  bodyH: 9,
  wingLen: 13,
  wingWidth: 3,
  sweep: 0x1,
  tail: 'long',
};
const KORKENZIEHER: BirdLook = {
  body: 0x3f8f5a,
  wing: 0x2c6b42,
  belly: 0xbfe3c8,
  beak: 0xd9483b,
  bodyW: 17,
  bodyH: 12,
  wingLen: 11,
  wingWidth: 4,
  sweep: 0.3,
  tail: 'cork',
};
const PANZERPELZ: BirdLook = {
  body: 0x5a5f6e,
  wing: 0x454a58,
  belly: 0x9aa0ad,
  beak: 0xc7cbd3,
  bodyW: 24,
  bodyH: 18,
  wingLen: 9,
  wingWidth: 5,
  sweep: 0x0,
  tail: 'short',
};
const GOLDSCHNABEL: BirdLook = {
  body: 0xd4a017,
  wing: 0xb07d0c,
  belly: 0xf6e3a1,
  beak: 0xffd54a,
  bodyW: 19,
  bodyH: 12,
  wingLen: 12,
  wingWidth: 4,
  sweep: 0.5,
  tail: 'fan',
  crest: true,
};
const NEBELFLUESTERER: BirdLook = {
  body: 0x9fb4c7,
  wing: 0x7f95a9,
  belly: 0xe3ebf2,
  beak: 0xb8c4cf,
  bodyW: 18,
  bodyH: 13,
  wingLen: 12,
  wingWidth: 5,
  sweep: 0.2,
  tail: 'long',
  mist: true,
};
const TAEUSCHER: BirdLook = {
  body: 0xb0713a,
  wing: 0x8c5528,
  belly: 0xd8a36a,
  beak: 0x5a3a1a,
  bodyW: 18,
  bodyH: 14,
  wingLen: 8,
  wingWidth: 4,
  sweep: 0x0,
  tail: 'short',
  wooden: true,
};
const SCHWARMVOGEL: BirdLook = {
  body: 0x444a52,
  wing: 0x2f343a,
  belly: 0x8a9099,
  beak: 0x222222,
  bodyW: 12,
  bodyH: 8,
  wingLen: 9,
  wingWidth: 2,
  sweep: 0.8,
  tail: 'fork',
};
const KURVENSEGLER: BirdLook = {
  body: 0x7a4ea3,
  wing: 0x5c3a80,
  belly: 0xd9c9ea,
  beak: 0xf0a030,
  bodyW: 17,
  bodyH: 10,
  wingLen: 16,
  wingWidth: 5,
  sweep: 0.1,
  tail: 'long',
};
const STURMVOGEL: BirdLook = {
  body: 0x1f2a44,
  wing: 0x141c30,
  belly: 0xe8ecf3,
  beak: 0xf2c230,
  bodyW: 20,
  bodyH: 11,
  wingLen: 15,
  wingWidth: 4,
  sweep: 0.9,
  tail: 'fork',
  flash: 0xffffff,
};

function shade(color: number, factor: number): number {
  const ch = (shift: number): number =>
    Math.max(0, Math.min(255, Math.round(((color >> shift) & 0xff) * (1 + factor))));
  return (ch(16) << 16) | (ch(8) << 8) | ch(0);
}

function tail(g: G, look: BirdLook, cx: number, cy: number): void {
  const bx = cx - look.bodyW / 2 + 1;
  g.fillStyle(look.wing, 1);
  switch (look.tail) {
    case 'short':
      g.fillTriangle(bx, cy - 2, bx, cy + 2, bx - 5, cy);
      break;
    case 'long':
      g.fillTriangle(bx, cy - 1.5, bx, cy + 1.5, bx - 11, cy + 1);
      break;
    case 'fan':
      g.fillTriangle(bx, cy - 2, bx, cy + 2, bx - 10, cy - 5);
      g.fillTriangle(bx, cy - 1, bx, cy + 3, bx - 11, cy + 1);
      g.fillTriangle(bx, cy, bx, cy + 3, bx - 9, cy + 6);
      break;
    case 'fork':
      g.fillTriangle(bx, cy - 2, bx, cy, bx - 9, cy - 4);
      g.fillTriangle(bx, cy, bx, cy + 2, bx - 9, cy + 4);
      break;
    case 'cork':
      for (let i = 0; i < 4; i++) {
        g.fillCircle(bx - 2 - i * 2.2, cy + Math.sin(i * 1.6) * 2.6, 2.4 - i * 0.4);
      }
      break;
    case 'none':
      break;
  }
}

function wing(
  g: G,
  look: BirdLook,
  cx: number,
  cy: number,
  lift: number,
  side: -1 | 1,
  color: number,
): void {
  const tipX = cx - look.wingLen * (0.35 + look.sweep) + side * 1.5;
  const tipY = cy - lift * (side === 1 ? 1 : 0.8) - look.wingLen * 0.25;
  g.fillStyle(color, 1);
  g.fillTriangle(cx + 3, cy - 1, cx - look.wingWidth, cy + 1, tipX, tipY);
  g.fillTriangle(cx + 3, cy - 1, cx + look.wingWidth * 0.5, cy - 2, tipX, tipY);
}

/** Draws a bird; without `frame` all four wing frames are laid out side by side (sheet). */
export function drawBird(g: G, look: BirdLook, frame?: number): void {
  const frames = frame === undefined ? [0, 1, 2, 3] : [frame];
  for (const f of frames) {
    const ox = f * BIRD_FRAME_W;
    const cx = ox + 15;
    const cy = 12;
    const lift = WING_LIFT[f] ?? 0;
    if (look.mist) {
      g.fillStyle(0xdfe8f2, 0.22);
      g.fillCircle(cx - 9, cy + 3, 5);
      g.fillCircle(cx - 14, cy - 2, 3.5);
    }
    tail(g, look, cx, cy);
    wing(g, look, cx, cy, lift, -1, shade(look.wing, -0.25));
    g.fillStyle(look.body, 1);
    g.fillEllipse(cx, cy, look.bodyW, look.bodyH);
    g.fillStyle(look.belly, 1);
    g.fillEllipse(cx - 1, cy + look.bodyH * 0.2, look.bodyW * 0.65, look.bodyH * 0.45);
    if (look.flash) {
      g.fillStyle(look.flash, 1);
      g.fillEllipse(cx - 3, cy - 1, look.bodyW * 0.35, look.bodyH * 0.3);
    }
    const hx = cx + look.bodyW * 0.36;
    const hy = cy - look.bodyH * 0.3;
    const hr = look.bodyH * 0.3;
    g.fillStyle(look.body, 1);
    g.fillCircle(hx, hy, hr);
    g.fillStyle(look.beak, 1);
    g.fillTriangle(hx + hr - 1, hy - 1.5, hx + hr - 1, hy + 1.5, hx + hr + 5, hy);
    g.fillStyle(look.eye ?? 0x101418, 1);
    g.fillCircle(hx + 1, hy - 1, 1.2);
    if (look.crest) {
      g.fillStyle(look.beak, 1);
      g.fillTriangle(hx - 2, hy - hr, hx + 1, hy - hr, hx - 1, hy - hr - 5);
    }
    if (look.wooden) {
      g.lineStyle(0.8, shade(look.body, -0.45), 1);
      g.lineBetween(cx - look.bodyW * 0.4, cy - 2, cx + look.bodyW * 0.3, cy - 2);
      g.lineBetween(cx - look.bodyW * 0.35, cy + 3, cx + look.bodyW * 0.25, cy + 3);
      g.fillStyle(0x3a2410, 1);
      g.fillCircle(hx + 1, hy - 1, 1.8);
    }
    wing(g, look, cx, cy, lift, 1, look.wing);
    if (look.armor) drawArmor(g, look.armor, cx, cy, hx, hy, hr, look.bodyW, look.bodyH);
  }
}

/** Panzerpelz armour: a3 = full plate, a2 = helmet + back plate, a1 = cracked back plate. */
function drawArmor(
  g: G,
  stage: 1 | 2 | 3,
  cx: number,
  cy: number,
  hx: number,
  hy: number,
  hr: number,
  bw: number,
  bh: number,
): void {
  const steel = 0x8a90a0;
  const dark = 0x5c6270;
  g.fillStyle(steel, 1);
  g.fillRoundedRect(cx - bw * 0.5, cy - bh * 0.55, bw * 0.75, bh * 0.35, 3);
  g.fillStyle(dark, 1);
  g.fillCircle(cx - bw * 0.3, cy - bh * 0.37, 1);
  g.fillCircle(cx - bw * 0.05, cy - bh * 0.37, 1);
  if (stage >= 2) {
    g.fillStyle(steel, 1);
    g.fillEllipse(hx, hy - hr * 0.35, hr * 2.4, hr * 1.5);
    g.fillStyle(dark, 1);
    g.fillRect(hx - hr, hy - hr * 0.45, hr * 2, 1);
  }
  if (stage >= 3) {
    g.fillStyle(steel, 1);
    g.fillRoundedRect(cx - bw * 0.55, cy + bh * 0.05, bw * 0.3, bh * 0.3, 2);
    g.fillTriangle(hx - 1, hy - hr * 1.1, hx + 1, hy - hr * 1.1, hx, hy - hr * 1.9);
  }
  if (stage === 1) {
    g.lineStyle(1, 0x2a2e38, 1);
    g.lineBetween(cx - bw * 0.35, cy - bh * 0.5, cx - bw * 0.2, cy - bh * 0.25);
    g.lineBetween(cx - bw * 0.2, cy - bh * 0.25, cx - bw * 0.3, cy - bh * 0.1);
  }
}

export function drawBirdMoorflatterer(g: G, frame?: number): void {
  drawBird(g, MOORFLATTERER, frame);
}
export function drawBirdSchnellfeder(g: G, frame?: number): void {
  drawBird(g, SCHNELLFEDER, frame);
}
export function drawBirdKorkenzieher(g: G, frame?: number): void {
  drawBird(g, KORKENZIEHER, frame);
}
export function drawBirdPanzerpelz(g: G, frame?: number): void {
  drawBird(g, PANZERPELZ, frame);
}
export function drawBirdGoldschnabel(g: G, frame?: number): void {
  drawBird(g, GOLDSCHNABEL, frame);
}
export function drawBirdNebelfluesterer(g: G, frame?: number): void {
  drawBird(g, NEBELFLUESTERER, frame);
}
export function drawBirdTaeuscher(g: G, frame?: number): void {
  drawBird(g, TAEUSCHER, frame);
}
export function drawBirdSchwarmvogel(g: G, frame?: number): void {
  drawBird(g, SCHWARMVOGEL, frame);
}
export function drawBirdKurvensegler(g: G, frame?: number): void {
  drawBird(g, KURVENSEGLER, frame);
}
export function drawBirdSturmvogel(g: G, frame?: number): void {
  drawBird(g, STURMVOGEL, frame);
}

export function drawBirdPanzerpelzA1(g: G, frame?: number): void {
  drawBird(g, { ...PANZERPELZ, armor: 1 }, frame);
}
export function drawBirdPanzerpelzA2(g: G, frame?: number): void {
  drawBird(g, { ...PANZERPELZ, armor: 2 }, frame);
}
export function drawBirdPanzerpelzA3(g: G, frame?: number): void {
  drawBird(g, { ...PANZERPELZ, armor: 3 }, frame);
}

export interface BirdSheetDescriptor {
  readonly key: `bird_${string}`;
  readonly frameWidth: number;
  readonly frameHeight: number;
  readonly frames: number;
  readonly draw: (g: G, frame?: number) => void;
}

export const BIRD_SHEET_DESCRIPTORS: readonly BirdSheetDescriptor[] = [
  {
    key: 'bird_moorflatterer',
    frameWidth: BIRD_FRAME_W,
    frameHeight: BIRD_FRAME_H,
    frames: BIRD_FRAMES,
    draw: drawBirdMoorflatterer,
  },
  {
    key: 'bird_schnellfeder',
    frameWidth: BIRD_FRAME_W,
    frameHeight: BIRD_FRAME_H,
    frames: BIRD_FRAMES,
    draw: drawBirdSchnellfeder,
  },
  {
    key: 'bird_korkenzieher',
    frameWidth: BIRD_FRAME_W,
    frameHeight: BIRD_FRAME_H,
    frames: BIRD_FRAMES,
    draw: drawBirdKorkenzieher,
  },
  {
    key: 'bird_panzerpelz',
    frameWidth: BIRD_FRAME_W,
    frameHeight: BIRD_FRAME_H,
    frames: BIRD_FRAMES,
    draw: drawBirdPanzerpelz,
  },
  {
    key: 'bird_panzerpelz_a1',
    frameWidth: BIRD_FRAME_W,
    frameHeight: BIRD_FRAME_H,
    frames: BIRD_FRAMES,
    draw: drawBirdPanzerpelzA1,
  },
  {
    key: 'bird_panzerpelz_a2',
    frameWidth: BIRD_FRAME_W,
    frameHeight: BIRD_FRAME_H,
    frames: BIRD_FRAMES,
    draw: drawBirdPanzerpelzA2,
  },
  {
    key: 'bird_panzerpelz_a3',
    frameWidth: BIRD_FRAME_W,
    frameHeight: BIRD_FRAME_H,
    frames: BIRD_FRAMES,
    draw: drawBirdPanzerpelzA3,
  },
  {
    key: 'bird_goldschnabel',
    frameWidth: BIRD_FRAME_W,
    frameHeight: BIRD_FRAME_H,
    frames: BIRD_FRAMES,
    draw: drawBirdGoldschnabel,
  },
  {
    key: 'bird_nebelfluesterer',
    frameWidth: BIRD_FRAME_W,
    frameHeight: BIRD_FRAME_H,
    frames: BIRD_FRAMES,
    draw: drawBirdNebelfluesterer,
  },
  {
    key: 'bird_taeuscher',
    frameWidth: BIRD_FRAME_W,
    frameHeight: BIRD_FRAME_H,
    frames: BIRD_FRAMES,
    draw: drawBirdTaeuscher,
  },
  {
    key: 'bird_schwarmvogel',
    frameWidth: BIRD_FRAME_W,
    frameHeight: BIRD_FRAME_H,
    frames: BIRD_FRAMES,
    draw: drawBirdSchwarmvogel,
  },
  {
    key: 'bird_kurvensegler',
    frameWidth: BIRD_FRAME_W,
    frameHeight: BIRD_FRAME_H,
    frames: BIRD_FRAMES,
    draw: drawBirdKurvensegler,
  },
  {
    key: 'bird_sturmvogel',
    frameWidth: BIRD_FRAME_W,
    frameHeight: BIRD_FRAME_H,
    frames: BIRD_FRAMES,
    draw: drawBirdSturmvogel,
  },
];

/** Registers every single wing frame as its own texture (`bird_<id>_<frame>`, `bird_panzerpelz_a<n>_<frame>`). */
export function ensureBirdFrameTextures(scene: Phaser.Scene): void {
  for (const sheet of BIRD_SHEET_DESCRIPTORS) {
    for (let f = 0; f < BIRD_FRAMES; f++) {
      const key = `${sheet.key}_${f}`;
      if (scene.textures.exists(key)) continue;
      const g = scene.make.graphics({ x: 0, y: 0 });
      sheet.draw(g, f);
      g.generateTexture(key, BIRD_FRAME_W, BIRD_FRAME_H);
      g.destroy();
    }
  }
}
