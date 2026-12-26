import { describe, expect, it } from 'vitest';
import { ACTIONS } from '../../src/client/controls/actions';
import { actionFor, createKeyStore, isBindable, keyName } from '../../src/client/controls/bindings';
import { grenades } from '../../src/content/grenades';

function memory(initial?: string) {
  let value = initial ?? null;
  return { getItem: () => value, setItem: (_key: string, next: string) => { value = next; } };
}
const store = (storage = memory()) => createKeyStore(ACTIONS, storage);

describe('default keys', () => {
  it('keeps the keys the game shipped with', () => {
    const keys = store();
    expect(actionFor(keys.all(), 'KeyW')).toBe('forward');
    expect(keys.all().walk).toEqual(['ShiftLeft', 'ShiftRight']);
    expect(keys.all().aim).toEqual(['KeyQ', 'Mouse2']);
    expect(keys.all().fire).toEqual(['Mouse0', '']);
  });
  it('uses no key twice, and only keys a player could also choose', () => {
    const used = ACTIONS.flatMap((a) => a.keys);
    expect(new Set(used).size).toBe(used.length);
    expect(used.filter((code) => !isBindable(code))).toEqual([]);
  });
  it('gives every carried weapon its own number key', () => {
    const keys = store().all();
    expect(['rifle', 'sniper', 'pistol'].map((id) => keys[`weapon:${id}`]![0])).toEqual(['Digit1', 'Digit2', 'Digit3']);
  });
  it('puts the throwables on the next number key', () => {
    expect(store().all().throwables![0]).toBe('Digit4');
  });
  it('has a row for every grenade', () => {
    for (const g of grenades.all()) expect(ACTIONS.map((a) => a.id)).toContain(`grenade:${g.id}`);
  });
});

describe('changing keys', () => {
  it('moves an action to a free key', () => {
    const keys = store();
    keys.rebind('jump', 0, 'KeyV');
    expect(actionFor(keys.all(), 'KeyV')).toBe('jump');
    expect(actionFor(keys.all(), 'Space')).toBeUndefined();
  });
  it('swaps the two actions when the key is already in use, and says which one', () => {
    const keys = store();
    expect(keys.rebind('crouch', 0, 'KeyQ')).toBe('aim');
    expect(keys.all().crouch).toEqual(['KeyQ', '']);
    expect(keys.all().aim).toEqual(['KeyC', 'Mouse2']);
  });
  it('takes the key away when there is nothing to swap back', () => {
    const keys = store();
    expect(keys.rebind('fire', 1, 'KeyG')).toBe('grenade:frag');
    expect(keys.all().fire).toEqual(['Mouse0', 'KeyG']);
    expect(keys.all()['grenade:frag']).toEqual(['', '']);
  });
  it('clears a key', () => {
    const keys = store();
    keys.clear('aim', 1);
    expect(keys.all().aim).toEqual(['KeyQ', '']);
  });
  it('refuses keys that belong to the browser', () => {
    const keys = store();
    for (const code of ['Escape', 'ControlLeft', 'MetaLeft', 'F5', 'CapsLock']) keys.rebind('crouch', 0, code);
    expect(keys.all().crouch).toEqual(['KeyC', '']);
  });
});

describe('saving', () => {
  it('is still there on the next visit, and reset brings the defaults back', () => {
    const storage = memory();
    store(storage).rebind('loot', 0, 'KeyT');
    const again = store(storage);
    expect(again.all().loot).toEqual(['KeyT', '']);
    again.reset();
    expect(store(storage).all().loot).toEqual(['KeyE', '']);
  });
  it('makes the key a player chose for sprint their walk key', () => {
    const keys = store(memory('{"sprint":["KeyV",""]}'));
    expect(keys.all().walk).toEqual(['KeyV', '']);
    expect(keys.all().sprint).toBeUndefined();
  });
  it('keeps a walk key chosen since over an old sprint key', () => {
    expect(store(memory('{"walk":["KeyB",""],"sprint":["KeyV",""]}')).all().walk).toEqual(['KeyB', '']);
  });
  it('ignores a damaged save', () => {
    expect(store(memory('{oops')).all().forward).toEqual(['KeyW', '']);
    expect(store(memory('{"forward":"KeyI","nothing":["KeyJ"]}')).all().forward).toEqual(['KeyW', '']);
    expect(store(memory('{"crouch":["Escape",""]}')).all().crouch).toEqual(['KeyC', '']);
  });
  it('does not let an action added later take a key the player already chose', () => {
    const keys = store(memory('{"jump":["KeyE",""]}'));
    expect(keys.all().jump).toEqual(['KeyE', '']);
    expect(keys.all().loot).toEqual(['', '']);
  });
  it('still works when the browser blocks storage', () => {
    const blocked = { getItem: () => { throw new Error('blocked'); }, setItem: () => { throw new Error('blocked'); } };
    const keys = createKeyStore(ACTIONS, blocked);
    keys.rebind('jump', 0, 'KeyV');
    expect(keys.all().jump).toEqual(['KeyV', '']);
  });
});

it.each([['KeyW', 'W'], ['Digit1', '1'], ['ShiftLeft', 'Left Shift'], ['Space', 'Space'], ['Mouse0', 'Left click'], ['Mouse2', 'Right click'], ['ArrowUp', 'Up arrow'], ['Numpad4', 'Num 4'], ['', 'Not set']])('names %s as %s', (code, name) => {
  expect(keyName(code)).toBe(name);
});
