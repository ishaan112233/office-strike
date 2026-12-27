import type { HostMsg } from '../protocol/messages';
import { pack } from './codec';
import { applySignal, createQueue, FAST, PEER_CONFIG, SAFE, sendCandidates } from './peer';
import type { Signaling } from './signaling';

export interface HostNetworkOptions {
  signaling: Signaling;
  createPeer: (config: RTCConfiguration) => RTCPeerConnection;
  onMessage: (id: string, raw: string) => void;
  onLeave: (id: string) => void;
  /** the room service has forgotten the room, so nobody new can join */
  onExpired?: () => void;
}

export function createHostNetwork({ signaling, createPeer, onMessage, onLeave, onExpired }: HostNetworkOptions) {
  interface Guest { peer: RTCPeerConnection; fast: RTCDataChannel; safe: RTCDataChannel; enqueue: ReturnType<typeof createQueue> }
  const guests = new Map<string, Guest>();

  function drop(id: string): void {
    const guest = guests.get(id);
    if (!guest) return;
    guests.delete(id);
    guest.peer.close();
    onLeave(id);
  }

  function add(id: string): void {
    const peer = createPeer(PEER_CONFIG);
    const fast = peer.createDataChannel(FAST, { ordered: false, maxRetransmits: 0 });
    const safe = peer.createDataChannel(SAFE);
    const guest: Guest = { peer, fast, safe, enqueue: createQueue() };
    guests.set(id, guest);
    for (const channel of [fast, safe]) {
      channel.onmessage = (e) => onMessage(id, String(e.data));
      channel.onclose = () => drop(id);
    }
    peer.onconnectionstatechange = () => {
      if (peer.connectionState === 'failed' || peer.connectionState === 'closed') drop(id);
    };
    sendCandidates(peer, id, signaling);
    guest.enqueue(async () => {
      await peer.setLocalDescription(await peer.createOffer());
      signaling.send({ t: 'signal', to: id, data: { sdp: peer.localDescription!.toJSON() } });
    });
  }

  signaling.onMessage((msg) => {
    if (msg.t === 'peer') add(msg.peerId);
    if (msg.t === 'error' && msg.reason === 'not_found') onExpired?.();
    // A closed signaling socket does not end the match: only a lost data channel does.
    if (msg.t === 'signal') {
      const guest = guests.get(msg.from);
      guest?.enqueue(() => applySignal(guest.peer, msg.from, msg.data, signaling));
    }
  });

  function deliver(to: string, lane: 'fast' | 'safe', data: string | ArrayBuffer): void {
    for (const [id, guest] of guests) {
      if (to !== 'all' && to !== id) continue;
      const channel = guest[lane];
      // the two overloads of send take each type, not the union
      if (channel.readyState === 'open') typeof data === 'string' ? channel.send(data) : channel.send(data);
    }
  }

  function send(to: string, msg: HostMsg): void {
    // only snapshots are worth compressing, and they may arrive late: the guest drops old ones
    if (msg.t !== 'snap') deliver(to, 'safe', JSON.stringify(msg));
    else if (guests.size) void pack(msg).then((data) => deliver(to, 'fast', data));
  }

  return { send };
}
