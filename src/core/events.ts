import type { ComboPhase } from '../game/logic/combo';
import type { GamePhase, RoundResults } from '../game/logic/roundResult';
import type { EventId } from '../config/events';
import type { BossId } from '../config/bosses';
/**
 * Typed event bus. Payload types are declared once in `AppEvents`; `on` returns an
 * unsubscribe function so listeners can be cleaned up deterministically (scene teardown).
 */
import type { Settings } from './settings';
import type { Language } from './i18n';
import type { MapId } from '../config/maps';
import type { SaveData } from './save';

// Type alias (not interface) so the object type carries an implicit index signature and satisfies `EventMap`.
export interface GameEventPayload {
  kind: 'start' | 'end';
  eventId: EventId;
  /** Translated banner text (empty on end). */
  text: string;
  remainingMs: number;
  rain: boolean;
}

export interface GameBossPayload {
  state: 'intro' | 'active' | 'defeated' | 'retreated' | 'gone';
  bossId: BossId;
  hp: number;
  maxHp: number;
  phaseIndex: number;
  phaseCount: number;
  armorStage: number;
  maxArmorStages: number;
  name: string;
  phaseName: string;
}

export type AppEvents = {
  'language:changed': { language: Language; previous: Language };
  'settings:changed': { settings: Settings; previous: Settings };
  'audio:unlocked': { sampleRate: number };
  'audio:intensity': { intensity: number };
  'map:changed': { mapId: MapId };
  'save:written': { save: SaveData };
  'game:booted': Record<string, never>;
  'game:state': { state: GamePhase };
  'game:time': { remainingMs: number; totalMs: number; endless?: boolean };
  'game:score': { score: number; gained: number };
  'game:combo': {
    count: number;
    multiplier: number;
    fraction: number;
    phase: ComboPhase;
    perfectStreak: number;
  };
  'game:ammo': { ammo: number; magazineSize: number; reloading: boolean; reloadProgress: number };
  'game:comboMilestone': { count: number; multiplier: number };
  'game:roundEnd': { results: RoundResults; before: SaveData; after: SaveData };
  'game:event': GameEventPayload;
  'game:boss': GameBossPayload;
  'game:rift': { active: boolean };
  'game:chain': {
    chainId: string;
    name: string;
    stepIndex: number;
    totalSteps: number;
    completed: boolean;
  };
  'game:achievement': { key: string; text: string };
};

/** Constraint for custom event maps (event name → payload type). */
export interface EventMap {
  [key: string]: unknown;
}

export type Listener<P> = (payload: P) => void;
export type Unsubscribe = () => void;
type OpaqueListener = (payload: unknown) => void;

export class EventBus<E extends EventMap> {
  private readonly listeners = new Map<keyof E, Set<OpaqueListener>>();

  on<K extends keyof E>(event: K, listener: Listener<E[K]>): Unsubscribe {
    let set = this.listeners.get(event);
    if (!set) {
      set = new Set<OpaqueListener>();
      this.listeners.set(event, set);
    }
    set.add(listener as OpaqueListener);
    return () => this.off(event, listener);
  }

  once<K extends keyof E>(event: K, listener: Listener<E[K]>): Unsubscribe {
    const off = this.on(event, (payload) => {
      off();
      listener(payload);
    });
    return off;
  }

  off<K extends keyof E>(event: K, listener: Listener<E[K]>): void {
    this.listeners.get(event)?.delete(listener as OpaqueListener);
  }

  /** Emit to a snapshot of listeners so on/off during emit is safe. */
  emit<K extends keyof E>(event: K, payload: E[K]): void {
    const set = this.listeners.get(event);
    if (!set) return;
    for (const listener of [...set]) listener(payload);
  }

  listenerCount(event: keyof E): number {
    return this.listeners.get(event)?.size ?? 0;
  }

  removeAll(event?: keyof E): void {
    if (event === undefined) this.listeners.clear();
    else this.listeners.delete(event);
  }
}

/** App-wide bus instance. */
export const appEvents = new EventBus<AppEvents>();
