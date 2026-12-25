import type { PlayerSnapshot, Snapshot } from '../core/types';

export function lerpAngle(a: number, b: number, t: number): number {
  return a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * t;
}

export function lerpPlayer(a: PlayerSnapshot, b: PlayerSnapshot, t: number): PlayerSnapshot {
  const mix = (from: number, to: number) => from + (to - from) * t;
  return {
    ...b,
    pos: { x: mix(a.pos.x, b.pos.x), y: mix(a.pos.y, b.pos.y), z: mix(a.pos.z, b.pos.z) },
    yaw: lerpAngle(a.yaw, b.yaw, t),
  };
}

/** Players as they were at `timeMs`, from a list of snapshots ordered by time. */
export function interpolate(snaps: Snapshot[], timeMs: number): PlayerSnapshot[] {
  const next = snaps.findIndex((s) => s.timeMs >= timeMs);
  if (next === -1) return snaps.at(-1)?.players ?? [];
  const to = snaps[next]!;
  const from = snaps[next - 1] ?? to;
  const span = to.timeMs - from.timeMs;
  const t = span > 0 ? (timeMs - from.timeMs) / span : 1;
  return to.players.map((p) => {
    const before = from.players.find((q) => q.id === p.id);
    return before && before.alive === p.alive ? lerpPlayer(before, p, t) : p;
  });
}
