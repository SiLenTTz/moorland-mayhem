import { appEvents } from '../core/events';
import { t } from '../core/i18n';
import { loadSave, writeSave } from '../core/save';
import {
  applyTutorialEvent,
  currentStep,
  createTutorialState,
  shouldShowTutorial,
  skipTutorial,
  tutorialProgress,
  type TutorialEvent,
  type TutorialState,
} from '../game/logic/tutorialSteps';
import { button, el, View } from './ui';
import { isTouchDevice } from './hudTheme';
import {
  ammoTutorialEvents,
  comboTutorialEvent,
  markTutorialDone,
  nextOpenChallenge,
  phaseTutorialEvent,
  type AmmoSnapshot,
} from './tutorialHud';

export interface HudViewOptions {
  /** Touch devices get an on-screen reload button that calls the scene's reload. */
  readonly onReload?: () => void;
}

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
  private readonly banner = el('div', { class: 'hud__banner' }, [
    el('span', { class: 'hud__banner-kicker', text: t('hud.event') }),
    el('span', { class: 'hud__banner-text' }),
  ]);
  private readonly bossBar = el('div', { class: 'hud__boss is-hidden' }, [
    el('div', { class: 'hud__boss-head' }, [
      el('span', { class: 'hud__boss-name' }),
      el('span', { class: 'hud__boss-phase' }),
    ]),
    el('div', { class: 'hud__boss-bar' }, [el('div', { class: 'hud__boss-fill' })]),
    el('div', { class: 'hud__boss-pips' }),
  ]);
  private readonly riftOverlay = el('div', { class: 'hud__rift' }, [
    el('span', { text: t('hud.rift') }),
  ]);
  private readonly weather = el('div', { class: 'hud__weather' });
  private readonly chainToast = el('div', { class: 'hud__chain' });
  private readonly pausedOverlay = el('div', { class: 'hud__paused' }, [
    el('span', { class: 'hud__paused-title', text: t('hud.paused') }),
    el('span', { class: 'hud__paused-hint', text: t('pause.text') }),
  ]);
  private bannerTimer = 0;
  private chainTimer = 0;
  private bossHideTimer = 0;
  private shownScore = 0;
  private targetScore = 0;
  private frame = 0;
  private readonly tutorialTitle = el('span', { class: 'hud__tutorial-title' });
  private readonly tutorialText = el('span', { class: 'hud__tutorial-text' });
  private readonly tutorialFill = el('div', { class: 'hud__tutorial-fill' });
  private readonly tutorialSkip = button(
    t('tutorial.skip'),
    () => this.skipTutorialNow(),
    'btn btn--secondary btn--small hud__tutorial-skip',
  );
  private readonly tutorialToast = el('div', { class: 'hud__tutorial is-hidden' }, [
    this.tutorialTitle,
    this.tutorialText,
    el('div', { class: 'hud__tutorial-bar' }, [this.tutorialFill]),
    this.tutorialSkip,
  ]);
  private readonly challengeText = el('span', { class: 'hud__challenge-text' });
  private readonly challengeFill = el('div', { class: 'hud__challenge-fill' });
  private readonly challengeWidget = el('div', { class: 'hud__challenge is-hidden' }, [
    el('span', { class: 'hud__challenge-kicker', text: t('views.hud.challenge') }),
    this.challengeText,
    el('div', { class: 'hud__challenge-bar' }, [this.challengeFill]),
  ]);
  private readonly reloadButton = el('button', {
    class: 'hud__reload-btn is-hidden',
    text: t('views.hud.reload'),
    attrs: { type: 'button', 'aria-label': t('views.hud.reload') },
  });
  private tutorial: TutorialState | null = null;
  private lastAmmo: AmmoSnapshot | null = null;
  private tutorialTimer = 0;

  constructor(private readonly options: HudViewOptions = {}) {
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
    this.root.append(
      this.weather,
      this.riftOverlay,
      this.banner,
      this.bossBar,
      this.chainToast,
      this.pausedOverlay,
      this.challengeWidget,
      this.tutorialToast,
      this.reloadButton,
    );
    this.setupTutorialAndChallenge();
    if (isTouchDevice()) {
      this.reloadButton.classList.remove('is-hidden');
      this.reloadButton.addEventListener('click', (event) => {
        event.stopPropagation();
        this.options.onReload?.();
      });
    }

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
      appEvents.on('game:time', ({ remainingMs, endless }) => {
        this.root.classList.toggle('is-endless', endless === true);
        this.finalHint.classList.toggle('is-visible', endless !== true && remainingMs <= 15_000);
        this.root
          .querySelector('.hud__box--time')
          ?.classList.toggle('is-low', endless !== true && remainingMs <= 10_000);
      }),
    );
    this.sub(
      appEvents.on('game:event', ({ kind, text, rain }) => {
        this.weather.classList.toggle('is-rain', rain && kind === 'start');
        if (kind !== 'start') return;
        const label = this.banner.querySelector('.hud__banner-text');
        if (label) label.textContent = text;
        this.banner.classList.remove('is-visible');
        void this.banner.offsetWidth;
        this.banner.classList.add('is-visible');
        window.clearTimeout(this.bannerTimer);
        this.bannerTimer = window.setTimeout(
          () => this.banner.classList.remove('is-visible'),
          3_200,
        );
      }),
    );
    this.sub(
      appEvents.on('game:boss', (boss) => {
        window.clearTimeout(this.bossHideTimer);
        if (boss.state === 'defeated' || boss.state === 'retreated') {
          this.bossHideTimer = window.setTimeout(
            () => this.bossBar.classList.add('is-hidden'),
            1_600,
          );
          return;
        }
        this.bossBar.classList.remove('is-hidden');
        const name = this.bossBar.querySelector('.hud__boss-name');
        const phase = this.bossBar.querySelector('.hud__boss-phase');
        if (name) name.textContent = boss.name;
        if (phase) phase.textContent = boss.phaseName;
        const fill = this.bossBar.querySelector<HTMLElement>('.hud__boss-fill');
        if (fill) fill.style.width = `${Math.round((boss.hp / boss.maxHp) * 100)}%`;
        const pips = this.bossBar.querySelector('.hud__boss-pips');
        if (pips)
          pips.textContent = `${'◆'.repeat(boss.armorStage)}${'◇'.repeat(Math.max(0, boss.maxArmorStages - boss.armorStage))}`;
      }),
    );
    this.sub(
      appEvents.on('game:rift', ({ active }) =>
        this.riftOverlay.classList.toggle('is-active', active),
      ),
    );
    this.sub(
      appEvents.on('game:chain', ({ name, stepIndex, totalSteps, completed }) => {
        this.chainToast.textContent = completed
          ? t('chain.complete', { name })
          : t('chain.progress', { name, step: stepIndex + 1, total: totalSteps });
        this.chainToast.classList.remove('is-secret');
        this.chainToast.classList.add('is-visible');
        window.clearTimeout(this.chainTimer);
        this.chainTimer = window.setTimeout(
          () => this.chainToast.classList.remove('is-visible'),
          1_800,
        );
      }),
    );
    this.sub(
      appEvents.on('game:achievement', ({ text }) => {
        this.chainToast.textContent = `${t('chain.achievement')}: ${text}`;
        this.chainToast.classList.add('is-visible', 'is-secret');
        window.clearTimeout(this.chainTimer);
        this.chainTimer = window.setTimeout(
          () => this.chainToast.classList.remove('is-visible', 'is-secret'),
          3_500,
        );
      }),
    );
    this.sub(
      appEvents.on('game:state', ({ state }) => {
        this.root.classList.toggle('hud--paused', state === 'paused');
        this.root.classList.toggle('hud--ended', state === 'ended');
        this.feedTutorial([phaseTutorialEvent(state)]);
      }),
    );
    this.sub(
      appEvents.on('game:combo', ({ count }) => this.feedTutorial([comboTutorialEvent(count)])),
    );
    this.sub(
      appEvents.on('game:ammo', ({ ammo, reloading }) => {
        const next: AmmoSnapshot = { ammo, reloading };
        this.feedTutorial(ammoTutorialEvents(this.lastAmmo, next));
        this.lastAmmo = next;
      }),
    );
    window.addEventListener('pointermove', this.onFirstMove, { once: true });
    this.sub(() => window.removeEventListener('pointermove', this.onFirstMove));
  }

  private readonly onFirstMove = (): void => this.feedTutorial(['moved']);

  /** First round: tutorial toast; always: the next open challenge as a small widget. */
  private setupTutorialAndChallenge(): void {
    const save = loadSave();
    if (shouldShowTutorial(save.stats.roundsPlayed, save.progression.tutorialDone)) {
      this.tutorial = createTutorialState();
      this.renderTutorialStep();
      this.tutorialToast.classList.remove('is-hidden');
    }
    const open = nextOpenChallenge(save.challenges);
    if (!open) return;
    this.challengeText.textContent = t(open.def.nameKey);
    const percent =
      open.def.goal > 0 ? Math.min(100, Math.round((open.progress / open.def.goal) * 100)) : 100;
    this.challengeFill.style.width = `${percent}%`;
    this.challengeWidget.classList.remove('is-hidden');
  }

  private feedTutorial(events: readonly (TutorialEvent | null)[]): void {
    if (!this.tutorial || this.tutorial.done) return;
    let next = this.tutorial;
    for (const event of events) if (event) next = applyTutorialEvent(next, event);
    if (next === this.tutorial) return;
    this.tutorial = next;
    if (next.done) this.finishTutorial();
    else this.renderTutorialStep();
  }

  private renderTutorialStep(): void {
    const step = this.tutorial ? currentStep(this.tutorial) : null;
    if (!step || !this.tutorial) return;
    this.tutorialTitle.textContent = t(step.titleKey);
    this.tutorialText.textContent = t(step.textKey);
    this.tutorialFill.style.width = `${Math.round(tutorialProgress(this.tutorial) * 100)}%`;
    this.tutorialSkip.classList.remove('is-hidden');
  }

  private skipTutorialNow(): void {
    if (!this.tutorial || this.tutorial.done) return;
    this.tutorial = skipTutorial(this.tutorial);
    this.finishTutorial();
  }

  /** Persists `tutorialDone` so the first-round tutorial never shows again. */
  private finishTutorial(): void {
    writeSave(markTutorialDone(loadSave()));
    this.tutorialTitle.textContent = t('tutorial.done');
    this.tutorialText.textContent = '';
    this.tutorialFill.style.width = '100%';
    this.tutorialSkip.classList.add('is-hidden');
    window.clearTimeout(this.tutorialTimer);
    this.tutorialTimer = window.setTimeout(
      () => this.tutorialToast.classList.add('is-hidden'),
      2_600,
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
    window.clearTimeout(this.bannerTimer);
    window.clearTimeout(this.chainTimer);
    window.clearTimeout(this.bossHideTimer);
    window.clearTimeout(this.tutorialTimer);
    return super.detach();
  }
}
