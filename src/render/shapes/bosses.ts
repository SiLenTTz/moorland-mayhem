/** Procedural boss textures: 4 flap frames per boss, one texture set per armor stage. */
import type * as Phaser from 'phaser';
import { BOSSES, bossTextureKey, type BossId } from '../../config/bosses';
import type { G } from './types';

export const BOSS_FRAMES = 4;

/** Wing-tip lift per flap frame (0 = gliding, 0.65 = full upstroke). */
const FLAP = [0, 0.3, 0.65, 0.3] as const;

export type BossDraw = (g: G, frame: number, armorStage: number) => void;

export interface BossSheetDescriptor {
  readonly id: BossId;
  readonly frameWidth: number;
  readonly frameHeight: number;
  readonly armorStages: number;
  readonly draw: BossDraw;
}

/* ------------------------------- Brachvogel-Koloss (96×72, armored heron) ------------------------------ */
export function drawBossKoloss(g: G, frame: number, armorStage: number): void {
  const flap = FLAP[frame % FLAP.length] ?? 0;
  // tail + body
  g.fillStyle(0x1f3329);
  g.fillTriangle(34, 40, 10, 30, 14, 52);
  g.fillStyle(0x2f4a3e);
  g.fillEllipse(50, 40, 46, 30);
  g.fillStyle(0x8aa08f);
  g.fillEllipse(50, 46, 28, 14);
  // wings (far wing darker, near wing lighter)
  g.fillStyle(0x243b31);
  g.fillTriangle(46, 32, 86, 32 - flap * 28, 74, 50);
  g.fillStyle(0x3b5a4c);
  g.fillTriangle(42, 32, 6, 32 - flap * 28, 22, 50);
  // head + beak + eye
  g.fillStyle(0x35544a);
  g.fillCircle(74, 26, 11);
  g.fillStyle(0xe0a33a);
  g.fillTriangle(82, 23, 96, 28, 82, 31);
  g.fillStyle(0xf4f1e6);
  g.fillCircle(76, 23, 3);
  g.fillStyle(0x101418);
  g.fillCircle(77, 23, 1.5);
  // armor plates: one per remaining stage
  for (let stage = 1; stage <= armorStage; stage += 1) {
    const x = 30 + (stage - 1) * 14;
    g.fillStyle(0x8c96a0);
    g.fillRoundedRect(x, 33, 12, 12, 3);
    g.lineStyle(1, 0xcfd6db, 0.9);
    g.strokeRoundedRect(x, 33, 12, 12, 3);
    g.fillStyle(0x4a525a);
    g.fillCircle(x + 6, 39, 1.5);
  }
  if (armorStage >= 3) {
    g.fillStyle(0x8c96a0);
    g.fillEllipse(74, 17, 24, 10);
    g.lineStyle(1, 0xcfd6db, 0.9);
    g.strokeEllipse(74, 17, 24, 10);
  }
  if (armorStage <= 1) {
    g.lineStyle(1, 0x101418, 0.6);
    g.beginPath();
    g.moveTo(38, 34);
    g.lineTo(46, 44);
    g.lineTo(44, 52);
    g.moveTo(58, 34);
    g.lineTo(62, 46);
    g.strokePath();
  }
}

/* ------------------------------- Blitzschwingen (80×64, electric swift) ------------------------------ */
export function drawBossBlitzschwingen(g: G, frame: number): void {
  const flap = FLAP[frame % FLAP.length] ?? 0;
  g.fillStyle(0x1a4a80);
  g.fillTriangle(40, 30, 4, 30 - flap * 24, 14, 38);
  g.fillTriangle(40, 30, 76, 30 - flap * 24, 66, 38);
  g.fillStyle(0x2b6cb0);
  g.fillEllipse(40, 32, 34, 14);
  g.fillTriangle(24, 30, 10, 24, 14, 36);
  g.fillTriangle(24, 34, 10, 40, 16, 36);
  g.fillStyle(0x2b6cb0);
  g.fillCircle(56, 27, 7);
  g.fillStyle(0xf6d365);
  g.fillTriangle(62, 25, 74, 28, 62, 30);
  g.fillCircle(57, 25, 2.2);
  g.fillStyle(0x101418);
  g.fillCircle(57.5, 25, 1);
  // lightning streak
  g.lineStyle(2, 0x7fdcff, 0.95);
  g.beginPath();
  g.moveTo(22, 34);
  g.lineTo(32, 28);
  g.lineTo(38, 36);
  g.lineTo(46, 28);
  g.lineTo(52, 34);
  g.strokePath();
}

/* ------------------------------- Nachtschatten (88×66, shadow owl) ------------------------------ */
export function drawBossNachtschatten(g: G, frame: number): void {
  const flap = FLAP[frame % FLAP.length] ?? 0;
  g.fillStyle(0x1b1330);
  g.fillTriangle(40, 30, 4, 34 - flap * 22, 18, 48);
  g.fillTriangle(48, 30, 84, 34 - flap * 22, 70, 48);
  g.fillStyle(0x2a1f3d);
  g.fillEllipse(44, 34, 40, 38);
  g.fillTriangle(28, 18, 32, 6, 38, 16);
  g.fillTriangle(60, 18, 56, 6, 50, 16);
  // face disc + big eyes
  g.fillStyle(0x3d2f57);
  g.fillEllipse(44, 28, 28, 18);
  g.fillStyle(0xf6d365);
  g.fillCircle(36, 27, 6.5);
  g.fillCircle(52, 27, 6.5);
  g.fillStyle(0x101418);
  g.fillEllipse(36, 27, 2, 8);
  g.fillEllipse(52, 27, 2, 8);
  g.fillStyle(0xe0a33a);
  g.fillTriangle(44, 30, 41, 34, 47, 34);
  // speckles + crescent mark
  g.fillStyle(0x6b5b95);
  for (const [x, y] of [
    [32, 44],
    [40, 48],
    [50, 44],
    [56, 48],
  ] as const)
    g.fillCircle(x, y, 1.6);
  g.fillStyle(0xf4e9c8);
  g.fillCircle(44, 56, 5);
  g.fillStyle(0x2a1f3d);
  g.fillCircle(46.5, 55, 4.5);
}

export const BOSS_SHEET_DESCRIPTORS: readonly BossSheetDescriptor[] = [
  { id: 'brachvogelKoloss', frameWidth: 96, frameHeight: 72, armorStages: 3, draw: drawBossKoloss },
  {
    id: 'blitzschwingen',
    frameWidth: 80,
    frameHeight: 64,
    armorStages: 1,
    draw: (g, f) => drawBossBlitzschwingen(g, f),
  },
  {
    id: 'nachtschatten',
    frameWidth: 88,
    frameHeight: 66,
    armorStages: 1,
    draw: (g, f) => drawBossNachtschatten(g, f),
  },
];

export function ensureBossTextures(scene: Phaser.Scene): void {
  for (const sheet of BOSS_SHEET_DESCRIPTORS) {
    for (let stage = 1; stage <= sheet.armorStages; stage += 1) {
      for (let frame = 0; frame < BOSS_FRAMES; frame += 1) {
        const key = bossTextureKey(sheet.id, stage, frame);
        if (scene.textures.exists(key)) continue;
        const g = scene.make.graphics({ x: 0, y: 0 });
        sheet.draw(g, frame, stage);
        g.generateTexture(key, sheet.frameWidth, sheet.frameHeight);
        g.destroy();
      }
    }
  }
}

export const BOSS_TEXTURE_COUNT = BOSSES.length * BOSS_FRAMES;
