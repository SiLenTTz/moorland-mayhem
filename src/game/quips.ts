import { t, type TranslationKey } from '../core/i18n';
import type { Rng } from '../core/rng';

const HIT_QUIPS: readonly TranslationKey[] = [
  'hit.quip.1',
  'hit.quip.2',
  'hit.quip.3',
  'hit.quip.4',
  'hit.quip.5',
  'hit.quip.6',
];

const PERFECT_QUIPS: readonly TranslationKey[] = [
  'hit.perfect.1',
  'hit.perfect.2',
  'hit.perfect.3',
];

const MISS_QUIPS: readonly TranslationKey[] = ['miss.quip.1', 'miss.quip.2', 'miss.quip.3'];

function pick(keys: readonly TranslationKey[], rng: Rng): string {
  const key = keys[rng.int(0, keys.length - 1)] ?? keys[0];
  return key ? t(key) : '';
}

/** Humorous, localized reactions chosen deterministically from the FX random stream. */
export const quips = {
  hit: (rng: Rng): string => pick(HIT_QUIPS, rng),
  perfect: (rng: Rng): string => pick(PERFECT_QUIPS, rng),
  miss: (rng: Rng): string => pick(MISS_QUIPS, rng),
};
