/**
 * Player settings (audio, video, accessibility, keybindings).
 * Persistence goes through `SaveStore` (implemented by save.ts) so this module never
 * touches localStorage directly. Changes are broadcast via `settings:changed`.
 */
import { appEvents, type Listener, type Unsubscribe } from './events';
import type { SaveData } from './save';

export type Quality = 'low' | 'medium' | 'high';
export const QUALITY_LEVELS: readonly Quality[] = ['low', 'medium', 'high'];

export type LanguageSetting = 'auto' | 'de' | 'en';
export const LANGUAGE_SETTINGS: readonly LanguageSetting[] = ['auto', 'de', 'en'];

export const CROSSHAIR_COLORS = ['green', 'cyan', 'yellow', 'magenta', 'white'] as const;
export type CrosshairColor = (typeof CROSSHAIR_COLORS)[number];

export const CROSSHAIR_SIZE_MIN = 24;
export const CROSSHAIR_SIZE_MAX = 72;
export const CROSSHAIR_SIZE_DEFAULT = 48;

export interface Volumes {
  master: number;
  music: number;
  sfx: number;
  ambience: number;
}

/** KeyboardEvent.code values, e.g. 'KeyR', 'Escape', 'Space'. */
export interface Keybindings {
  reload: string;
  pause: string;
}

export interface Settings {
  volumes: Volumes;
  fullscreen: boolean;
  quality: Quality;
  /** 0–1 */
  screenshake: number;
  /** 0–1 */
  particleDensity: number;
  /** Crosshair diameter in px (CROSSHAIR_SIZE_MIN..MAX). */
  crosshairSize: number;
  crosshairColor: CrosshairColor;
  colorblindMode: boolean;
  highContrastHits: boolean;
  reducedMotion: boolean;
  reducedFlash: boolean;
  language: LanguageSetting;
  keybindings: Keybindings;
}

export const DEFAULT_SETTINGS: Readonly<Settings> = {
  volumes: { master: 0.8, music: 0.6, sfx: 0.8, ambience: 0.5 },
  fullscreen: false,
  quality: 'high',
  screenshake: 1,
  particleDensity: 1,
  crosshairSize: CROSSHAIR_SIZE_DEFAULT,
  crosshairColor: 'green',
  colorblindMode: false,
  highContrastHits: false,
  reducedMotion: false,
  reducedFlash: false,
  language: 'auto',
  keybindings: { reload: 'KeyR', pause: 'Escape' },
};

export type SettingsPatch = Partial<Omit<Settings, 'volumes' | 'keybindings'>> & {
  volumes?: Partial<Volumes>;
  keybindings?: Partial<Keybindings>;
};

export interface SettingsChangedEvent {
  settings: Settings;
  previous: Settings;
}
export type SettingsChangedListener = Listener<SettingsChangedEvent>;

/** Storage backend used to persist settings inside the savegame. */
export interface SaveStore {
  load(): SaveData;
  write(save: SaveData): void;
}

const clamp = (value: number, min: number, max: number): number =>
  Math.min(max, Math.max(min, value));
const clamp01 = (value: number): number => clamp(value, 0, 1);
const isPlainObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);
const num = (value: unknown, fallback: number): number =>
  typeof value === 'number' && Number.isFinite(value) ? value : fallback;
const bool = (value: unknown, fallback: boolean): boolean =>
  typeof value === 'boolean' ? value : fallback;
const str = (value: unknown, fallback: string): string =>
  typeof value === 'string' && value.length > 0 ? value : fallback;
const oneOf = <T extends string>(value: unknown, options: readonly T[], fallback: T): T =>
  typeof value === 'string' && (options as readonly string[]).includes(value)
    ? (value as T)
    : fallback;

/** Coerce arbitrary (loaded) data into a valid Settings object. */
export function sanitizeSettings(raw: unknown): Settings {
  const r = isPlainObject(raw) ? raw : {};
  const v = isPlainObject(r.volumes) ? r.volumes : {};
  const k = isPlainObject(r.keybindings) ? r.keybindings : {};
  const d = DEFAULT_SETTINGS;
  return {
    volumes: {
      master: clamp01(num(v.master, d.volumes.master)),
      music: clamp01(num(v.music, d.volumes.music)),
      sfx: clamp01(num(v.sfx, d.volumes.sfx)),
      ambience: clamp01(num(v.ambience, d.volumes.ambience)),
    },
    fullscreen: bool(r.fullscreen, d.fullscreen),
    quality: oneOf(r.quality, QUALITY_LEVELS, d.quality),
    screenshake: clamp01(num(r.screenshake, d.screenshake)),
    particleDensity: clamp01(num(r.particleDensity, d.particleDensity)),
    crosshairSize: clamp(
      num(r.crosshairSize, d.crosshairSize),
      CROSSHAIR_SIZE_MIN,
      CROSSHAIR_SIZE_MAX,
    ),
    crosshairColor: oneOf(r.crosshairColor, CROSSHAIR_COLORS, d.crosshairColor),
    colorblindMode: bool(r.colorblindMode, d.colorblindMode),
    highContrastHits: bool(r.highContrastHits, d.highContrastHits),
    reducedMotion: bool(r.reducedMotion, d.reducedMotion),
    reducedFlash: bool(r.reducedFlash, d.reducedFlash),
    language: oneOf(r.language, LANGUAGE_SETTINGS, d.language),
    keybindings: {
      reload: str(k.reload, d.keybindings.reload),
      pause: str(k.pause, d.keybindings.pause),
    },
  };
}

let store: SaveStore | null = null;
let current: Settings = DEFAULT_SETTINGS;

/** Load settings from the save store once at boot. Returns the effective settings. */
export function initSettings(saveStore: SaveStore): Settings {
  store = saveStore;
  current = sanitizeSettings(saveStore.load().settings);
  return current;
}

export function getSettings(): Settings {
  return current;
}

/** Merge a patch, persist it and broadcast `settings:changed`. */
export function updateSettings(patch: SettingsPatch): Settings {
  const previous = current;
  current = sanitizeSettings({
    ...previous,
    ...patch,
    volumes: { ...previous.volumes, ...patch.volumes },
    keybindings: { ...previous.keybindings, ...patch.keybindings },
  });
  if (store) {
    const save = store.load();
    save.settings = current;
    store.write(save);
  }
  appEvents.emit('settings:changed', { settings: current, previous });
  return current;
}

export function onSettingsChanged(listener: SettingsChangedListener): Unsubscribe {
  return appEvents.on('settings:changed', listener);
}

/** Convenience: resolve the language setting ('auto' → browser language) without i18n import. */
export function isAutoLanguage(settings: Settings): boolean {
  return settings.language === 'auto';
}
