import { beforeAll, expect, it } from 'vitest';
import { throwables } from '../../src/content/throwables';
import { weapons } from '../../src/content/weapons';
import { grenades } from '../../src/content/grenades';
import { EYE } from '../../src/core/constants';
import { createMatch } from '../../src/core/match';
import { createMover, type Mover } from '../../src/core/movement';
import type { MatchEvent } from '../../src/core/types';
import { cmd, flatMap } from '../helpers';

let mover: Mover;
beforeAll(async () => { mover = await createMover(flatMap); });

function setup(primary = 'rifle') {
  const match = createMatch({ map: flatMap, mover, weapons, grenades, throwables, random: () => 0 });
  match.addPlayer('a', 'A', primary);
  match.addPlayer('b', 'B');
  let seq = 0;
  const events: MatchEvent[] = [];
  const inHand = weapons.all().findIndex((w) => w.id === primary); // the game client sends this until the player switches
  const ticks = (n: number, input: Parameters<typeof cmd>[0] = {}) => {
    for (let i = 0; i < n; i++) {
      match.applyInput('a', cmd({ viewTimeMs: match.snapshot().timeMs, slot: inHand, ...input, seq: ++seq }));
      events.push(...match.tick(1 / 60));
    }
  };
  const me = () => match.snapshot().players[0]!;
  const b = () => match.snapshot().players[1]!;
  return { match, ticks, me, b, events };
}
const aim = Math.atan2(1 - 1.6, 20);

it.each(['rifle', 'sniper'])('carries all three guns, with the chosen %s in hand', (primary) => {
  const s = setup(primary);
  expect(s.me().weapon).toBe(primary);
  const carried = [0, 1, 2].map((slot) => {
    s.ticks(1, { slot });
    return [s.me().weapon, s.me().ammo];
  });
  expect(carried).toEqual([['rifle', 30], ['sniper', 5], ['pistol', 12]]);
});
it('has the chosen weapon in hand again after respawning', () => {
  const s = setup('sniper');
  s.ticks(1, { slot: 2 });
  expect(s.me().weapon).toBe('pistol');
  for (let shot = 1; shot <= 4; shot++) { // 'b' turns round and shoots 'a' dead
    s.match.applyInput('b', cmd({ seq: shot * 2, yaw: Math.PI, pitch: aim, fire: true, viewTimeMs: s.match.snapshot().timeMs }));
    for (let i = 0; i < 9; i++) s.match.tick(1 / 60);
    s.match.applyInput('b', cmd({ seq: shot * 2 + 1, yaw: Math.PI, pitch: aim }));
  }
  expect(s.match.snapshot().players[0]!.alive).toBe(false);
  for (let i = 0; i < 310; i++) s.match.tick(1 / 60);
  expect([s.me().alive, s.me().weapon]).toEqual([true, 'sniper']);
});
it('fires a semi-automatic once per trigger pull', () => {
  const s = setup('sniper');
  s.ticks(200, { fire: true, pitch: 1 });
  expect(s.me().ammo).toBe(4);
  s.ticks(1);
  s.ticks(1, { fire: true, pitch: 1 });
  expect(s.me().ammo).toBe(3);
});
it('reloads on request', () => {
  const s = setup();
  s.ticks(30, { fire: true, pitch: 1 });
  s.ticks(1, { reload: true });
  expect(s.me().reloading).toBe(true);
  s.ticks(160);
  expect([s.me().ammo, s.me().reloading]).toEqual([30, false]);
});
it('a sniper body shot at 20 m kills', () => {
  const s = setup('sniper');
  s.ticks(1, { fire: true, pitch: aim });
  s.ticks(5, { pitch: aim });
  expect(s.b().alive).toBe(false);
});
it('reports the shot, and where the bullet hit a player or the world', () => {
  const s = setup();
  s.ticks(1, { fire: true, pitch: aim });
  s.ticks(8);
  s.ticks(1, { fire: true, pitch: -0.5 });
  s.ticks(3);
  expect(s.events.filter((e) => e.type === 'shot')).toHaveLength(2);
  const impacts = s.events.flatMap((e) => (e.type === 'impact' ? [e] : []));
  expect(impacts.map((e) => e.surface)).toEqual(['player', 'world']);
  expect(impacts[1]!.normal).toEqual({ x: 0, y: 1, z: 0 });
  expect(impacts[1]!.pos.y).toBeCloseTo(0, 1);
});
it('lets the pistol fire straight after a sniper shot, without skipping the sniper delay', () => {
  const s = setup('sniper');
  s.ticks(1, { fire: true, pitch: 1 });
  s.ticks(1, { slot: 2 });
  s.ticks(1, { fire: true, pitch: 1, slot: 2 });
  expect(s.me().ammo).toBe(11);
  s.ticks(1);
  s.ticks(1, { fire: true, pitch: 1 });
  expect(s.me().ammo).toBe(4);
});
it('keeps a quick tap when a burst of late inputs overflows the queue', () => {
  const match = createMatch({ map: flatMap, mover, weapons, grenades, throwables, random: () => 0 });
  match.addPlayer('a', 'A');
  match.tick(1 / 60);
  for (let seq = 1; seq <= 12; seq++) match.applyInput('a', cmd({ seq, pitch: 1, fire: seq === 2 }));
  for (let i = 0; i < 12; i++) match.tick(1 / 60);
  expect(match.snapshot().players[0]!.ammo).toBe(29);
});
it.each(['rifle', 'sniper', 'pistol'])('a level %s shot hits where the sight points at its zero distance', (id) => {
  const weapon = weapons.get(id);
  const wall = { center: { x: 0, y: 2, z: -weapon.zeroM - 0.5 }, size: { x: 4, y: 4, z: 1 } };
  const match = createMatch({ map: { ...flatMap, boxes: [...flatMap.boxes, wall], spawns: [{ x: 0, y: 0, z: 0 }] }, mover, weapons, grenades, throwables });
  match.addPlayer('a', 'A', id);
  const slot = weapons.all().indexOf(weapon);
  match.applyInput('a', cmd({ fire: true, slot }));
  const events = Array.from({ length: 60 }, () => match.tick(1 / 60)).flat();
  const impact = events.flatMap((e) => (e.type === 'impact' ? [e] : []))[0]!;
  expect(impact.pos.z).toBeCloseTo(-weapon.zeroM, 1);
  expect(Math.abs(impact.pos.y - EYE.stand)).toBeLessThan(0.02);
});
