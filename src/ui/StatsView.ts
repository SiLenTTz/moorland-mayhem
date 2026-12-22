/** Statistics: overview tiles, hits per target type, rounds per map/mode, rank distribution. */
import { MAP_LIST } from '../config/maps';
import { MODE_LIST } from '../config/modes';
import { TARGET_TYPE_LIST } from '../config/targets';
import { t } from '../core/i18n';
import { loadSave } from '../core/save';
import { rankIndex } from '../game/logic/progression';
import type { Rank } from '../config/balancing';
import { formatDuration, formatNumber, formatPercent } from './format';
import { View, el, type ElChild } from './ui';
import { backButton, bar, panel, section, stat } from './widgets';

export interface StatsViewOptions {
  readonly onBack: () => void;
}

interface BarEntry {
  readonly label: string;
  readonly value: number;
}

export class StatsView extends View {
  constructor(private readonly options: StatsViewOptions) {
    super('section', 'view overlay meta-view stats-view');
  }

  protected build(): void {
    const { stats } = loadSave();
    const accuracy = stats.shotsFired > 0 ? stats.hits / stats.shotsFired : 0;

    const overview = section(t('views.stats.overview'), [
      el('div', { class: 'stat-grid' }, [
        stat(t('views.stats.rounds'), formatNumber(stats.roundsPlayed)),
        stat(t('views.stats.roundsCompleted'), formatNumber(stats.roundsCompleted)),
        stat(t('views.stats.shots'), formatNumber(stats.shotsFired)),
        stat(t('views.stats.hits'), formatNumber(stats.hits)),
        stat(t('views.stats.accuracy'), formatPercent(accuracy)),
        stat(t('views.stats.perfect'), formatNumber(stats.perfectHits)),
        stat(t('views.stats.bestCombo'), `${formatNumber(stats.bestCombo)} ×`),
        stat(t('views.stats.bestStreak'), formatNumber(stats.bestHitStreak)),
        stat(t('views.stats.bosses'), formatNumber(stats.bossesDefeated)),
        stat(t('views.stats.chains'), formatNumber(stats.chainsCompleted)),
        stat(t('views.stats.bestChain'), formatNumber(stats.bestChainSteps)),
        stat(t('views.stats.playtime'), formatDuration(stats.playTimeMs)),
        stat(t('views.stats.bestScore'), formatNumber(stats.bestScore)),
        stat(t('views.stats.hidden'), formatNumber(stats.hiddenFound)),
        stat(t('views.stats.golden'), formatNumber(stats.goldenStorms)),
      ]),
    ]);

    const emptyRounds = stats.roundsPlayed === 0;
    const hint = el('p', { class: 'meta-hint', text: t('views.stats.empty') });

    this.root.append(
      panel(
        t('views.stats.title'),
        [
          overview,
          emptyRounds ? hint : null,
          this.barSection(
            t('views.stats.byTarget'),
            TARGET_TYPE_LIST.map((config) => ({
              label: t(`views.target.${config.id}.name`),
              value: stats.hitsByTarget[config.id] ?? 0,
            })),
          ),
          this.barSection(
            t('views.stats.byMap'),
            MAP_LIST.map((config) => ({
              label: t(config.nameKey),
              value: stats.roundsByMap[config.id] ?? 0,
            })),
          ),
          this.barSection(
            t('views.stats.byMode'),
            MODE_LIST.map((config) => ({
              label: t(config.nameKey),
              value: stats.roundsByMode[config.id] ?? 0,
            })),
          ),
          this.rankSection(stats.rankCounts),
        ],
        [backButton(this.options.onBack)],
      ),
    );
  }

  private barSection(title: string, entries: readonly BarEntry[]): HTMLElement {
    const max = entries.reduce((best, entry) => Math.max(best, entry.value), 0);
    const rows = entries.map((entry) =>
      el('div', { class: 'meta-row' }, [
        el('span', { class: 'meta-row__label', text: entry.label }),
        bar(entry.value, max),
        el('span', { class: 'meta-row__value', text: formatNumber(entry.value) }),
      ]),
    );
    return section(title, rows);
  }

  private rankSection(counts: Readonly<Record<string, number>>): HTMLElement {
    const entries = Object.entries(counts)
      .map(([rank, value]) => ({ rank: rank as Rank, value }))
      .sort((a, b) => rankIndex(b.rank) - rankIndex(a.rank));
    const max = entries.reduce((best, entry) => Math.max(best, entry.value), 0);
    const rows: ElChild[] = entries.map((entry) =>
      el('div', { class: 'meta-row' }, [
        el('span', {
          class: `meta-row__label rank-chip rank-chip--${entry.rank.toLowerCase()}`,
          text: entry.rank,
        }),
        bar(entry.value, max),
        el('span', { class: 'meta-row__value', text: formatNumber(entry.value) }),
      ]),
    );
    return section(t('views.stats.ranks'), rows);
  }
}
