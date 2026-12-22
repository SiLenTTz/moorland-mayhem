/**
 * Interactive props (Phase 3). Props are placed deterministically per map (rng fork),
 * foreground props render above the targets, background props below them. A shot that
 * misses every bird can hit a prop: it plays a hit reaction (tween + particles + sound),
 * awards points, applies its effects (hidden target, slow motion, bonus time, multiplier,
 * birds startled, wind gust, secret achievement, humour) and reports its chain station
 * to the `ChainDirector`. Each prop has a cooldown.
 */
import * as Phaser from 'phaser';
import { audio, type PropSound } from '../audio/audio';
import type { MapId } from '../config/maps';
import { type PropConfig, type PropEffect, type PropShape, propsForMap } from '../config/props';
import { appEvents } from '../core/events';
import { t } from '../core/i18n';
import type { Rng } from '../core/rng';
import { ensurePropTexture } from '../render/MapRenderer';

import type { GameScene } from './GameScene';
import { noteSecretFound } from './logic/roundTrackers';

export const PROP_FRONT_DEPTH = 1450;
export const PROP_BACK_DEPTH = 900;
export const PROP_MIN_HIT_RADIUS = 22;

export interface PropInstance {
  readonly cfg: PropConfig;
  readonly image: Phaser.GameObjects.Image;
  readonly baseX: number;
  readonly baseY: number;
  readonly baseTint: number;
  readonly phase: number;
  readyAtMs: number;
}

export function propSoundFor(shape: PropShape): PropSound {
  switch (shape) {
    case 'bell':
      return 'bell';
    case 'water':
    case 'bucket':
      return 'splash';
    case 'cans':
    case 'rod':
    case 'beam':
    case 'lantern':
    case 'mirror':
    case 'lens':
      return 'clang';
    case 'sign':
    case 'windmill':
    case 'cart':
    case 'hollow':
    case 'vane':
    case 'kite':
    case 'rope':
      return 'creak';
    case 'fireflies':
    case 'ghost':
    case 'dragonfly':
    case 'rift':
    case 'clock':
      return 'chime';
    default:
      return 'thud';
  }
}

export class Props {
  private readonly items: PropInstance[] = [];
  private mult = 1;
  private multUntilMs = 0;
  private gustX = 0;
  private gustUntilMs = 0;

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly rng: Rng,
  ) {}

  /** Places all props of a map. Deterministic for a given rng. */
  build(mapId: MapId, width: number, height: number): void {
    const configs = propsForMap(mapId);
    const front = configs.filter((cfg) => cfg.look.front);
    const back = configs.filter((cfg) => !cfg.look.front);
    this.place(back, width, height, PROP_BACK_DEPTH);
    this.place(front, width, height, PROP_FRONT_DEPTH);
  }

  get all(): readonly PropInstance[] {
    return this.items;
  }

  /** Temporary prop score multiplier (1 when none active). */
  scoreMultiplier(nowMs: number): number {
    return nowMs < this.multUntilMs ? this.mult : 1;
  }

  /** Active wind gust from windmill / weather vane (0 when none). */
  gust(nowMs: number): number {
    return nowMs < this.gustUntilMs ? this.gustX : 0;
  }

  /** Foreground props win over background props when shots overlap both. */
  hitTest(x: number, y: number): PropInstance | null {
    let best: PropInstance | null = null;
    let bestDepth = -Infinity;
    for (const item of this.items) {
      const radius = Math.max(PROP_MIN_HIT_RADIUS, item.cfg.look.size * 0.5);
      const dx = x - item.baseX;
      const dy = y - (item.baseY - item.cfg.look.size * 0.5);
      if (dx * dx + dy * dy > radius * radius) continue;
      if (item.image.depth > bestDepth) {
        bestDepth = item.image.depth;
        best = item;
      }
    }
    return best;
  }

  /** Hit reaction of a prop (cooldown aware). Returns false while cooling down. */
  trigger(item: PropInstance, x: number, y: number): boolean {
    const game = this.scene as GameScene;
    const now = game.time.now;
    if (now < item.readyAtMs) {
      this.nudge(item, 0.3);
      audio.emptyClick();
      return false;
    }
    item.readyAtMs = now + item.cfg.cooldownMs;
    const cfg = item.cfg;
    this.nudge(item, 1);
    audio.prop(propSoundFor(cfg.look.shape));
    game.effects?.dustPuff(x, y);
    if (cfg.points > 0) {
      const points = Math.round(cfg.points * game.eventMultiplier());
      game.stats.score += points;
      appEvents.emit('game:score', { score: game.stats.score, gained: points });
      game.effects?.scorePopup(x, y - 30, `+${points}`, cfg.secret === true);
    }
    if (cfg.secret === true) noteSecretFound(game.stats);
    for (const effect of cfg.effects) this.applyEffect(game, item, effect, x, y);
    if (cfg.stationId)
      for (const action of cfg.chainActions ?? [])
        game.chains?.onStepInput({ propId: cfg.stationId, action });
    return true;
  }

  update(_dtMs: number, timeMs: number, windX: number): void {
    for (const item of this.items) {
      const sway = item.cfg.look.front ? 0.02 : 0.035;
      item.image.rotation =
        Math.sin(timeMs * 0.0011 + item.phase) * sway +
        Phaser.Math.Clamp(windX / 400, -0.12, 0.12) * (item.cfg.look.front ? 0.4 : 1);
      // Dim while cooling down, back to the base tint when ready.
      item.image.setTint(timeMs < item.readyAtMs ? 0x707070 : item.baseTint);
    }
  }

  resize(width: number, _height: number): void {
    void width;
    void _height;
  }

  destroy(): void {
    for (const item of this.items) item.image.destroy();
    this.items.length = 0;
  }

  private place(
    configs: readonly PropConfig[],
    width: number,
    height: number,
    depth: number,
  ): void {
    const count = configs.length;
    configs.forEach((cfg, index) => {
      const size = ensurePropTexture(this.scene, cfg.id, cfg.look);
      const lane = width / Math.max(1, count);
      const x = lane * (index + 0.5) + this.rng.range(-lane * 0.25, lane * 0.25);
      const y = cfg.look.front
        ? height - this.rng.range(18, 48)
        : height - this.rng.range(120, 190) - size.height * 0.5;
      const image = this.scene.add
        .image(x, y, `prop_${cfg.id}`)
        .setOrigin(0.5, 1)
        .setDepth(depth + index)
        .setAlpha(cfg.secret ? 0.7 : 1);
      const baseTint = cfg.secret ? 0xb0b0b0 : 0xffffff;
      image.setTint(baseTint);
      this.items.push({
        cfg,
        image,
        baseX: x,
        baseY: y,
        baseTint,
        phase: this.rng.range(0, Math.PI * 2),
        readyAtMs: 0,
      });
    });
  }

  private nudge(item: PropInstance, strength: number): void {
    const image = item.image;
    this.scene.tweens.killTweensOf(image);
    image.x = item.baseX;
    this.scene.tweens.add({
      targets: image,
      x: item.baseX + 7 * strength,
      duration: 45,
      yoyo: true,
      repeat: 3,
      ease: 'Sine.easeInOut',
      onComplete: () => image.setX(item.baseX),
    });
  }

  private applyEffect(
    game: GameScene,
    item: PropInstance,
    effect: PropEffect,
    x: number,
    y: number,
  ): void {
    const now = game.time.now;
    const value = effect.value ?? 0;
    switch (effect.kind) {
      case 'hiddenTarget':
      case 'scareBirds': {
        for (let i = 0; i < value; i += 1) game.trySpawn(game.progress());
        if (effect.kind === 'scareBirds')
          game.effects?.floatingText(x, y - 70, t('prop.scareBirds', { count: value }));
        else game.effects?.bonusText(x, y - 60, t('prop.hiddenTarget'));
        break;
      }
      case 'slowmo':
        game.slowmoUntil = Math.max(game.slowmoUntil, now + value);
        game.effects?.bonusText(x, y - 60, t('prop.slowmo'));
        game.effects?.flash();
        break;
      case 'bonusTime':
        game.addBonusTime(value, x, y - 60);
        break;
      case 'multiplier':
        this.mult = value;
        this.multUntilMs = now + (effect.durationMs ?? 4_000);
        game.effects?.bonusText(x, y - 60, t('prop.multiplier', { multiplier: value }));
        break;
      case 'wind':
        this.gustX = value * (this.rng.chance(0.5) ? 1 : -1);
        this.gustUntilMs = now + (effect.durationMs ?? 5_000);
        game.effects?.bonusText(x, y - 60, t('prop.wind'));
        break;
      case 'achievement': {
        const key = effect.textKey ?? 'prop.secret.bottles';
        const text = t(key);
        appEvents.emit('game:achievement', { key, text });
        game.effects?.bonusText(x, y - 60, text);
        game.effects?.flash();
        break;
      }
      case 'humor': {
        const key = effect.textKey ?? 'prop.quip.sign';
        game.effects?.floatingText(x, y - 70, t(key));
        break;
      }
      default:
        void item;
    }
  }
}
