import { WEAPON, type WeaponConfig } from '../../config/balancing';

export type WeaponState = 'ready' | 'empty' | 'reloading';

/** Progress above which a running reload can no longer be cancelled (point of no return). */
export const RELOAD_CANCEL_MAX_PROGRESS = 0.8;

/**
 * Shotgun state machine: ready -> (fire until empty) -> empty -> reloading -> ready.
 * Pure logic, no Phaser. Time is advanced explicitly via update(dtMs).
 */
export class Weapon {
  private ammo: number;
  private state: WeaponState = 'ready';
  private reloadElapsedMs = 0;
  private shotsFired = 0;
  private reloadsStarted = 0;

  constructor(private readonly config: WeaponConfig = WEAPON) {
    this.ammo = config.magazineSize;
  }

  get magazineSize(): number {
    return this.config.magazineSize;
  }

  get ammoLeft(): number {
    return this.ammo;
  }

  get currentState(): WeaponState {
    return this.state;
  }

  get isReloading(): boolean {
    return this.state === 'reloading';
  }

  get isEmpty(): boolean {
    return this.ammo === 0;
  }

  get reloadProgress(): number {
    if (this.state !== 'reloading') return 0;
    return Math.min(1, this.reloadElapsedMs / this.config.reloadTimeMs);
  }

  get reloadTimeMs(): number {
    return this.config.reloadTimeMs;
  }

  get totalShots(): number {
    return this.shotsFired;
  }

  get totalReloads(): number {
    return this.reloadsStarted;
  }

  /** Shots left before the round's total ammo (`maxShots`) is used up; null = unlimited. */
  get shotsLeft(): number | null {
    const max = this.config.maxShots;
    return max === undefined ? null : Math.max(0, max - this.shotsFired);
  }

  /** All shots of a limited round are fired (precision mode). */
  get exhausted(): boolean {
    return this.shotsLeft === 0;
  }

  /** Fires one shot. Returns false while reloading or when the magazine is empty (triggers auto-reload). */
  fire(): boolean {
    if (this.state === 'reloading') return false;
    if (this.exhausted) {
      this.state = 'empty';
      return false;
    }
    if (this.ammo <= 0) {
      this.state = 'empty';
      if (this.config.autoReloadOnEmpty) this.startReload();
      return false;
    }
    this.ammo -= 1;
    this.shotsFired += 1;
    if (this.ammo === 0) {
      this.state = 'empty';
      if (this.config.autoReloadOnEmpty) this.startReload();
    }
    return true;
  }

  /** Starts a reload. Refuses while already reloading or when the magazine is full. */
  startReload(): boolean {
    if (this.state === 'reloading') return false;
    if (this.ammo >= this.magazineSize) return false;
    if (this.exhausted) return false;
    this.state = 'reloading';
    this.reloadElapsedMs = 0;
    this.reloadsStarted += 1;
    return true;
  }

  /**
   * Cancel rules: only a running reload can be cancelled, only while there is still ammo left
   * (an auto-reload on an empty magazine must finish) and only before the point of no return.
   */
  cancelReload(): boolean {
    if (this.state !== 'reloading') return false;
    if (this.ammo <= 0) return false;
    if (this.reloadProgress >= RELOAD_CANCEL_MAX_PROGRESS) return false;
    this.reloadElapsedMs = 0;
    this.state = 'ready';
    return true;
  }

  /** Advances time. Completes a running reload once reloadTimeMs has elapsed. */
  update(dtMs: number): void {
    if (this.state !== 'reloading' || !(dtMs > 0)) return;
    this.reloadElapsedMs += dtMs;
    if (this.reloadElapsedMs >= this.config.reloadTimeMs) {
      this.ammo = this.magazineSize;
      this.reloadElapsedMs = 0;
      this.state = 'ready';
    }
  }

  /** Refills the magazine instantly (debug / new round). */
  refill(): void {
    this.ammo = this.magazineSize;
    this.reloadElapsedMs = 0;
    this.state = 'ready';
  }

  reset(): void {
    this.refill();
    this.shotsFired = 0;
    this.reloadsStarted = 0;
  }
}
