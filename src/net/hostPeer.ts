import type { HostMsg } from '../protocol/messages';
import { applySignal, createQueue, FAST, PEER_CONFIG, SAFE, sendCandidates } from './peer';
import type { Signaling } from './signaling';

export interface HostNetworkOptions {
  signaling: Signaling;
  createPeer: (config: RTCConfiguration) => RTCPeerConnection;
  onMessage: (id: string, raw: string) => void;
  onLeave: (id: string) => void;
}

export function createHostNetwork({ signaling, createPeer, onMessage, onLeave }: HostNetworkOptions) {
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
    // A closed signaling socket does not end the match: only a lost data channel does.
    if (msg.t === 'signal') {
      const guest = guests.get(msg.from);
      guest?.enqueue(() => applySignal(guest.peer, msg.from, msg.data, signaling));
    }
  });

  function send(to: string, msg: HostMsg): void {
    const data = JSON.stringify(msg);
    for (const [id, guest] of guests) {
      if (to !== 'all' && to !== id) continue;
      const channel = msg.t === 'snap' ? guest.fast : guest.safe;
      if (channel.readyState === 'open') channel.send(data);
    }
  }

  return { send };
}
