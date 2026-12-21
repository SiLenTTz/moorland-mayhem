/**
 * Color palettes per map + UI palette. Hex strings are shared by Phaser (backgroundColor,
 * setTint via hexToInt) and the DOM overlay (CSS variables set in main.ts).
 */
import type { MapId } from '../config/maps';

export interface MapPalette {
  skyTop: string;
  skyBottom: string;
  sun: string;
  fog: string;
  /** Tints for the grayscale `hill_layer` texture. */
  hillsFar: string;
  hillsNear: string;
  ground: string;
  water: string;
  accent: string;
  /** Tint for the grayscale `reeds` texture. */
  reeds: string;
  cloudTint: string;
  /** Dark overlay used by DOM UI on top of this map. */
  uiOverlay: string;
}

export const MAP_PALETTES: Record<MapId, MapPalette> = {
  // Warm evening light over the bog.
  nebelmoor: {
    skyTop: '#e8a05a',
    skyBottom: '#f3c98b',
    sun: '#fff1c9',
    fog: '#d9c3a8',
    hillsFar: '#8a7f6a',
    hillsNear: '#5c5a45',
    ground: '#3f4a33',
    water: '#7d8f86',
    accent: '#d9713c',
    reeds: '#8c7a4b',
    cloudTint: '#f7d9b3',
    uiOverlay: '#2a221c',
  },
  // Cool grey-blue storm light.
  sturmklippen: {
    skyTop: '#6b7b8c',
    skyBottom: '#9aa7b3',
    sun: '#dfe6ec',
    fog: '#b4bec7',
    hillsFar: '#6a7580',
    hillsNear: '#434c56',
    ground: '#31383f',
    water: '#4f6b7a',
    accent: '#7fb0c9',
    reeds: '#6b7a6e',
    cloudTint: '#cfd7de',
    uiOverlay: '#1b2027',
  },
  // Night: teal and violet.
  mondbruch: {
    skyTop: '#0f1b33',
    skyBottom: '#1e3a52',
    sun: '#bff2ff',
    fog: '#2a4d5e',
    hillsFar: '#243a52',
    hillsNear: '#16212f',
    ground: '#0f1620',
    water: '#1b6b78',
    accent: '#5ee1d0',
    reeds: '#3f5a66',
    cloudTint: '#3a5a72',
    uiOverlay: '#0b1220',
  },
};

export const UI_PALETTE = {
  background: '#141d1a',
  surface: '#1f2b26',
  surfaceAlt: '#273630',
  border: '#3a4d44',
  text: '#e9f1ec',
  textMuted: '#9db0a6',
  primary: '#5ee1d0',
  accent: '#e0a83c',
  danger: '#e2574a',
  success: '#6fd38a',
  warning: '#f0c341',
  violet: '#8a6cf0',
} as const;

export type UiPalette = typeof UI_PALETTE;

/** '#rrggbb' → 0xrrggbb for Phaser tints/fills. */
export function hexToInt(hex: string): number {
  return Number.parseInt(hex.replace('#', ''), 16);
}
