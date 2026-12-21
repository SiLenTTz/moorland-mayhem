import { RANK_ORDER, RANK_THRESHOLDS, type Rank } from '../../config/balancing';

export interface RankProgress {
  readonly rank: Rank;
  readonly next: Rank | null;
  readonly nextThreshold: number | null;
  /** 0..1 progress towards the next threshold. */
  readonly progress: number;
}

/** Highest rank (default balancing thresholds D…SSS) whose threshold is <= score. */
export function rankFor(score: number): Rank;
/** Same with custom thresholds; works for any string rank set regardless of key order. */
export function rankFor<T extends string>(
  score: number,
  thresholds: Readonly<Record<T, number>>,
): T;
export function rankFor(score: number, thresholds?: Readonly<Record<string, number>>): string {
  const safe = Math.max(0, Math.floor(score));
  if (thresholds === undefined) {
    let result: Rank = RANK_ORDER[0];
    for (const rank of RANK_ORDER) {
      if (safe >= RANK_THRESHOLDS[rank]) result = rank;
    }
    return result;
  }
  const entries = Object.entries(thresholds).sort((a, b) => a[1] - b[1]);
  const first = entries[0];
  let result = first ? first[0] : '';
  for (const [rank, threshold] of entries) {
    if (safe >= threshold) result = rank;
  }
  return result;
}

/** Rank plus information about the next threshold (used by the results screen). */
export function rankProgress(
  score: number,
  thresholds: Readonly<Record<Rank, number>> = RANK_THRESHOLDS,
): RankProgress {
  const rank = rankFor(score);
  const index = RANK_ORDER.indexOf(rank);
  const next = RANK_ORDER[index + 1] ?? null;
  const currentThreshold = thresholds[rank];
  const nextThreshold = next ? thresholds[next] : null;
  const progress =
    nextThreshold === null || next === null
      ? 1
      : Math.max(
          0,
          Math.min(1, (score - currentThreshold) / Math.max(1, nextThreshold - currentThreshold)),
        );
  return { rank, next, nextThreshold, progress };
}

/** Rank badge label (e.g. for "SSS"). */
export function rankLabel(rank: Rank): string {
  return rank;
}
