import { testRange } from '../content/maps/testRange';
import { TICK_HZ } from '../core/constants';
import { createLoop } from '../core/loop';
import { createMover } from '../core/movement';
import type { Body, InputCmd, Snapshot } from '../core/types';
import type { Link } from '../net/clientPeer';
import { MAX_CMDS_PER_MSG } from '../protocol/messages';
import { createHud } from './hud';
import { createInput } from './input';
import { interpolate } from './interpolation';
import { reconcile } from './prediction';
import { createRenderer } from './render';

// below the 100 ms rewind limit, so there is room left for network and input delay
const VIEW_DELAY_MS = 60;
const HOST_SILENT_MS = 5000;
const SNAPSHOTS_KEPT = 30;
const REDUNDANT_CMDS = Math.min(3, MAX_CMDS_PER_MSG);

export async function startGame(link: Link, name: string): Promise<void> {
  const canvas = document.getElementById('view') as HTMLCanvasElement;
  const mover = await createMover(testRange);
  const renderer = createRenderer(canvas, testRange);
  const input = createInput(canvas);
  const hud = createHud();

  let myId = '';
  let seq = 0;
  let body: Body | null = null;
  let pending: InputCmd[] = [];
  let snaps: Snapshot[] = [];
  let receivedAt = 0;
  let heardAt = performance.now();
  let over = false;

  const viewTime = () => (snaps.at(-1)?.timeMs ?? 0) + (performance.now() - receivedAt) - VIEW_DELAY_MS;

  link.onMessage((msg) => {
    if (msg.t === 'welcome') myId = msg.id;
    else if (msg.t === 'full') hud.notice('This room is full.');
    else if (msg.t === 'events') hud.events(msg.events);
    else if (msg.t === 'snap') {
      heardAt = performance.now();
      over = msg.snap.remainingSec === 0;
      if (msg.snap.timeMs <= (snaps.at(-1)?.timeMs ?? -1)) return; // late packet
      snaps = [...snaps, msg.snap].slice(-SNAPSHOTS_KEPT);
      receivedAt = performance.now();
      const me = msg.snap.players.find((p) => p.id === myId);
      if (!me) return;
      pending = pending.filter((c) => c.seq > me.lastSeq);
      const server = { pos: me.pos, velY: me.velY, crouched: me.crouched };
      body = me.alive ? reconcile(server, me.lastSeq, pending, mover, 1 / TICK_HZ) : server;
      hud.update(msg.snap, me);
    }
  });
  link.onClose(() => {
    document.exitPointerLock();
    hud.notice('The host closed this room.');
  });
  link.send({ t: 'hello', name });

  const loop = createLoop(TICK_HZ, (dt) => {
    const me = snaps.at(-1)?.players.find((p) => p.id === myId);
    if (!body || !me || over) return;
    const cmd = input.command(++seq, viewTime());
    pending = [...pending, cmd].slice(-TICK_HZ);
    if (me.alive) body = mover.step(body, cmd, dt);
    link.send({ t: 'input', cmds: pending.slice(-REDUNDANT_CMDS) });
  });
  let last = performance.now();
  setInterval(() => {
    const now = performance.now();
    loop.advance((now - last) / 1000);
    if (myId && now - heardAt > HOST_SILENT_MS) hud.notice('Lost connection to the host.');
    last = now;
  }, 1000 / 120);

  const frame = () => {
    const look = input.look();
    if (body) renderer.draw(body, look.yaw, look.pitch, interpolate(snaps, viewTime()), myId);
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);

  if (import.meta.env.DEV || import.meta.env.MODE === 'e2e') {
    Object.assign(window, { __state: () => ({ myId, snap: snaps.at(-1) }) });
  }
}
