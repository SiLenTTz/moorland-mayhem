import { audio } from '../audio/audio';
import { t } from '../core/i18n';
import { button, el, View } from './ui';

export interface MenuViewOptions {
  readonly onStart: () => void;
  readonly onBack: () => void;
}

/** Main menu between title and mode selection: start, short guide, back. */
export class MenuView extends View {
  private readonly guide = el('div', { class: 'menu-guide', attrs: { hidden: '' } });

  constructor(private readonly options: MenuViewOptions) {
    super('section', 'view menu-view');
  }

  protected build(): void {
    const panel = el('div', { class: 'panel menu-panel' }, [
      el('h2', { class: 'panel__title panel__title--big', text: t('menu.title') }),
      el('p', { class: 'panel__text', text: t('menu.text') }),
      el('div', { class: 'panel__actions' }, [
        button(t('menu.play'), () => this.options.onStart(), 'btn btn--primary btn--large'),
        button(t('menu.howto'), () => this.toggleGuide(), 'btn btn--secondary'),
        button(t('common.back'), () => this.options.onBack(), 'btn btn--ghost'),
      ]),
      this.guide,
    ]);
    this.guide.append(
      el('p', { class: 'guide-text', text: t('title.instructions.text') }),
      button(t('common.back'), () => this.toggleGuide(false), 'btn btn--secondary'),
    );
    this.root.append(panel);
    this.root.addEventListener('pointerdown', (event) => {
      if (!this.guide.hasAttribute('hidden') && event.target === this.root) this.toggleGuide(false);
    });
    void audio;
  }

  private toggleGuide(force?: boolean): void {
    const show = force ?? this.guide.hasAttribute('hidden');
    if (show) this.guide.removeAttribute('hidden');
    else this.guide.setAttribute('hidden', '');
  }
}
