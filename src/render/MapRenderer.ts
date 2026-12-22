/**
 * MapRenderer – builds the parallax scenery of a map from its `parallax` layer specs
 * (sky → sun/moon → far hills → near hills → mid → water → front reeds → foreground)
 * and animates it: swaying vegetation, water sparkle, drifting reeds, lighthouse beam,
 * moon pulse and glowing plants. Textures are generated once per map (`landscape.ts`).
 */
import * as Phaser from 'phaser';
import type { MapConfig, ParallaxLayerId } from '../config/maps';
import { parallaxDepth } from '../config/maps';
import { hexToInt, MAP_PALETTES } from '../render/palette';
import {
  drawForeground,
  drawHillsFar,
  drawHillsNear,
  drawMidLayer,
  drawProp,
  drawReedsFront,
  drawSingleReed,
  drawSunDisc,
  drawWater,
  LAND_REED_HEIGHT,
  LAND_REED_WIDTH,
  LAND_SUN_SIZE,
  LAND_TILE_WIDTH,
  landscapeTextureKey,
} from './shapes/landscape';
import { TEXTURE_KEYS } from '../render/textures';

type Drawer = (g: Phaser.GameObjects.Graphics) => void;

interface Sway {
  readonly image: Phaser.GameObjects.Image;
  readonly phase: number;
  readonly strength: number;
}

interface Pulser {
  readonly obj: Pulsable;
  readonly base: number;
  readonly amplitude: number;
  readonly speed: number;
  readonly phase: number;
}

function ensureTexture(
  scene: Phaser.Scene,
  key: string,
  width: number,
  height: number,
  draw: Drawer,
): void {
  if (scene.textures.exists(key)) return;
  const g = scene.make.graphics({ x: 0, y: 0 });
  draw(g);
  g.generateTexture(key, width, height);
  g.destroy();
}

/** Generates all landscape textures for a map (idempotent). */
export function ensureLandscapeTextures(scene: Phaser.Scene, map: MapConfig): void {
  const id = map.id;
  ensureTexture(scene, landscapeTextureKey(id, 'sun'), LAND_SUN_SIZE, LAND_SUN_SIZE, (g) =>
    drawSunDisc(g, id),
  );
  ensureTexture(scene, landscapeTextureKey(id, 'hillsFar'), LAND_TILE_WIDTH, 160, (g) =>
    drawHillsFar(g, id),
  );
  ensureTexture(scene, landscapeTextureKey(id, 'hillsNear'), LAND_TILE_WIDTH, 160, (g) =>
    drawHillsNear(g, id),
  );
  ensureTexture(scene, landscapeTextureKey(id, 'mid'), LAND_TILE_WIDTH, 220, (g) =>
    drawMidLayer(g, id),
  );
  ensureTexture(scene, landscapeTextureKey(id, 'water'), 256, 64, (g) => drawWater(g, id));
  ensureTexture(scene, landscapeTextureKey(id, 'reeds'), LAND_TILE_WIDTH, 120, (g) =>
    drawReedsFront(g, id),
  );
  ensureTexture(scene, landscapeTextureKey(id, 'fg'), LAND_TILE_WIDTH, 100, (g) =>
    drawForeground(g, id),
  );
  ensureTexture(scene, landscapeTextureKey(id, 'reed'), LAND_REED_WIDTH, LAND_REED_HEIGHT, (g) =>
    drawSingleReed(g, id),
  );
}

type Pulsable = Phaser.GameObjects.Image | Phaser.GameObjects.TileSprite;

export class MapRenderer {
  private readonly swayers: Sway[] = [];
  private readonly pulsers: Pulser[] = [];
  private readonly tiles: {
    readonly tile: Phaser.GameObjects.TileSprite;
    readonly drift: number;
    readonly speed: number;
  }[] = [];
  private readonly objects: Phaser.GameObjects.GameObject[] = [];
  private waves: Phaser.GameObjects.TileSprite | null = null;
  private beam: Phaser.GameObjects.Image | null = null;
  private width = 1280;
  private height = 720;

  constructor(
    private readonly scene: Phaser.Scene,
    readonly map: MapConfig,
    private readonly rng: { range: (min: number, max: number) => number },
  ) {}

  /** `density` (settings.quality) scales the number of single reeds / glowing plants. */
  build(width: number, height: number, density = 1): void {
    this.width = width;
    this.height = height;
    const map = this.map;
    const palette = MAP_PALETTES[map.id];
    ensureLandscapeTextures(this.scene, map);

    // Sky gradient.
    const sky = this.scene.add.graphics().setDepth(this.depth('sky'));
    const top = hexToInt(palette.skyTop);
    const bottom = hexToInt(palette.skyBottom);
    sky.fillGradientStyle(top, top, bottom, bottom, 1);
    sky.fillRect(0, 0, width, height);
    this.objects.push(sky);

    // Sun / moon.
    const sun = this.scene.add
      .image(width * 0.7, height * 0.22, landscapeTextureKey(map.id, 'sun'))
      .setDepth(this.depth('sun'));
    if (map.id === 'mondbruch') sun.setScale(1.3).setAlpha(0.95);
    else if (map.id === 'sturmklippen') sun.setAlpha(0.35);
    else sun.setPosition(width * 0.74, height * 0.34).setScale(1.15);
    this.objects.push(sun);
    if (map.id === 'mondbruch') this.addPulser(sun, 0.85, 0.12, 0.0008);

    // Hills (far + near) – tinted tile layers.
    this.addTile('hillsFar', height - 110, 160, 0.9, 1, 1);
    this.addTile('hillsNear', height - 60, 160, 1, 1.25, 1.1);

    // Mid layer: huts / fences / glowing plants (ground strip at the bottom).
    this.addTile('mid', height - 110, 220, 1, 1, 1);

    // Water band with sparkle, plus a second wave layer on the coast.
    const water = this.addTile('water', height - 50, 64, 0.9, 1, 1);
    this.addPulser(water.tile, 0.75, 0.2, 0.003);
    if (map.id === 'sturmklippen') {
      this.waves = this.scene.add
        .tileSprite(width / 2, height - 56, width, 64, landscapeTextureKey(map.id, 'water'))
        .setDepth(this.depth('water') + 1)
        .setAlpha(0.45)
        .setTint(0xffffff);
      this.objects.push(this.waves);
    }

    // Glowing plants (mondbruch): pulsing accent dots along the mid ground line.
    if (map.id === 'mondbruch') {
      const count = Math.round(10 * density);
      for (let i = 0; i < count; i += 1) {
        const glow = this.scene.add
          .image(
            this.rng.range(20, width - 20),
            height - this.rng.range(34, 60),
            TEXTURE_KEYS.particleStar,
          )
          .setDepth(this.depth('water') + 2)
          .setTint(hexToInt(palette.accent))
          .setScale(this.rng.range(0.3, 0.6));
        this.objects.push(glow);
        this.addPulser(glow, 0.55, 0.4, this.rng.range(0.0015, 0.003));
      }
    }

    // Lighthouse beam (sturmklippen): sweeping wedge anchored at the lamp.
    if (map.id === 'sturmklippen') {
      ensureTexture(this.scene, landscapeTextureKey(map.id, 'beam'), 220, 60, (g) => {
        g.fillStyle(hexToInt('#fff1c9'), 0.28);
        g.fillPoints(
          [
            { x: 0, y: 26 },
            { x: 220, y: 0 },
            { x: 220, y: 60 },
            { x: 0, y: 34 },
          ],
          true,
          true,
        );
      });
      this.beam = this.scene.add
        .image(500 * 1.0, height - 89, landscapeTextureKey(map.id, 'beam'))
        .setOrigin(0, 0.5)
        .setDepth(this.depth('hillsNear') + 1)
        .setAlpha(0.8);
      this.objects.push(this.beam);
    }

    // Front reeds (tile layer above the targets → partial cover) + single swaying reeds.
    const reeds = this.addTile('reeds', height - 50, 120, 0.92, 1, 1);
    void reeds;
    const reedCount = Math.round(16 * density);
    for (let i = 0; i < reedCount; i += 1) {
      const reed = this.scene.add
        .image(
          (i + 0.5) * (width / Math.max(1, reedCount)) + this.rng.range(-18, 18),
          height - this.rng.range(10, 26),
          landscapeTextureKey(map.id, 'reed'),
        )
        .setOrigin(0.5, 1)
        .setDepth(this.depth('reeds') + 1)
        .setScale(this.rng.range(0.9, 1.7));
      this.objects.push(reed);
      this.swayers.push({
        image: reed,
        phase: this.rng.range(0, Math.PI * 2),
        strength: this.rng.range(0.6, 1),
      });
    }

    // Very foreground blades.
    this.addTile('foreground', height - 50, 100, 1, 1, 1);
  }

  /** Wind/drift animation. `windX` in px/s (positive = to the right). */
  update(_dtMs: number, timeMs: number, windX: number): void {
    const wind = Phaser.Math.Clamp(windX / 120, -1.5, 1.5);
    for (const { tile, drift, speed } of this.tiles)
      tile.tilePositionX += speed * (0.012 + wind * 0.05 * drift) * 16.6;
    for (const sway of this.swayers)
      sway.image.rotation =
        Math.sin(timeMs * 0.0013 + sway.phase) * 0.05 * sway.strength + wind * 0.12 * sway.strength;
    for (const pulser of this.pulsers)
      pulser.obj.setAlpha(
        pulser.base + Math.sin(timeMs * pulser.speed + pulser.phase) * pulser.amplitude,
      );
    if (this.waves) {
      this.waves.tilePositionX -= 0.9 + Math.abs(wind) * 2;
      this.waves.y = this.height - 56 + Math.sin(timeMs * 0.002) * 4;
    }
    if (this.beam) this.beam.rotation = Math.sin(timeMs * 0.00045) * 0.55;
  }

  resize(width: number, height: number): void {
    if (width === this.width && height === this.height) return;
    const dx = width / this.width;
    const dy = height / this.height;
    this.width = width;
    this.height = height;
    for (const obj of this.objects) {
      if ('x' in obj && typeof obj.x === 'number') obj.x *= dx;
      if ('y' in obj && typeof obj.y === 'number') obj.y *= dy;
    }
    for (const { tile } of this.tiles) tile.setSize(width, tile.height);
    if (this.waves) this.waves.setSize(width, this.waves.height);
  }

  destroy(): void {
    for (const obj of this.objects) obj.destroy();
    this.objects.length = 0;
    this.tiles.length = 0;
    this.swayers.length = 0;
    this.pulsers.length = 0;
    this.waves = null;
    this.beam = null;
  }

  /** Depth of a layer spec, falling back to the shared table. */
  depth(layer: ParallaxLayerId): number {
    return parallaxDepth(this.map, layer);
  }

  private addTile(
    layer: ParallaxLayerId,
    y: number,
    textureHeight: number,
    alpha: number,
    scaleX: number,
    scaleY: number,
  ): { tile: Phaser.GameObjects.TileSprite; drift: number; speed: number } {
    const spec = this.map.parallax.find((entry) => entry.id === layer);
    const tile = this.scene.add
      .tileSprite(
        this.width / 2,
        y,
        this.width,
        textureHeight,
        landscapeTextureKey(this.map.id, layer),
      )
      .setDepth(this.depth(layer))
      .setAlpha(alpha)
      .setScale(scaleX, scaleY);
    this.objects.push(tile);
    const entry = { tile, drift: spec?.drift ?? 0, speed: 1 + (spec?.drift ?? 0) };
    this.tiles.push(entry);
    return entry;
  }

  private addPulser(obj: Pulsable, base: number, amplitude: number, speed: number): void {
    this.pulsers.push({ obj, base, amplitude, speed, phase: this.rng.range(0, Math.PI * 2) });
  }
}

/** Generates the sprite texture of a prop (if missing) and returns its display size. */
export function ensurePropTexture(
  scene: Phaser.Scene,
  id: string,
  look: Parameters<typeof drawProp>[1],
): { width: number; height: number } {
  const size = { width: Math.max(24, Math.round(look.size * 0.9)), height: look.size };
  ensureTexture(scene, `prop_${id}`, size.width, size.height, (g) => {
    drawProp(g, look);
  });
  return size;
}
