import { audio } from '../audio/audio';
import type { Unsubscribe } from '../core/events';

export interface ElAttrs {
  class?: string;
  id?: string;
  text?: string;
  attrs?: Record<string, string>;
  on?: Record<string, (event: Event) => void>;
}

export type ElChild = Node | string | null | undefined | false;

/** Minimal DOM helper: el('button', { class: 'btn', text: 'Start', on: { click: fn } }, [child]). */
export function el<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  attrs?: ElAttrs,
  children?: ElChild[],
): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  if (attrs?.class) node.className = attrs.class;
  if (attrs?.id) node.id = attrs.id;
  if (attrs?.text !== undefined) node.textContent = attrs.text;
  for (const [key, value] of Object.entries(attrs?.attrs ?? {})) node.setAttribute(key, value);
  for (const [event, handler] of Object.entries(attrs?.on ?? {}))
    node.addEventListener(event, handler);
  for (const child of children ?? []) {
    if (child === null || child === undefined || child === false) continue;
    node.append(child);
  }
  return node;
}

export function getUiLayer(): HTMLElement {
  const layer = document.getElementById('ui-layer');
  if (!layer) throw new Error('#ui-layer not found');
  return layer;
}

/** Styled button with UI sounds. */
export function button(label: string, onClick: () => void, className = 'btn'): HTMLButtonElement {
  const node = el('button', { class: className, text: label, attrs: { type: 'button' } });
  node.addEventListener('click', () => {
    audio.uiClick();
    onClick();
  });
  node.addEventListener('pointerenter', () => audio.uiHover());
  return node;
}

const ENTER_CLASS = 'view--enter';
const LEAVE_CLASS = 'view--leave';

/**
 * Base class for DOM views mounted into #ui-layer. attach() plays an enter transition,
 * detach() plays a leave transition (CSS) and removes the root afterwards.
 */
export abstract class View {
  readonly root: HTMLElement;
  protected readonly unsubs: Unsubscribe[] = [];
  private leaving = false;
  private leaveTimeout = 0;

  protected constructor(tag: keyof HTMLElementTagNameMap, className: string) {
    this.root = document.createElement(tag);
    this.root.className = className;
  }

  /** Builds the DOM inside root. Called once by attach(). */
  protected abstract build(): void;

  protected sub(unsubscribe: Unsubscribe): void {
    this.unsubs.push(unsubscribe);
  }

  attach(parent: ParentNode = getUiLayer()): this {
    this.build();
    this.root.classList.add(ENTER_CLASS);
    parent.appendChild(this.root);
    const reveal = (): void => this.root.classList.remove(ENTER_CLASS);
    requestAnimationFrame(reveal);
    // Hidden tabs throttle rAF – overlays must still become visible when focus returns.
    window.setTimeout(reveal, 160);
    return this;
  }

  detach(): Promise<void> {
    if (this.leaving) return Promise.resolve();
    this.leaving = true;
    this.releaseListeners();
    this.root.classList.add(LEAVE_CLASS);
    return new Promise((resolve) => {
      let done = false;
      const finish = (): void => {
        if (done) return;
        done = true;
        window.clearTimeout(this.leaveTimeout);
        this.root.removeEventListener('transitionend', finish);
        this.root.remove();
        resolve();
      };
      this.root.addEventListener('transitionend', finish);
      this.leaveTimeout = window.setTimeout(finish, 420);
    });
  }

  /** Removes immediately without transition and releases listeners. */
  destroy(): void {
    this.releaseListeners();
    this.root.remove();
  }

  private releaseListeners(): void {
    for (const unsubscribe of this.unsubs) unsubscribe();
    this.unsubs.length = 0;
  }
}
