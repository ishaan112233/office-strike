/** The player's keys, kept in this browser. */
import { ACTIONS } from './actions';
import { createKeyStore, keyName } from './bindings';

export const keys = createKeyStore(ACTIONS, {
  getItem: (key) => localStorage.getItem(key),
  setItem: (key, value) => localStorage.setItem(key, value),
});

/** The name of the key to show in an on screen hint. */
export const hint = (action: string): string => keyName(keys.all()[action]?.find((code) => code !== '') ?? '');
