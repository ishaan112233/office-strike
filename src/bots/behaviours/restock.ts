/** Low on health or rounds, with a dead player's bag in mind: go and take it. */
import { MAX_HEALTH } from '../../core/constants';
import { distance } from '../senses';
import { halfEmpty } from './guns';
import type { Behaviour, Situation } from './types';

const LOW_HEALTH = 65;
const WORTH_M = 35;
const TAKE_M = 1.8;
const GIVE_UP_SEC = 8;

export function restock(): Behaviour {
  /** bags it tried and could not get to */
  const given = new Set<number>();
  let after = 0;
  let since = 0;

  const needy = (s: Situation) => s.me.health < Math.min(LOW_HEALTH, MAX_HEALTH) || s.empty.size > 0;
  const nearest = (s: Situation) =>
    [...s.memory.bags]
      .filter(([id, pos]) => !given.has(id) && distance(s.me.pos, pos) < WORTH_M)
      .sort(([, a], [, b]) => distance(s.me.pos, a) - distance(s.me.pos, b))[0];

  return {
    id: 'restock',
    urge: (s) => (needy(s) && nearest(s) ? 60 : 0),
    act(s) {
      const [id, pos] = nearest(s)!;
      if (id !== after) [after, since] = [id, s.now];
      else if (s.now - since > GIVE_UP_SEC) given.add(id);
      return { goTo: pos, use: distance(s.me.pos, pos) < TAKE_M, reload: halfEmpty(s) };
    },
  };
}
