import { appEvents } from '../core/events';
import { t } from '../core/i18n';
import { loadSave, writeSave } from '../core/save';
import { type ComboState } from './logic/combo';
import { bestEntry } from './logic/highscores';
import { applyRoundToSave, buildRoundResults } from './logic/roundResult';
import { announceProgress } from './progressToast';

import type { GameScene } from './GameScene';

export function finish(scene: GameScene): void {
  if (scene.phase === 'ended') return;
  scene.phase = 'ended';
  scene.crosshair?.setVisible(false);
  scene.effects?.bannerText(t('game.time.up'));
  scene.effects?.flash();
  appEvents.emit('game:state', { state: 'ended' });
  const save = loadSave();
  const dailyKey = scene.dailyKey;
  const dailyBest = dailyKey ? (save.dailyBest[dailyKey] ?? null) : null;
  const previousBest = dailyKey
    ? dailyBest
      ? { ...dailyBest, date: dailyKey }
      : null
    : bestEntry(save.highscores[scene.mode]?.[scene.map]);
  const results = buildRoundResults(
    { ...scene.stats, durationMs: Math.max(0, scene.elapsedMs) },
    {
      mode: scene.mode,
      map: scene.map,
      previousBest,
      previousEntries: dailyKey ? null : (save.highscores[scene.mode]?.[scene.map] ?? null),
      completed: true,
    },
  );
  let next = applyRoundToSave(save, results);
  // Daily mode: keep the calendar day record.
  if (dailyKey) {
    const current = next.dailyBest[dailyKey];
    next = {
      ...next,
      dailyBest: {
        ...next.dailyBest,
        [dailyKey]:
          current !== null && current !== undefined && current.score >= results.score
            ? current
            : { score: results.score, rank: results.rank },
      },
    };
  }
  writeSave(next);
  announceProgress(save, next);
  scene.time.delayedCall(900, () =>
    appEvents.emit('game:roundEnd', { results, before: save, after: next }),
  );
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
    // Endless has no countdown – the HUD shows the time played.
    remainingMs: scene.modeCfg.endless ? scene.elapsedMs : Math.max(0, scene.timeLeftMs),
    totalMs: scene.roundDurationMs,
    endless: scene.modeCfg.endless,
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
  const progress = scene.progress();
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
