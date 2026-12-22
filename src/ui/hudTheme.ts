/** HUD theme class helpers: equipped `hud:*` cosmetic → `theme-hud-*` class on #ui-layer. */
export function hudThemeClass(id: string): string {
  return `theme-${id.replace(/[^a-z0-9]+/gi, '-').toLowerCase()}`;
}

/** Replaces the previous theme class on `layer` (defaults to #ui-layer). */
export function applyHudTheme(layer: HTMLElement, id: string): void {
  for (const name of [...layer.classList]) {
    if (name.startsWith('theme-')) layer.classList.remove(name);
  }
  layer.classList.add(hudThemeClass(id));
}

export function isTouchDevice(query: string = '(pointer: coarse)'): boolean {
  return typeof window.matchMedia === 'function' && window.matchMedia(query).matches;
}
