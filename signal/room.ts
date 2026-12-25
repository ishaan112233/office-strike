/** Pure room rules. No Cloudflare imports, so it is easy to test. */
export type JoinResult = { ok: true } | { ok: false; reason: 'full' | 'closed' };

export class Room {
  private peers = new Set<string>();
  private kicked = new Set<string>();
  private closed = false;

  constructor(private readonly max = 16) {}

  join(peerId: string): JoinResult {
    if (this.closed || this.kicked.has(peerId)) return { ok: false, reason: 'closed' };
    if (this.peers.size >= this.max) return { ok: false, reason: 'full' };
    this.peers.add(peerId);
    return { ok: true };
  }

  leave(peerId: string): void {
    this.peers.delete(peerId);
  }

  kick(peerId: string): void {
    this.kicked.add(peerId);
    this.leave(peerId);
  }

  close(): void {
    this.closed = true;
    this.peers.clear();
  }
}

const ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
export const CODE_LENGTH = 6;

export function makeCode(random: () => number): string {
  return Array.from({ length: CODE_LENGTH }, () => ALPHABET[Math.floor(random() * ALPHABET.length)]).join('');
}
