import { describe, expect, it } from 'vitest';
import { BOSSES, BOSS_BY_ID, BOSS_IDS, bossTextureKey, bossesForMap } from '../src/config/bosses';
import { MAP_IDS } from '../src/config/maps';
import { de } from '../src/core/locales/de';
import { en } from '../src/core/locales/en';

describe('bosses config', () => {
  it('defines the three mini-bosses exactly once', () => {
    expect(BOSS_IDS).toEqual(['brachvogelKoloss', 'blitzschwingen', 'nachtschatten']);
    expect(BOSSES).toHaveLength(3);
    for (const id of BOSS_IDS) expect(BOSS_BY_ID[id]?.id).toBe(id);
  });

  it('gives every boss at least three phases, positive HP and a reward', () => {
    for (const boss of BOSSES) {
      expect(boss.hp, boss.id).toBeGreaterThan(0);
      expect(boss.phases.length, boss.id).toBeGreaterThanOrEqual(3);
      expect(boss.reward.points).toBeGreaterThan(0);
      expect(boss.reward.bonusTimeMs).toBeGreaterThan(0);
      expect(boss.reward.feathers).toBeGreaterThan(0);
      expect(boss.hitRadius).toBeGreaterThan(0);
      expect(boss.introMs).toBeGreaterThan(0);
      expect(boss.sound.intro).toBe('bossIntro');
      expect(boss.sound.phase).toBe('bossPhase');
      expect(boss.sound.defeat).toBe('bossDefeat');
    }
  });

  it('spreads HP evenly over the phases (no dead phases)', () => {
    for (const boss of BOSSES) expect(boss.hp % boss.phases.length, boss.id).toBe(0);
  });

  it('uses translated keys for names, titles, announces and phases', () => {
    for (const boss of BOSSES) {
      for (const key of [
        boss.nameKey,
        boss.titleKey,
        boss.announceKey,
        ...boss.phases.map((p) => p.nameKey),
      ]) {
        expect(key in de, key).toBe(true);
        expect(key in en, key).toBe(true);
      }
    }
  });

  it('lets the Colossus shed armor while the others stay unarmored', () => {
    const coloss = BOSS_BY_ID.brachvogelKoloss;
    expect(coloss.phases.map((p) => p.armorStage)).toEqual([3, 2, 1]);
    expect(BOSS_BY_ID.blitzschwingen.phases.map((p) => p.pattern)).toEqual([
      'zigzag',
      'dive',
      'loop',
    ]);
    expect(BOSS_BY_ID.nachtschatten.phases.every((p) => p.decoys === 2)).toBe(true);
    expect(BOSS_BY_ID.nachtschatten.phases.every((p) => p.alphaFlicker)).toBe(true);
  });

  it('provides textures for every armor stage and frame', () => {
    for (const boss of BOSSES) {
      const stages = new Set(boss.phases.map((p) => p.armorStage));
      for (const stage of stages) {
        const keys = [0, 1, 2, 3].map((frame) => bossTextureKey(boss.id, stage, frame));
        expect(new Set(keys).size).toBe(4);
        expect(keys[0]).toContain(`boss_${boss.id}_a${stage}_`);
      }
    }
  });

  it('is available on every map', () => {
    for (const map of MAP_IDS) expect(bossesForMap(map)).toHaveLength(3);
  });
});
