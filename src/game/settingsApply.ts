/**
 * Runtime application of user settings (pure helpers, no Phaser import so they stay
 * unit-testable): particle density incl. quality level, slow-motion gate for reduced motion,
 * colorblind-safe crosshair/hit-marker colors, high-contrast hit markers and the mapping of
 * keybindings (DOM `KeyboardEvent.code`) to Phaser key codes.
 */
import { type CrosshairColor, type Quality, type Settings } from '../core/settings';

/** Quality level scales the user's particle density (low = half the particles). */
export const QUALITY_PARTICLE_FACTOR: Readonly<Record<Quality, number>> = {
  low: 0.5,
  medium: 0.8,
  high: 1,
};
export const MAX_PARTICLE_DENSITY = 2;

export function particleDensityFor(settings: Settings): number {
  const density = settings.particleDensity * QUALITY_PARTICLE_FACTOR[settings.quality];
  return Math.max(0, Math.min(MAX_PARTICLE_DENSITY, density));
}

/** Slow motion (time rift, props, slowmo targets) is disabled with reduced motion. */
export function slowmoAllowed(settings: Settings): boolean {
  return !settings.reducedMotion;
}

export const CROSSHAIR_TINTS: Readonly<Record<CrosshairColor, number>> = {
  green: 0x4ade80,
  cyan: 0x22d3ee,
  yellow: 0xfacc15,
  magenta: 0xe879f9,
  white: 0xffffff,
};
/** Colorblind mode forces a high-contrast orange reticle that reads on every moor palette. */
export const COLORBLIND_CROSSHAIR_TINT = 0xffb000;

export function crosshairTint(settings: Settings): number {
  if (settings.colorblindMode) return COLORBLIND_CROSSHAIR_TINT;
  return CROSSHAIR_TINTS[settings.crosshairColor] ?? CROSSHAIR_TINTS.green;
}

export interface HitMarkerStyle {
  readonly color: number;
  readonly width: number;
}
/** Colorblind-safe pair: orange = hit, blue = perfect (instead of white/pale yellow). */
export const COLORBLIND_HIT_COLOR = 0xffb000;
export const COLORBLIND_PERFECT_COLOR = 0x3aa0ff;
export const HIGH_CONTRAST_WIDTH_FACTOR = 1.6;

export function hitMarkerStyle(perfect: boolean, settings: Settings): HitMarkerStyle {
  const color = settings.colorblindMode
    ? perfect
      ? COLORBLIND_PERFECT_COLOR
      : COLORBLIND_HIT_COLOR
    : perfect
      ? 0xfff1c2
      : 0xffffff;
  const width = (perfect ? 4 : 3) * (settings.highContrastHits ? HIGH_CONTRAST_WIDTH_FACTOR : 1);
  return { color, width };
}

const NAMED_KEY_CODES: Readonly<Record<string, number>> = {
  Escape: 27,
  Space: 32,
  Enter: 13,
  NumpadEnter: 13,
  Tab: 9,
  Backspace: 8,
  ShiftLeft: 16,
  ShiftRight: 16,
  ControlLeft: 17,
  ControlRight: 17,
  AltLeft: 18,
  AltRight: 18,
  ArrowLeft: 37,
  ArrowUp: 38,
  ArrowRight: 39,
  ArrowDown: 40,
  Minus: 189,
  Equal: 187,
  Comma: 188,
  Period: 190,
  Slash: 191,
  Semicolon: 186,
  Quote: 222,
  BracketLeft: 219,
  BracketRight: 221,
  Backslash: 220,
  Backquote: 192,
};

/** Numeric key code (Phaser.Input.Keyboard.KeyCodes values) for a `KeyboardEvent.code`; null if unsupported. */
export function keyCodeForBinding(code: string): number | null {
  if (/^Key[A-Z]$/.test(code)) return code.charCodeAt(3);
  if (/^Digit[0-9]$/.test(code)) return code.charCodeAt(5);
  if (/^Numpad[0-9]$/.test(code)) return 96 + Number(code.charAt(6));
  const fn = /^F([1-9]|1[0-2])$/.exec(code);
  // Phaser KeyCodes: F1 = 112 … F12 = 123.
  if (fn) return 111 + Number(fn[1]);
  return NAMED_KEY_CODES[code] ?? null;
}

export interface KeyLike {
  on(event: string, handler: () => void): unknown;
}

export interface RoundKeyHandlers {
  reload: () => void;
  pause: () => void;
}

/** Event Phaser `Key` objects emit on key down. This is Phaser's `Events.DOWN`
 * constant ('down') – NOT 'keydown', which is the KeyboardPlugin's DOM-level event. */
export const KEY_DOWN_EVENT = 'down';

/** Binds reload + pause to the configured keybindings; unknown codes are skipped. */
export function bindRoundKeys<K extends KeyLike>(
  keyboard: { addKey(code: number): K },
  settings: Settings,
  handlers: RoundKeyHandlers,
): K[] {
  const plan: ReadonlyArray<readonly [string, () => void]> = [
    [settings.keybindings.reload, handlers.reload],
    [settings.keybindings.pause, handlers.pause],
  ];
  const bound: K[] = [];
  for (const [code, handler] of plan) {
    const keyCode = keyCodeForBinding(code);
    if (keyCode === null) continue;
    const key = keyboard.addKey(keyCode);
    key.on(KEY_DOWN_EVENT, handler);
    bound.push(key);
  }
  return bound;
}
