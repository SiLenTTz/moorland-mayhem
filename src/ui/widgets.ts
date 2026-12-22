/** Small BEM building blocks for the meta screens (block prefix `meta-`). */
import { t } from '../core/i18n';
import { button, el, type ElChild } from './ui';

/** Rounded cartoon panel with a big title; `children` scroll inside `.meta-page`. */
export function panel(title: string, children: ElChild[], actions?: ElChild[]): HTMLDivElement {
  return el('div', { class: 'panel meta-panel' }, [
    el('h2', { class: 'panel__title panel__title--big', text: title }),
    el('div', { class: 'meta-page' }, children),
    actions && actions.length > 0 ? el('div', { class: 'panel__actions' }, actions) : null,
  ]);
}

/** Titled group inside a panel body. */
export function section(title: string, children: ElChild[]): HTMLElement {
  return el('section', { class: 'meta-section' }, [
    el('h3', { class: 'meta-section__title', text: title }),
    el('div', { class: 'meta-section__body' }, children),
  ]);
}

/** Progress bar: `value / max` → width in percent (`max` ≤ 0 counts as empty). */
export function bar(value: number, max: number, className = 'meta-bar'): HTMLDivElement {
  const safeMax = max > 0 ? max : 1;
  const fraction = Math.max(0, Math.min(1, value / safeMax));
  const fill = el('div', { class: `${className}__fill` });
  fill.style.width = `${Math.round(fraction * 100)}%`;
  return el(
    'div',
    {
      class: className,
      attrs: {
        role: 'progressbar',
        'aria-valuemin': '0',
        'aria-valuemax': String(Math.round(safeMax)),
        'aria-valuenow': String(Math.round(value)),
      },
    },
    [fill],
  );
}

export interface SliderOptions {
  readonly min?: number;
  readonly max?: number;
  readonly step?: number;
  readonly format?: (value: number) => string;
}

const percentFormat = (value: number): string => `${Math.round(value * 100)} %`;

/** Labelled range slider (0..1 → percent by default) with live value text. */
export function slider(
  label: string,
  value: number,
  onChange: (value: number) => void,
  options: SliderOptions = {},
): HTMLDivElement {
  const min = options.min ?? 0;
  const max = options.max ?? 1;
  const step = options.step ?? 0.01;
  const format = options.format ?? percentFormat;
  const valueLabel = el('span', { class: 'meta-widget__value', text: format(value) });
  const input = el('input', {
    class: 'meta-slider',
    attrs: {
      type: 'range',
      min: String(min),
      max: String(max),
      step: String(step),
      value: String(value),
      'aria-label': label,
    },
  });
  input.addEventListener('input', () => {
    const next = Number(input.value);
    valueLabel.textContent = format(next);
    onChange(next);
  });
  return el('div', { class: 'meta-widget meta-widget--slider' }, [
    el('span', { class: 'meta-widget__label', text: label }),
    input,
    valueLabel,
  ]);
}

export interface ToggleWidget {
  readonly root: HTMLDivElement;
  /** Forces the visual state (e.g. after a fullscreen change from outside). */
  set(next: boolean): void;
}

/** Labelled on/off switch (role="switch"). */
export function toggle(
  label: string,
  value: boolean,
  onChange: (next: boolean) => void,
): ToggleWidget {
  let current = value;
  const node = button(
    '',
    () => {
      current = !current;
      sync();
      onChange(current);
    },
    'meta-toggle',
  );
  node.setAttribute('role', 'switch');
  const sync = (): void => {
    node.setAttribute('aria-checked', String(current));
    node.textContent = current ? t('views.common.on') : t('views.common.off');
    node.classList.toggle('is-on', current);
  };
  sync();
  const root = el('div', { class: 'meta-widget meta-widget--toggle' }, [
    el('span', { class: 'meta-widget__label', text: label }),
    node,
  ]);
  return {
    root,
    set(next: boolean): void {
      current = next;
      sync();
    },
  };
}

export interface SelectOption {
  readonly value: string;
  readonly label: string;
}

/** Labelled native select. */
export function select(
  label: string,
  options: readonly SelectOption[],
  value: string,
  onChange: (next: string) => void,
): HTMLDivElement {
  const node = el(
    'select',
    { class: 'meta-select', attrs: { 'aria-label': label } },
    options.map((option) => el('option', { attrs: { value: option.value }, text: option.label })),
  );
  node.value = value;
  node.addEventListener('change', () => onChange(node.value));
  return el('div', { class: 'meta-widget meta-widget--select' }, [
    el('span', { class: 'meta-widget__label', text: label }),
    node,
  ]);
}

/** Ghost-styled "back" button for the meta screens. */
export function backButton(onBack: () => void): HTMLButtonElement {
  return button(t('common.back'), onBack, 'btn btn--ghost');
}

/** Lock badge: padlock icon + "Level N" (CSS-drawn, no assets). */
export function lockBadge(level: number): HTMLSpanElement {
  return el(
    'span',
    { class: 'lock-badge', attrs: { 'aria-label': t('views.select.locked', { level }) } },
    [
      el('span', { class: 'lock-badge__icon', attrs: { 'aria-hidden': 'true' } }),
      el('span', { class: 'lock-badge__text', text: t('views.common.level', { level }) }),
    ],
  );
}

/** Stat tile (label + value) reusing the existing `.stat` block. */
export function stat(label: string, value: string): HTMLElement {
  return el('div', { class: 'stat' }, [
    el('span', { class: 'stat__label', text: label }),
    el('span', { class: 'stat__value', text: value }),
  ]);
}
