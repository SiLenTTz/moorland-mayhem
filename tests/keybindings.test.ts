import { describe, expect, it } from 'vitest';
import { DEFAULT_SETTINGS } from '../src/core/settings';
import { bindRoundKeys, KEY_DOWN_EVENT, keyCodeForBinding } from '../src/game/settingsApply';

class FakeKey {
  enabled = true;
  readonly events: string[] = [];
  on(event: string, _handler: () => void): this {
    this.events.push(event);
    return this;
  }
}

describe('round key bindings', () => {
  it("subscribes to Phaser's Key 'down' event, not the plugin-level 'keydown'", () => {
    // Phaser `Key` objects emit Events.DOWN === 'down'; 'keydown' is only emitted by the
    // KeyboardPlugin. Subscribing to the wrong name silently never fires (pause/reload dead).
    expect(KEY_DOWN_EVENT).toBe('down');
    const made: FakeKey[] = [];
    const keyboard = {
      addKey(code: number): FakeKey {
        expect(code).toBeGreaterThan(0);
        const key = new FakeKey();
        made.push(key);
        return key;
      },
    };
    bindRoundKeys(keyboard, DEFAULT_SETTINGS, { reload: () => undefined, pause: () => undefined });
    expect(made).toHaveLength(2);
    expect(made.map((key) => key.events)).toEqual([['down'], ['down']]);
  });

  it('maps KeyboardEvent codes to Phaser key codes and rejects unknown codes', () => {
    expect(keyCodeForBinding('KeyR')).toBe(82);
    expect(keyCodeForBinding('Escape')).toBe(27);
    expect(keyCodeForBinding('Space')).toBe(32);
    expect(keyCodeForBinding('F5')).toBe(116);
    expect(keyCodeForBinding('NotAKey')).toBeNull();
  });

  it('skips bindings whose code is unknown instead of throwing', () => {
    const made: FakeKey[] = [];
    const keyboard = {
      addKey(): FakeKey {
        const key = new FakeKey();
        made.push(key);
        return key;
      },
    };
    const settings = { ...DEFAULT_SETTINGS, keybindings: { reload: 'Nope', pause: 'Escape' } };
    bindRoundKeys(keyboard, settings, { reload: () => undefined, pause: () => undefined });
    expect(made).toHaveLength(1);
  });
});
