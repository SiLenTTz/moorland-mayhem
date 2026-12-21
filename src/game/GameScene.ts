import { SpawnDirector } from './SpawnDirector';
import { DifficultyDirector } from './DifficultyDirector';
import { ensureBirdFrameTextures } from '../render/shapes/birds';
import { NEUTRAL_ACCURACY, intervalScale } from './logic/difficulty';
import { SwarmTracker } from './logic/scoring';
import { shoot, reload as reloadWeapon, spawnTarget } from './shooting';
import {
  resume as resumeRound,
  finish,
  pause,
  emitTime,
  emitCombo,
  emitAmmo,
  debugInfo,
  updateBounds,
  buildBackground,
} from './roundFlow';
import * as Phaser from 'phaser';
import { audio } from '../audio/audio';
import { HIT_FACTORS, ROUND } from '../config/balancing';
import { DEFAULT_MAP_ID, type MapId } from '../config/maps';
import type { ModeId } from '../config/modes';
import { TARGET_TYPES } from '../config/targets';
import { appEvents, type Unsubscribe } from '../core/events';
import { t } from '../core/i18n';
import { Rng } from '../core/rng';
import { onSettingsChanged } from '../core/settings';
import { Crosshair } from './Crosshair';
import { DebugOverlay, IS_DEV } from './DebugOverlay';
import { Effects } from './Effects';
import { TargetPool } from './TargetPool';
import { WeaponView } from './WeaponView';
import { Combo } from './logic/combo';
import { createRoundStats, type GamePhase, type RoundStats } from './logic/roundResult';
import { spawnIntervalMs, type Bounds } from './logic/spawnRules';
import { Weapon } from './logic/weapon';

export const GAME_SCENE_KEY = 'Game';

export interface GameSceneData {
  mode?: ModeId;
  map?: MapId;
  seed?: number;
}

/**
 * The playable round: 120 s timer, spawn loop with phases, two target types,
 * left click shoots, R / right click reloads, Esc pauses, blur pauses.
 * All HUD communication goes through the EventBus; round end is persisted as highscore.
 */
export class GameScene extends Phaser.Scene {
  mode: ModeId = 'classic';
  map: MapId = DEFAULT_MAP_ID;
  seed = 1;
  rng = new Rng(1);
  spawnRng = new Rng(1);
  fxRng = new Rng(1);
  readonly weapon = new Weapon();
  readonly combo = new Combo();
  stats: RoundStats = createRoundStats();
  pool: TargetPool | null = null;
  effects: Effects | null = null;
  crosshair: Crosshair | null = null;
  weaponView: WeaponView | null = null;
  debug: DebugOverlay | null = null;
  fog: Phaser.GameObjects.TileSprite | null = null;
  bounds: Bounds = { width: 1280, height: 720, margin: 70 };
  timeLeftMs: number = ROUND.durationMs;
  spawnAccMs = 0;
  windActive = false;
  spawner: SpawnDirector | null = null;
  readonly difficulty = new DifficultyDirector();
  readonly swarm = new SwarmTracker();
  swarmArmed = false;
  slowmoUntil = 0;
  lastHitAt = 0;
  reactionSumMs = 0;
  reactionCount = 0;
  roundTotalMs = 0;
  hudAccMs = 0;
  hitTimes: number[] = [];
  phase: GamePhase = 'running';
  started = false;
  finalAnnounced = false;
  lastAmmo = -1;
  lastReloading = false;
  lastMultiplier = 1;
  missCount = 0;
  unsubscribers: Unsubscribe[] = [];
  readonly keys: Phaser.Input.Keyboard.Key[] = [];
  readonly onBlur = (): void => pause(this);

  constructor() {
    super(GAME_SCENE_KEY);
  }

  init(data: GameSceneData): void {
    this.mode = data.mode ?? 'classic';
    this.map = data.map ?? DEFAULT_MAP_ID;
    this.seed = data.seed ?? Date.now() % 2_147_483_647;
    this.rng = new Rng(this.seed);
    this.spawnRng = this.rng.fork('spawn');
    this.fxRng = this.rng.fork('fx');
    this.weapon.reset();
    this.combo.reset();
    this.stats = createRoundStats();
    this.timeLeftMs = ROUND.durationMs;
    this.spawnAccMs = 400;
    this.hudAccMs = 0;
    this.hitTimes = [];
    this.phase = 'running';
    this.started = false;
    this.finalAnnounced = false;
    this.lastAmmo = -1;
    this.lastReloading = false;
    this.lastMultiplier = 1;
    this.missCount = 0;
    this.unsubscribers = [];
    this.keys.length = 0;
    this.pool = null;
    this.effects = null;
    this.crosshair = null;
    this.weaponView = null;
    this.debug = null;
    this.fog = null;
  }

  create(): void {
    ensureBirdFrameTextures(this);
    this.spawner = new SpawnDirector(this.spawnRng, {
      spawn: (plan) => spawnTarget(this, plan),
      counts: () => this.pool?.countsByType() ?? {},
      bounds: () => this.bounds,
    });
    const width = this.scale.width;
    const height = this.scale.height;
    updateBounds(this, width, height);
    buildBackground(this, width, height);
    this.effects = new Effects(this);
    this.pool = new TargetPool(this);
    this.weaponView = new WeaponView(this);
    this.crosshair = new Crosshair(this);

    this.input.mouse?.disableContextMenu();
    this.input.on(Phaser.Input.Events.POINTER_MOVE, (pointer: Phaser.Input.Pointer) =>
      this.crosshair?.moveTo(pointer.x, pointer.y),
    );
    this.input.on(Phaser.Input.Events.POINTER_DOWN, (pointer: Phaser.Input.Pointer) => {
      if (pointer.button === 2) reloadWeapon(this);
      else if (pointer.button === 0) shoot(this, pointer.x, pointer.y);
    });

    const keyboard = this.input.keyboard;
    if (keyboard) {
      const reload = keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.R);
      const pause = keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.ESC);
      const pauseAlt = keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.P);
      reload.on(Phaser.Input.Keyboard.Events.DOWN, () => reloadWeapon(this));
      pause.on(Phaser.Input.Keyboard.Events.DOWN, () => this.togglePause());
      pauseAlt.on(Phaser.Input.Keyboard.Events.DOWN, () => this.togglePause());
      this.keys.push(reload, pause, pauseAlt);
    }

    this.game.events.on(Phaser.Core.Events.BLUR, this.onBlur);
    window.addEventListener('blur', this.onBlur);
    this.scale.on(Phaser.Scale.Events.RESIZE, this.onResize, this);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, this.shutdown, this);
    this.unsubscribers.push(onSettingsChanged(() => this.crosshair?.applySettings()));

    if (IS_DEV) {
      this.debug = new DebugOverlay(this, () => debugInfo(this));
    }

    this.started = true;
    appEvents.emit('game:state', { state: 'running' });
    emitTime(this);
    emitAmmo(this, true);
    emitCombo(this, this.combo.state);
    appEvents.emit('game:score', { score: 0, gained: 0 });
  }

  override update(_time: number, delta: number): void {
    if (
      !this.started ||
      this.phase !== 'running' ||
      !this.effects ||
      !this.pool ||
      !this.crosshair ||
      !this.weaponView
    )
      return;
    const dtMs = Math.min(Math.max(0, delta), 50);
    const worldDt = this.effects.beginFrame(dtMs);

    this.crosshair.update(dtMs);
    if (this.fog) this.fog.tilePositionX += dtMs * 0.012;

    this.timeLeftMs -= worldDt;
    if (this.timeLeftMs <= 0) {
      this.timeLeftMs = 0;
      emitTime(this);
      finish(this);
      return;
    }
    const progress = 1 - this.timeLeftMs / ROUND.durationMs;
    if (!this.finalAnnounced && progress >= HIT_FACTORS.finalPhaseStart) {
      this.finalAnnounced = true;
      this.effects.bannerText(t('game.final'));
      this.effects.flash();
    }

    this.weapon.update(worldDt);
    if (this.weapon.isReloading !== this.lastReloading) {
      if (this.weapon.isReloading) audio.reloadStart();
      else audio.reloadEnd();
    }
    this.lastReloading = this.weapon.isReloading;
    emitAmmo(this, false);
    this.crosshair.setReload(this.weapon.reloadProgress, this.weapon.isReloading);
    this.weaponView.update(worldDt, this.weapon.reloadProgress, this.weapon.isReloading);

    this.combo.update(worldDt);
    this.pool.update(worldDt, (target) => {
      if (target.escaped) this.stats.escaped += 1;
    });

    this.spawnAccMs += worldDt;
    const interval = spawnIntervalMs(progress) * intervalScale(this.difficulty.value);
    let guard = 0;
    while (this.spawnAccMs >= interval && guard < 4) {
      this.spawnAccMs -= interval;
      this.trySpawn(progress);
      guard += 1;
    }

    this.hudAccMs += dtMs;
    if (this.roundTotalMs === 0) this.roundTotalMs = Math.max(1, this.timeLeftMs);
    const shots = this.stats.hits + this.missCount;
    this.difficulty.update(
      dtMs,
      {
        accuracy: shots > 0 ? this.stats.hits / shots : NEUTRAL_ACCURACY,
        combo: this.combo.state.count,
        avgReactionMs: this.reactionCount > 0 ? this.reactionSumMs / this.reactionCount : 0,
        remainingMs: this.timeLeftMs,
        misses: this.missCount,
        score: this.stats.score,
      },
      this.roundTotalMs,
    );
    this.spawner?.updateWind(dtMs);
    this.windActive = this.spawner?.windActive ?? false;
    const drift = this.windActive ? (this.spawner?.windVector.x ?? 0) : 0;
    for (const tg of this.pool?.live ?? [])
      if (tg.typeId && TARGET_TYPES[tg.typeId].flags.needsWind) tg.windDrift = drift;
    if (this.hudAccMs >= 100) {
      this.hudAccMs = 0;
      emitTime(this);
      emitCombo(this, this.combo.state);
    }
    this.debug?.update(dtMs);
  }
  resume(): void {
    resumeRound(this);
  }

  eventMultiplier(): number {
    const progress = 1 - this.timeLeftMs / ROUND.durationMs;
    return progress >= HIT_FACTORS.finalPhaseStart ? HIT_FACTORS.finalPhaseMult : 1;
  }

  trySpawn(progress: number): void {
    if (!this.pool || !this.spawner) return;
    this.windActive = this.spawner.windActive;
    this.spawner.trySpawn(progress, this.difficulty.value, this.pool.live.length);
  }

  // ---------------------------------------------------------------- control

  togglePause(): void {
    if (this.phase === 'running') pause(this);
    else if (this.phase === 'paused') resumeRound(this);
  }

  get currentPhase(): GamePhase {
    return this.phase;
  }

  get currentSeed(): number {
    return this.seed;
  }

  // ---------------------------------------------------------------- events to HUD

  // ---------------------------------------------------------------- scenery & lifecycle

  readonly onResize = (gameSize: Phaser.Structs.Size): void => {
    updateBounds(this, gameSize.width, gameSize.height);
    this.weaponView?.resize(gameSize.width, gameSize.height);
    this.effects?.resize(gameSize.width, gameSize.height);
  };

  shutdown(): void {
    this.started = false;
    this.game.events.off(Phaser.Core.Events.BLUR, this.onBlur);
    window.removeEventListener('blur', this.onBlur);
    this.scale.off(Phaser.Scale.Events.RESIZE, this.onResize, this);
    for (const unsubscribe of this.unsubscribers) unsubscribe();
    this.unsubscribers = [];
    this.pool?.destroy();
    this.effects?.destroy();
    this.crosshair?.destroy();
    this.weaponView?.destroy();
    this.debug?.destroy();
    this.input.keyboard?.removeAllKeys(true);
    this.keys.length = 0;
    this.pool = null;
    this.effects = null;
    this.crosshair = null;
    this.weaponView = null;
    this.debug = null;
    this.fog = null;
    this.input.setDefaultCursor('default');
  }
}
