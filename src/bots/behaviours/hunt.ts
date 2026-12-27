/** Someone was here a moment ago, or was heard, or shot it: go and look, and maybe throw something first. */
import type { Vec3 } from '../../core/types';
import { distance } from '../senses';
import { chooseGrenade } from './grenade';
import { gunFor, halfEmpty } from './guns';
import type { Behaviour, Plan, Situation } from './types';

const SEEN_SEC = 6;
const HIT_SEC = 4;
const HEARD_SEC = 7;
const THERE_M = 2.5;
const LOOK_M = 45;

interface Lead { pos: Vec3; at: number; id?: string }

export function hunt(): Behaviour {
  let considered = '';

  function lead({ memory, now }: Situation): Lead | null {
    const leads: Lead[] = [
      ...[...memory.contacts.values()].filter((c) => now - c.seenAt < SEEN_SEC).map((c) => ({ pos: c.pos, at: c.seenAt + 2, id: c.id })),
      ...(memory.threat && now - memory.threat.at < HIT_SEC ? [{ pos: memory.threat.pos, at: memory.threat.at + 3 }] : []),
      ...(memory.noise && now - memory.noise.at < HEARD_SEC ? [memory.noise] : []),
    ];
    return leads.sort((a, b) => b.at - a.at)[0] ?? null;
  }

  /** once for each enemy that ducks out of sight */
  function grenade(s: Situation, at: Lead): Plan['lob'] {
    const contact = at.id ? s.memory.contacts.get(at.id) : undefined;
    if (!contact || s.now - contact.seenAt < 0.6) return undefined;
    if (distance(s.me.pos, contact.pos) > s.skill.fireRange) return undefined;
    const sighting = `${contact.id}:${contact.seenAt}`;
    if (considered === sighting) return undefined;
    considered = sighting;
    return chooseGrenade(s, contact.pos, s.skill.grenadeChance);
  }

  return {
    id: 'hunt',
    urge: (s) => (lead(s) ? 50 : 0),
    act(s) {
      const at = lead(s)!;
      const away = distance(s.me.pos, at.pos);
      if (away < THERE_M) {
        // nobody here after all
        if (at.id) s.memory.contacts.delete(at.id);
        s.memory.noise = s.memory.threat = null;
        return {};
      }
      const plan: Plan = { goTo: at.pos, slot: gunFor(s, away), reload: halfEmpty(s) };
      if (away < LOOK_M || (s.memory.threat && s.now - s.memory.threat.at < 1)) plan.look = { ...at.pos, y: at.pos.y + 1.3 };
      const lob = grenade(s, at);
      if (lob) plan.lob = lob;
      return plan;
    },
  };
}
