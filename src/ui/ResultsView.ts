import { t } from '../core/i18n';
import type { RoundResults } from '../game/logic/roundResult';
import { button, el, View } from './ui';

export interface ResultsViewOptions {
  readonly results: RoundResults;
  readonly onAgain: () => void;
  readonly onMenu: () => void;
}

function formatNumber(value: number): string {
  return Math.round(value).toLocaleString();
}

function formatPercent(value: number): string {
  return `${Math.round(value * 100)} %`;
}

/** Round results: counting score, statistics, rank badge, best comparison, again / menu. */
export class ResultsView extends View {
  private frame = 0;

  constructor(private readonly options: ResultsViewOptions) {
    super('section', 'view overlay results-view');
  }

  protected build(): void {
    const r = this.options.results;
    const scoreValue = el('span', { class: 'results__score-value', text: '0' });
    const rankBadge = el(
      'div',
      { class: `rank-badge rank-badge--${r.rank.toLowerCase()}`, attrs: { 'data-rank': r.rank } },
      [
        el('span', { class: 'rank-badge__label', text: t('results.rank') }),
        el('span', { class: 'rank-badge__value', text: r.rank }),
      ],
    );

    const bestLine = r.isHighscore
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

    const stat = (label: string, value: string): HTMLElement =>
      el('div', { class: 'stat' }, [
        el('span', { class: 'stat__label', text: label }),
        el('span', { class: 'stat__value', text: value }),
      ]);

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
      nextLine,
      el('div', { class: 'results__stats' }, [
        stat(t('results.hits'), formatNumber(r.hits)),
        stat(t('results.misses'), formatNumber(r.misses)),
        stat(t('results.accuracy'), formatPercent(r.accuracy)),
        stat(t('results.bestCombo'), `${r.bestCombo} ×${r.bestMultiplier}`),
        stat(t('results.perfect'), formatNumber(r.perfectHits)),
        stat(t('results.escaped'), formatNumber(r.escaped)),
      ]),
      el('div', { class: 'panel__actions' }, [
        button(t('results.again'), () => this.options.onAgain(), 'btn btn--primary btn--large'),
        button(t('results.menu'), () => this.options.onMenu(), 'btn btn--secondary'),
      ]),
    ]);
    this.root.append(panel);
    this.countUp(scoreValue, r.score, 1400);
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
    return super.detach();
  }
}
