import { finish, emitTime, emitCombo, emitAmmo } from './roundFlow';
import { audio } from '../audio/audio';
import { HIT_FACTORS } from '../config/balancing';
import { TARGET_TYPES } from '../config/targets';
import { t } from '../core/i18n';
import { computeMusicIntensity } from './logic/intensity';
import { NEUTRAL_ACCURACY, intervalScale } from './logic/difficulty';
import { spawnIntervalMs } from './logic/spawnRules';
import type { GameScene } from './GameScene';

export function updateScene(scene: GameScene, _time: number, delta: number): void {
  if (
    !scene.started ||
    scene.phase !== 'running' ||
    !scene.effects ||
    !scene.pool ||
    !scene.crosshair ||
    !scene.weaponView
  )
    return;
  const dtMs = Math.min(Math.max(0, delta), 50);
  const modifiers = scene.eventDirector?.modifiers() ?? null;
  scene.syncRift(modifiers?.slowmo ?? 1);
  const worldDt = scene.effects.beginFrame(dtMs) * scene.timeScale(modifiers);
  scene.runEvents(worldDt);

  scene.crosshair.update(dtMs);

  scene.elapsedMs += worldDt;
  if (scene.modeCfg.endless) {
    scene.runEndless();
  } else {
    scene.timeLeftMs -= worldDt;
    if (scene.timeLeftMs <= 0 || scene.weapon.exhausted) {
      scene.timeLeftMs = Math.max(0, scene.timeLeftMs);
      emitTime(scene);
      finish(scene);
      return;
    }
  }
  const progress = scene.progress();
  if (!scene.finalAnnounced && progress >= HIT_FACTORS.finalPhaseStart) {
    scene.finalAnnounced = true;
    scene.effects.bannerText(t(scene.modeCfg.endless ? 'game.endless.final' : 'game.final'));
    scene.effects.flash();
  }

  scene.weapon.update(worldDt);
  if (scene.weapon.isReloading !== scene.lastReloading) {
    if (scene.weapon.isReloading) audio.reloadStart();
    else audio.reloadEnd();
  }
  scene.lastReloading = scene.weapon.isReloading;
  emitAmmo(scene, false);
  scene.crosshair.setReload(scene.weapon.reloadProgress, scene.weapon.isReloading);
  scene.weaponView.update(worldDt, scene.weapon.reloadProgress, scene.weapon.isReloading);

  scene.combo.update(worldDt / Math.max(0.5, modifiers?.comboWindowScale ?? 1));
  scene.pool.update(worldDt, (target) => {
    if (target.escaped) scene.stats.escaped += 1;
  });

  scene.spawnAccMs += worldDt;
  const spawnMult = Math.max(
    0.25,
    (modifiers?.spawnMult ?? 1) * scene.modeCfg.spawnMult * scene.endlessSpawnMult,
  );
  const interval = (spawnIntervalMs(progress) * intervalScale(scene.difficulty.value)) / spawnMult;
  let guard = 0;
  while (scene.spawnAccMs >= interval && guard < 4) {
    scene.spawnAccMs -= interval;
    scene.trySpawn(progress);
    guard += 1;
  }

  scene.hudAccMs += dtMs;
  if (scene.roundTotalMs === 0) scene.roundTotalMs = Math.max(1, scene.timeLeftMs);
  const shots = scene.stats.hits + scene.missCount;
  scene.difficulty.update(
    dtMs,
    {
      accuracy: shots > 0 ? scene.stats.hits / shots : NEUTRAL_ACCURACY,
      combo: scene.combo.state.count,
      avgReactionMs: scene.reactionCount > 0 ? scene.reactionSumMs / scene.reactionCount : 0,
      remainingMs: scene.timeLeftMs,
      misses: scene.missCount,
      score: scene.stats.score,
    },
    scene.roundTotalMs,
  );
  scene.applyEventModifiers(modifiers);
  scene.spawner?.updateWind(dtMs);
  scene.windActive = scene.spawner?.windActive ?? false;
  // Wind on targets: map weather + active event (+ prop gusts); the spawner's own
  // wind window only counts while no event forces the wind.
  const weatherWind = scene.weather?.windX(scene.time.now, modifiers) ?? 0;
  const timerWind = modifiers?.windActive
    ? 0
    : scene.windActive
      ? (scene.spawner?.windVector.x ?? 0)
      : 0;
  const wind = weatherWind + timerWind;
  for (const tg of scene.pool?.live ?? [])
    tg.windDrift = wind * (tg.typeId && TARGET_TYPES[tg.typeId].flags.needsWind ? 1 : 0.3);
  scene.weather?.update(dtMs, scene.time.now, modifiers);
  scene.mapRenderer?.update(dtMs, scene.time.now, wind);
  scene.props?.update(dtMs, scene.time.now, wind);
  if (scene.hudAccMs >= 100) {
    scene.hudAccMs = 0;
    emitTime(scene);
    emitCombo(scene, scene.combo.state);
  }
  scene.boss?.update(worldDt);
  if (scene.boss?.isGone) {
    scene.boss.destroy();
    scene.boss = null;
  }
  scene.chains?.update(scene.time.now);
  scene.musicAccMs += dtMs;
  if (scene.musicAccMs >= 500) {
    scene.musicAccMs = 0;
    const intensity = computeMusicIntensity({
      progress,
      comboCount: scene.combo.state.count,
      eventIntensity: modifiers?.musicIntensity ?? null,
      bossActive: scene.boss !== null && scene.boss.state === 'active',
    });
    audio.setIntensity(scene.modeCfg.calmMusic ? Math.min(0.25, intensity) : intensity);
  }
  scene.debug?.update(dtMs);
}
