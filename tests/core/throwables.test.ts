import { beforeAll, describe, expect, it } from 'vitest';
import { grenades } from '../../src/content/grenades';
import { throwables } from '../../src/content/throwables';
import { weapons } from '../../src/content/weapons';
import { aimDir } from '../../src/core/aim';
import { createMatch, type Arsenal } from '../../src/core/match';
import { createMover, type Mover } from '../../src/core/movement';
import { createItems } from '../../src/core/throwables';
import type { MapDef, MatchEvent } from '../../src/core/types';
import { cmd, flatMap } from '../helpers';

// 'b' stands 6 m in front of 'a', so a level throw lands on the chest
const close: MapDef = { ...flatMap, id: 'close', spawns: [{ x: 0, y: 0, z: 0 }, { x: 0, y: 0, z: -6 }] };
const HANDS = weapons.all().length;
const DT = 1 / 60;
let mover: Mover;
beforeAll(async () => { mover = await createMover(close); });

function setup(arsenal: Arsenal = weapons) {
  const match = createMatch({ map: close, mover, weapons: arsenal, grenades, throwables, random: () => 0 });
  match.addPlayer('a', 'A');
  match.addPlayer('b', 'B');
  let seq = 0;
  const events: MatchEvent[] = [];
  const ticks = (n: number, input: Parameters<typeof cmd>[0] = {}) => {
    for (let i = 0; i < n; i++) {
      match.applyInput('a', cmd({ slot: HANDS, viewTimeMs: match.snapshot().timeMs, ...input, seq: ++seq }));
      events.push(...match.tick(DT));
    }
  };
  const player = (id: string) => match.snapshot().players.find((p) => p.id === id)!;
  const lying = () => match.snapshot().thrown;
  const count = (type: MatchEvent['type']) => events.filter((e) => e.type === type).length;
  return { match, ticks, player, lying, events, count };
}
const throwIt = (s: ReturnType<typeof setup>, item: string, over: Parameters<typeof cmd>[0] = {}) => s.ticks(1, { toss: true, item, ...over });

describe('funny throwables', () => {
  it('every player starts with five: two bananas, a brick, a duck and a stapler', () => {
    expect(setup().player('a').items).toEqual(['banana', 'banana', 'brick', 'duck', 'stapler']);
  });
  it('a direct hit does 80, and two hits kill', () => {
    const s = setup();
    throwIt(s, 'banana');
    s.ticks(40);
    expect(s.player('b').health).toBe(20);
    expect(s.player('a').items).toEqual(['banana', 'brick', 'duck', 'stapler']);
    s.ticks(40);
    throwIt(s, 'brick');
    s.ticks(40);
    expect(s.player('b').alive).toBe(false);
    expect(s.player('a').kills).toBe(1);
  });
  it('tells everyone what it was that hit, so a duck can quack', () => {
    const s = setup();
    throwIt(s, 'duck');
    s.ticks(40);
    expect(s.events).toContainEqual(expect.objectContaining({ type: 'thump', kind: 'duck' }));
  });
  it('needs 1 second between throws', () => {
    const s = setup();
    throwIt(s, 'banana', { yaw: Math.PI });
    s.ticks(30);
    throwIt(s, 'brick', { yaw: Math.PI });
    expect(s.count('throw')).toBe(1);
    expect(s.player('a').itemWait).toBeGreaterThan(0);
    s.ticks(30);
    throwIt(s, 'brick', { yaw: Math.PI });
    expect(s.count('throw')).toBe(2);
  });
  it('is only thrown from the throwables hand, not while a gun is out', () => {
    const s = setup();
    throwIt(s, 'banana', { slot: 0 });
    expect(s.player('a').items).toHaveLength(5);
    expect(s.count('throw')).toBe(0);
  });
  it('does not fire a gun while the throwables are in hand', () => {
    const s = setup();
    s.ticks(30, { fire: true });
    expect(s.count('shot')).toBe(0);
    s.ticks(1, { slot: 0 });
    expect(s.player('a').ammo).toBe(30);
  });
  it('shows the item in hand, and how many of it there are', () => {
    const s = setup();
    s.ticks(1, { item: 'brick' });
    expect([s.player('a').weapon, s.player('a').ammo, s.player('a').reserve]).toEqual(['brick', 1, 5]);
  });
  it('lies where it fell until someone walks over it', () => {
    const s = setup();
    throwIt(s, 'stapler', { yaw: Math.PI, pitch: -0.3 }); // away from 'b'
    s.ticks(200);
    expect(s.lying()).toHaveLength(1);
    expect(s.lying()[0]!.kind).toBe('stapler');
    expect(s.lying()[0]!.pos.y).toBeLessThan(0.1);
    expect(s.lying()[0]!.pos.z).toBeLessThan(10); // it stops near where it lands, not far down the map
    expect(s.player('a').items).toHaveLength(4);
    s.ticks(220, { yaw: Math.PI, moveZ: 1 });
    expect(s.lying()).toHaveLength(0);
    expect(s.player('a').items).toContain('stapler');
    expect(s.count('pickup')).toBe(1);
  });
  it('never hurts the player who threw it', () => {
    const s = setup();
    throwIt(s, 'brick', { pitch: 1.55 });
    s.ticks(300);
    expect(s.player('a').health).toBe(100);
  });
  it('gives five again after respawning', () => {
    const s = setup();
    throwIt(s, 'banana', { yaw: Math.PI });
    for (let shot = 1; shot <= 4; shot++) { // 'b' turns round and shoots 'a' dead
      s.match.applyInput('b', cmd({ seq: shot * 2, yaw: Math.PI, pitch: -0.1, fire: true, viewTimeMs: s.match.snapshot().timeMs }));
      for (let i = 0; i < 9; i++) s.match.tick(DT);
      s.match.applyInput('b', cmd({ seq: shot * 2 + 1, yaw: Math.PI, pitch: -0.1 }));
    }
    expect(s.player('a').alive).toBe(false);
    for (let i = 0; i < 310; i++) s.match.tick(DT);
    expect(s.player('a').items).toHaveLength(5);
  });
  it('says when every gun is empty', () => {
    const tiny = { ...weapons.get('pistol'), magSize: 1, reserve: 0 };
    const s = setup({ get: () => tiny, all: () => [tiny] });
    expect(s.player('a').gunsEmpty).toBe(false);
    s.ticks(1, { slot: 0, fire: true, pitch: 1 });
    expect(s.player('a').gunsEmpty).toBe(true);
  });
});

describe('items in the world', () => {
  const from = { x: 0, y: 1.6, z: 0 };
  const run = (items: ReturnType<typeof createItems>, targets: Parameters<ReturnType<typeof createItems>['step']>[2], seconds: number, startMs = 0) =>
    Array.from({ length: seconds * 60 }, (_, i) => items.step(DT, startMs + i * DT * 1000, targets)).flat();

  it('hurts nobody once it has bounced', () => {
    const items = createItems(flatMap.boxes);
    items.throw('a', throwables.get('brick'), from, aimDir({ yaw: 0, pitch: -0.35 }));
    const strikes = run(items, [{ id: 'b', pos: { x: 0, y: 0, z: -6 }, crouched: false }], 3);
    expect(strikes.map((s) => s.target)).toEqual([undefined]);
  });
  it('is left lying when the finder has no room', () => {
    const items = createItems(flatMap.boxes);
    items.throw('a', throwables.get('banana'), from, aimDir({ yaw: 0, pitch: -1.5 }));
    run(items, [], 3);
    const feet = { ...items.list()[0]!.pos, y: 0 };
    expect(items.take(feet, 0)).toEqual([]);
    expect(items.take(feet, 2)).toEqual(['banana']);
    expect(items.list()).toEqual([]);
  });
  it('disappears after a minute, and no more than 60 lie about', () => {
    const items = createItems(flatMap.boxes);
    for (let i = 0; i < 70; i++) items.throw('a', throwables.get('banana'), from, aimDir({ yaw: i / 10, pitch: 0 }));
    run(items, [], 3);
    expect(items.list()).toHaveLength(60);
    run(items, [], 1, 70_000);
    expect(items.list()).toEqual([]);
  });
});
