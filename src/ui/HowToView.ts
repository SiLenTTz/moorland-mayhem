/** How to play: controls, ammo, combo, events, chains, target types, tips – scrolling panel. */
import { TARGET_TYPE_LIST } from '../config/targets';
import { t, type TranslationKey } from '../core/i18n';
import { getSettings } from '../core/settings';
import { keyLabel } from './format';
import { View, el, type ElChild } from './ui';
import { backButton, panel, section } from './widgets';

export interface HowToViewOptions {
  readonly onBack: () => void;
}

const TIP_KEYS: readonly TranslationKey[] = [
  'views.howto.tip.1',
  'views.howto.tip.2',
  'views.howto.tip.3',
  'views.howto.tip.4',
  'views.howto.tip.5',
];

function textBlock(
  titleKey: TranslationKey,
  textKey: TranslationKey,
  params?: Parameters<typeof t>[1],
): HTMLElement {
  return section(t(titleKey), [el('p', { class: 'meta-text', text: t(textKey, params) })]);
}

export class HowToView extends View {
  constructor(private readonly options: HowToViewOptions) {
    super('section', 'view overlay meta-view howto-view');
  }

  protected build(): void {
    const keys = getSettings().keybindings;
    const targets = section(t('views.howto.targets'), [
      el(
        'div',
        { class: 'target-grid' },
        TARGET_TYPE_LIST.map((config) =>
          el('div', { class: 'target-card' }, [
            el('span', {
              class: `target-card__icon target-card__icon--${config.id}`,
              attrs: { 'aria-hidden': 'true' },
            }),
            el('span', { class: 'target-card__name', text: t(`views.target.${config.id}.name`) }),
            el('span', { class: 'target-card__desc', text: t(`views.target.${config.id}.desc`) }),
          ]),
        ),
      ),
    ]);
    const tips = section(t('views.howto.tips'), [
      el(
        'ul',
        { class: 'meta-list' },
        TIP_KEYS.map((key) => el('li', { text: t(key) })),
      ),
    ]);
    const blocks: ElChild[] = [
      textBlock('views.howto.controls', 'views.howto.controls.text', {
        reload: keyLabel(keys.reload),
        pause: keyLabel(keys.pause),
      }),
      textBlock('views.howto.ammo', 'views.howto.ammo.text'),
      textBlock('views.howto.combo', 'views.howto.combo.text'),
      textBlock('views.howto.events', 'views.howto.events.text'),
      textBlock('views.howto.chains', 'views.howto.chains.text'),
      targets,
      tips,
    ];
    this.root.append(panel(t('views.howto.title'), blocks, [backButton(this.options.onBack)]));
  }
}
