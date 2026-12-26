/** Which keys and mouse buttons do what. Codes are `KeyboardEvent.code`, or `Mouse0`..`Mouse4`. */
import type { ActionDef } from './actions';

export const SLOTS = 2;
export type Bindings = Record<string, string[]>;
export interface Storage { getItem(key: string): string | null; setItem(key: string, value: string): void }

const STORAGE_KEY = 'fps.keys';
// Esc frees the mouse, Ctrl and Cmd are browser shortcuts (Ctrl+W closes the tab), F keys reload and so on
const RESERVED = /^(Escape|Control|Meta|OS|CapsLock|ContextMenu|Backspace|Delete|Unidentified|F\d+$)/;

export const isBindable = (code: unknown): code is string => typeof code === 'string' && code !== '' && !RESERVED.test(code);

export const actionFor = (bindings: Bindings, code: string): string | undefined =>
  code === '' ? undefined : Object.keys(bindings).find((action) => bindings[action]!.includes(code));

const MOUSE = ['Left click', 'Middle click', 'Right click', 'Mouse 4', 'Mouse 5'];

export function keyName(code: string): string {
  if (code === '') return 'Not set';
  const match = /^(Key|Digit|Mouse|Numpad|Arrow|Shift|Alt)(.+)$/.exec(code);
  if (!match) return code;
  const [, kind, rest] = match as unknown as [string, string, string];
  if (kind === 'Key' || kind === 'Digit') return rest;
  if (kind === 'Mouse') return MOUSE[Number(rest)] ?? code;
  if (kind === 'Numpad') return `Num ${rest}`;
  if (kind === 'Arrow') return `${rest} arrow`;
  return `${rest} ${kind}`;
}

const isSaved = (value: unknown): value is string[] =>
  Array.isArray(value) && value.length <= SLOTS && value.every((code) => code === '' || isBindable(code));

/** Saved choices first, so a default for an action added later never takes a key the player already uses. */
function restore(actions: ActionDef[], saved: unknown): Bindings {
  const record = (typeof saved === 'object' && saved !== null ? saved : {}) as Record<string, unknown>;
  const used = new Set<string>();
  const claim = (codes: string[]) =>
    Array.from({ length: SLOTS }, (_, slot) => {
      const code = codes[slot] ?? '';
      if (code === '' || used.has(code)) return '';
      used.add(code);
      return code;
    });
  const bindings: Bindings = {};
  for (const { id, formerly } of actions) {
    const codes = record[id] ?? (formerly ? record[formerly] : undefined);
    if (isSaved(codes)) bindings[id] = claim(codes);
  }
  for (const { id, keys } of actions) bindings[id] ??= claim(keys);
  return bindings;
}

export function createKeyStore(actions: ActionDef[], storage: Storage) {
  const read = (): unknown => {
    try {
      return JSON.parse(storage.getItem(STORAGE_KEY) ?? '{}');
    } catch {
      return {};
    }
  };
  let bindings = restore(actions, read());
  const save = (): void => {
    try {
      storage.setItem(STORAGE_KEY, JSON.stringify(bindings));
    } catch {
      // storage is blocked: the keys last until the tab closes
    }
  };

  return {
    all: (): Readonly<Bindings> => bindings,
    /**
     * Puts `code` on one of an action's two slots. A key another action holds changes places with the old one.
     * Returns the other action, if there was one.
     */
    rebind(action: string, slot: number, code: string): string | undefined {
      if (!isBindable(code) || !bindings[action] || slot < 0 || slot >= SLOTS) return undefined;
      const previous = bindings[action][slot]!;
      const other = actionFor(bindings, code);
      if (other) bindings[other]![bindings[other]!.indexOf(code)] = previous;
      bindings[action][slot] = code;
      save();
      return other === action ? undefined : other;
    },
    clear(action: string, slot: number): void {
      if (!bindings[action] || slot < 0 || slot >= SLOTS) return;
      bindings[action][slot] = '';
      save();
    },
    reset(): void {
      bindings = restore(actions, {});
      save();
    },
  };
}
export type KeyStore = ReturnType<typeof createKeyStore>;
