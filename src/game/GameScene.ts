import * as Phaser from 'phaser';
import { audio } from '../audio/audio';
import { HIT_FACTORS, ROUND } from '../config/balancing';
import { DEFAULT_MAP_ID, type MapId } from '../config/maps';
import type { ModeId } from '../config/modes';
import { TARGET_TYPES, type TargetTypeId } from '../config/targets';
import { appEvents, type Unsubscribe } from '../core/events';
import { t } from '../core/i18n';
import { Rng } from '../core/rng';
import { loadSave, writeSave } from '../core/save';
import { onSettingsChanged } from '../core/settings';
import { TEXTURE_KEYS } from '../render/textures';
import { Crosshair } from './Crosshair';
import { DebugOverlay, IS_DEV } from './DebugOverlay';
import { Effects } from './Effects';
import type { Target } from './Target';
import { TargetPool } from './TargetPool';
import { WeaponView } from './WeaponView';
import { Combo, type ComboState } from './logic/combo';
import { applyRoundToSave, buildRoundResults, createRoundStats, type GamePhase, type RoundStats } from './logic/roundResult';
import { isPerfectHit, computeHit } from './logic/scoring';
import { buildSpawnPlan, formationOffset, pickTargetType, spawnIntervalMs, type Bounds } from './logic/spawnRules';
import { Weapon } from './logic/weapon';
import { quips } from './quips';

export const GAME_SCENE_KEY = 'Game';

export interface GameSceneData {
  mode?: ModeId;
  map?: MapId;
  seed?: number;
}

const COLORS = {
  skyTop: 0x9fc7d8,
  skyBottom: 0xe8e0c0,
  hillFar: 0x8aa88a,
  hillNear: 0x5f8a62,
  ground: 0x2f5d3a,
} as const;

/**
 * The playable round: 120 s timer, spawn loop with phases, two target types,
 * left click shoots, R / right click reloads, Esc pauses, blur pauses.
 * All HUD communication goes through the EventBus; round end is persisted as highscore.
 */
export class GameScene extends Phaser.Scene {
  private mode: ModeId = 'classic';
  private map: MapId = DEFAULT_MAP_ID;
  private seed = 1;
  private rng = new Rng(1);
  private spawnRng = new Rng(1);
  private fxRng = new Rng(1);
  private readonly weapon = new Weapon();
  private readonly combo = new Combo();
  private stats: RoundStats = createRoundStats();
  private pool: TargetPool | null = null;
  private effects: Effects | null = null;
  private crosshair: Crosshair | null = null;
  private weaponView: WeaponView | null = null;
  private debug: DebugOverlay | null = null;
  private fog: Phaser.GameObjects.TileSprite | null = null;
  private bounds: Bounds = { width: 1280, height: 720, margin: 70 };
  private timeLeftMs: number = ROUND.durationMs;
  private spawnAccMs = 0;
  private hudAccMs = 0;
  private hitTimes: number[] = [];
  private phase: GamePhase = 'running';
  private started = false;
  private finalAnnounced = false;
  private lastAmmo = -1;
  private lastReloading = false;
  private lastMultiplier = 1;
  private missCount = 0;
  private unsubscribers: Unsubscribe[] = [];
  private readonly keys: Phaser.Input.Keyboard.Key[] = [];
  private readonly onBlur = (): void => this.pause();

  constructor() {
    super(GAME_SCENE_KEY);
  }

  init(data: GameSceneData): void {
    this.mode = data.mode ?? 'classic';
    this.map = data.map ?? DEFAULT_MAP_ID;
    this.seed = data.seed ?? (Date.now() % 2_147_483_647);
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
    const width = this.scale.width;
    const height = this.scale.height;
    this.updateBounds(width, height);
    this.buildBackground(width, height);
    this.effects = new Effects(this);
    this.pool = new TargetPool(this);
    this.weaponView = new WeaponView(this);
    this.crosshair = new Crosshair(this);

    this.input.mouse?.disableContextMenu();
    this.input.on(Phaser.Input.Events.POINTER_MOVE, (pointer: Phaser.Input.Pointer) => this.crosshair?.moveTo(pointer.x, pointer.y));
    this.input.on(Phaser.Input.Events.POINTER_DOWN, (pointer: Phaser.Input.Pointer) => {
      if (pointer.button === 2) this.reload();
      else if (pointer.button === 0) this.shoot(pointer.x, pointer.y);
    });

    const keyboard = this.input.keyboard;
    if (keyboard) {
      const reload = keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.R);
      const pause = keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.ESC);
      const pauseAlt = keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.P);
      reload.on(Phaser.Input.Keyboard.Events.DOWN, () => this.reload());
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
      this.debug = new DebugOverlay(this, () => this.debugInfo());
    }

    this.started = true;
    appEvents.emit('game:state', { state: 'running' });
    this.emitTime();
    this.emitAmmo(true);
    this.emitCombo(this.combo.state);
    appEvents.emit('game:score', { score: 0, gained: 0 });
  }

  override update(_time: number, delta: number): void {
    if (!this.started || this.phase !== 'running' || !this.effects || !this.pool || !this.crosshair || !this.weaponView) return;
    const dtMs = Math.min(Math.max(0, delta), 50);
    const worldDt = this.effects.beginFrame(dtMs);

    this.crosshair.update(dtMs);
    if (this.fog) this.fog.tilePositionX += dtMs * 0.012;

    this.timeLeftMs -= worldDt;
    if (this.timeLeftMs <= 0) {
      this.timeLeftMs = 0;
      this.emitTime();
      this.finish();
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
    this.emitAmmo(false);
    this.crosshair.setReload(this.weapon.reloadProgress, this.weapon.isReloading);
    this.weaponView.update(worldDt, this.weapon.reloadProgress, this.weapon.isReloading);

    this.combo.update(worldDt);
    this.pool.update(worldDt, (target) => {
      if (target.escaped) this.stats.escaped += 1;
    });

    this.spawnAccMs += worldDt;
    const interval = spawnIntervalMs(progress);
    let guard = 0;
    while (this.spawnAccMs >= interval && guard < 4) {
      this.spawnAccMs -= interval;
      this.trySpawn(progress);
      guard += 1;
    }

    this.hudAccMs += dtMs;
    if (this.hudAccMs >= 100) {
      this.hudAccMs = 0;
      this.emitTime();
      this.emitCombo(this.combo.state);
    }
    this.debug?.update(dtMs);
  }

  // ---------------------------------------------------------------- gameplay

  private shoot(x: number, y: number): void {
    if (this.phase !== 'running' || !this.effects || !this.pool || !this.crosshair || !this.weaponView) return;
    const fired = this.weapon.fire();
    this.emitAmmo(true);
    if (!fired) {
      audio.emptyClick();
      return;
    }
    audio.shot();
    this.weaponView.fire();
    this.crosshair.pulseShot();
    this.effects.shake(0.35);
    const tip = this.weaponView.muzzleTip();
    this.effects.muzzle(tip.x, tip.y);
    this.stats.shots += 1;

    const hit = this.findHit(x, y);
    if (!hit) {
      this.registerMiss(x, y);
      return;
    }
    this.registerHit(hit.target, hit.precision, x, y);
  }

  private findHit(x: number, y: number): { target: Target; precision: number } | null {
    if (!this.pool) return null;
    let best: { target: Target; precision: number } | null = null;
    let bestDepth = -Infinity;
    for (const target of this.pool.active) {
      const result = target.hitTest(x, y);
      if (!result.hit) continue;
      const depth = target.depth;
      if (depth > bestDepth) {
        bestDepth = depth;
        best = { target, precision: result.precision };
      }
    }
    return best;
  }

  private registerHit(target: Target, precision: number, x: number, y: number): void {
    if (!this.effects || !this.pool) return;
    const typeId = target.typeId ?? 'moorflatterer';
    const type = TARGET_TYPES[typeId as TargetTypeId];

    const now = this.time.now;
    this.hitTimes = this.hitTimes.filter((stamp) => now - stamp <= HIT_FACTORS.multikillWindowMs);
    this.hitTimes.push(now);
    const multikill = this.hitTimes.length;
    if (multikill > this.stats.multikills) this.stats.multikills = multikill;

    const perfect = isPerfectHit(precision);
    const comboState = this.combo.hit(perfect);
    const swarm = this.pool.countByType(typeId as TargetTypeId) >= HIT_FACTORS.swarmMinCount;
    const kind = target.flightKind;
    const trickshot = kind !== null && (HIT_FACTORS.trickshotKinds as readonly string[]).includes(kind) && precision >= HIT_FACTORS.trickshotMinPrecision;
    const longshot = target.depth <= HIT_FACTORS.longshotMaxDepth;
    const breakdown = computeHit({
      speed: target.speed,
      depth: target.depth,
      sizeFactor: type.sizeFactor,
      precision,
      comboCount: comboState.count,
      eventMult: this.eventMultiplier(),
      perfectStreak: comboState.perfectStreak,
      multikill,
      swarm,
      longshot,
      trickshot,
    });

    this.stats.score += breakdown.total;
    this.stats.hits += 1;
    if (perfect) this.stats.perfectHits += 1;
    this.stats.bestCombo = Math.max(this.stats.bestCombo, comboState.count);
    this.stats.bestMultiplier = Math.max(this.stats.bestMultiplier, comboState.multiplier);
    this.stats.bestPerfectStreak = Math.max(this.stats.bestPerfectStreak, comboState.perfectStreak);

    target.hit();
    this.effects.feathersBurst(x, y, perfect);
    this.effects.hitmarker(x, y, perfect);
    this.effects.scorePopup(x, y - 30, `+${breakdown.total}`, perfect);
    if (perfect) {
      this.effects.floatingText(x, y - 70, quips.perfect(this.fxRng));
      this.effects.hitstop();
      this.effects.flash();
      audio.perfectHit();
    } else {
      this.effects.floatingText(x, y - 60, quips.hit(this.fxRng));
      audio.hit();
    }
    let bonusY = y + 22;
    if (longshot) this.effects.bonusText(x, (bonusY += 16), t('bonus.longshot'));
    if (trickshot) this.effects.bonusText(x, (bonusY += 16), t('bonus.trickshot'));
    if (multikill > 1) this.effects.bonusText(x, (bonusY += 16), t('bonus.multikill', { count: multikill }));
    if (swarm) this.effects.bonusText(x, (bonusY += 16), t('bonus.swarm'));
    if (comboState.perfectStreak >= 3) this.effects.bonusText(x, bonusY, t('bonus.streak', { count: comboState.perfectStreak }));

    if (comboState.multiplier > this.lastMultiplier && comboState.count > 0) {
      this.effects.bannerText(t('combo.milestone', { multiplier: comboState.multiplier }));
      audio.comboMilestone(comboState.multiplier);
      appEvents.emit('game:comboMilestone', { count: comboState.count, multiplier: comboState.multiplier });
    }
    this.lastMultiplier = comboState.multiplier;

    appEvents.emit('game:score', { score: this.stats.score, gained: breakdown.total });
    this.emitCombo(comboState);
  }

  private registerMiss(x: number, y: number): void {
    if (!this.effects) return;
    const comboState = this.combo.miss();
    this.stats.misses += 1;
    this.missCount += 1;
    this.lastMultiplier = comboState.multiplier;
    this.effects.dustPuff(x, y);
    if (this.missCount % 3 === 0) this.effects.floatingText(x, y - 10, quips.miss(this.fxRng));
    this.emitCombo(comboState);
  }

  private reload(): void {
    if (this.phase !== 'running') return;
    if (this.weapon.startReload()) {
      audio.reloadStart();
      this.lastReloading = true;
      this.emitAmmo(true);
    }
  }

  private eventMultiplier(): number {
    const progress = 1 - this.timeLeftMs / ROUND.durationMs;
    return progress >= HIT_FACTORS.finalPhaseStart ? HIT_FACTORS.finalPhaseMult : 1;
  }

  private trySpawn(progress: number): void {
    if (!this.pool) return;
    const counts = this.pool.countsByType();
    const typeId = pickTargetType(this.spawnRng, progress, counts);
    if (!typeId) return;
    const plan = buildSpawnPlan(typeId, this.spawnRng, this.bounds, progress, counts);
    if (!plan) return;
    this.spawnTarget(plan);
    if (typeId === 'moorflatterer' && progress > 0.3 && this.spawnRng.chance(0.35)) {
      const wingPlan = buildSpawnPlan(typeId, this.spawnRng, this.bounds, progress, this.pool.countsByType());
      if (wingPlan) {
        this.spawnTarget({ ...wingPlan, flight: { ...wingPlan.flight, formationOffset: formationOffset(this.spawnRng, 72) } });
      }
    }
  }

  private spawnTarget(plan: ReturnType<typeof buildSpawnPlan>): void {
    if (!plan || !this.pool) return;
    const target = this.pool.acquire();
    if (!target) return;
    target.spawn(plan);
    this.pool.track(target);
  }

  private finish(): void {
    if (this.phase === 'ended') return;
    this.phase = 'ended';
    this.crosshair?.setVisible(false);
    this.effects?.bannerText(t('game.time.up'));
    this.effects?.flash();
    appEvents.emit('game:state', { state: 'ended' });
    const save = loadSave();
    const previousBest = save.highscores[this.mode]?.[this.map] ?? null;
    const results = buildRoundResults(
      { ...this.stats, durationMs: ROUND.durationMs - this.timeLeftMs },
      { mode: this.mode, map: this.map, previousBest, completed: true },
    );
    writeSave(applyRoundToSave(save, results));
    this.time.delayedCall(900, () => appEvents.emit('game:roundEnd', { results }));
  }

  // ---------------------------------------------------------------- control

  pause(): void {
    if (this.phase !== 'running') return;
    this.phase = 'paused';
    this.crosshair?.setVisible(false);
    appEvents.emit('game:state', { state: 'paused' });
  }

  resume(): void {
    if (this.phase !== 'paused') return;
    this.phase = 'running';
    this.crosshair?.setVisible(true);
    appEvents.emit('game:state', { state: 'running' });
  }

  togglePause(): void {
    if (this.phase === 'running') this.pause();
    else if (this.phase === 'paused') this.resume();
  }

  get currentPhase(): GamePhase {
    return this.phase;
  }

  get currentSeed(): number {
    return this.seed;
  }

  // ---------------------------------------------------------------- events to HUD

  private emitTime(): void {
    appEvents.emit('game:time', { remainingMs: Math.max(0, this.timeLeftMs), totalMs: ROUND.durationMs });
  }

  private emitCombo(state: ComboState): void {
    appEvents.emit('game:combo', {
      count: state.count,
      multiplier: state.multiplier,
      fraction: state.fraction,
      phase: state.phase,
      perfectStreak: state.perfectStreak,
    });
  }

  private emitAmmo(force: boolean): void {
    const ammo = this.weapon.ammoLeft;
    const reloading = this.weapon.isReloading;
    if (!force && ammo === this.lastAmmo && reloading === this.lastReloading) return;
    this.lastAmmo = ammo;
    appEvents.emit('game:ammo', {
      ammo,
      magazineSize: this.weapon.magazineSize,
      reloading,
      reloadProgress: this.weapon.reloadProgress,
    });
  }

  private debugInfo(): string {
    const progress = 1 - this.timeLeftMs / ROUND.durationMs;
    return [
      `FPS ${this.game.loop.actualFps.toFixed(0)}`,
      `Targets ${this.pool?.activeCount ?? 0}/${this.pool?.capacity ?? 0}`,
      `Particles ${this.effects?.aliveParticles ?? 0}`,
      `Seed ${this.seed}`,
      `Phase ${progress.toFixed(2)}`,
      `Score ${this.stats.score}`,
      `Combo ${this.combo.currentCount} x${this.combo.multiplier}`,
    ].join(' | ');
  }

  // ---------------------------------------------------------------- scenery & lifecycle

  private updateBounds(width: number, height: number): void {
    this.bounds = { width, height, margin: 70 };
  }

  private buildBackground(width: number, height: number): void {
    const g = this.add.graphics().setDepth(-100);
    g.fillGradientStyle(COLORS.skyTop, COLORS.skyTop, COLORS.skyBottom, COLORS.skyBottom, 1);
    g.fillRect(0, 0, width, height);
    g.fillStyle(COLORS.ground, 1);
    g.fillRect(0, height - 14, width, 14);

    for (let i = 0; i < 4; i += 1) {
      const cloud = this.add.image(this.rng.range(0, width), this.rng.range(30, height * 0.3), TEXTURE_KEYS.cloud).setDepth(-95).setAlpha(0.75).setScale(this.rng.range(0.7, 1.3));
      const duration = this.rng.range(50_000, 90_000);
      this.tweens.add({ targets: cloud, x: width + 200, duration, repeat: -1, onRepeat: () => cloud.setX(-200) });
    }

    this.add.tileSprite(width / 2, height - 170, width, 320, TEXTURE_KEYS.hillLayer).setDepth(-90).setAlpha(0.85).setTint(COLORS.hillFar);
    this.add.tileSprite(width / 2, height - 100, width, 300, TEXTURE_KEYS.hillLayer).setDepth(-80).setTint(COLORS.hillNear).setScale(1.25, 1.1);
    this.fog = this.add.tileSprite(width / 2, height - 70, width, 150, TEXTURE_KEYS.fogPatch).setDepth(500).setAlpha(0.32);
    this.add.tileSprite(width / 2, height - 26, width, 110, TEXTURE_KEYS.reeds).setDepth(600);
  }

  private readonly onResize = (gameSize: Phaser.Structs.Size): void => {
    this.updateBounds(gameSize.width, gameSize.height);
    this.weaponView?.resize(gameSize.width, gameSize.height);
    this.effects?.resize(gameSize.width, gameSize.height);
  };

  private shutdown(): void {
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
