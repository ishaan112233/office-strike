/** Everything a player can bind a key to. A new action is one line here, plus what it does in `input.ts`. */
import { grenades } from '../../content/grenades';

export interface ActionDef { id: string; label: string; /** default keys, at most two */ keys: string[] }

const GRENADE_KEYS: Record<string, string> = { frag: 'KeyG', flash: 'KeyF' };

export const grenadeAction = (grenade: string): string => `grenade:${grenade}`;

export const ACTIONS: ActionDef[] = [
  { id: 'forward', label: 'Move forward', keys: ['KeyW'] },
  { id: 'back', label: 'Move back', keys: ['KeyS'] },
  { id: 'left', label: 'Move left', keys: ['KeyA'] },
  { id: 'right', label: 'Move right', keys: ['KeyD'] },
  { id: 'sprint', label: 'Sprint (forward only, no shooting)', keys: ['ShiftLeft', 'ShiftRight'] },
  { id: 'crouch', label: 'Crouch', keys: ['KeyC'] },
  { id: 'jump', label: 'Jump, or climb what you face', keys: ['Space'] },
  { id: 'fire', label: 'Fire', keys: ['Mouse0'] },
  { id: 'aim', label: 'Aim (hold)', keys: ['KeyQ', 'Mouse2'] },
  { id: 'reload', label: 'Reload', keys: ['KeyR'] },
  { id: 'loot', label: 'Loot a bag', keys: ['KeyE'] },
  // one row per grenade; hold to aim it, let go to throw
  ...grenades.all().map((g) => ({ id: grenadeAction(g.id), label: `${g.name} (hold, then let go)`, keys: [GRENADE_KEYS[g.id] ?? ''] })),
  { id: 'primary', label: 'Main gun', keys: ['Digit1'] },
  { id: 'secondary', label: 'Pistol', keys: ['Digit2'] },
  { id: 'scoreboard', label: 'Scoreboard', keys: ['Tab'] },
];
