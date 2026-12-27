import { beforeAll, describe, expect, it } from 'vitest';
import { reconcile } from '../../src/client/prediction';
import { createMatch, type Match } from '../../src/core/match';
import { createMover, type Mover } from '../../src/core/movement';
import type { MapDef, MatchEvent } from '../../src/core/types';
import { throwables } from '../../src/content/throwables';
import { weapons } from '../../src/content/weapons';
import { grenades } from '../../src/content/grenades';
import { cmd, flatMap } from '../helpers';

const DT = 1 / 60;
// spawns: a=(0,0,0), b=(0,0,-20): 'a' looks down -z straight at 'b'
let mover: Mover;
beforeAll(async () => { mover = await createMover(flatMap); });

const setup = (map: MapDef = flatMap, m: Mover = mover) => {
  const match = createMatch({ map, mover: m, weapons, grenades, throwables, random: () => 0 });
  match.addPlayer('a', 'A');
  match.addPlayer('b', 'B');
  let seq = 0;
  const events: MatchEvent[] = [];
  const ticks = (n: number, input?: Parameters<typeof cmd>[0]) => {
    for (let i = 0; i < n; i++) {
      if (input) match.applyInput('a', cmd({ viewTimeMs: match.snapshot().timeMs, ...input, seq: ++seq }));
      events.push(...match.tick(DT));
    }
  };
  return { match, ticks, events };
};
const player = (m: Match, id: string) => m.snapshot().players.find((p) => p.id === id)!;
/** pitch from a's eye (1.6 m) to a height at 20 m */
const aimAt = (height: number) => Math.atan2(height - 1.6, 20);
const shoot = (s: ReturnType<typeof setup>, pitch: number, shots: number) => {
  for (let i = 0; i < shots; i++) { s.ticks(1, { fire: true, pitch }); s.ticks(8, { pitch }); }
};

describe('match', () => {
  it('spawns players apart with unique teams', () => {
    const { match } = setup();
    expect(player(match, 'b').pos.z).not.toBe(player(match, 'a').pos.z);
    expect(player(match, 'a').teamId).not.toBe(player(match, 'b').teamId);
  });
  it('hits a player between two ticks', () => {
    const s = setup();
    shoot(s, aimAt(1.0), 1);
    expect(player(s.match, 'b').health).toBe(70);
  });
  it('is blocked by a wall', async () => {
    const walled = { ...flatMap, boxes: [...flatMap.boxes, { center: { x: 0, y: 2, z: -10 }, size: { x: 6, y: 4, z: 0.2 } }] };
    const s = setup(walled, await createMover(walled));
    shoot(s, aimAt(1.0), 1);
    expect(player(s.match, 'b').health).toBe(100);
  });
  it('kills with 4 body hits', () => {
    const s = setup();
    shoot(s, aimAt(1.0), 3);
    expect(player(s.match, 'b').alive).toBe(true);
    shoot(s, aimAt(1.0), 1);
    expect(player(s.match, 'b').alive).toBe(false);
    expect(player(s.match, 'a').kills).toBe(1);
    expect(s.events).toContainEqual({ type: 'kill', killer: 'a', victim: 'b', weapon: 'rifle' });
  });
  it('kills with 1 head hit', () => {
    const s = setup();
    shoot(s, aimAt(1.62), 1);
    expect(player(s.match, 'b').alive).toBe(false);
  });
  it('respawns after 5 s with full health', () => {
    const s = setup();
    shoot(s, aimAt(1.62), 1);
    s.ticks(4 * 60);
    expect(player(s.match, 'b').alive).toBe(false);
    s.ticks(70);
    expect(player(s.match, 'b').alive).toBe(true);
    expect(player(s.match, 'b').health).toBe(100);
  });
  it('limits fire rate', () => {
    const s = setup();
    s.ticks(30, { fire: true, pitch: 1 });
    expect(player(s.match, 'a').ammo).toBe(25);
  });
  it('fires while sprinting, at full pace', () => {
    const s = setup();
    s.ticks(30, { fire: true, sprint: true, moveZ: 1, pitch: 1 });
    expect(player(s.match, 'a').ammo).toBe(25);
    expect(player(s.match, 'a').pos.z).toBeCloseTo(-4.5, 1); // 9 m/s for half a second
  });
  it('tells the client enough to predict a sprint after firing exactly', () => {
    const s = setup();
    s.ticks(10, { fire: true, sprint: true, moveZ: 1, pitch: 1 });
    const seen = player(s.match, 'a');
    const later = Array.from({ length: 40 }, (_, i) => cmd({ seq: 11 + i, sprint: true, moveZ: 1 }));
    const predicted = reconcile(
      { pos: seen.pos, velY: seen.velY, crouched: seen.crouched, grounded: seen.grounded, climb: seen.climb, firingLeft: seen.firingLeft },
      seen.lastSeq, later, mover, DT,
    );
    s.ticks(40, { sprint: true, moveZ: 1 });
    expect(predicted.pos.z).toBeCloseTo(player(s.match, 'a').pos.z, 6);
  });
  it('stops at an empty magazine, then reloads', () => {
    const s = setup();
    s.ticks(200, { fire: true, pitch: 1 });
    expect(player(s.match, 'a').ammo).toBe(0);
    s.ticks(160);
    expect(player(s.match, 'a').ammo).toBe(30);
  });
  it.each([
    ['hits where the shooter saw the target', 9, 100, 70],
    ['misses the same shot without rewind', 9, 0, 100],
    ['rewinds at most 100 ms', 30, 1000, 100],
  ])('%s', (_name, strafeTicks, viewAgeMs, health) => {
    const s = setup();
    for (let i = 1; i <= strafeTicks; i++) { s.match.applyInput('b', cmd({ seq: i, moveX: 1 })); s.ticks(1); }
    const viewTimeMs = s.match.snapshot().timeMs - viewAgeMs;
    s.match.applyInput('b', cmd({ seq: 999, moveX: 1 }));
    s.ticks(1, { fire: true, pitch: aimAt(1.0), viewTimeMs });
    s.ticks(8, { viewTimeMs });
    expect(player(s.match, 'b').health).toBe(health);
  });
  it('survives the shooter leaving while the bullet flies', () => {
    const s = setup();
    s.ticks(1, { fire: true, pitch: aimAt(1.62) });
    s.match.removePlayer('a');
    expect(() => s.ticks(30)).not.toThrow();
    expect(s.match.snapshot().players.map((p) => p.id)).toEqual(['b']);
  });
  it('moves at most one step per tick however many inputs arrive', () => {
    const s = setup();
    for (let i = 1; i <= 1000; i++) s.match.applyInput('a', cmd({ seq: i, moveZ: 1 }));
    s.ticks(1);
    expect(-player(s.match, 'a').pos.z).toBeLessThan(0.06);
  });
  it('drains a burst of late inputs instead of lagging for ever', () => {
    const s = setup();
    s.ticks(30);
    for (let i = 1; i <= 6; i++) s.match.applyInput('a', cmd({ seq: i, moveZ: 1 }));
    for (let i = 7; i <= 12; i++) { s.match.applyInput('a', cmd({ seq: i, moveZ: 1 })); s.ticks(1); }
    s.ticks(1);
    expect(player(s.match, 'a').lastSeq).toBe(12);
  });
  it('does not let a flood of inputs run faster than time', () => {
    const s = setup();
    let seq = 0;
    for (let t = 0; t < 120; t++) {
      for (let i = 0; i < 4; i++) s.match.applyInput('a', cmd({ seq: ++seq, moveZ: 1 }));
      s.ticks(1);
    }
    expect(-player(s.match, 'a').pos.z).toBeLessThan(6.4); // 2 s of walking plus a short burst
  });
  it('lasts 15 minutes when no length is chosen, and ends once', () => {
    const match = createMatch({ map: flatMap, mover, weapons, grenades, throwables, random: () => 0 });
    const events: MatchEvent[] = [];
    for (let i = 0; i < 899; i++) events.push(...match.tick(1));
    expect(match.snapshot().remainingSec).toBeGreaterThan(0);
    for (let i = 0; i < 3; i++) events.push(...match.tick(1));
    expect(events.filter((e) => e.type === 'matchEnd')).toHaveLength(1);
    expect(match.snapshot().remainingSec).toBe(0);
  });
});
