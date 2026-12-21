/**
 * Boot: generates all procedural textures. Title/menu scenes follow in phase 1b.
 */
import * as Phaser from 'phaser';
import { TextureFactory } from '../../render/textures';
import { appEvents } from '../../core/events';

export const BOOT_SCENE_KEY = 'Boot';

export class BootScene extends Phaser.Scene {
  constructor() {
    super(BOOT_SCENE_KEY);
  }

  create(): void {
    TextureFactory.createAll(this);
    appEvents.emit('game:booted', {});
  }
}
