import { createClient } from 'redis';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { WebSocket } from 'ws';
import { createSignalServer, parseTarget } from '../../signal/http';
import { memoryStore } from '../../signal/memoryStore';
import { redisStore } from '../../signal/redisStore';
import { createService } from '../../signal/service';
import { MAX_PEERS, PEER_TTL_S, type RoomStore } from '../../signal/store';

// set TEST_REDIS_URL to run the same cases against a real Redis (it is flushed)
const REDIS = process.env.TEST_REDIS_URL;

it('reads the room from the public path or the rewrite query', () => {
  expect(parseTarget('/api/rooms')).toEqual({ create: true, code: null, token: null });
  expect(parseTarget('/api/rooms/ABC234/ws?token=t')).toEqual({ create: false, code: 'ABC234', token: 't' });
  expect(parseTarget('/api/server?room=ABC234&token=t')).toEqual({ create: false, code: 'ABC234', token: 't' });
  expect(parseTarget('/api/rooms/nope!!')).toEqual({ create: false, code: null, token: null });
});

/** Two servers on one store stand for two function instances. */
function suite(name: string, make: () => Promise<RoomStore & { quit?(): Promise<void> }>) {
  describe(name, () => {
    const stores: (RoomStore & { quit?(): Promise<void> })[] = [];
    const servers: ReturnType<typeof createSignalServer>[] = [];
    const open: WebSocket[] = [];
    let ports: number[] = [];

    beforeAll(async () => {
      const shared = await make();
      for (const store of [shared, REDIS && name === 'redis' ? await make() : shared]) {
        stores.push(store);
        const service = createService(store, () => crypto.randomUUID(), Math.random);
        const server = createSignalServer(async () => service);
        servers.push(server);
        await new Promise<void>((done) => server.listen(0, done));
      }
      ports = servers.map((s) => (s.address() as { port: number }).port);
    });
    beforeEach(() => open.splice(0).forEach((ws) => ws.close()));
    afterAll(async () => {
      open.forEach((ws) => ws.close());
      servers.forEach((s) => s.close());
      await new Promise((r) => setTimeout(r, 100));
      await Promise.all([...new Set(stores)].map((s) => s.quit?.()));
    });

    const create = async () =>
      (await (await fetch(`http://localhost:${ports[0]}/api/rooms`, { method: 'POST' })).json()) as { code: string; hostToken: string };

    function socket(instance: number, code: string, token?: string) {
      const ws = new WebSocket(`ws://localhost:${ports[instance]}/api/rooms/${code}/ws${token ? `?token=${token}` : ''}`);
      open.push(ws);
      const inbox: any[] = [];
      ws.on('message', (d) => inbox.push(JSON.parse(String(d))));
      const next = async () => {
        for (let i = 0; i < 200 && !inbox.length; i++) await new Promise((r) => setTimeout(r, 10));
        return inbox.shift();
      };
      const send = (msg: object) => ws.send(JSON.stringify(msg));
      const opened = new Promise((r) => ws.on('open', r));
      const ended = new Promise((r) => ws.on('close', r));
      return { ws, next, send, opened, ended };
    }
    const settle = () => new Promise((r) => setTimeout(r, 100));

    it('relays between a host and a guest on different instances, and kicks', async () => {
      const { code, hostToken } = await create();
      const host = socket(0, code, hostToken);
      await host.opened;
      await settle();
      const guest = socket(1, code);
      const { peerId } = await guest.next();
      expect(await host.next()).toEqual({ t: 'peer', peerId });
      host.send({ t: 'signal', to: peerId, data: 'offer' });
      expect(await guest.next()).toEqual({ t: 'signal', from: 'host', data: 'offer' });
      guest.send({ t: 'signal', to: 'host', data: 'answer' });
      expect(await host.next()).toEqual({ t: 'signal', from: peerId, data: 'answer' });
      host.send({ t: 'kick', peerId });
      await guest.ended;
      expect(await host.next()).toEqual({ t: 'left', peerId });
    });

    it('refuses bad codes and guests without a host', async () => {
      expect((await fetch(`http://localhost:${ports[0]}/api/rooms/ZZZZZZ`)).status).toBe(404);
      expect((await socket(1, 'ZZZZZZ').next()).reason).toBe('not_found');
      const { code, hostToken } = await create();
      expect((await socket(0, code).next()).reason).toBe('closed');
    });

    it('lets a returning host replace a socket the server still thinks is open', async () => {
      const { code, hostToken } = await create();
      const stale = socket(0, code, hostToken);
      await stale.opened;
      await settle();
      const fresh = socket(1, code, hostToken);
      await fresh.opened;
      await stale.ended;
      await settle();
      const guest = socket(0, code);
      const { peerId } = await guest.next();
      expect(await fresh.next()).toEqual({ t: 'peer', peerId });
    });

    it('lets the host come back after its socket drops', async () => {
      const { code, hostToken } = await create();
      const first = socket(0, code, hostToken);
      await first.opened;
      await settle();
      first.ws.close();
      await settle();
      const second = socket(1, code, hostToken);
      await second.opened;
      await settle();
      const guest = socket(0, code);
      expect((await guest.next()).t).toBe('joined');
    });

    it('frees the places of guests whose connection must be gone', async () => {
      let time = Date.now();
      const store = name === 'redis' ? await redisStore(REDIS!, () => time) : memoryStore(() => time);
      stores.push(store);
      await store.claim('STALE2', 'token');
      await store.takeHost('STALE2', 'owner');
      for (let i = 0; i < MAX_PEERS; i++) expect(await store.addPeer('STALE2', `p${i}`)).toBe('ok');
      expect(await store.addPeer('STALE2', 'late')).toBe('full');
      // the host keeps pinging while the guests' entries age past their limit
      for (let passed = 0; passed <= PEER_TTL_S; passed += 60) {
        time += 60_000;
        await store.keepAlive('STALE2');
      }
      expect(await store.addPeer('STALE2', 'late')).toBe('ok');
    });
  });
}

suite('memory', async () => memoryStore());
if (REDIS) {
  suite('redis', async () => {
    const admin = createClient({ url: REDIS });
    await admin.connect();
    await admin.flushDb();
    await admin.quit();
    return redisStore(REDIS);
  });
}
