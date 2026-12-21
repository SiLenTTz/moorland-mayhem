import { describe, expect, it } from 'vitest';
import { WEAPON } from '../src/config/balancing';
import { Weapon } from '../src/game/logic/weapon';

describe('Weapon', () => {
  it('starts ready with a full magazine of 6', () => {
    const weapon = new Weapon();
    expect(weapon.currentState).toBe('ready');
    expect(weapon.ammoLeft).toBe(WEAPON.magazineSize);
    expect(weapon.magazineSize).toBe(6);
  });

  it('fires six shots then auto-reloads on empty', () => {
    const weapon = new Weapon();
    for (let i = 0; i < 6; i += 1) expect(weapon.fire()).toBe(true);
    expect(weapon.ammoLeft).toBe(0);
    expect(weapon.isReloading).toBe(true);
    expect(weapon.fire()).toBe(false);
    expect(weapon.totalShots).toBe(6);
  });

  it('finishes the reload after reloadTimeMs and refills', () => {
    const weapon = new Weapon();
    weapon.fire();
    expect(weapon.startReload()).toBe(true);
    weapon.update(WEAPON.reloadTimeMs - 1);
    expect(weapon.isReloading).toBe(true);
    expect(weapon.ammoLeft).toBe(5);
    expect(weapon.reloadProgress).toBeGreaterThan(0.99);
    weapon.update(1);
    expect(weapon.isReloading).toBe(false);
    expect(weapon.currentState).toBe('ready');
    expect(weapon.ammoLeft).toBe(6);
    expect(weapon.reloadProgress).toBe(0);
  });

  it('refuses to reload when full or already reloading', () => {
    const weapon = new Weapon();
    expect(weapon.startReload()).toBe(false);
    weapon.fire();
    expect(weapon.startReload()).toBe(true);
    expect(weapon.startReload()).toBe(false);
    expect(weapon.totalReloads).toBe(1);
  });

  it('cannot fire while reloading', () => {
    const weapon = new Weapon();
    weapon.fire();
    weapon.startReload();
    weapon.update(500);
    expect(weapon.fire()).toBe(false);
    expect(weapon.totalShots).toBe(1);
  });

  it('cancel rules: only while reloading, with ammo left and before the point of no return', () => {
    const weapon = new Weapon();
    expect(weapon.cancelReload()).toBe(false);
    weapon.fire();
    weapon.startReload();
    weapon.update(WEAPON.reloadTimeMs * 0.5);
    expect(weapon.cancelReload()).toBe(true);
    expect(weapon.currentState).toBe('ready');
    expect(weapon.ammoLeft).toBe(5);
    expect(weapon.reloadProgress).toBe(0);

    weapon.startReload();
    weapon.update(WEAPON.reloadTimeMs * 0.9);
    expect(weapon.cancelReload()).toBe(false);
    expect(weapon.isReloading).toBe(true);
  });

  it('auto-reload on an empty magazine cannot be cancelled', () => {
    const weapon = new Weapon();
    while (weapon.ammoLeft > 0) weapon.fire();
    expect(weapon.isReloading).toBe(true);
    expect(weapon.cancelReload()).toBe(false);
    expect(weapon.isReloading).toBe(true);
  });

  it('ignores non-positive dt and resets cleanly', () => {
    const weapon = new Weapon();
    weapon.fire();
    weapon.startReload();
    weapon.update(0);
    weapon.update(-10);
    expect(weapon.reloadProgress).toBe(0);
    weapon.reset();
    expect(weapon.ammoLeft).toBe(6);
    expect(weapon.totalShots).toBe(0);
    expect(weapon.currentState).toBe('ready');
  });
});
