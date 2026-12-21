import { ROUND } from '../config/balancing';
import { appEvents } from '../core/events';
import { t } from '../core/i18n';
import { loadSave, writeSave } from '../core/save';
import { TEXTURE_KEYS } from '../render/textures';
import { type ComboState } from './logic/combo';
import { applyRoundToSave, buildRoundResults } from './logic/roundResult';

import type { GameScene } from './GameScene';

const COLORS = {
  skyTop: 0x9fc7d8,
  skyBottom: 0xe8e0c0,
  hillFar: 0x8aa88a,
  hillNear: 0x5f8a62,
  ground: 0x2f5d3a,
};

export function finish(scene: GameScene): void {
  if (scene.phase === 'ended') return;
  scene.phase = 'ended';
  scene.crosshair?.setVisible(false);
  scene.effects?.bannerText(t('game.time.up'));
  scene.effects?.flash();
  appEvents.emit('game:state', { state: 'ended' });
  const save = loadSave();
  const previousBest = save.highscores[scene.mode]?.[scene.map] ?? null;
  const results = buildRoundResults(
    { ...scene.stats, durationMs: ROUND.durationMs - scene.timeLeftMs },
    { mode: scene.mode, map: scene.map, previousBest, completed: true },
  );
  writeSave(applyRoundToSave(save, results));
  scene.time.delayedCall(900, () => appEvents.emit('game:roundEnd', { results }));
}
export function pause(scene: GameScene): void {
  if (scene.phase !== 'running') return;
  scene.phase = 'paused';
  scene.crosshair?.setVisible(false);
  appEvents.emit('game:state', { state: 'paused' });
}
export function resume(scene: GameScene): void {
  if (scene.phase !== 'paused') return;
  scene.phase = 'running';
  scene.crosshair?.setVisible(true);
  appEvents.emit('game:state', { state: 'running' });
}
export function emitTime(scene: GameScene): void {
  appEvents.emit('game:time', {
    remainingMs: Math.max(0, scene.timeLeftMs),
    totalMs: ROUND.durationMs,
  });
}
export function emitCombo(_scene: GameScene, state: ComboState): void {
  appEvents.emit('game:combo', {
    count: state.count,
    multiplier: state.multiplier,
    fraction: state.fraction,
    phase: state.phase,
    perfectStreak: state.perfectStreak,
  });
}
export function emitAmmo(scene: GameScene, force: boolean): void {
  const ammo = scene.weapon.ammoLeft;
  const reloading = scene.weapon.isReloading;
  if (!force && ammo === scene.lastAmmo && reloading === scene.lastReloading) return;
  scene.lastAmmo = ammo;
  appEvents.emit('game:ammo', {
    ammo,
    magazineSize: scene.weapon.magazineSize,
    reloading,
    reloadProgress: scene.weapon.reloadProgress,
  });
}
export function debugInfo(scene: GameScene): string {
  const progress = 1 - scene.timeLeftMs / ROUND.durationMs;
  return [
    `FPS ${scene.game.loop.actualFps.toFixed(0)}`,
    `Targets ${scene.pool?.activeCount ?? 0}/${scene.pool?.capacity ?? 0}`,
    `Particles ${scene.effects?.aliveParticles ?? 0}`,
    `Seed ${scene.seed}`,
    `Phase ${progress.toFixed(2)}`,
    `Score ${scene.stats.score}`,
    `Combo ${scene.combo.currentCount} x${scene.combo.multiplier}`,
  ].join(' | ');
}
export function updateBounds(scene: GameScene, width: number, height: number): void {
  scene.bounds = { width, height, margin: 70 };
}
export function buildBackground(scene: GameScene, width: number, height: number): void {
  const g = scene.add.graphics().setDepth(-100);
  g.fillGradientStyle(COLORS.skyTop, COLORS.skyTop, COLORS.skyBottom, COLORS.skyBottom, 1);
  g.fillRect(0, 0, width, height);
  g.fillStyle(COLORS.ground, 1);
  g.fillRect(0, height - 14, width, 14);

  for (let i = 0; i < 4; i += 1) {
    const cloud = scene.add
      .image(scene.rng.range(0, width), scene.rng.range(30, height * 0.3), TEXTURE_KEYS.cloud)
      .setDepth(-95)
      .setAlpha(0.75)
      .setScale(scene.rng.range(0.7, 1.3));
    const duration = scene.rng.range(50_000, 90_000);
    scene.tweens.add({
      targets: cloud,
      x: width + 200,
      duration,
      repeat: -1,
      onRepeat: () => cloud.setX(-200),
    });
  }

  scene.add
    .tileSprite(width / 2, height - 170, width, 320, TEXTURE_KEYS.hillLayer)
    .setDepth(-90)
    .setAlpha(0.85)
    .setTint(COLORS.hillFar);
  scene.add
    .tileSprite(width / 2, height - 100, width, 300, TEXTURE_KEYS.hillLayer)
    .setDepth(-80)
    .setTint(COLORS.hillNear)
    .setScale(1.25, 1.1);
  scene.fog = scene.add
    .tileSprite(width / 2, height - 70, width, 150, TEXTURE_KEYS.fogPatch)
    .setDepth(500)
    .setAlpha(0.32);
  scene.add.tileSprite(width / 2, height - 26, width, 110, TEXTURE_KEYS.reeds).setDepth(600);
}
