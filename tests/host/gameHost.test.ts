import { beforeAll, expect, it } from 'vitest';
import { throwables } from '../../src/content/throwables';
import { weapons } from '../../src/content/weapons';
import { grenades } from '../../src/content/grenades';
import { createMover, type Mover } from '../../src/core/movement';
import { createGameHost } from '../../src/host/gameHost';
import type { HostMsg } from '../../src/protocol/messages';
import { cmd, flatMap } from '../helpers';

let mover: Mover;
beforeAll(async () => { mover = await createMover(flatMap); });

function setup() {
  const sent: [string, HostMsg][] = [];
  const host = createGameHost({ map: flatMap, mover, weapons, grenades, throwables, random: () => 0, send: (to, msg) => sent.push([to, msg]) });
  const hello = (id: string) => host.receive(id, JSON.stringify({ t: 'hello', name: id }));
  return { host, sent, hello };
}

it('welcomes a player and sends 30 snapshots per second', () => {
  const s = setup();
  s.hello('a');
  for (let i = 0; i < 10; i++) s.host.advance(0.1);
  expect(s.sent[0]).toEqual(['a', { t: 'welcome', id: 'a', mapId: 'flat' }]);
  expect(s.sent.filter(([, m]) => m.t === 'snap')).toHaveLength(30);
});
it('tells the 17th player the room is full', () => {
  const s = setup();
  for (let i = 0; i < 17; i++) s.hello(`p${i}`);
  expect(s.sent.at(-1)).toEqual(['p16', { t: 'full' }]);
});
it('ignores broken input and unknown players, and forgets players who leave', () => {
  const s = setup();
  s.hello('a');
  s.host.receive('a', '{');
  s.host.receive('ghost', JSON.stringify({ t: 'input', cmds: [cmd()] }));
  s.host.leave('a');
  expect(() => s.host.advance(0.1)).not.toThrow();
  expect(s.sent.some(([, m]) => m.t === 'snap' && m.snap.players.length > 0)).toBe(false);
});
