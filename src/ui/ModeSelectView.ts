import { audio } from '../audio/audio';
import type { ModeConfig, ModeId } from '../config/modes';
import { t } from '../core/i18n';
import { button, el, type ElChild, View } from './ui';

export interface ModeCard {
  readonly config: ModeConfig;
  /** Best score of this mode (over all maps). */
  readonly best: number | null;
}

export interface ModeSelectViewOptions {
  readonly modes: readonly ModeCard[];
  /** Today's daily record (score) or null. */
  readonly dailyBest: number | null;
  readonly onSelect: (mode: ModeId) => void;
  readonly onBack: () => void;
}

/** Mode selection: six cards with name, short description, best value; daily shows today's record. */
export class ModeSelectView extends View {
  constructor(private readonly options: ModeSelectViewOptions) {
    super('section', 'view select-view mode-select');
  }

  protected build(): void {
    const cards = this.options.modes.map((entry) => this.card(entry));
    const panel = el('div', { class: 'panel select-panel' }, [
      el('h2', { class: 'panel__title panel__title--big', text: t('mode.select.title') }),
      el('p', { class: 'panel__text', text: t('mode.select.text') }),
      el('div', { class: 'select-grid' }, cards),
      el('div', { class: 'panel__actions' }, [
        button(t('common.back'), () => this.options.onBack(), 'btn btn--ghost'),
      ]),
    ]);
    this.root.append(panel);
  }

  private card(entry: ModeCard): HTMLButtonElement {
    const { config } = entry;
    const children: ElChild[] = [
      el('span', { class: 'card__title', text: t(config.nameKey) }),
      el('span', { class: 'card__desc', text: t(config.descKey) }),
    ];
    if (config.dailySeed) {
      children.push(
        el('span', {
          class: 'card__best',
          text:
            this.options.dailyBest !== null
              ? t('mode.daily.today', { score: this.options.dailyBest })
              : t('mode.daily.none'),
        }),
      );
    } else if (entry.best !== null) {
      children.push(
        el('span', { class: 'card__best', text: t('select.best', { score: entry.best }) }),
      );
    } else {
      children.push(
        el('span', { class: 'card__best card__best--empty', text: t('select.noBest') }),
      );
    }
    const node = el('button', { class: 'card mode-card', attrs: { type: 'button' } }, children);
    node.addEventListener('click', () => {
      audio.uiClick();
      this.options.onSelect(config.id);
    });
    node.addEventListener('pointerenter', () => audio.uiHover());
    if (config.id === 'daily' && this.options.dailyBest !== null) node.classList.add('card--done');
    return node;
  }
}
