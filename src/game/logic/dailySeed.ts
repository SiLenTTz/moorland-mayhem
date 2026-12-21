/** Daily challenge seed: deterministic per calendar day (local time). Pure, no Phaser. */
import { hashString } from '../../core/rng';

const pad = (value: number): string => String(value).padStart(2, '0');

/** 'YYYY-MM-DD' of the given local date. */
export function dateToDailySeed(date: Date): string {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

/** Deterministic uint32 seed derived from the daily seed string. */
export function dailySeedNumber(date: Date): number {
  return hashString(dateToDailySeed(date));
}

/** Convenience: today's seed string. */
export function todayDailySeed(now: Date = new Date()): string {
  return dateToDailySeed(now);
}
