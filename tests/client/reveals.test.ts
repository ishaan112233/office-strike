import { describe, expect, it } from 'vitest';
import { createReveals } from '../../src/client/reveals';
import type { MatchEvent, PlayerSnapshot } from '../../src/core/types';

const at = (id: string, x: number, alive = true, yaw = 0) => ({ id, alive, yaw, pos: { x, y: 0, z: 0 } }) as PlayerSnapshot;
const shot = (by: string): MatchEvent => ({ type: 'shot', by, weapon: 'rifle', pos: { x: 0, y: 0, z: 0 } });
const xs = (list: PlayerSnapshot[]) => list.map((p) => p.pos.x);

describe('who shows on the minimap', () => {
  it('shows a player who fires, where they are now, for 5 seconds', () => {
    const reveals = createReveals();
    reveals.events([shot('bot:1')], 1000);
    expect(xs(reveals.shooters([at('bot:1', 3)], 'me', 1000))).toEqual([3]);
    expect(xs(reveals.shooters([at('bot:1', 8)], 'me', 5999))).toEqual([8]);
    expect(reveals.shooters([at('bot:1', 8)], 'me', 6000)).toEqual([]);
  });
  it('says which way they face, as of now', () => {
    const reveals = createReveals();
    reveals.events([shot('a')], 0);
    expect(reveals.shooters([at('a', 1, true, 2)], 'me', 100)[0]!.yaw).toBe(2);
    expect(reveals.shooters([at('a', 1, true, -1)], 'me', 200)[0]!.yaw).toBe(-1);
  });
  it('counts the 5 seconds from the last shot', () => {
    const reveals = createReveals();
    reveals.events([shot('a')], 0);
    reveals.events([shot('a')], 4000);
    expect(reveals.shooters([at('a', 1)], 'me', 8999)).toHaveLength(1);
  });
  it('shows nobody who has not fired, and never me', () => {
    const reveals = createReveals();
    reveals.events([shot('me')], 0);
    expect(reveals.shooters([at('me', 0), at('quiet', 1)], 'me', 10)).toEqual([]);
  });
  it('forgets a player who dies, also after they are back', () => {
    const reveals = createReveals();
    reveals.events([shot('a')], 0);
    expect(reveals.shooters([at('a', 1, false)], 'me', 10)).toEqual([]);
    reveals.events([{ type: 'kill', killer: 'me', victim: 'a', weapon: 'rifle' }], 20);
    expect(reveals.shooters([at('a', 1)], 'me', 30)).toEqual([]);
  });
});
