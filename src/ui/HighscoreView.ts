/** Highscores: mode + map selection, top-10 table, today's daily best. */
import { DEFAULT_MAP_ID, MAP_LIST, type MapId } from '../config/maps';
import { DEFAULT_MODE_ID, MODE_LIST, type ModeId } from '../config/modes';
import { t } from '../core/i18n';
import { loadSave, type HighscoreEntry } from '../core/save';
import { HIGHSCORE_CAP } from '../game/logic/highscores';
import { todayDailySeed } from '../game/logic/dailySeed';
import { formatDate, formatNumber, formatPercent } from './format';
import { View, el, type ElChild } from './ui';
import { backButton, panel, section, select } from './widgets';

export interface HighscoreViewOptions {
  readonly onBack: () => void;
}

function cell(className: string, text: string): HTMLElement {
  return el('span', { class: className, text });
}

export class HighscoreView extends View {
  private readonly list = el('div', { class: 'scores-list' });
  private mode: ModeId = DEFAULT_MODE_ID;
  private map: MapId = DEFAULT_MAP_ID;

  constructor(private readonly options: HighscoreViewOptions) {
    super('section', 'view overlay meta-view scores-view');
  }

  protected build(): void {
    const save = loadSave();
    const daily = save.dailyBest[todayDailySeed()];
    const dailyLine = el('p', {
      class: 'scores-daily',
      text:
        daily !== undefined
          ? `${t('views.scores.dailyBest')}: ${formatNumber(daily.score)} · ${daily.rank}`
          : t('views.scores.dailyNone'),
    });
    const header = el('div', { class: 'scores-row scores-row--head' }, [
      cell('scores-cell scores-cell--place', t('views.scores.place')),
      cell('scores-cell scores-cell--score', t('views.scores.score')),
      cell('scores-cell scores-cell--rank', t('views.scores.rank')),
      cell('scores-cell scores-cell--hits', t('views.scores.hits')),
      cell('scores-cell scores-cell--acc', t('views.scores.accuracy')),
      cell('scores-cell scores-cell--date', t('views.scores.date')),
    ]);
    const pickers = section(t('views.scores.title'), [
      select(
        t('views.scores.mode'),
        MODE_LIST.map((config) => ({ value: config.id, label: t(config.nameKey) })),
        this.mode,
        (value) => {
          const match = MODE_LIST.find((config) => config.id === value);
          if (match) {
            this.mode = match.id;
            this.renderList();
          }
        },
      ),
      select(
        t('views.scores.map'),
        MAP_LIST.map((config) => ({ value: config.id, label: t(config.nameKey) })),
        this.map,
        (value) => {
          const match = MAP_LIST.find((config) => config.id === value);
          if (match) {
            this.map = match.id;
            this.renderList();
          }
        },
      ),
      dailyLine,
    ]);
    this.renderList();
    this.root.append(
      panel(
        t('views.scores.title'),
        [pickers, header, this.list],
        [backButton(this.options.onBack)],
      ),
    );
  }

  private renderList(): void {
    const entries = loadSave().highscores[this.mode]?.[this.map]?.slice() ?? [];
    entries.sort((a, b) => b.score - a.score);
    const top = entries.slice(0, HIGHSCORE_CAP);
    const rows: ElChild[] =
      top.length === 0
        ? [el('p', { class: 'meta-hint', text: t('views.scores.empty') })]
        : top.map((entry, index) => this.row(index + 1, entry));
    this.list.replaceChildren(
      ...rows.filter((row): row is Node => row !== null && row !== undefined && row !== false),
    );
  }

  private row(place: number, entry: HighscoreEntry): HTMLElement {
    return el('div', { class: 'scores-row' }, [
      cell('scores-cell scores-cell--place', String(place)),
      cell('scores-cell scores-cell--score', formatNumber(entry.score)),
      el('span', {
        class: `scores-cell scores-cell--rank rank-chip rank-chip--${entry.rank.toLowerCase()}`,
        text: entry.rank,
      }),
      cell('scores-cell scores-cell--hits', formatNumber(entry.hits ?? 0)),
      cell('scores-cell scores-cell--acc', formatPercent(entry.accuracy ?? 0)),
      cell('scores-cell scores-cell--date', formatDate(entry.date)),
    ]);
  }
}
