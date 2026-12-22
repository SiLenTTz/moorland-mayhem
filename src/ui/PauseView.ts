import { t } from '../core/i18n';
import { button, el, View } from './ui';

export interface PauseViewOptions {
  readonly onResume: () => void;
  readonly onRestart: () => void;
  readonly onMenu: () => void;
  /** Endless mode: end the round via pause and show the results. */
  readonly onFinish?: () => void;
  /** Open the settings while the round stays paused. */
  readonly onSettings?: () => void;
}

/** Pause overlay: resume, restart, (end endless round), back to menu. */
export class PauseView extends View {
  constructor(private readonly options: PauseViewOptions) {
    super('div', 'view overlay pause-view');
  }

  protected build(): void {
    const actions = [
      button(t('common.resume'), () => this.options.onResume(), 'btn btn--primary'),
      button(t('common.restart'), () => this.options.onRestart(), 'btn btn--secondary'),
    ];
    if (this.options.onFinish)
      actions.push(
        button(t('pause.finish'), () => this.options.onFinish?.(), 'btn btn--secondary'),
      );
    if (this.options.onSettings)
      actions.push(
        button(t('views.pause.settings'), () => this.options.onSettings?.(), 'btn btn--secondary'),
      );
    actions.push(button(t('pause.menu'), () => this.options.onMenu(), 'btn btn--ghost'));
    const panel = el('div', { class: 'panel pause-panel' }, [
      el('h2', { class: 'panel__title panel__title--big', text: t('pause.title') }),
      el('p', { class: 'panel__text', text: t('pause.text') }),
      el('div', { class: 'panel__actions' }, actions),
    ]);
    this.root.append(panel);
    this.root.addEventListener('pointerdown', (event) => {
      if (event.target === this.root) this.options.onResume();
    });
    window.addEventListener('keydown', this.onKey);
    this.sub(() => window.removeEventListener('keydown', this.onKey));
  }

  private readonly onKey = (event: KeyboardEvent): void => {
    if (event.key === 'Escape') {
      event.preventDefault();
      this.options.onResume();
    }
  };
}
