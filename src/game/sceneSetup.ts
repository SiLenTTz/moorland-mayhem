import { shoot, reload as reloadWeapon, spawnTarget } from './shooting';
import { emitTime, emitCombo, emitAmmo, debugInfo, updateBounds } from './roundFlow';
import * as Phaser from 'phaser';
import { DEFAULT_MAP_ID, mapConfig } from '../config/maps';
import { comboConfigFor, modeConfig, roundSeed, weaponConfigFor } from '../config/modes';
import { appEvents } from '../core/events';
import { Rng } from '../core/rng';
import { getSettings, onSettingsChanged } from '../core/settings';
import { ChainDirector } from './ChainDirector';
import { ensureBossTextures } from '../render/shapes/bosses';
import { ensureBirdFrameTextures } from '../render/shapes/birds';
import { SpawnDirector } from './SpawnDirector';
import { EventDirector } from './EventDirector';
import { MapRenderer } from '../render/MapRenderer';
import { QUALITY_DENSITY, Weather } from './Weather';
import { Props } from './Props';
import { todayDailySeed } from './logic/dailySeed';
import { Crosshair } from './Crosshair';
import { DebugOverlay, IS_DEV } from './DebugOverlay';
import { Effects } from './Effects';
import { TargetPool } from './TargetPool';
import { WeaponView } from './WeaponView';
import { Combo } from './logic/combo';
import { createRoundStats } from './logic/roundResult';
import { Weapon } from './logic/weapon';
import { bindRoundKeys } from './settingsApply';
import type { GameScene, GameSceneData } from './GameScene';

export function initScene(scene: GameScene, data: GameSceneData): void {
  scene.mode = data.mode ?? 'classic';
  scene.map = data.map ?? DEFAULT_MAP_ID;
  scene.modeCfg = modeConfig(scene.mode);
  scene.mapCfg = mapConfig(scene.map);
  const now = new Date();
  const randomSeed = data.seed ?? Date.now() % 2_147_483_647;
  scene.seed = Math.abs(Math.round(roundSeed(scene.mode, now, randomSeed))) % 2_147_483_647;
  scene.dailyKey = scene.modeCfg.dailySeed ? todayDailySeed(now) : null;
  scene.rng = new Rng(scene.seed);
  scene.spawnRng = scene.rng.fork('spawn');
  scene.fxRng = scene.rng.fork('fx');
  scene.weapon = new Weapon(weaponConfigFor(scene.mode));
  scene.combo = new Combo(comboConfigFor(scene.mode));
  scene.stats = createRoundStats();
  scene.timeLeftMs = scene.roundDurationMs;
  scene.elapsedMs = 0;
  scene.goldenSwarmUntilMs = 0;
  scene.endlessProgress = 0;
  scene.endlessSpawnMult = 1;
  scene.endlessSpeedMult = 1;
  scene.endlessPhaseIndex = -1;
  scene.lastEndlessEventEndMs = 0;
  scene.spawnAccMs = 400;
  scene.hudAccMs = 0;
  scene.hitTimes = [];
  scene.phase = 'running';
  scene.started = false;
  scene.finalAnnounced = false;
  scene.lastAmmo = -1;
  scene.lastReloading = false;
  scene.lastMultiplier = 1;
  scene.missCount = 0;
  scene.unsubscribers = [];
  scene.keys.length = 0;
  scene.pool = null;
  scene.effects = null;
  scene.crosshair = null;
  scene.weaponView = null;
  scene.debug = null;
  scene.fog = null;
  scene.mapRenderer = null;
  scene.weather = null;
  scene.props = null;
  scene.eventDirector = null;
  scene.boss = null;
  scene.chains = null;
  scene.riftActive = false;
  scene.fogBaseAlpha = -1;
  scene.musicAccMs = 0;
}

export function setupScene(scene: GameScene): void {
  ensureBirdFrameTextures(scene);
  ensureBossTextures(scene);
  scene.spawner = new SpawnDirector(scene.spawnRng, {
    spawn: (plan) => spawnTarget(scene, plan),
    counts: () => scene.pool?.countsByType() ?? {},
    bounds: () => scene.bounds,
  });
  scene.eventDirector = new EventDirector(
    scene.rng.fork('events'),
    scene.map,
    scene.roundDurationMs,
  );
  scene.eventDirector.planRound();
  scene.chains = new ChainDirector(scene, scene.map);
  scene.spawner.weightOverrides = scene.mapCfg.weightOverrides;
  appEvents.emit('map:changed', { mapId: scene.map });
  const width = scene.scale.width;
  const height = scene.scale.height;
  updateBounds(scene, width, height);
  const settings = getSettings();
  scene.mapRenderer = new MapRenderer(scene, scene.mapCfg, scene.rng.fork('scenery'));
  scene.mapRenderer.build(width, height, QUALITY_DENSITY[settings.quality]);
  scene.weather = new Weather(scene, scene.map, scene.mapCfg.weather, width, height);
  scene.weather.applySettings(settings);
  scene.fog = scene.weather.mainFog;
  scene.props = new Props(scene, scene.rng.fork('props'));
  scene.props.build(scene.map, width, height);
  scene.effects = new Effects(scene);
  scene.pool = new TargetPool(scene);
  scene.weaponView = new WeaponView(scene);
  scene.crosshair = new Crosshair(scene);

  scene.input.mouse?.disableContextMenu();
  scene.input.on(Phaser.Input.Events.POINTER_MOVE, (pointer: Phaser.Input.Pointer) =>
    scene.crosshair?.moveTo(pointer.x, pointer.y),
  );
  scene.input.on(Phaser.Input.Events.POINTER_DOWN, (pointer: Phaser.Input.Pointer) => {
    if (pointer.button === 2) reloadWeapon(scene);
    else if (pointer.button === 0) shoot(scene, pointer.x, pointer.y);
  });

  const keyboard = scene.input.keyboard;
  if (keyboard) {
    const bound = bindRoundKeys(keyboard, getSettings(), {
      reload: () => reloadWeapon(scene),
      pause: () => scene.togglePause(),
    });
    const pauseAlt = keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.P);
    pauseAlt.on(Phaser.Input.Keyboard.Events.DOWN, () => scene.togglePause());
    scene.keys.push(...bound, pauseAlt);
  }

  scene.game.events.on(Phaser.Core.Events.BLUR, scene.onBlur);
  window.addEventListener('blur', scene.onBlur);
  scene.scale.on(Phaser.Scale.Events.RESIZE, scene.onResize, scene);
  scene.events.once(Phaser.Scenes.Events.SHUTDOWN, scene.shutdown, scene);
  scene.unsubscribers.push(onSettingsChanged(() => scene.crosshair?.applySettings()));
  scene.unsubscribers.push(
    onSettingsChanged((next) => scene.weather?.applySettings(next.settings)),
  );

  if (IS_DEV) {
    scene.debug = new DebugOverlay(scene, () => debugInfo(scene));
  }

  scene.started = true;
  appEvents.emit('game:state', { state: 'running' });
  emitTime(scene);
  emitAmmo(scene, true);
  emitCombo(scene, scene.combo.state);
  appEvents.emit('game:score', { score: 0, gained: 0 });
}
