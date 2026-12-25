/** The host's match runs here, so a hidden tab does not slow it down. */
import { testRange } from '../content/maps/testRange';
import { rifle } from '../content/weapons/rifle';
import { createMover } from '../core/movement';
import { createGameHost, type Send } from './gameHost';
import type { HostMsg } from '../protocol/messages';

export type ToWorker = { k: 'msg'; id: string; raw: string } | { k: 'leave'; id: string };
export type FromWorker = { k: 'ready' } | { k: 'out'; to: string; msg: HostMsg };

const post = (msg: FromWorker) => self.postMessage(msg);
const send: Send = (to, msg) => post({ k: 'out', to, msg });

createMover(testRange).then((mover) => {
  const host = createGameHost({ map: testRange, mover, weapon: rifle, send });
  self.onmessage = ({ data }: MessageEvent<ToWorker>) => {
    if (data.k === 'msg') host.receive(data.id, data.raw);
    else host.leave(data.id);
  };
  let last = performance.now();
  setInterval(() => {
    const now = performance.now();
    host.advance((now - last) / 1000);
    last = now;
  }, 1000 / 120);
  post({ k: 'ready' });
});
