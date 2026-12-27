import type { FromWorker, ToWorker } from '../host/game.worker';
import { connectToHost, type Link } from '../net/clientPeer';
import { createHostNetwork } from '../net/hostPeer';
import { wsSignaling } from '../net/signaling';
import type { HostMsg } from '../protocol/messages';

const HOST_ID = 'host';
const createPeer = (config: RTCConfiguration) => new RTCPeerConnection(config);

/** Creates a room, starts the match in a worker, and returns the host's own link to it. */
export async function hostRoom(options: { mapId: string; minutes: number; bots: string }, onExpired?: () => void): Promise<{ code: string; link: Link }> {
  const response = await fetch('/api/rooms', { method: 'POST' });
  if (!response.ok) throw new Error('room not created');
  const { code, hostToken } = (await response.json()) as { code: string; hostToken: string };

  const worker = new Worker(new URL('../host/game.worker.ts', import.meta.url), { type: 'module', name: JSON.stringify(options) });
  const tell = (msg: ToWorker) => worker.postMessage(msg);
  await new Promise<void>((resolve, reject) => {
    worker.onmessage = () => resolve();
    worker.onerror = () => reject(new Error('game did not start'));
  });

  const network = createHostNetwork({
    signaling: wsSignaling(code, hostToken),
    createPeer,
    onMessage: (id, raw) => tell({ k: 'msg', id, raw }),
    onLeave: (id) => tell({ k: 'leave', id }),
    onExpired,
  });

  let local: (msg: HostMsg) => void = () => {};
  worker.onmessage = ({ data }: MessageEvent<FromWorker>) => {
    if (data.k !== 'out') return;
    if (data.to === HOST_ID || data.to === 'all') local(data.msg);
    if (data.to !== HOST_ID) network.send(data.to, data.msg);
  };

  const link: Link = {
    send: (msg) => tell({ k: 'msg', id: HOST_ID, raw: JSON.stringify(msg) }),
    onMessage: (fn) => { local = fn; },
    onClose: () => {},
    close: () => worker.terminate(),
  };
  return { code, link };
}

export function joinRoom(code: string): Promise<Link> {
  return connectToHost({ timeoutMs: 20_000, /* a slow laptop may be busy building the match */ createPeer, signaling: wsSignaling(code) });
}
