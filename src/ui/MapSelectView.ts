import { audio } from '../audio/audio';
import type { MapConfig, MapId } from '../config/maps';
import { t } from '../core/i18n';
import type { Progression } from '../core/save';
import { button, el, type ElChild, View } from './ui';
import { lockInfo, requiredLevelForMap } from './unlocks';
import { lockBadge } from './widgets';

export interface MapCard {
  readonly config: MapConfig;
  /** Best score on this map for the selected mode. */
  readonly best: number | null;
}

export interface MapSelectViewOptions {
  readonly maps: readonly MapCard[];
  readonly onSelect: (map: MapId) => void;
  readonly onBack: () => void;
  /** Player progression – locked maps show a lock badge and are not clickable. */
  readonly progress: Progression;
}

/** Map selection: three cards with name, description and best value for the chosen mode. */
export class MapSelectView extends View {
  constructor(private readonly options: MapSelectViewOptions) {
    super('section', 'view select-view map-select');
  }

  protected build(): void {
    const cards = this.options.maps.map((entry) => this.card(entry));
    const panel = el('div', { class: 'panel select-panel' }, [
      el('h2', { class: 'panel__title panel__title--big', text: t('map.select.title') }),
      el('p', { class: 'panel__text', text: t('map.select.text') }),
      el('div', { class: 'select-grid select-grid--maps' }, cards),
      el('div', { class: 'panel__actions' }, [
        button(t('common.back'), () => this.options.onBack(), 'btn btn--ghost'),
      ]),
    ]);
    this.root.append(panel);
  }

  private card(entry: MapCard): HTMLButtonElement {
    const { config } = entry;
    const children: ElChild[] = [
      el('span', { class: `card__swatch card__swatch--${config.id}` }),
      el('span', { class: 'card__title', text: t(config.nameKey) }),
      el('span', { class: 'card__desc', text: t(config.descKey) }),
    ];
    const lock = lockInfo(this.options.progress, requiredLevelForMap(config.id));
    children.push(
      lock.locked
        ? lockBadge(lock.level)
        : entry.best !== null
          ? el('span', { class: 'card__best', text: t('select.best', { score: entry.best }) })
          : el('span', { class: 'card__best card__best--empty', text: t('select.noBest') }),
    );
    const attrs: Record<string, string> = { type: 'button' };
    if (lock.locked) attrs['aria-disabled'] = 'true';
    const node = el(
      'button',
      { class: `card map-card${lock.locked ? ' is-locked' : ''}`, attrs },
      children,
    );
    node.addEventListener('click', () => {
      if (lock.locked) return;
      audio.uiClick();
      this.options.onSelect(config.id);
    });
    node.addEventListener('pointerenter', () => audio.uiHover());
    return node;
  }
}
