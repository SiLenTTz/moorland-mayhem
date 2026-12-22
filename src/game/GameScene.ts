import { resume as resumeRound, finish, pause, emitTime, updateBounds } from './roundFlow';
import * as Phaser from 'phaser';
import { audio } from '../audio/audio';
import { HIT_FACTORS, ROUND } from '../config/balancing';
import { DEFAULT_MAP_ID, mapConfig, type MapConfig, type MapId } from '../config/maps';
import { modeConfig, type ModeConfig, type ModeId } from '../config/modes';
import { type TargetTypeId } from '../config/targets';
import { appEvents, type Unsubscribe } from '../core/events';
import { t } from '../core/i18n';
import { Rng } from '../core/rng';
import { getSettings } from '../core/settings';
import type { ChainDirector } from './ChainDirector';
import { Boss } from './Boss';
import { BOSS_BY_ID, type BossId } from '../config/bosses';
import { DifficultyDirector } from './DifficultyDirector';
import { SLOWMO_SCALE, SwarmTracker } from './logic/scoring';
import type { SpawnDirector } from './SpawnDirector';
import type { EventDirector} from './EventDirector';
import { type EventModifiers, type PlannedEvent } from './EventDirector';
import type { MapRenderer } from '../render/MapRenderer';
import type { Weather } from './Weather';
import type { Props } from './Props';
import { endlessEventDue, endlessPhase } from './logic/endless';
import type { Crosshair } from './Crosshair';
import type { DebugOverlay } from './DebugOverlay';
import type { Effects } from './Effects';
import type { TargetPool } from './TargetPool';
import type { WeaponView } from './WeaponView';
import { Combo } from './logic/combo';
import { createRoundStats, type GamePhase, type RoundStats } from './logic/roundResult';
import { type Bounds } from './logic/spawnRules';
import { Weapon } from './logic/weapon';
import { noteBossDefeated, noteEventEnd, noteEventStart } from './logic/roundTrackers';
import { slowmoAllowed } from './settingsApply';
import { initScene, setupScene } from './sceneSetup';
import { updateScene } from './sceneUpdate';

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
    initScene(this, data);
  }

  create(): void {
    setupScene(this, );
  }

  override update(_time: number, delta: number): void {
    updateScene(this, _time, delta);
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
  runEndless(): void {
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

  timeScale(modifiers: EventModifiers | null): number {
    if (!slowmoAllowed(getSettings())) return 1;
    let scale = modifiers?.slowmo ?? 1;
    if (this.slowmoUntil > this.time.now) scale *= SLOWMO_SCALE;
    return Math.min(1, Math.max(0.2, scale));
  }

  syncRift(eventSlowmo: number): void {
    const rift = eventSlowmo < 1;
    if (rift === this.riftActive) return;
    this.riftActive = rift;
    appEvents.emit('game:rift', { active: rift });
  }

  runEvents(worldDt: number): void {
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

  applyEventModifiers(modifiers: EventModifiers | null): void {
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
