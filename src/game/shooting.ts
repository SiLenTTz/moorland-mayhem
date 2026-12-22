import { audio } from '../audio/audio';
import { HIT_FACTORS } from '../config/balancing';
import { TARGET_TYPES, type TargetTypeId } from '../config/targets';
import { appEvents } from '../core/events';
import { t } from '../core/i18n';
import type { Target } from './Target';
import {
  isPerfectHit,
  computeHitTyped,
  formatBreakdown,
  isSignificantHit,
  DECOY_PENALTY,
  SLOWMO_MS,
  SWARM_MIN_HITS,
} from './logic/scoring';
import { noteHitStats } from './logic/roundTrackers';
import type { buildSpawnPlan } from './logic/spawnRules';
import { quips } from './quips';

import type { GameScene } from './GameScene';
import { emitCombo, emitAmmo } from './roundFlow';
import { noteHit, noteMiss, noteTargetHit } from './logic/roundTrackers';

export function shoot(scene: GameScene, x: number, y: number): void {
  if (
    scene.phase !== 'running' ||
    !scene.effects ||
    !scene.pool ||
    !scene.crosshair ||
    !scene.weaponView
  )
    return;
  const fired = scene.weapon.fire();
  emitAmmo(scene, true);
  if (!fired) {
    audio.emptyClick();
    return;
  }
  audio.shot();
  scene.weaponView.fire();
  scene.crosshair.pulseShot();
  scene.effects.shake(0.35);
  const tip = scene.weaponView.muzzleTip();
  scene.effects.muzzle(tip.x, tip.y);
  scene.stats.shots += 1;
  const bossHit = scene.boss?.hitTest(x, y);
  if (bossHit) {
    scene.boss?.applyHit(bossHit, x, y);
    return;
  }

  const hit = findHit(scene, x, y);
  if (!hit) {
    // No bird hit → an interactive prop may react (counts as hit, never as miss).
    const prop = scene.props?.hitTest(x, y) ?? null;
    if (prop && scene.props) {
      if (scene.props.trigger(prop, x, y)) {
        scene.stats.hits += 1;
        noteHit(scene.stats);
      }
      return;
    }
    registerMiss(scene, x, y);
    return;
  }
  registerHit(scene, hit.target, hit.precision, x, y);
}
export function findHit(
  scene: GameScene,
  x: number,
  y: number,
): { target: Target; precision: number } | null {
  if (!scene.pool) return null;
  let best: { target: Target; precision: number } | null = null;
  let bestDepth = -Infinity;
  for (const target of scene.pool.active) {
    const result = target.hitTest(x, y);
    if (!result.hit) continue;
    const depth = target.depth;
    if (depth > bestDepth) {
      bestDepth = depth;
      best = { target, precision: result.precision };
    }
  }
  return best;
}
export function registerHit(
  scene: GameScene,
  target: Target,
  precision: number,
  x: number,
  y: number,
): void {
  if (!scene.effects || !scene.pool) return;
  if (!resolveSpecial(scene, target, x, y)) return;
  const typeId = target.typeId ?? 'moorflatterer';
  const type = TARGET_TYPES[typeId as TargetTypeId];
  scene.chains?.onTargetHit(typeId);

  const now = scene.time.now;
  scene.hitTimes = scene.hitTimes.filter((stamp) => now - stamp <= HIT_FACTORS.multikillWindowMs);
  scene.hitTimes.push(now);
  const multikill = scene.hitTimes.length;
  if (multikill > scene.stats.multikills) scene.stats.multikills = multikill;

  const perfect = isPerfectHit(precision);
  const comboState = scene.combo.hit(perfect);
  const swarm =
    scene.swarmArmed || scene.pool.countByType(typeId as TargetTypeId) >= HIT_FACTORS.swarmMinCount;
  const kind = target.flightKind;
  const trickshot =
    kind !== null &&
    (HIT_FACTORS.trickshotKinds as readonly string[]).includes(kind) &&
    precision >= HIT_FACTORS.trickshotMinPrecision;
  const chainTrickshot = scene.chains?.trickshotActive ?? false;
  const longshot = target.depth <= HIT_FACTORS.longshotMaxDepth;
  const breakdown = computeHitTyped(
    {
      speed: target.speed,
      depth: target.depth,
      sizeFactor: type.sizeFactor,
      precision,
      comboCount: comboState.count,
      eventMult: scene.eventMultiplier(),
      perfectStreak: comboState.perfectStreak,
      multikill,
      swarm,
      longshot,
      trickshot: trickshot || chainTrickshot,
    },
    type.basePoints,
  );

  scene.stats.score += breakdown.total;
  scene.stats.hits += 1;
  noteHitStats(
    scene.stats,
    breakdown.total,
    typeId,
    target.spawnedAtMs > 0 ? now - target.spawnedAtMs : 0,
  );
  if (perfect) scene.stats.perfectHits += 1;
  scene.stats.bestCombo = Math.max(scene.stats.bestCombo, comboState.count);
  scene.stats.bestMultiplier = Math.max(scene.stats.bestMultiplier, comboState.multiplier);
  scene.stats.bestPerfectStreak = Math.max(scene.stats.bestPerfectStreak, comboState.perfectStreak);
  noteTargetHit(scene.stats, type.id);

  target.hit();
  scene.effects.feathersBurst(x, y, perfect);
  scene.effects.hitmarker(x, y, perfect);
  scene.effects.scorePopup(x, y - 30, `+${breakdown.total}`, perfect);
  if (isSignificantHit(breakdown))
    scene.effects.floatingText(x, y - 95, formatBreakdown(breakdown));
  if (perfect) {
    scene.effects.floatingText(x, y - 70, quips.perfect(scene.fxRng));
    scene.effects.hitstop();
    scene.effects.flash();
    audio.perfectHit();
  } else {
    scene.effects.floatingText(x, y - 60, quips.hit(scene.fxRng));
    audio.hit();
  }
  let bonusY = y + 22;
  if (longshot) scene.effects.bonusText(x, (bonusY += 16), t('bonus.longshot'));
  if (trickshot) scene.effects.bonusText(x, (bonusY += 16), t('bonus.trickshot'));
  if (multikill > 1)
    scene.effects.bonusText(x, (bonusY += 16), t('bonus.multikill', { count: multikill }));
  if (swarm) scene.effects.bonusText(x, (bonusY += 16), t('bonus.swarm'));
  if (comboState.perfectStreak >= 3)
    scene.effects.bonusText(x, bonusY, t('bonus.streak', { count: comboState.perfectStreak }));

  if (comboState.multiplier > scene.lastMultiplier && comboState.count > 0) {
    scene.effects.bannerText(t('combo.milestone', { multiplier: comboState.multiplier }));
    audio.comboMilestone(comboState.multiplier);
    appEvents.emit('game:comboMilestone', {
      count: comboState.count,
      multiplier: comboState.multiplier,
    });
  }
  scene.lastMultiplier = comboState.multiplier;

  appEvents.emit('game:score', { score: scene.stats.score, gained: breakdown.total });
  emitCombo(scene, comboState);
}
export function registerMiss(scene: GameScene, x: number, y: number): void {
  scene.missCount += 1;
  for (const tg of scene.pool?.live ?? []) tg.flee(x, y);
  if (!scene.effects) return;
  const comboState = scene.combo.miss();
  noteMiss(scene.stats);
  scene.stats.misses += 1;
  scene.lastMultiplier = comboState.multiplier;
  scene.effects.dustPuff(x, y);
  if (scene.missCount % 3 === 0) scene.effects.floatingText(x, y - 10, quips.miss(scene.fxRng));
  emitCombo(scene, comboState);
}
export function reload(scene: GameScene): void {
  if (scene.phase !== 'running') return;
  if (scene.weapon.startReload()) {
    audio.reloadStart();
    scene.lastReloading = true;
    emitAmmo(scene, true);
  }
}
export function spawnTarget(scene: GameScene, plan: ReturnType<typeof buildSpawnPlan>): void {
  if (!plan || !scene.pool) return;
  const target = scene.pool.acquire();
  if (!target) return;
  target.spawn(plan);
  target.spawnedAtMs = scene.time.now;
  scene.pool.track(target);
}

export function /** Type-specific hit behaviour. Returns false when the hit must not be scored. */
resolveSpecial(scene: GameScene, target: Target, x: number, y: number): boolean {
  const type = target.typeId ? TARGET_TYPES[target.typeId] : null;
  if (!type) return true;
  const now = performance.now();
  if (scene.lastHitAt > 0) {
    scene.reactionSumMs += now - scene.lastHitAt;
    scene.reactionCount += 1;
  }
  scene.lastHitAt = now;
  if (type.flags.decoy) {
    scene.stats.score = Math.max(0, scene.stats.score - DECOY_PENALTY);
    target.hit();
    scene.effects?.floatingText(x, y - 40, t(type.quipKeys.hit));
    scene.effects?.bannerText(t(type.quipKeys.hit));
    scene.effects?.feathersBurst(x, y, true);
    scene.effects?.feathersBurst(x + 14, y - 10, false);
    audio.hit();
    return false;
  }
  if (type.armorHp > 0 && target.armor > 0) {
    const outcome = target.hit();
    if (!outcome.counted) {
      scene.effects?.feathersBurst(x, y, false);
      scene.effects?.feathersBurst(x - 10, y + 6, false);
      audio.emptyClick();
      return false;
    }
  }
  if (type.flags.slowmoOnHit) {
    if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches)
      scene.slowmoUntil = now + SLOWMO_MS;
  }
  if (type.flags.swarmMember) {
    const n = scene.swarm.hit(now);
    scene.swarmArmed = n >= SWARM_MIN_HITS;
    if (scene.swarmArmed) scene.effects?.bannerText(t('swarm.bonus', { n }));
  } else {
    scene.swarmArmed = false;
  }
  return true;
}
