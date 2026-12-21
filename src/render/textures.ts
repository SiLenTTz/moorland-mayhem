/**
 * TextureFactory: generates every runtime texture procedurally at boot
 * (Phaser Graphics → generateTexture). Multi-frame sheets get explicit frames added.
 * Idempotent: existing keys are skipped.
 */
import type Phaser from 'phaser';
import { drawBirdMoorflatterer, drawBirdSchnellfeder, BIRD_FRAMES } from './shapes/birds';
import {
  drawCrosshair,
  drawMuzzleFlash,
  drawParticleDot,
  drawParticleFeather,
  drawParticleStar,
} from './shapes/effects';
import { drawCloud, drawFogPatch, drawHillLayer, drawReeds } from './shapes/environment';
import type { G } from './shapes/types';
import { drawHudBullet, drawScorePopupBg } from './shapes/ui';

export const TEXTURE_KEYS = {
  birdMoorflatterer: 'bird_moorflatterer',
  birdSchnellfeder: 'bird_schnellfeder',
  crosshair: 'crosshair',
  particleDot: 'particle_dot',
  particleFeather: 'particle_feather',
  particleStar: 'particle_star',
  muzzleFlash: 'muzzle_flash',
  cloud: 'cloud',
  hillLayer: 'hill_layer',
  reeds: 'reeds',
  fogPatch: 'fog_patch',
  hudBullet: 'hud_bullet',
  scorePopupBg: 'score_popup_bg',
} as const;
export type TextureKey = (typeof TEXTURE_KEYS)[keyof typeof TEXTURE_KEYS];

export interface TextureSpec {
  key: TextureKey;
  frameWidth: number;
  frameHeight: number;
  /** Number of horizontal frames in the sheet (1 = single image). */
  frames: number;
  draw: (g: G) => void;
}

export const TEXTURE_SPECS: readonly TextureSpec[] = [
  {
    key: TEXTURE_KEYS.birdMoorflatterer,
    frameWidth: 32,
    frameHeight: 24,
    frames: BIRD_FRAMES,
    draw: drawBirdMoorflatterer,
  },
  {
    key: TEXTURE_KEYS.birdSchnellfeder,
    frameWidth: 20,
    frameHeight: 16,
    frames: BIRD_FRAMES,
    draw: drawBirdSchnellfeder,
  },
  { key: TEXTURE_KEYS.crosshair, frameWidth: 48, frameHeight: 48, frames: 1, draw: drawCrosshair },
  {
    key: TEXTURE_KEYS.particleDot,
    frameWidth: 8,
    frameHeight: 8,
    frames: 1,
    draw: drawParticleDot,
  },
  {
    key: TEXTURE_KEYS.particleFeather,
    frameWidth: 12,
    frameHeight: 8,
    frames: 1,
    draw: drawParticleFeather,
  },
  {
    key: TEXTURE_KEYS.particleStar,
    frameWidth: 10,
    frameHeight: 10,
    frames: 1,
    draw: drawParticleStar,
  },
  {
    key: TEXTURE_KEYS.muzzleFlash,
    frameWidth: 32,
    frameHeight: 32,
    frames: 1,
    draw: drawMuzzleFlash,
  },
  { key: TEXTURE_KEYS.cloud, frameWidth: 160, frameHeight: 60, frames: 1, draw: drawCloud },
  {
    key: TEXTURE_KEYS.hillLayer,
    frameWidth: 512,
    frameHeight: 160,
    frames: 1,
    draw: drawHillLayer,
  },
  { key: TEXTURE_KEYS.reeds, frameWidth: 128, frameHeight: 96, frames: 1, draw: drawReeds },
  { key: TEXTURE_KEYS.fogPatch, frameWidth: 128, frameHeight: 48, frames: 1, draw: drawFogPatch },
  { key: TEXTURE_KEYS.hudBullet, frameWidth: 12, frameHeight: 20, frames: 1, draw: drawHudBullet },
  {
    key: TEXTURE_KEYS.scorePopupBg,
    frameWidth: 64,
    frameHeight: 20,
    frames: 1,
    draw: drawScorePopupBg,
  },
];

function addFrames(scene: Phaser.Scene, key: string, spec: TextureSpec): void {
  if (spec.frames <= 1) return;
  const texture = scene.textures.get(key);
  for (let i = 0; i < spec.frames; i++) {
    texture.add(i, 0, i * spec.frameWidth, 0, spec.frameWidth, spec.frameHeight);
  }
}

export const TextureFactory = {
  /** Generate all textures. Returns the number of newly created textures. */
  createAll(scene: Phaser.Scene): number {
    let created = 0;
    for (const spec of TEXTURE_SPECS) if (this.create(scene, spec)) created++;
    return created;
  },

  /** Generate one texture (skipped if the key already exists). */
  create(scene: Phaser.Scene, spec: TextureSpec): boolean {
    if (scene.textures.exists(spec.key)) return false;
    const g: G = scene.make.graphics({ x: 0, y: 0 }, false);
    spec.draw(g);
    g.generateTexture(spec.key, spec.frameWidth * spec.frames, spec.frameHeight);
    g.destroy();
    addFrames(scene, spec.key, spec);
    return true;
  },
};
