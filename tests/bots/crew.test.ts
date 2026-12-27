import { beforeAll, describe, expect, it } from 'vitest';
import { createSight } from '../../src/bots/sight';
import { difficulties } from '../../src/content/difficulties';
import { grenades } from '../../src/content/grenades';
import { PLAY_MAPS } from '../../src/content/maps';
import { throwables } from '../../src/content/throwables';
import { PRIMARY_IDS, weapons } from '../../src/content/weapons';
import { createCrew } from '../../src/bots/crew';
import { BOT_FILL, MAX_PLAYERS } from '../../src/core/constants';
import { createMover, type Mover } from '../../src/core/movement';
import { createGameHost } from '../../src/host/gameHost';
import type { HostMsg } from '../../src/protocol/messages';
import { NAME_MAX } from '../../src/protocol/messages';
import { cmd } from '../helpers';
import { botMatch, box, yard } from './helpers';

const flat = yard();
let mover: Mover;
beforeAll(async () => { mover = await createMover(flat); });

describe('filling the room', () => {
  const room = () => {
    const sent: [string, HostMsg][] = [];
    const host = createGameHost({
      map: flat, mover, weapons, grenades, throwables, send: (to, msg) => sent.push([to, msg]),
      bots: (match) => createCrew({ match, map: flat, skill: difficulties.get('medium'), weapons, primaries: PRIMARY_IDS, grenades, throwables }),
    });
    const hello = (id: string) => host.receive(id, JSON.stringify({ t: 'hello', name: id }));
    const players = () => {
      sent.length = 0;
      host.advance(2 / 60);
      const snap = sent.map(([, m]) => m).findLast((m) => m.t === 'snap');
      return snap?.t === 'snap' ? snap.snap.players : [];
    };
    const bots = () => players().filter((p) => p.id.startsWith('bot:'));
    return { host, sent, hello, players, bots };
  };

  it('holds 10 from the start, and a person takes the place of a bot', () => {
    expect(BOT_FILL).toBe(10);
    const r = room();
    expect(r.players()).toHaveLength(BOT_FILL);
    r.hello('a');
    expect(r.players()).toHaveLength(BOT_FILL);
    expect(r.bots()).toHaveLength(BOT_FILL - 1);
    r.hello('a'); // saying hello twice takes no second place
    expect(r.bots()).toHaveLength(BOT_FILL - 1);
    r.host.leave('a');
    expect(r.bots()).toHaveLength(BOT_FILL);
    r.host.leave('stranger');
    expect(r.bots()).toHaveLength(BOT_FILL);
  });

  it('lets more than ten people play, with no bots among them', () => {
    const r = room();
    for (let i = 0; i < 12; i++) r.hello(`p${i}`);
    expect(r.players()).toHaveLength(12);
    expect(r.bots()).toHaveLength(0);
  });

  it('never keeps a person out: 16 people fit, and only then is it full', () => {
    const r = room();
    for (let i = 0; i < MAX_PLAYERS; i++) r.hello(`p${i}`);
    expect(r.players()).toHaveLength(MAX_PLAYERS);
    expect(r.bots()).toHaveLength(0);
    r.sent.length = 0;
    r.hello('late');
    expect(r.sent).toEqual([['late', { t: 'full' }]]);
  });

  it('names them like Counter-Strike, each differently and short enough', () => {
    const names = room().bots().map((p) => p.name);
    expect(new Set(names).size).toBe(names.length);
    expect(names.every((n) => n.startsWith('BOT ') && n.length <= NAME_MAX)).toBe(true);
  });
});

describe('fair play', () => {
  /** one bot at the middle facing -z, and a person 20 m in front who has taken a step */
  function duel({ wall = false, level = 'high', moved = true } = {}) {
    const map = yard(wall ? [box(0, 0, -10, 40, 4, 0.4)] : []);
    const m = botMatch(map, mover, { level, size: 2 });
    map.spawns[0] = { x: 0, y: 0, z: -20 };
    m.match.addPlayer('me', 'me');
    map.spawns[0] = { x: 0, y: 0, z: 0 };
    m.crew.fill(1);
    let seq = 0;
    const play = (seconds: number) => {
      let shots = 0;
      for (let i = 0; i < seconds * 60; i++) {
        m.match.applyInput('me', cmd({ seq: ++seq, moveX: moved && seq < 20 ? 1 : 0 }));
        shots += m.tick().filter((e) => e.type === 'shot' && e.by !== 'me').length;
      }
      return shots;
    };
    return { ...m, play };
  }

  it('does not shoot before its reaction time, then does', () => {
    const d = duel({ level: 'medium' });
    expect(d.play(0.5)).toBe(0);
    expect(d.play(4)).toBeGreaterThan(0);
  });

  it('does not see or shoot through a wall', () => {
    const d = duel({ wall: true });
    d.play(1);
    const health = d.players().find((p) => p.id === 'me')!.health;
    expect(health).toBe(100);
  });

  it('leaves alone a person who has not moved yet', () => {
    expect(duel({ moved: false }).play(5)).toBe(0);
  });

  it('cannot see past a wall or a bush', () => {
    const hidden = yard([box(0, 0, -5, 4, 3, 0.3)]);
    const [from, to] = [{ x: 0, y: 1.6, z: 0 }, { x: 0, y: 1, z: -10 }];
    expect(createSight(flat)(from, to)).toBe(true);
    expect(createSight(hidden)(from, to)).toBe(false);
    expect(createSight({ ...flat, decor: [{ kind: 'bush', pos: { x: 0, y: 0, z: -9 }, size: 1.6, turn: 0 }] })(from, to)).toBe(false);
  });

  it('kills sooner on High than on Medium', () => {
    const timeToKill = (level: string) => {
      const d = duel({ level });
      for (let t = 0; t < 20; t += 0.1) {
        d.play(0.1);
        if (d.players().find((p) => p.id === 'me')!.deaths) return t;
      }
      return 20;
    };
    expect(timeToKill('high')).toBeLessThan(timeToKill('medium'));
  });
});

describe('a match of bots', () => {
  it.each(PLAY_MAPS.flatMap((m) => difficulties.all().map((d) => [m.id, d.id, m] as const)))('%s on %s: they move, fight and die', async (_map, level, map) => {
    const m = botMatch(map, await createMover(map), { level });
    m.crew.fill(0);
    const start = m.players().map((p) => ({ ...p.pos }));
    const events = m.run(45);
    expect(events.filter((e) => e.type === 'kill').length).toBeGreaterThan(5);
    const moved = m.players().filter((p, i) => Math.hypot(p.pos.x - start[i]!.x, p.pos.z - start[i]!.z) > 5);
    expect(moved.length).toBeGreaterThan(BOT_FILL * 0.6);
  });
});
