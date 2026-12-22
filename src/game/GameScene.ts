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
} from './roundFlow';
import * as Phaser from 'phaser';
import { audio } from '../audio/audio';
import { HIT_FACTORS, ROUND } from '../config/balancing';
import { DEFAULT_MAP_ID, mapConfig, type MapConfig, type MapId } from '../config/maps';
import {
  comboConfigFor,
  modeConfig,
  roundSeed,
  weaponConfigFor,
  type ModeConfig,
  type ModeId,
} from '../config/modes';
import { TARGET_TYPES, type TargetTypeId } from '../config/targets';
import { appEvents, type Unsubscribe } from '../core/events';
import { t } from '../core/i18n';
import { Rng } from '../core/rng';
import { getSettings, onSettingsChanged } from '../core/settings';
import { ChainDirector } from './ChainDirector';
import { Boss } from './Boss';
import { ensureBossTextures } from '../render/shapes/bosses';
import { BOSS_BY_ID, type BossId } from '../config/bosses';
import { computeMusicIntensity } from './logic/intensity';
import { DifficultyDirector } from './DifficultyDirector';
import { ensureBirdFrameTextures } from '../render/shapes/birds';
import { NEUTRAL_ACCURACY, intervalScale } from './logic/difficulty';
import { SLOWMO_SCALE, SwarmTracker } from './logic/scoring';
import { SpawnDirector } from './SpawnDirector';
import { EventDirector, type EventModifiers, type PlannedEvent } from './EventDirector';
import { MapRenderer } from '../render/MapRenderer';
import { QUALITY_DENSITY, Weather } from './Weather';
import { Props } from './Props';
import { endlessEventDue, endlessPhase } from './logic/endless';
import { todayDailySeed } from './logic/dailySeed';
import { Crosshair } from './Crosshair';
import { DebugOverlay, IS_DEV } from './DebugOverlay';
import { Effects } from './Effects';
import { TargetPool } from './TargetPool';
import { WeaponView } from './WeaponView';
import { Combo } from './logic/combo';
import { createRoundStats, type GamePhase, type RoundStats } from './logic/roundResult';
import { spawnIntervalMs, type Bounds } from './logic/spawnRules';
import { Weapon } from './logic/weapon';
import { noteBossDefeated, noteEventEnd, noteEventStart } from './logic/roundTrackers';
import { bindRoundKeys, slowmoAllowed } from './settingsApply';

export const GAME_SCENE_KEY = 'Game';

export interface GameSceneData {
  mode?: ModeId;
  map?: MapId;
  seed?: number;
}

export const GOLDEN_SWARM_TYPES: readonly TargetTypeId[] = ['goldschnabel', 'schwarmvogel'];

/**
 * The playable round: mode-dependent timer (classic 120 s … endless), spawn loop with
 * phases, interactive props + chain reactions, map scenery + weather; left click shoots,
 * R / right click reloads, Esc pauses, blur pauses. All HUD communication goes through
 * the EventBus; round end is persisted as highscore (daily: day record).
 */
export class GameScene extends Phaser.Scene {
  mode: ModeId = 'classic';
  map: MapId = DEFAULT_MAP_ID;
  modeCfg: ModeConfig = modeConfig('classic');
  mapCfg: MapConfig = mapConfig(DEFAULT_MAP_ID);
  seed = 1;
  rng = new Rng(1);
  spawnRng = new Rng(1);
  fxRng = new Rng(1);
  weapon: Weapon = new Weapon();
  combo: Combo = new Combo();
  stats: RoundStats = createRoundStats();
  pool: TargetPool | null = null;
  effects: Effects | null = null;
  crosshair: Crosshair | null = null;
  weaponView: WeaponView | null = null;
  debug: DebugOverlay | null = null;
  fog: Phaser.GameObjects.TileSprite | null = null;
  mapRenderer: MapRenderer | null = null;
  weather: Weather | null = null;
  props: Props | null = null;
  bounds: Bounds = { width: 1280, height: 720, margin: 70 };
  timeLeftMs: number = ROUND.durationMs;
  /** World time elapsed since the round started (ms). */
  elapsedMs = 0;
  goldenSwarmUntilMs = 0;
  endlessProgress = 0;
  endlessSpawnMult = 1;
  endlessSpeedMult = 1;
  endlessPhaseIndex = -1;
  lastEndlessEventEndMs = 0;
  /** Calendar day key of a daily round (null for other modes). */
  dailyKey: string | null = null;
  spawnAccMs = 0;
  windActive = false;
  spawner: SpawnDirector | null = null;
  eventDirector: EventDirector | null = null;
  boss: Boss | null = null;
  chains: ChainDirector | null = null;
  riftActive = false;
  fogBaseAlpha = -1;
  musicAccMs = 0;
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
    this.modeCfg = modeConfig(this.mode);
    this.mapCfg = mapConfig(this.map);
    const now = new Date();
    const randomSeed = data.seed ?? Date.now() % 2_147_483_647;
    this.seed = Math.abs(Math.round(roundSeed(this.mode, now, randomSeed))) % 2_147_483_647;
    this.dailyKey = this.modeCfg.dailySeed ? todayDailySeed(now) : null;
    this.rng = new Rng(this.seed);
    this.spawnRng = this.rng.fork('spawn');
    this.fxRng = this.rng.fork('fx');
    this.weapon = new Weapon(weaponConfigFor(this.mode));
    this.combo = new Combo(comboConfigFor(this.mode));
    this.stats = createRoundStats();
    this.timeLeftMs = this.roundDurationMs;
    this.elapsedMs = 0;
    this.goldenSwarmUntilMs = 0;
    this.endlessProgress = 0;
    this.endlessSpawnMult = 1;
    this.endlessSpeedMult = 1;
    this.endlessPhaseIndex = -1;
    this.lastEndlessEventEndMs = 0;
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
    this.mapRenderer = null;
    this.weather = null;
    this.props = null;
    this.eventDirector = null;
    this.boss = null;
    this.chains = null;
    this.riftActive = false;
    this.fogBaseAlpha = -1;
    this.musicAccMs = 0;
  }

  create(): void {
    ensureBirdFrameTextures(this);
    ensureBossTextures(this);
    this.spawner = new SpawnDirector(this.spawnRng, {
      spawn: (plan) => spawnTarget(this, plan),
      counts: () => this.pool?.countsByType() ?? {},
      bounds: () => this.bounds,
    });
    this.eventDirector = new EventDirector(this.rng.fork('events'), this.map, this.roundDurationMs);
    this.eventDirector.planRound();
    this.chains = new ChainDirector(this, this.map);
    this.spawner.weightOverrides = this.mapCfg.weightOverrides;
    appEvents.emit('map:changed', { mapId: this.map });
    const width = this.scale.width;
    const height = this.scale.height;
    updateBounds(this, width, height);
    const settings = getSettings();
    this.mapRenderer = new MapRenderer(this, this.mapCfg, this.rng.fork('scenery'));
    this.mapRenderer.build(width, height, QUALITY_DENSITY[settings.quality]);
    this.weather = new Weather(this, this.map, this.mapCfg.weather, width, height);
    this.weather.applySettings(settings);
    this.fog = this.weather.mainFog;
    this.props = new Props(this, this.rng.fork('props'));
    this.props.build(this.map, width, height);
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
      const bound = bindRoundKeys(keyboard, getSettings(), {
        reload: () => reloadWeapon(this),
        pause: () => this.togglePause(),
      });
      const pauseAlt = keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.P);
      pauseAlt.on(Phaser.Input.Keyboard.Events.DOWN, () => this.togglePause());
      this.keys.push(...bound, pauseAlt);
    }

    this.game.events.on(Phaser.Core.Events.BLUR, this.onBlur);
    window.addEventListener('blur', this.onBlur);
    this.scale.on(Phaser.Scale.Events.RESIZE, this.onResize, this);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, this.shutdown, this);
    this.unsubscribers.push(onSettingsChanged(() => this.crosshair?.applySettings()));
    this.unsubscribers.push(
      onSettingsChanged((next) => this.weather?.applySettings(next.settings)),
    );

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
    const modifiers = this.eventDirector?.modifiers() ?? null;
    this.syncRift(modifiers?.slowmo ?? 1);
    const worldDt = this.effects.beginFrame(dtMs) * this.timeScale(modifiers);
    this.runEvents(worldDt);

    this.crosshair.update(dtMs);

    this.elapsedMs += worldDt;
    if (this.modeCfg.endless) {
      this.runEndless();
    } else {
      this.timeLeftMs -= worldDt;
      if (this.timeLeftMs <= 0 || this.weapon.exhausted) {
        this.timeLeftMs = Math.max(0, this.timeLeftMs);
        emitTime(this);
        finish(this);
        return;
      }
    }
    const progress = this.progress();
    if (!this.finalAnnounced && progress >= HIT_FACTORS.finalPhaseStart) {
      this.finalAnnounced = true;
      this.effects.bannerText(t(this.modeCfg.endless ? 'game.endless.final' : 'game.final'));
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

    this.combo.update(worldDt / Math.max(0.5, modifiers?.comboWindowScale ?? 1));
    this.pool.update(worldDt, (target) => {
      if (target.escaped) this.stats.escaped += 1;
    });

    this.spawnAccMs += worldDt;
    const spawnMult = Math.max(
      0.25,
      (modifiers?.spawnMult ?? 1) * this.modeCfg.spawnMult * this.endlessSpawnMult,
    );
    const interval = (spawnIntervalMs(progress) * intervalScale(this.difficulty.value)) / spawnMult;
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
    this.applyEventModifiers(modifiers);
    this.spawner?.updateWind(dtMs);
    this.windActive = this.spawner?.windActive ?? false;
    // Wind on targets: map weather + active event (+ prop gusts); the spawner's own
    // wind window only counts while no event forces the wind.
    const weatherWind = this.weather?.windX(this.time.now, modifiers) ?? 0;
    const timerWind = modifiers?.windActive
      ? 0
      : this.windActive
        ? (this.spawner?.windVector.x ?? 0)
        : 0;
    const wind = weatherWind + timerWind;
    for (const tg of this.pool?.live ?? [])
      tg.windDrift = wind * (tg.typeId && TARGET_TYPES[tg.typeId].flags.needsWind ? 1 : 0.3);
    this.weather?.update(dtMs, this.time.now, modifiers);
    this.mapRenderer?.update(dtMs, this.time.now, wind);
    this.props?.update(dtMs, this.time.now, wind);
    if (this.hudAccMs >= 100) {
      this.hudAccMs = 0;
      emitTime(this);
      emitCombo(this, this.combo.state);
    }
    this.boss?.update(worldDt);
    if (this.boss?.isGone) {
      this.boss.destroy();
      this.boss = null;
    }
    this.chains?.update(this.time.now);
    this.musicAccMs += dtMs;
    if (this.musicAccMs >= 500) {
      this.musicAccMs = 0;
      const intensity = computeMusicIntensity({
        progress,
        comboCount: this.combo.state.count,
        eventIntensity: modifiers?.musicIntensity ?? null,
        bossActive: this.boss !== null && this.boss.state === 'active',
      });
      audio.setIntensity(this.modeCfg.calmMusic ? Math.min(0.25, intensity) : intensity);
    }
    this.debug?.update(dtMs);
  }
  resume(): void {
    resumeRound(this);
  }

  eventMultiplier(): number {
    const progress = this.progress();
    const phaseMult = progress >= HIT_FACTORS.finalPhaseStart ? HIT_FACTORS.finalPhaseMult : 1;
    return (
      phaseMult *
      this.modeCfg.scoreMult *
      (this.eventDirector?.modifiers().scoreMult ?? 1) *
      (this.chains?.scoreMultiplier ?? 1) *
      (this.props?.scoreMultiplier(this.time.now) ?? 1)
    );
  }

  /** Round length of the current mode (endless: the reference length used for scaling). */
  get roundDurationMs(): number {
    return this.modeCfg.durationMs ?? ROUND.durationMs;
  }

  /** 0–1 round progress driving spawn phases and the final phase. */
  progress(): number {
    return this.modeCfg.endless ? this.endlessProgress : 1 - this.timeLeftMs / this.roundDurationMs;
  }

  /** Bonus seconds from props / chains / bosses (keeps HUD + totals in sync). */
  addBonusTime(ms: number, x?: number, y?: number): void {
    this.timeLeftMs += ms;
    this.roundTotalMs += ms;
    emitTime(this);
    const px = x ?? this.bounds.width / 2;
    const py = y ?? this.bounds.height * 0.3;
    this.effects?.bonusText(px, py, t('boss.reward.time', { seconds: Math.round(ms / 1000) }));
  }

  /** Golden swarm payoff: bonus spawns of goldschnabel + schwarmvogel until `untilMs`. */
  startGoldenSwarm(untilMs: number): void {
    this.goldenSwarmUntilMs = Math.max(this.goldenSwarmUntilMs, untilMs);
  }

  /** Ends the round from the UI (endless mode: pause → finish). */
  endRound(): void {
    finish(this);
  }

  /** Endless mode: escalating phases + random events every `eventGapMs`. */
  private runEndless(): void {
    const phase = endlessPhase(this.elapsedMs, ROUND.durationMs);
    this.endlessProgress = phase.progress;
    this.endlessSpawnMult = phase.spawnMult;
    this.endlessSpeedMult = phase.speedMult;
    if (phase.index !== this.endlessPhaseIndex) {
      this.endlessPhaseIndex = phase.index;
      if (phase.index > 0)
        this.effects?.bannerText(t('game.endless.phase', { count: phase.index }));
    }
    const director = this.eventDirector;
    if (!director || director.current) return;
    if (!endlessEventDue(this.elapsedMs, this.lastEndlessEventEndMs, ROUND.durationMs)) return;
    const planned = director.planEndlessEvent(this.elapsedMs + 1_500);
    if (planned) this.lastEndlessEventEndMs = planned.endMs;
  }

  trySpawn(progress: number): void {
    if (!this.pool || !this.spawner) return;
    this.windActive = this.spawner.windActive;
    this.spawner.trySpawn(progress, this.difficulty.value, this.pool.live.length);
  }

  // ---------------------------------------------------------------- control

  /* ---------------------------------- events / boss ---------------------------------- */

  private timeScale(modifiers: EventModifiers | null): number {
    if (!slowmoAllowed(getSettings())) return 1;
    let scale = modifiers?.slowmo ?? 1;
    if (this.slowmoUntil > this.time.now) scale *= SLOWMO_SCALE;
    return Math.min(1, Math.max(0.2, scale));
  }

  private syncRift(eventSlowmo: number): void {
    const rift = eventSlowmo < 1;
    if (rift === this.riftActive) return;
    this.riftActive = rift;
    appEvents.emit('game:rift', { active: rift });
  }

  private runEvents(worldDt: number): void {
    const director = this.eventDirector;
    if (!director) return;
    const { started, ended } = director.update(worldDt);
    for (const planned of ended) this.endEvent(planned);
    for (const planned of started) this.startEvent(planned);
  }

  private startEvent(planned: PlannedEvent): void {
    const fx = planned.config.effects;
    audio.eventStart();
    noteEventStart(this.stats, planned.id);
    if (!planned.bossId) this.effects?.bannerText(t(planned.config.announceKey));
    appEvents.emit('game:event', {
      kind: 'start',
      eventId: planned.id,
      text: t(planned.config.announceKey),
      remainingMs: planned.endMs - planned.startMs,
      rain: fx.rain ?? false,
    });
    if (fx.bonusTimeMs) {
      this.addBonusTime(fx.bonusTimeMs);
    }
    if (fx.ambience) audio.setEventAmbience(fx.ambience);
    if (fx.fogDensity !== undefined) this.setFogAlpha(fx.fogDensity);
    if (planned.bossId) this.spawnBoss(planned.bossId);
  }

  private endEvent(planned: PlannedEvent): void {
    noteEventEnd(this.stats, planned.id);
    appEvents.emit('game:event', {
      kind: 'end',
      eventId: planned.id,
      text: '',
      remainingMs: 0,
      rain: false,
    });
    audio.setEventAmbience(null);
    if (planned.config.effects.fogDensity !== undefined) this.setFogAlpha(null);
    if (planned.bossId) this.boss?.retreat();
  }

  private setFogAlpha(density: number | null): void {
    if (!this.fog) return;
    if (this.fogBaseAlpha < 0) this.fogBaseAlpha = this.fog.alpha;
    this.weather?.setFogDensity(density);
    this.fog.setAlpha(density === null ? this.fogBaseAlpha : density);
  }

  private spawnBoss(bossId: BossId): void {
    const config = BOSS_BY_ID[bossId];
    if (!config) return;
    this.boss?.destroy();
    this.boss = new Boss(this, config, () => {
      this.eventDirector?.endActive();
      noteBossDefeated(this.stats, this.missCount === 0);
    });
    this.boss.begin();
  }

  private applyEventModifiers(modifiers: EventModifiers | null): void {
    if (!this.spawner) return;
    const now = this.time.now;
    this.spawner.spawnMult =
      (modifiers?.spawnMult ?? 1) * this.modeCfg.spawnMult * this.endlessSpawnMult;
    this.spawner.speedMult = (modifiers?.speedMult ?? 1) * this.endlessSpeedMult;
    this.spawner.bonusTypes =
      now < this.goldenSwarmUntilMs ? GOLDEN_SWARM_TYPES : (modifiers?.bonusTypes ?? []);
    this.spawner.setWindOverride(modifiers?.windActive ? { x: modifiers.windX, y: 0 } : null);
  }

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
    this.mapRenderer?.resize(gameSize.width, gameSize.height);
    this.weather?.resize(gameSize.width, gameSize.height);
    this.props?.resize(gameSize.width, gameSize.height);
  };

  shutdown(): void {
    this.started = false;
    this.game.events.off(Phaser.Core.Events.BLUR, this.onBlur);
    window.removeEventListener('blur', this.onBlur);
    this.scale.off(Phaser.Scale.Events.RESIZE, this.onResize, this);
    for (const unsubscribe of this.unsubscribers) unsubscribe();
    this.unsubscribers = [];
    this.pool?.destroy();
    this.boss?.destroy();
    this.boss = null;
    this.eventDirector = null;
    this.chains = null;
    this.props?.destroy();
    this.props = null;
    this.weather?.destroy();
    this.weather = null;
    this.mapRenderer?.destroy();
    this.mapRenderer = null;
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
