/**
 * Weather per map: rain, wind (applied to targets by GameScene via `windX()`), thunder
 * lightning (honours `reducedFlash`), drifting fog banks whose density comes from event
 * effects (`EventModifiers.fogDensity`) and fireflies. `settings.quality` scales the
 * particle / fog density: low 0.45, medium 0.7, high 1.
 */
import * as Phaser from 'phaser';
import type { MapId, WeatherSpec } from '../config/maps';
import type { Quality } from '../core/settings';
import { hexToInt, MAP_PALETTES } from '../render/palette';
import { TEXTURE_KEYS } from '../render/textures';
import type { EventModifiers } from './EventDirector';

export const QUALITY_DENSITY: Readonly<Record<Quality, number>> = {
  low: 0.45,
  medium: 0.7,
  high: 1,
};

export const RAIN_BASE_INTERVAL_MS = 18;
export const FIREFLY_BASE_INTERVAL_MS = 420;
export const LIGHTNING_MIN_GAP_MS = 3_500;
export const LIGHTNING_MAX_GAP_MS = 9_000;

export interface WeatherSettings {
  readonly quality: Quality;
  readonly reducedFlash: boolean;
  readonly reducedMotion: boolean;
}

export class Weather {
  private readonly spec: WeatherSpec;
  private readonly rain: Phaser.GameObjects.Particles.ParticleEmitter;
  private readonly fireflies: Phaser.GameObjects.Particles.ParticleEmitter | null = null;
  private readonly fogLayers: Phaser.GameObjects.TileSprite[] = [];
  private mainFogLayer: Phaser.GameObjects.TileSprite | null = null;
  private readonly flash: Phaser.GameObjects.Rectangle;
  private readonly fogBaseAlpha: number;
  private fogDensity: number | null = null;
  private gustX = 0;
  private gustUntilMs = 0;
  private nextLightningAtMs = 0;
  private quality: Quality = 'high';
  private reducedFlash = false;
  private reducedMotion = false;

  constructor(scene: Phaser.Scene, mapId: MapId, spec: WeatherSpec, width: number, height: number) {
    this.spec = spec;
    this.fogBaseAlpha = spec.fogDensity;
    const palette = MAP_PALETTES[mapId];

    // Rain (drops fall diagonally with the wind).
    this.rain = scene.add.particles(0, 0, TEXTURE_KEYS.particleDot, {
      x: { min: -80, max: width + 80 },
      y: { min: -40, max: -10 },
      lifespan: Math.round((height / 900) * 1000),
      speedX: { min: -20, max: 20 },
      speedY: { min: 820, max: 980 },
      scale: { min: 0.25, max: 0.45 },
      alpha: { start: 0.55, end: 0.2 },
      tint: hexToInt('#dff3ff'),
      quantity: 1,
      frequency: RAIN_BASE_INTERVAL_MS,
    });
    this.rain.setDepth(1300);

    // Fireflies (mondbruch): slow drifting glows in the lower half.
    if (spec.kind === 'fireflies') {
      this.fireflies = scene.add.particles(0, 0, TEXTURE_KEYS.particleStar, {
        x: { min: 20, max: width - 20 },
        y: { min: height * 0.45, max: height - 40 },
        lifespan: { min: 2_500, max: 5_000 },
        speedX: { min: -18, max: 18 },
        speedY: { min: -28, max: -6 },
        scale: { start: 0.5, end: 0.1 },
        alpha: { start: 0, end: 0.9 },
        tint: hexToInt('#f0e68c'),
        quantity: 1,
        frequency: FIREFLY_BASE_INTERVAL_MS,
        blendMode: Phaser.BlendModes.ADD,
      });
      this.fireflies.setDepth(1350);
    }

    // Fog: main bank (exposed to GameScene as `scene.fog`) + drifting layers above the targets.
    const fogTint = hexToInt(palette.fog);
    for (let i = 0; i < 3; i += 1) {
      const layer = scene.add
        .tileSprite(width / 2, height - 70 - i * 36, width, 150 + i * 30, TEXTURE_KEYS.fogPatch)
        .setDepth(i === 0 ? 500 : 1290 + i)
        .setTint(fogTint)
        .setAlpha(i === 0 ? this.fogBaseAlpha : this.fogBaseAlpha * 0.55)
        .setScale(1 + i * 0.6, 1 + i * 0.3);
      layer.setVisible(i < 2);
      this.fogLayers.push(layer);
      if (i === 0) this.mainFogLayer = layer;
    }

    // Lightning flash overlay.
    this.flash = scene.add
      .rectangle(0, 0, width, height, 0xffffff)
      .setOrigin(0)
      .setDepth(2000)
      .setAlpha(0);

    this.applyDensity();
  }

  /** The fog bank GameScene tints via `setFogAlpha`. */
  get mainFog(): Phaser.GameObjects.TileSprite | null {
    return this.mainFogLayer;
  }

  applySettings(settings: WeatherSettings): void {
    this.quality = settings.quality;
    this.reducedFlash = settings.reducedFlash;
    this.reducedMotion = settings.reducedMotion;
    this.applyDensity();
  }

  /** Event fog density (null = map base). */
  setFogDensity(density: number | null): void {
    this.fogDensity = density;
  }

  /** Extra wind impulse (prop gust). */
  gust(x: number, durationMs: number, nowMs: number): void {
    this.gustX = x;
    this.gustUntilMs = nowMs + durationMs;
  }

  /** Total horizontal wind in px/s (map base + active event + gusts). */
  windX(nowMs: number, modifiers: EventModifiers | null): number {
    const event = modifiers?.windActive ? modifiers.windX : 0;
    const gust = nowMs < this.gustUntilMs ? this.gustX : 0;
    return this.spec.windX + event + gust;
  }

  update(dtMs: number, nowMs: number, modifiers: EventModifiers | null): void {
    const density = QUALITY_DENSITY[this.quality];
    const wind = this.windX(nowMs, modifiers);
    const raining = this.spec.rain || (modifiers?.rain ?? false);
    const intensity = this.spec.intensity * (modifiers?.rain ? 1.3 : 1);

    if (raining && !this.reducedMotion) {
      this.rain.start();
      this.rain.setFrequency(
        Math.max(6, RAIN_BASE_INTERVAL_MS / Math.max(0.1, intensity * density)),
      );
      this.rain.setParticleSpeed(wind * 0.8 - 15, 900);
    } else this.rain.stop();

    if (this.fireflies) {
      this.fireflies.setFrequency(
        FIREFLY_BASE_INTERVAL_MS / Math.max(0.1, this.spec.intensity * density),
      );
    }

    // Drifting fog banks (event density wins over the map base).
    const fogAlpha = this.fogDensity ?? this.fogBaseAlpha;
    for (let i = 0; i < this.fogLayers.length; i += 1) {
      const layer = this.fogLayers[i];
      if (!layer) continue;
      layer.setVisible(i < Math.round(1 + density * 2));
      layer.setAlpha(i === 0 ? fogAlpha : fogAlpha * 0.5);
      layer.tilePositionX +=
        dtMs * 0.012 * (1 + i * 0.4) + wind * 0.0006 * (1 + i * 0.4) * dtMs * 0.016;
    }

    // Lightning during storms.
    if (this.spec.lightning && raining && !this.reducedMotion && nowMs >= this.nextLightningAtMs) {
      this.nextLightningAtMs =
        nowMs +
        LIGHTNING_MIN_GAP_MS +
        Math.random() * (LIGHTNING_MAX_GAP_MS - LIGHTNING_MIN_GAP_MS);
      this.strike();
    }
  }

  resize(width: number, height: number): void {
    this.flash.setSize(width, height);
    for (const layer of this.fogLayers) layer.setSize(width, layer.height);
  }

  destroy(): void {
    this.rain.destroy();
    this.fireflies?.destroy();
    for (const layer of this.fogLayers) layer.destroy();
    this.flash.destroy();
  }

  private strike(): void {
    const peak = this.reducedFlash ? 0.1 : 0.65;
    this.flash.setAlpha(peak);
    this.flash.scene.tweens.add({
      targets: this.flash,
      alpha: 0,
      duration: this.reducedFlash ? 160 : 260,
      ease: 'Quad.easeOut',
    });
  }

  private applyDensity(): void {
    const density = QUALITY_DENSITY[this.quality];
    this.rain.setFrequency(
      Math.max(6, RAIN_BASE_INTERVAL_MS / Math.max(0.1, this.spec.intensity * density)),
    );
    this.fireflies?.setFrequency(
      FIREFLY_BASE_INTERVAL_MS / Math.max(0.1, this.spec.intensity * density),
    );
  }
}
