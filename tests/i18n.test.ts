import { describe, expect, it } from 'vitest';
import { appEvents } from '../src/core/events';
import {
  detectLanguage,
  getLanguage,
  interpolate,
  onLanguageChanged,
  resolveLanguage,
  setLanguage,
  t,
  translate,
  type Language,
  type TranslationKey,
} from '../src/core/i18n';
import { de } from '../src/core/locales/de';
import { en } from '../src/core/locales/en';

describe('i18n', () => {
  it("detects 'en' for en-US", () => {
    expect(detectLanguage({ language: 'en-US', languages: ['en-US', 'en'] })).toBe('en');
  });

  it("detects 'de' for de-DE and de-AT", () => {
    expect(detectLanguage({ language: 'de-DE', languages: ['de-DE', 'de'] })).toBe('de');
    expect(detectLanguage({ language: 'de-AT' })).toBe('de');
  });

  it("falls back to 'de' for unsupported languages", () => {
    expect(detectLanguage({ language: 'fr', languages: ['fr'] })).toBe('de');
    expect(detectLanguage({ language: 'ja-JP' })).toBe('de');
  });

  it("falls back to 'de' without navigator data", () => {
    expect(detectLanguage({})).toBe('de');
    expect(detectLanguage({ languages: [] })).toBe('de');
  });

  it('uses secondary browser languages when the primary is unsupported', () => {
    expect(detectLanguage({ language: 'fr', languages: ['fr', 'en-GB'] })).toBe('en');
  });

  it('resolves the language setting (auto → de in a node test env)', () => {
    expect(resolveLanguage('de')).toBe('de');
    expect(resolveLanguage('en')).toBe('en');
    expect(['de', 'en']).toContain(resolveLanguage('auto'));
  });

  it('returns the key for missing entries', () => {
    expect(translate('de', 'nope.missing' as TranslationKey)).toBe('nope.missing');
    expect(translate('en', 'nope.missing' as TranslationKey)).toBe('nope.missing');
  });

  it('falls back en → de → key and de → key', () => {
    const dicts = { de: { title: 'Moor' }, en: {} } as const;
    expect(translate('en', 'title', undefined, dicts)).toBe('Moor');
    expect(translate('en', 'other', undefined, dicts)).toBe('other');
    const onlyEn = { de: {}, en: { title: 'Moor' } } as const;
    expect(translate('de', 'title', undefined, onlyEn)).toBe('title');
  });

  it('interpolates {name} placeholders and leaves unknown ones untouched', () => {
    expect(interpolate('{amount} rounds, {key} to reload', { amount: 6, key: 'R' })).toBe(
      '6 rounds, R to reload',
    );
    expect(interpolate('{a}{b}', { a: 1 })).toBe('1{b}');
    expect(interpolate('plain', { a: 1 })).toBe('plain');
  });

  it('t() uses the current language and params', () => {
    setLanguage('de');
    expect(t('common.back')).toBe('Zurück');
    expect(t('howto.ammo', { amount: 6 })).toBe(interpolate(de['howto.ammo'], { amount: 6 }));
    expect(t('howto.ammo', { amount: 6 })).toContain('6');
    expect(t('howto.ammo', { amount: 6 })).not.toContain('{amount}');
    setLanguage('en');
    expect(t('common.back')).toBe('Back');
    expect(t('howto.ammo', { amount: 6 })).toBe(interpolate(en['howto.ammo'], { amount: 6 }));
    setLanguage('de');
  });

  it('emits language:changed only on actual changes', () => {
    const seen: Language[] = [];
    const off = onLanguageChanged(({ language }) => seen.push(language));
    setLanguage('en');
    setLanguage('en');
    setLanguage('de');
    off();
    setLanguage('en');
    expect(seen).toEqual(['en', 'de']);
    expect(appEvents.listenerCount('language:changed')).toBe(0);
    expect(getLanguage()).toBe('en');
    setLanguage('de');
  });

  it('en dictionary covers every de key with a non-empty string', () => {
    const keys = Object.keys(de) as TranslationKey[];
    expect(keys.length).toBeGreaterThan(80);
    for (const key of keys) {
      expect(typeof en[key], key).toBe('string');
      expect(en[key].length, key).toBeGreaterThan(0);
    }
    expect(Object.keys(en).sort()).toEqual([...keys].sort());
  });
});
