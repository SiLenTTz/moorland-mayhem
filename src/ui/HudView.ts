import { appEvents } from '../core/events';
import { t } from '../core/i18n';
import { el, View } from './ui';

function formatTime(ms: number): string {
  const total = Math.max(0, Math.ceil(ms / 1000));
  const minutes = Math.floor(total / 60);
  const seconds = total % 60;
  return `${minutes}:${seconds.toString().padStart(2, '0')}`;
}

/** Edge-aligned HUD: time (top center), score (top left), combo × multiplier with draining bar (top right), ammo (bottom left). */
export class HudView extends View {
  private readonly timeValue = el('span', { class: 'hud__value' });
  private readonly scoreValue = el('span', { class: 'hud__value' });
  private readonly comboValue = el('span', { class: 'hud__value' });
  private readonly comboBar = el('div', { class: 'hud__bar-fill' });
  private readonly comboBox = el('div', { class: 'hud__box hud__box--combo is-idle' });
  private readonly bullets: HTMLSpanElement[] = [];
  private readonly reloadHint = el('div', { class: 'hud__reload-hint' });
  private readonly finalHint = el('div', { class: 'hud__final-hint', text: t('hud.final') });
  private shownScore = 0;
  private targetScore = 0;
  private frame = 0;

  constructor() {
    super('div', 'view hud');
  }

  protected build(): void {
    const ammoIcons = el('div', {
      class: 'hud__bullets',
      attrs: { 'aria-label': t('hud.reload') },
    });
    for (let i = 0; i < 6; i += 1) {
      const bullet = el('span', { class: 'bullet' });
      this.bullets.push(bullet);
      ammoIcons.append(bullet);
    }

    this.comboBox.append(
      el('div', { class: 'hud__label' }, [
        t('hud.combo'),
        el('span', { class: 'hud__mult', text: '' }),
      ]),
      el('div', { class: 'hud__big' }, [this.comboValue]),
      el('div', { class: 'hud__bar' }, [this.comboBar]),
    );
    const multLabel = this.comboBox.querySelector('.hud__mult');

    this.root.append(
      el('div', { class: 'hud__box hud__box--score' }, [
        el('div', { class: 'hud__label', text: t('hud.score') }),
        el('div', { class: 'hud__big' }, [this.scoreValue]),
      ]),
      el('div', { class: 'hud__box hud__box--time' }, [
        el('div', { class: 'hud__label', text: t('hud.time') }),
        el('div', { class: 'hud__big' }, [this.timeValue]),
      ]),
      this.comboBox,
      el('div', { class: 'hud__ammo' }, [ammoIcons, this.reloadHint, this.finalHint]),
    );

    this.scoreValue.textContent = '0';
    this.timeValue.textContent = formatTime(120_000);

    this.sub(appEvents.on('game:time', ({ remainingMs }) => this.setTime(remainingMs)));
    this.sub(
      appEvents.on('game:score', ({ score }) => {
        this.targetScore = score;
        this.scheduleScoreTick();
      }),
    );
    this.sub(
      appEvents.on('game:combo', (state) => {
        const label = state.count > 0 ? `${state.count} ×${state.multiplier}` : '—';
        this.comboValue.textContent = label;
        this.comboBar.style.width = `${Math.round(state.fraction * 100)}%`;
        this.comboBox.classList.toggle('is-idle', state.count === 0);
        this.comboBox.classList.toggle('is-decay', state.phase === 'decay');
        if (multLabel)
          multLabel.textContent = state.perfectStreak >= 3 ? ` ★${state.perfectStreak}` : '';
      }),
    );
    this.sub(
      appEvents.on('game:ammo', ({ ammo, reloading }) => {
        for (let i = 0; i < this.bullets.length; i += 1) {
          const bullet = this.bullets[i];
          if (bullet) bullet.classList.toggle('is-empty', i >= ammo);
        }
        this.reloadHint.textContent = reloading
          ? t('hud.reloading')
          : ammo === 0
            ? t('hud.reload')
            : '';
        this.reloadHint.classList.toggle('is-visible', reloading || ammo === 0);
      }),
    );
    this.sub(
      appEvents.on('game:time', ({ remainingMs }) => {
        this.finalHint.classList.toggle('is-visible', remainingMs <= 15_000);
        this.root
          .querySelector('.hud__box--time')
          ?.classList.toggle('is-low', remainingMs <= 10_000);
      }),
    );
    this.sub(
      appEvents.on('game:state', ({ state }) => {
        this.root.classList.toggle('hud--paused', state === 'paused');
        this.root.classList.toggle('hud--ended', state === 'ended');
      }),
    );
  }

  private setTime(ms: number): void {
    this.timeValue.textContent = formatTime(ms);
  }

  private scheduleScoreTick(): void {
    if (this.frame) return;
    const tick = (): void => {
      const diff = this.targetScore - this.shownScore;
      if (Math.abs(diff) < 1) {
        this.shownScore = this.targetScore;
      } else {
        this.shownScore += diff * 0.18;
      }
      this.scoreValue.textContent = Math.round(this.shownScore).toLocaleString();
      this.scoreValue.classList.toggle('is-bump', Math.abs(diff) >= 1);
      if (this.shownScore !== this.targetScore) this.frame = requestAnimationFrame(tick);
      else this.frame = 0;
    };
    this.frame = requestAnimationFrame(tick);
  }

  override detach(): Promise<void> {
    cancelAnimationFrame(this.frame);
    this.frame = 0;
    return super.detach();
  }
}
