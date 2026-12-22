/** Locale-aware number/date/key formatting for the meta screens (pure, no DOM). */
import { getLanguage, t } from '../core/i18n';

function locale(): string {
  return getLanguage() === 'en' ? 'en-GB' : 'de-DE';
}

/** 1234 → "1.234" (de) / "1,234" (en). */
export function formatNumber(value: number): string {
  return Math.round(Number.isFinite(value) ? value : 0).toLocaleString(locale());
}

/** 820 → "0,82 s" (two decimals, locale-aware). */
export function formatSeconds(ms: number): string {
  const value = Number.isFinite(ms) ? ms : 0;
  return `${(value / 1000).toLocaleString(locale(), {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })} s`;
}

/** 0.456 → "46 %". */
export function formatPercent(fraction: number): string {
  const clamped = Number.isFinite(fraction) ? Math.min(1, Math.max(0, fraction)) : 0;
  return `${Math.round(clamped * 100)}\u00a0%`;
}

/** ISO date → local short date; falls back to the first ten characters. */
export function formatDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso.slice(0, 10);
  return new Intl.DateTimeFormat(locale(), {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  }).format(date);
}

/** Play time in ms → "3 h 12 min" / "45 min" (translated). */
export function formatDuration(ms: number): string {
  const totalMinutes = Math.max(0, Math.floor(ms / 60_000));
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  return hours > 0
    ? t('views.stats.hours', { h: hours, m: minutes })
    : t('views.stats.minutes', { m: minutes });
}

const KEY_LABELS: Readonly<Record<string, string>> = {
  Escape: 'Esc',
  Space: '␣',
  ShiftLeft: 'Shift ⇧',
  ShiftRight: 'Shift ⇧',
  ControlLeft: 'Ctrl',
  ControlRight: 'Ctrl',
  AltLeft: 'Alt',
  AltRight: 'Alt',
  Tab: 'Tab',
  Enter: '⏎',
  Backspace: '⌫',
  ArrowUp: '↑',
  ArrowDown: '↓',
  ArrowLeft: '←',
  ArrowRight: '→',
};

/** KeyboardEvent.code → short label ("KeyR" → "R", "Digit3" → "3", "Escape" → "Esc"). */
export function keyLabel(code: string): string {
  const known = KEY_LABELS[code];
  if (known) return known;
  if (/^Key[A-Z]$/.test(code)) return code.slice(3);
  if (/^(Digit|Numpad)[0-9]$/.test(code)) return code.slice(-1);
  return code || '—';
}

/** Maps a value to the 0..1 range used by percent sliders. */
export function toFraction(value: number, min: number, max: number): number {
  if (max <= min) return 0;
  return Math.min(1, Math.max(0, (value - min) / (max - min)));
}
