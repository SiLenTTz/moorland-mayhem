/** Settings: audio, graphics, crosshair, accessibility, key bindings – every change applies at once. */
import { onLanguageChanged, t, type TranslationKey } from '../core/i18n';
import {
  CROSSHAIR_COLORS,
  CROSSHAIR_SIZE_MAX,
  CROSSHAIR_SIZE_MIN,
  DEFAULT_SETTINGS,
  LANGUAGE_SETTINGS,
  QUALITY_LEVELS,
  getSettings,
  onSettingsChanged,
  updateSettings,
  type CrosshairColor,
  type Quality,
} from '../core/settings';
import { keyLabel } from './format';
import { View, button, el } from './ui';
import { backButton, panel, section, select, slider, toggle } from './widgets';

export interface SettingsViewOptions {
  readonly onBack: () => void;
}

const CROSSHAIR_HEX: Readonly<Record<CrosshairColor, string>> = {
  green: '#3ddc84',
  cyan: '#2fd4e6',
  yellow: '#f5c46b',
  magenta: '#e86bd0',
  white: '#ffffff',
};

const qualityKey = (quality: Quality): TranslationKey => `views.settings.quality.${quality}`;
const colorKey = (color: CrosshairColor): TranslationKey => `views.settings.color.${color}`;
const languageLabel = (value: string): string =>
  value === 'auto'
    ? t('views.settings.language.auto')
    : value === 'en'
      ? t('views.settings.language.en')
      : t('views.settings.language.de');
const pixels = (value: number): string => `${Math.round(value)} px`;

type FullscreenHost = HTMLElement & { requestFullscreen?: () => Promise<void> };

export class SettingsView extends View {
  private content: HTMLElement | null = null;
  private captureUnsub: (() => void) | null = null;
  private fullscreenSync: ((on: boolean) => void) | null = null;

  constructor(private readonly options: SettingsViewOptions) {
    super('section', 'view overlay meta-view settings-view');
  }

  protected build(): void {
    this.content = this.render();
    this.root.append(this.content);
    this.sub(onLanguageChanged(() => this.rebuild()));
    this.sub(onSettingsChanged(({ settings }) => this.fullscreenSync?.(settings.fullscreen)));
    const onFullscreenChange = (): void => {
      const active = document.fullscreenElement !== null;
      if (getSettings().fullscreen !== active) updateSettings({ fullscreen: active });
    };
    document.addEventListener('fullscreenchange', onFullscreenChange);
    this.sub(() => document.removeEventListener('fullscreenchange', onFullscreenChange));
    const onKey = (event: KeyboardEvent): void => {
      if (event.key === 'Escape' && this.captureUnsub === null) {
        event.preventDefault();
        this.options.onBack();
      }
    };
    window.addEventListener('keydown', onKey);
    this.sub(() => window.removeEventListener('keydown', onKey));
  }

  private rebuild(): void {
    this.releaseCapture();
    const previous = this.content;
    this.content = this.render();
    if (previous) previous.replaceWith(this.content);
    else this.root.append(this.content);
  }

  private render(): HTMLDivElement {
    const s = getSettings();
    this.fullscreenSync = null;

    const audioSection = section(t('views.settings.audio'), [
      slider(t('views.settings.master'), s.volumes.master, (value) =>
        updateSettings({ volumes: { master: value } }),
      ),
      slider(t('views.settings.music'), s.volumes.music, (value) =>
        updateSettings({ volumes: { music: value } }),
      ),
      slider(t('views.settings.sfx'), s.volumes.sfx, (value) =>
        updateSettings({ volumes: { sfx: value } }),
      ),
      slider(t('views.settings.ambience'), s.volumes.ambience, (value) =>
        updateSettings({ volumes: { ambience: value } }),
      ),
    ]);

    const fullscreen = toggle(t('views.settings.fullscreen'), s.fullscreen, (next) => {
      this.applyFullscreen(next);
      updateSettings({ fullscreen: next });
    });
    this.fullscreenSync = (on) => fullscreen.set(on);

    const preview = el('div', { class: 'crosshair-preview' }, [
      el('span', { class: 'crosshair-preview__ring', attrs: { 'aria-hidden': 'true' } }),
      el('span', { class: 'crosshair-preview__dot', attrs: { 'aria-hidden': 'true' } }),
    ]);
    const applyPreview = (): void => {
      const current = getSettings();
      preview.style.setProperty('--crosshair-size', `${current.crosshairSize}px`);
      preview.style.setProperty('--crosshair-color', CROSSHAIR_HEX[current.crosshairColor]);
    };
    applyPreview();
    const swatches = el(
      'div',
      {
        class: 'swatches',
        attrs: { role: 'group', 'aria-label': t('views.settings.crosshairColor') },
      },
      CROSSHAIR_COLORS.map((color) => {
        const node = button(
          t(colorKey(color)),
          () => {
            updateSettings({ crosshairColor: color });
            applyPreview();
            markSwatches();
          },
          'swatch',
        );
        node.style.setProperty('--swatch', CROSSHAIR_HEX[color]);
        node.setAttribute('title', t(colorKey(color)));
        return node;
      }),
    );
    const markSwatches = (): void => {
      const current = getSettings().crosshairColor;
      swatches.querySelectorAll('.swatch').forEach((node, index) => {
        node.setAttribute('aria-pressed', String(CROSSHAIR_COLORS[index] === current));
      });
    };
    markSwatches();

    const graphicsSection = section(t('views.settings.video'), [
      select(
        t('views.settings.language'),
        LANGUAGE_SETTINGS.map((value) => ({ value, label: languageLabel(value) })),
        s.language,
        (value) => {
          const setting = LANGUAGE_SETTINGS.find((entry) => entry === value);
          if (setting) updateSettings({ language: setting });
        },
      ),
      select(
        t('views.settings.quality'),
        QUALITY_LEVELS.map((value) => ({ value, label: t(qualityKey(value)) })),
        s.quality,
        (value) => {
          const quality = QUALITY_LEVELS.find((entry) => entry === value);
          if (quality) updateSettings({ quality });
        },
      ),
      fullscreen.root,
      slider(t('views.settings.screenshake'), s.screenshake, (value) =>
        updateSettings({ screenshake: value }),
      ),
      slider(t('views.settings.particles'), s.particleDensity, (value) =>
        updateSettings({ particleDensity: value }),
      ),
    ]);

    const crosshairSection = section(t('views.settings.crosshair'), [
      slider(
        t('views.settings.crosshairSize'),
        s.crosshairSize,
        (value) => {
          updateSettings({ crosshairSize: Math.round(value) });
          applyPreview();
        },
        {
          min: CROSSHAIR_SIZE_MIN,
          max: CROSSHAIR_SIZE_MAX,
          step: 1,
          format: pixels,
        },
      ),
      el('div', { class: 'meta-widget meta-widget--swatches' }, [
        el('span', { class: 'meta-widget__label', text: t('views.settings.crosshairColor') }),
        swatches,
      ]),
      el('div', { class: 'meta-widget meta-widget--preview' }, [
        el('span', { class: 'meta-widget__label', text: t('views.settings.crosshairPreview') }),
        preview,
      ]),
    ]);

    const accessibilitySection = section(t('views.settings.accessibility'), [
      toggle(t('views.settings.colorblind'), s.colorblindMode, (v) =>
        updateSettings({ colorblindMode: v }),
      ).root,
      toggle(t('views.settings.highContrast'), s.highContrastHits, (v) =>
        updateSettings({ highContrastHits: v }),
      ).root,
      toggle(t('views.settings.reducedMotion'), s.reducedMotion, (v) =>
        updateSettings({ reducedMotion: v }),
      ).root,
      toggle(t('views.settings.reducedFlash'), s.reducedFlash, (v) =>
        updateSettings({ reducedFlash: v }),
      ).root,
    ]);

    const keysSection = section(t('views.settings.keys'), [
      this.keyRow(t('views.settings.key.reload'), s.keybindings.reload, (code) =>
        updateSettings({ keybindings: { reload: code } }),
      ),
      this.keyRow(t('views.settings.key.pause'), s.keybindings.pause, (code) =>
        updateSettings({ keybindings: { pause: code } }),
      ),
      el('p', { class: 'meta-hint', text: t('views.settings.key.hint') }),
    ]);

    const reset = button(
      t('views.settings.reset'),
      () => {
        const d = DEFAULT_SETTINGS;
        updateSettings({
          ...d,
          volumes: { ...d.volumes },
          keybindings: { ...d.keybindings },
        });
        this.applyFullscreen(d.fullscreen);
        this.rebuild();
      },
      'btn btn--secondary',
    );

    return panel(
      t('views.settings.title'),
      [audioSection, graphicsSection, crosshairSection, accessibilitySection, keysSection],
      [reset, backButton(this.options.onBack)],
    );
  }

  private keyRow(label: string, code: string, onBound: (next: string) => void): HTMLDivElement {
    const node = button(
      keyLabel(code),
      () => this.captureKey(node, code, onBound),
      'btn btn--secondary meta-key',
    );
    return el('div', { class: 'meta-widget meta-widget--key' }, [
      el('span', { class: 'meta-widget__label', text: label }),
      node,
    ]);
  }

  /** Waits for the next keydown; Escape cancels. Capture phase so no other view reacts first. */
  private captureKey(
    node: HTMLButtonElement,
    current: string,
    onBound: (code: string) => void,
  ): void {
    this.releaseCapture();
    node.textContent = t('views.settings.key.press');
    node.classList.add('is-capturing');
    const finish = (code: string | null): void => {
      this.releaseCapture();
      node.classList.remove('is-capturing');
      node.textContent = keyLabel(code ?? current);
      if (code !== null) onBound(code);
    };
    const handler = (event: KeyboardEvent): void => {
      event.preventDefault();
      event.stopPropagation();
      finish(event.key === 'Escape' ? null : event.code);
    };
    window.addEventListener('keydown', handler, true);
    this.captureUnsub = () => window.removeEventListener('keydown', handler, true);
    this.sub(() => this.releaseCapture());
  }

  private releaseCapture(): void {
    this.captureUnsub?.();
    this.captureUnsub = null;
  }

  private applyFullscreen(on: boolean): void {
    const active = document.fullscreenElement !== null;
    if (on && !active) {
      const host = document.documentElement as FullscreenHost;
      if (typeof host.requestFullscreen === 'function')
        void host.requestFullscreen().catch(() => undefined);
    } else if (!on && active) {
      void document.exitFullscreen().catch(() => undefined);
    }
  }
}
