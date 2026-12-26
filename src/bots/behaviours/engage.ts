/** An enemy is in view: pick one, pick a gun, shoot, and move while shooting. */
import type { Vec3 } from '../../core/types';
import { distance, type Contact } from '../senses';
import { chooseGrenade } from './grenade';
import { gunFor, heldSlot } from './guns';
import type { Behaviour, Plan, Situation } from './types';

/** an automatic gun loses its bite past this, so close in */
const ADVANCE_M = 60;
const ITEM_M = 14;
const HURT = 40;
/** an enemy in the open is a rarer reason for a grenade than one who has just ducked away */
const OPEN_GRENADE_SHARE = 0.5;

export function engage(): Behaviour {
  let target = '';
  let side = 0;
  let moveUntil = 0;
  let crouch = false;
  let threwAt = '';

  /** the nearest, with some loyalty to the one already chosen and a grudge against whoever just hit */
  function choose({ me, memory }: Situation, seen: Contact[]): Contact {
    const worth = (c: Contact) => distance(me.pos, c.pos) * (c.id === target ? 0.7 : 1) * (c.id === memory.threat?.id ? 0.6 : 1);
    return seen.reduce((best, c) => (worth(c) < worth(best) ? c : best));
  }

  function sidestep(s: Situation, to: Vec3): Plan['step'] {
    const { me, skill, random, now, straight } = s;
    const away = Math.hypot(to.x - me.pos.x, to.z - me.pos.z) || 1;
    const ahead = { x: (to.x - me.pos.x) / away, z: (to.z - me.pos.z) / away };
    const backing = skill.careful && me.health < HURT;
    if (now >= moveUntil) {
      moveUntil = now + 0.35 + random() * 0.7;
      side = random() < skill.strafe ? (random() < 0.5 ? -1 : 1) : 0;
      crouch = away > 20 && random() < skill.crouch;
    }
    if (crouch) return undefined;
    let x = -ahead.z * side - (backing ? ahead.x : 0);
    let z = ahead.x * side - (backing ? ahead.z : 0);
    const length = Math.hypot(x, z);
    if (length < 0.1) return undefined;
    x /= length;
    z /= length;
    const clearWay = (sign: number) => straight({ x: me.pos.x + x * sign * 1.2, y: me.pos.y, z: me.pos.z + z * sign * 1.2 });
    if (clearWay(1)) return { x, z };
    side = -side;
    return clearWay(-1) ? { x: -x, z: -z } : undefined;
  }

  return {
    id: 'engage',
    urge: (s) => ([...s.memory.contacts.values()].some((c) => c.visible) ? 80 : 0),
    act(s) {
      const contact = choose(s, [...s.memory.contacts.values()].filter((c) => c.visible));
      target = contact.id;
      const away = distance(s.me.pos, contact.pos);
      let slot = gunFor(s, away);
      // no time to reload with someone this close: bring out the next gun
      if (s.me.reloading && s.skill.careful && away < 20) {
        const held = heldSlot(s);
        slot = gunFor({ ...s, empty: new Set([...s.empty, held]) }, away);
      }
      const plan: Plan = { target: contact.id, slot };
      if (away > ADVANCE_M && s.weapons[slot]?.automatic) plan.goTo = contact.pos;
      else {
        const step = sidestep(s, contact.pos);
        if (step) plan.step = step;
        plan.crouch = crouch;
      }
      // one thought of throwing something for each enemy met
      if (threwAt !== contact.id) {
        threwAt = contact.id;
        if (away < ITEM_M && s.me.items.length) {
          if (s.random() < s.skill.itemChance) plan.lob = { kind: 'item', id: s.me.items[0]!, at: { ...contact.pos, y: contact.pos.y + 1 } };
        } else {
          const lob = chooseGrenade(s, contact.pos, s.skill.grenadeChance * OPEN_GRENADE_SHARE);
          if (lob) plan.lob = lob;
        }
      }
      return plan;
    },
  };
}
