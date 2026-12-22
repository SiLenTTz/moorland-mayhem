/** Round results: counting score, rank badge, XP/coins/level, unlocks, placement, stats, feather rain. */
import { ACHIEVEMENT_BY_ID } from '../config/achievements';
import type { Rank } from '../config/balancing';
import { CHALLENGE_BY_ID } from '../config/challenges';
import { EVENTS_BY_ID } from '../config/events';
import { TARGET_TYPE_LIST } from '../config/targets';
import { t, type TranslationKey } from '../core/i18n';
import type { SaveData } from '../core/save';
import { getSettings } from '../core/settings';
import { UNLOCK_BY_ID } from '../game/logic/progression';
import type { RoundResults, RoundStats } from '../game/logic/roundResult';
import { todayDailySeed } from '../game/logic/dailySeed';
import { diffProgress } from '../game/progressToast';
import { formatNumber, formatPercent, formatSeconds } from './format';
import { coinsGained, featherCount, levelBarAfter, levelProgress, xpGained } from './resultMath';
import { View, button, el, type ElChild } from './ui';
import { bar, stat } from './widgets';

export interface ResultsViewOptions {
  readonly results: RoundResults;
  readonly before: SaveData;
  readonly after: SaveData;
  readonly onAgain: () => void;
  readonly onMenu: () => void;
  readonly onProgress: () => void;
}

const RAIN_LIFETIME_MS = 12_000;

interface NamedDef {
  readonly nameKey: TranslationKey;
}

function names(lookup: ReadonlyMap<string, NamedDef>, ids: readonly string[]): string[] {
  return ids
    .map((id) => lookup.get(id))
    .filter((def): def is NamedDef => def !== undefined)
    .map((def) => t(def.nameKey));
}

const bestHitLabel = (s: RoundStats): string => {
  const cfg = s.bestHitTarget
    ? TARGET_TYPE_LIST.find((c) => c.id === s.bestHitTarget)
    : undefined;
  return cfg
    ? `${formatNumber(s.bestHitPoints)} (${t(`views.target.${cfg.id}.name`)})`
    : '—';
};

/** Average reaction time over all hits (hit − spawn), e.g. "0,82 s". */
const reactionLabel = (s: RoundStats): string =>
  formatSeconds(s.hits > 0 ? s.reactionMsSum / s.hits : 0);

const targetTypesHitLabel = (s: RoundStats): string =>
  `${Object.values(s.hitsByTarget).filter((n) => n > 0).length} / ${TARGET_TYPE_LIST.length}`;

const eventsLabel = (s: RoundStats): string =>
  s.eventsSeen.length > 0
    ? s.eventsSeen.map((id) => t(EVENTS_BY_ID[id].nameKey)).join(', ')
    : '—';

export class ResultsView extends View {
  private frame = 0;
  private rainTimer = 0;

  constructor(private readonly options: ResultsViewOptions) {
    super('section', 'view overlay results-view');
  }

  protected build(): void {
    const { results: r, before, after } = this.options;
    const summary = diffProgress(before, after);
    const scoreValue = el('span', { class: 'results__score-value', text: '0' });
    const rankBadge = el(
      'div',
      { class: `rank-badge rank-badge--${r.rank.toLowerCase()}`, attrs: { 'data-rank': r.rank } },
      [
        el('span', { class: 'rank-badge__label', text: t('results.rank') }),
        el('span', { class: 'rank-badge__value', text: r.rank }),
      ],
    );
    const bestLine =
      r.placement === 1
        ? el('p', { class: 'results__best results__best--record', text: t('results.newRecord') })
        : el('p', {
            class: 'results__best',
            text: `${t('results.best')}: ${formatNumber(r.previousBest?.score ?? 0)} ${r.previousBest?.rank ?? ''}`.trim(),
          });
    const nextLine =
      r.nextThreshold !== null && r.next
        ? el('p', {
            class: 'results__next',
            text: t('results.nextRank', {
              points: formatNumber(Math.max(0, r.nextThreshold - r.score)),
              rank: r.next,
            }),
          })
        : el('p', { class: 'results__next', text: t('results.maxRank') });

    const progress = this.progressBlock(before, after);
    const unlockLines = this.unlockLines(summary);
    const placementLine =
      r.placement !== null
        ? el('p', {
            class: 'results__placement',
            text: t('views.results.placement', { place: r.placement }),
          })
        : null;
    const dailyLine = this.dailyLine(r, after);

    const panel = el('div', { class: 'panel results-panel' }, [
      el('h2', { class: 'panel__title panel__title--big', text: t('results.title') }),
      el('div', { class: 'results__headline' }, [
        el('div', { class: 'results__score' }, [
          el('div', { class: 'results__label', text: t('results.score') }),
          scoreValue,
        ]),
        rankBadge,
      ]),
      bestLine,
      dailyLine,
      placementLine,
      nextLine,
      progress.block,
      unlockLines,
      el('div', { class: 'results__stats' }, [
        stat(t('results.hits'), formatNumber(r.hits)),
        stat(t('results.misses'), formatNumber(r.misses)),
        stat(t('results.accuracy'), formatPercent(r.accuracy)),
        stat(t('results.perfect'), formatNumber(r.perfectHits)),
        stat(t('results.bestCombo'), `${r.bestCombo} ×${r.bestMultiplier}`),
        stat(t('views.results.streak'), formatNumber(r.bestHitStreak)),
        stat(t('views.results.chains'), formatNumber(r.chainsCompleted)),
        stat(t('views.results.bestHit'), bestHitLabel(r)),
        stat(t('views.results.reaction'), reactionLabel(r)),
        stat(t('views.results.targetTypes'), targetTypesHitLabel(r)),
        stat(t('views.results.events'), eventsLabel(r)),
        stat(t('results.escaped'), formatNumber(r.escaped)),
      ]),
      el('div', { class: 'panel__actions' }, [
        button(t('results.again'), () => this.options.onAgain(), 'btn btn--primary btn--large'),
        button(t('views.results.progress'), () => this.options.onProgress(), 'btn btn--secondary'),
        button(t('results.menu'), () => this.options.onMenu(), 'btn btn--ghost'),
      ]),
    ]);
    this.root.append(panel);
    this.countUp(scoreValue, r.score, 1400);
    this.animateLevelBar(progress.levelFill);
    this.startRain(r.rank);
  }

  /** XP, animated level bar (before → after) and coins. */
  private progressBlock(
    before: SaveData,
    after: SaveData,
  ): { block: HTMLElement; levelFill: HTMLElement | null } {
    const xp = xpGained(before.progression, after.progression);
    const coins = coinsGained(before.progression, after.progression);
    const from = levelProgress(before.progression.xp);
    const levelBar = bar(from.current, from.needed, 'meta-bar meta-bar--xp');
    const levelFill = levelBar.querySelector<HTMLElement>('.meta-bar__fill');
    const levelText = el('p', {
      class: 'results__level',
      text:
        after.progression.level > before.progression.level
          ? `${t('views.results.level', { from: before.progression.level, to: after.progression.level })} · ${t('views.results.levelUp')}`
          : t('views.progress.level', { level: after.progression.level }),
    });
    const block = el('div', { class: 'results__progress' }, [
      el('div', { class: 'stat-grid stat-grid--two' }, [
        stat(t('views.results.xp'), `+${formatNumber(xp)}`),
        stat(t('views.results.coins'), `+${formatNumber(coins)}`),
      ]),
      levelText,
      levelBar,
    ]);
    return { block, levelFill };
  }

  /** Bar starts at the "before" fill and slides to the "after" fill shortly after mount. */
  private animateLevelBar(fill: HTMLElement | null): void {
    if (!fill) return;
    const to = levelBarAfter(this.options.before.progression, this.options.after.progression);
    window.setTimeout(() => {
      fill.style.width = `${Math.round(to.fraction * 100)}%`;
      fill.parentElement?.setAttribute('aria-valuenow', String(Math.round(to.current)));
    }, 350);
  }

  private unlockLines(summary: ReturnType<typeof diffProgress>): HTMLElement | null {
    const unlocks = names(UNLOCK_BY_ID, summary.unlocks);
    const achievements = names(ACHIEVEMENT_BY_ID, summary.achievements);
    const challenges = names(CHALLENGE_BY_ID, summary.challenges);
    if (unlocks.length === 0 && achievements.length === 0 && challenges.length === 0) return null;
    const line = (label: string, values: readonly string[]): ElChild =>
      values.length > 0
        ? el('p', { class: 'results__unlock' }, [
            el('span', { class: 'results__unlock-label', text: label }),
            el('span', { class: 'results__unlock-values', text: values.join(', ') }),
          ])
        : null;
    return el('div', { class: 'results__unlocks' }, [
      line(t('views.results.newUnlocks'), unlocks),
      line(t('views.results.newAchievements'), achievements),
      line(t('views.results.newChallenges'), challenges),
    ]);
  }

  private dailyLine(r: RoundResults, after: SaveData): HTMLElement | null {
    if (r.mode !== 'daily') return null;
    if (r.isHighscore) {
      return el('p', {
        class: 'results__daily results__daily--record',
        text: t('views.results.dailyBest'),
      });
    }
    const best = after.dailyBest[todayDailySeed()];
    return el('p', {
      class: 'results__daily',
      text:
        best !== undefined
          ? `${t('views.scores.dailyBest')}: ${formatNumber(best.score)} · ${best.rank}`
          : t('views.scores.dailyNone'),
    });
  }

  private startRain(rank: Rank): void {
    if (getSettings().reducedMotion) return;
    const count = featherCount(rank);
    if (count === 0) return;
    const feathers = Array.from({ length: count }, (_, index) => {
      const node = el('span', { class: 'feather feather--rain', attrs: { 'aria-hidden': 'true' } });
      node.style.setProperty('--x', `${Math.round(Math.random() * 100)}%`);
      node.style.setProperty('--delay', `${(Math.random() * 1.5).toFixed(2)}s`);
      node.style.setProperty('--dur', `${(2.6 + Math.random() * 1.6).toFixed(2)}s`);
      node.style.setProperty('--rot', `${Math.round(Math.random() * 360)}deg`);
      node.style.setProperty('--scale', `${(0.6 + (index % 4) * 0.2).toFixed(2)}`);
      node.style.setProperty('--sway', `${Math.round((Math.random() - 0.5) * 90)}px`);
      return node;
    });
    this.root.append(el('div', { class: 'results-rain' }, feathers));
    this.rainTimer = window.setTimeout(
      () => this.root.querySelector('.results-rain')?.remove(),
      RAIN_LIFETIME_MS,
    );
  }

  private countUp(node: HTMLElement, target: number, durationMs: number): void {
    const start = performance.now();
    const step = (now: number): void => {
      const progress = Math.min(1, (now - start) / durationMs);
      const eased = 1 - Math.pow(1 - progress, 3);
      node.textContent = formatNumber(target * eased);
      if (progress < 1) this.frame = requestAnimationFrame(step);
      else {
        node.textContent = formatNumber(target);
        this.frame = 0;
      }
    };
    this.frame = requestAnimationFrame(step);
  }

  override detach(): Promise<void> {
    cancelAnimationFrame(this.frame);
    this.frame = 0;
    window.clearTimeout(this.rainTimer);
    return super.detach();
  }
}
