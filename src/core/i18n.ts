/**
 * i18n: German (base) + English dictionaries, browser detection and interpolation.
 * Lookup: current language → de → key name (PLAN fallback rule).
 */
import { de } from './locales/de';
import { en } from './locales/en';
import { appEvents, type Listener, type Unsubscribe } from './events';
import type { LanguageSetting } from './settings';

export type Language = 'de' | 'en';
export type TranslationKey = keyof typeof de;
export type Params = Record<string, string | number>;
export type Dictionary = Readonly<Record<string, string>>;
export type Dictionaries = Readonly<Record<Language, Dictionary>>;

export const DEFAULT_LANGUAGE: Language = 'de';
export const DICTIONARIES: Dictionaries = { de, en };

export interface LanguageSource {
  language?: string;
  languages?: readonly string[];
}

function navigatorSource(): LanguageSource {
  return typeof navigator === 'undefined' ? {} : navigator;
}

/** Pick de/en from browser language tags; everything else falls back to de. */
export function detectLanguage(source: LanguageSource = navigatorSource()): Language {
  const candidates = [...(source.languages ?? []), ...(source.language ? [source.language] : [])];
  for (const tag of candidates) {
    const code = tag.trim().toLowerCase();
    if (code === 'de' || code.startsWith('de-')) return 'de';
    if (code === 'en' || code.startsWith('en-')) return 'en';
  }
  return DEFAULT_LANGUAGE;
}

/** Replace `{name}` placeholders; unknown names are left untouched. */
export function interpolate(template: string, params?: Params): string {
  if (!params) return template;
  return template.replace(/\{(\w+)\}/g, (match, name: string) =>
    name in params ? String(params[name]) : match,
  );
}

/** Translate a key for a language. Missing → de → key name. */
export function translate(
  lang: Language,
  key: string,
  params?: Params,
  dicts: Dictionaries = DICTIONARIES,
): string {
  const template = dicts[lang][key] ?? dicts[DEFAULT_LANGUAGE][key] ?? key;
  return interpolate(template, params);
}

let current: Language = DEFAULT_LANGUAGE;

export function getLanguage(): Language {
  return current;
}

/** Switch language; emits `language:changed` only when the language actually changes. */
export function setLanguage(lang: Language): Language {
  if (lang !== current) {
    const previous = current;
    current = lang;
    appEvents.emit('language:changed', { language: lang, previous });
  }
  return current;
}

/** 'auto' → browser language. */
export function resolveLanguage(setting: LanguageSetting): Language {
  return setting === 'auto' ? detectLanguage() : setting;
}

export function initLanguage(setting: LanguageSetting): Language {
  return setLanguage(resolveLanguage(setting));
}

/** Translate in the current language. */
export function t(key: TranslationKey, params?: Params): string {
  return translate(current, key, params);
}

export type LanguageChangedListener = Listener<AppEventsLanguageChanged>;
export interface AppEventsLanguageChanged {
  language: Language;
  previous: Language;
}

export function onLanguageChanged(listener: LanguageChangedListener): Unsubscribe {
  return appEvents.on('language:changed', listener);
}
