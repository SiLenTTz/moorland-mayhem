/** Achievements (unlocked + date) and challenges (progress bars) in one scrolling panel. */
import { ACHIEVEMENTS } from '../config/achievements';
import { CHALLENGES } from '../config/challenges';
import { t, type TranslationKey } from '../core/i18n';
import { loadSave, type SaveData } from '../core/save';
import { formatDate, formatNumber } from './format';
import { View, el, type ElChild } from './ui';
import { backButton, bar, panel, section } from './widgets';

export interface AchievementsViewOptions {
  readonly onBack: () => void;
}

export class AchievementsView extends View {
  constructor(private readonly options: AchievementsViewOptions) {
    super('section', 'view overlay meta-view achievements-view');
  }

  protected build(): void {
    const save = loadSave();
    const unlocked = ACHIEVEMENTS.filter((def) => save.achievements[def.id] !== undefined).length;
    const summary = t('views.achievements.summary', {
      done: unlocked,
      total: ACHIEVEMENTS.length,
    });
    const achievements = section(`${t('views.achievements.achievements')} · ${summary}`, [
      el(
        'div',
        { class: 'ach-grid' },
        ACHIEVEMENTS.map((def) => this.achievementCard(save, def.id, def.nameKey, def.descKey)),
      ),
    ]);
    const challenges = section(t('views.achievements.challenges'), [
      el(
        'div',
        { class: 'ach-grid' },
        CHALLENGES.map((def) =>
          this.challengeCard(save, def.id, def.nameKey, def.descKey, def.goal),
        ),
      ),
    ]);
    this.root.append(
      panel(
        t('views.achievements.title'),
        [achievements, challenges],
        [backButton(this.options.onBack)],
      ),
    );
  }

  private achievementCard(
    save: SaveData,
    id: string,
    nameKey: TranslationKey,
    descKey: TranslationKey,
  ): HTMLElement {
    const entry = save.achievements[id];
    const done = entry !== undefined;
    return this.card(done, [
      el('span', { class: 'ach-card__name', text: t(nameKey) }),
      el('span', { class: 'ach-card__desc', text: t(descKey) }),
      el('span', {
        class: 'ach-card__state',
        text: done ? formatDate(entry.unlockedAt) : t('views.achievements.locked'),
      }),
    ]);
  }

  private challengeCard(
    save: SaveData,
    id: string,
    nameKey: TranslationKey,
    descKey: TranslationKey,
    goal: number,
  ): HTMLElement {
    const entry = save.challenges[id];
    const progress = Math.max(0, Math.min(goal, entry?.progress ?? 0));
    const done = entry?.completedAt != null;
    const label = t('views.achievements.progress', {
      current: formatNumber(progress),
      goal: formatNumber(goal),
    });
    return this.card(done, [
      el('span', { class: 'ach-card__name', text: t(nameKey) }),
      el('span', { class: 'ach-card__desc', text: t(descKey) }),
      bar(progress, goal),
      el('span', { class: 'ach-card__state', text: done ? `${label} ✓` : label }),
    ]);
  }

  private card(done: boolean, body: ElChild[]): HTMLElement {
    return el('div', { class: `ach-card${done ? ' is-unlocked' : ''}` }, [
      el('span', { class: 'ach-card__icon', attrs: { 'aria-hidden': 'true' } }),
      ...body,
    ]);
  }
}
