import { t } from '../core/i18n';
import { button, el, View, type ElChild } from './ui';

export interface MenuViewOptions {
  readonly onStart: () => void;
  readonly onBack: () => void;
  readonly onHowTo?: () => void;
  readonly onSettings?: () => void;
  readonly onHighscores?: () => void;
  readonly onStats?: () => void;
  readonly onProgress?: () => void;
  readonly onAchievements?: () => void;
  readonly onCredits?: () => void;
}

interface MenuEntry {
  readonly label: string;
  readonly open: (() => void) | undefined;
}

/** Main menu: play, meta screens (how-to, settings, scores, stats, progress, achievements), credits, back. */
export class MenuView extends View {
  private readonly guide = el('div', { class: 'menu-guide', attrs: { hidden: '' } });

  constructor(private readonly options: MenuViewOptions) {
    super('section', 'view menu-view');
  }

  protected build(): void {
    const entries: MenuEntry[] = [
      { label: t('menu.howto'), open: this.options.onHowTo },
      { label: t('views.menu.settings'), open: this.options.onSettings },
      { label: t('views.menu.highscores'), open: this.options.onHighscores },
      { label: t('views.menu.stats'), open: this.options.onStats },
      { label: t('views.menu.progress'), open: this.options.onProgress },
      { label: t('views.menu.achievements'), open: this.options.onAchievements },
    ];
    const metaButtons: ElChild[] = entries.map((entry) =>
      entry.open
        ? button(entry.label, entry.open, 'btn btn--secondary menu-grid__btn')
        : entry.label === t('menu.howto')
          ? button(entry.label, () => this.toggleGuide(), 'btn btn--secondary menu-grid__btn')
          : null,
    );
    const footer: ElChild[] = [
      this.options.onCredits
        ? button(t('views.menu.credits'), this.options.onCredits, 'btn btn--ghost')
        : null,
      button(t('common.back'), () => this.options.onBack(), 'btn btn--ghost'),
    ];
    const panel = el('div', { class: 'panel menu-panel' }, [
      el('h2', { class: 'panel__title panel__title--big', text: t('menu.title') }),
      el('p', { class: 'panel__text', text: t('menu.text') }),
      el('div', { class: 'panel__actions' }, [
        button(t('menu.play'), () => this.options.onStart(), 'btn btn--primary btn--large'),
      ]),
      el('div', { class: 'menu-grid' }, metaButtons),
      el('div', { class: 'panel__actions panel__actions--footer' }, footer),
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
  }

  private toggleGuide(force?: boolean): void {
    const show = force ?? this.guide.hasAttribute('hidden');
    if (show) this.guide.removeAttribute('hidden');
    else this.guide.setAttribute('hidden', '');
  }
}
