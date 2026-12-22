import { t } from '../core/i18n';
import type { Rank } from '../config/balancing';
import { button, el, View } from './ui';

export interface TitleViewOptions {
  readonly onStart: () => void;
  readonly bestScore?: number;
  readonly bestRank?: Rank | null;
  /** Toggle browser fullscreen (omitted when the browser cannot do fullscreen). */
  readonly onFullscreen?: () => void;
}

/** Animated title screen (CSS keyframes): floating title, drifting feathers, start + short guide. */
export class TitleView extends View {
  private readonly guide = el('div', { class: 'title-guide', attrs: { hidden: '' } });

  constructor(private readonly options: TitleViewOptions) {
    super('section', 'view title-view');
  }

  protected build(): void {
    const feathers = Array.from({ length: 8 }, (_, i) => {
      const node = el('span', { class: 'feather', attrs: { 'aria-hidden': 'true' } });
      node.style.setProperty('--dx', `${(i % 4) * 25 - 37}%`);
      node.style.setProperty('--delay', `${-i * 1.7}s`);
      node.style.setProperty('--dur', `${9 + (i % 3) * 3}s`);
      node.style.setProperty('--scale', `${0.6 + (i % 4) * 0.2}`);
      return node;
    });

    const best =
      this.options.bestScore !== undefined && this.options.bestScore > 0
        ? el('p', {
            class: 'title-best',
            text: `${t('title.best')}: ${this.options.bestScore} · ${this.options.bestRank ?? ''}`,
          })
        : null;

    const guideText = el('p', { class: 'guide-text', text: t('title.instructions.text') });
    const guidePanel = el('div', { class: 'panel guide-panel' }, [
      el('h3', { class: 'panel__title', text: t('title.instructions.title') }),
      guideText,
      button(t('common.back'), () => this.toggleGuide(false), 'btn btn--secondary'),
    ]);
    this.guide.append(guidePanel);

    const fullscreenButton = this.options.onFullscreen
      ? button(
          document.fullscreenElement
            ? t('views.title.fullscreenExit')
            : t('views.title.fullscreen'),
          () => this.options.onFullscreen?.(),
          'btn btn--secondary btn--icon',
        )
      : null;
    const startRow = el('div', { class: 'title-actions' }, [
      button(t('title.start'), () => this.options.onStart(), 'btn btn--primary btn--large'),
      button(t('title.instructions'), () => this.toggleGuide(), 'btn btn--secondary'),
      fullscreenButton,
    ]);

    const card = el('div', { class: 'title-card' }, [
      el('h1', { class: 'title', text: t('app.title') }),
      el('p', { class: 'tagline', text: t('app.tagline') }),
      best,
      startRow,
      el('p', { class: 'credits', text: t('title.credits') }),
    ]);

    this.root.append(el('div', { class: 'feathers' }, feathers), card, this.guide);
    this.root.addEventListener('pointerdown', (event) => {
      if (!this.guide.hasAttribute('hidden') && event.target === this.guide)
        this.toggleGuide(false);
    });
  }

  private toggleGuide(force?: boolean): void {
    const show = force ?? this.guide.hasAttribute('hidden');
    if (show) this.guide.removeAttribute('hidden');
    else this.guide.setAttribute('hidden', '');
  }
}
