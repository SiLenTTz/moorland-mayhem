/** Progress: level + XP bar, Moor coins, unlocks grouped by kind, equip cosmetics, badges. */
import { onLanguageChanged, t } from '../core/i18n';
import { loadSave, writeSave, type Progression } from '../core/save';
import { updateSettings, type CrosshairColor } from '../core/settings';
import {
  MAX_LEVEL,
  UNLOCKS,
  isUnlocked,
  type UnlockDef,
  type UnlockKind,
} from '../game/logic/progression';
import { formatNumber } from './format';
import { applyHudTheme } from './hudTheme';
import { levelProgress } from './resultMath';
import { View, button, el, getUiLayer, type ElChild } from './ui';
import { backButton, bar, lockBadge, panel, section } from './widgets';

export interface ProgressViewOptions {
  readonly onBack: () => void;
}

const KINDS: readonly UnlockKind[] = [
  'map',
  'mode',
  'crosshair',
  'hudTheme',
  'weaponSkin',
  'badge',
];
const EQUIPPABLE: ReadonlySet<UnlockKind> = new Set<UnlockKind>([
  'crosshair',
  'hudTheme',
  'weaponSkin',
]);
/** Cosmetic shape → crosshair colour (the tint is a setting, the shape a cosmetic). */
const CROSSHAIR_COLOR_BY_ID: Readonly<Record<string, CrosshairColor>> = {
  'crosshair:classic': 'green',
  'crosshair:ring': 'cyan',
  'crosshair:dot': 'yellow',
  'crosshair:cross': 'magenta',
  'crosshair:retro': 'white',
  'crosshair:hex': 'cyan',
};

export class ProgressView extends View {
  constructor(private readonly options: ProgressViewOptions) {
    super('section', 'view overlay meta-view progress-view');
  }

  protected build(): void {
    this.root.append(this.render());
    this.sub(
      onLanguageChanged(() => {
        const previous = this.root.firstElementChild;
        const next = this.render();
        if (previous) previous.replaceWith(next);
        else this.root.append(next);
      }),
    );
  }

  private render(): HTMLDivElement {
    const { progression } = loadSave();
    const barState = levelProgress(progression.xp);
    const xpText =
      barState.level >= MAX_LEVEL
        ? t('views.progress.xpMax', { current: formatNumber(progression.xp) })
        : t('views.progress.xp', {
            current: formatNumber(barState.current),
            needed: formatNumber(barState.needed),
            next: barState.level + 1,
          });
    const header = section(t('views.progress.level', { level: progression.level }), [
      el('div', { class: 'meta-xp' }, [
        bar(barState.current, barState.needed, 'meta-bar meta-bar--xp'),
        el('span', { class: 'meta-xp__text', text: xpText }),
      ]),
      el('div', { class: 'stat-grid stat-grid--two' }, [
        el('div', { class: 'stat stat--coins' }, [
          el('span', { class: 'stat__label', text: t('views.progress.coins') }),
          el('span', { class: 'stat__value', text: formatNumber(progression.coins) }),
        ]),
        el('div', { class: 'stat' }, [
          el('span', { class: 'stat__label', text: t('views.progress.unlocks') }),
          el('span', {
            class: 'stat__value',
            text: `${formatNumber(progression.unlockedIds.length)} / ${formatNumber(UNLOCKS.length)}`,
          }),
        ]),
      ]),
    ]);

    const groups = KINDS.map((kind) => this.kindSection(kind, progression)).filter(
      (node): node is HTMLElement => node !== null,
    );

    return panel(t('views.progress.title'), [header, ...groups], [backButton(this.options.onBack)]);
  }

  private kindSection(kind: UnlockKind, progression: Progression): HTMLElement | null {
    const defs = UNLOCKS.filter((def) => def.kind === kind);
    if (defs.length === 0) return null;
    const cards: ElChild[] = defs.map((def) => this.card(def, progression));
    const children: ElChild[] = [...cards];
    if (kind === 'badge') {
      children.push(
        el('p', {
          class: 'meta-hint',
          text:
            progression.badges.length === 0
              ? t('views.progress.noBadges')
              : `${progression.badges.length} / ${defs.length}`,
        }),
      );
    }
    if (kind === 'map')
      children.push(el('p', { class: 'meta-hint', text: t('views.progress.unlockHint') }));
    return section(t(`views.progress.kind.${kind}`), children);
  }

  private card(def: UnlockDef, progression: Progression): HTMLElement {
    const unlocked = isUnlocked(progression, def.id);
    const equipped =
      EQUIPPABLE.has(def.kind) &&
      progression.equipped[def.kind as keyof Progression['equipped']] === def.id;
    const body: ElChild[] = [el('span', { class: 'unlock-card__name', text: t(def.nameKey) })];
    if (!unlocked) body.push(lockBadge(def.level));
    else if (EQUIPPABLE.has(def.kind)) {
      body.push(
        equipped
          ? el('span', { class: 'unlock-card__state', text: t('views.progress.equipped') })
          : button(
              t('views.progress.equip'),
              () => this.equip(def),
              'btn btn--secondary btn--small',
            ),
      );
    } else {
      body.push(el('span', { class: 'unlock-card__state unlock-card__state--ok', text: '✓' }));
    }
    return el(
      'div',
      {
        class: `unlock-card unlock-card--${def.kind}${unlocked ? '' : ' is-locked'}${equipped ? ' is-equipped' : ''}`,
        attrs: { 'data-unlock': def.id },
      },
      body,
    );
  }

  private equip(def: UnlockDef): void {
    if (!EQUIPPABLE.has(def.kind)) return;
    const save = loadSave();
    const kind = def.kind as keyof Progression['equipped'];
    const progression: Progression = {
      ...save.progression,
      equipped: { ...save.progression.equipped, [kind]: def.id },
    };
    writeSave({ ...save, progression });
    if (def.kind === 'hudTheme') applyHudTheme(getUiLayer(), def.id);
    if (def.kind === 'crosshair') {
      const color = CROSSHAIR_COLOR_BY_ID[def.id];
      if (color) updateSettings({ crosshairColor: color });
    }
    const previous = this.root.querySelector('.panel');
    const next = this.render();
    if (previous) previous.replaceWith(next);
    else this.root.append(next);
  }
}
