/** Where everything is at one moment of a reload. Plain sums, so it can be tested without a screen. */
import type { HandKey, Moment, MoveKey, ReloadClip, Triple } from '../../../content/reloads/types';

export interface MovePose { move: Triple; turn: Triple; hidden: boolean }
export interface HandValues {
  wrist: Triple; fingers: Triple; palm: Triple; curl: number;
  /** how the hand is set on the gun at rest, finger by finger: see `HandPose` */
  extra?: readonly number[]; point?: readonly Triple[]; thumb?: readonly Triple[]; held?: number;
}

const ZERO: Triple = [0, 0, 0];
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const mix3 = (a: Triple, b: Triple, t: number): Triple => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)];

/** the two keys around `t`, and how far it has got from the first to the second, eased at both ends */
function around<K extends Moment>(keys: readonly K[], t: number): { from: K; to: K; done: number } {
  const next = keys.findIndex((k) => k.at > t);
  if (next === -1) return { from: keys.at(-1)!, to: keys.at(-1)!, done: 0 };
  const from = keys[next - 1] ?? keys[next]!;
  const to = keys[next]!;
  const span = to.at - from.at;
  const s = span > 0 ? (t - from.at) / span : 0;
  return { from, to, done: s * s * (3 - 2 * s) };
}

export function sampleMove(keys: readonly MoveKey[], t: number): MovePose {
  const { from, to, done } = around(keys, t);
  return { move: mix3(from.move ?? ZERO, to.move ?? ZERO, done), turn: mix3(from.turn ?? ZERO, to.turn ?? ZERO, done), hidden: from.hidden ?? false };
}

/** `anchor` says where the middle of a part is at this moment */
export function sampleHand(keys: readonly HandKey[], t: number, rest: HandValues, anchor: (part: string) => Triple): HandValues {
  const { from, to, done } = around(keys, t);
  const wrist = (k: HandKey): Triple => {
    if (!k.on) return k.wrist ?? rest.wrist;
    const [x, y, z] = anchor(k.on);
    const [dx, dy, dz] = k.wrist ?? ZERO;
    return [x + dx, y + dy, z + dz];
  };
  // a hand that has left its grip closes all fingers alike; one going there or back is part way
  const moved = (k: HandKey) => Boolean(k.on ?? k.wrist ?? k.fingers ?? k.palm ?? k.curl);
  const held = mix(moved(from) ? 0 : 1, moved(to) ? 0 : 1, done);
  return {
    point: rest.point, thumb: rest.thumb, held,
    extra: rest.extra?.map((e) => mix(from.curl === undefined ? e : 0, to.curl === undefined ? e : 0, done)),
    wrist: mix3(wrist(from), wrist(to), done),
    fingers: mix3(from.fingers ?? rest.fingers, to.fingers ?? rest.fingers, done),
    palm: mix3(from.palm ?? rest.palm, to.palm ?? rest.palm, done),
    curl: mix(from.curl ?? rest.curl, to.curl ?? rest.curl, done),
  };
}

/** the sounds whose moment lies after `before` and no later than `now` */
export const cuesBetween = (sounds: ReloadClip['sounds'], before: number, now: number): string[] =>
  sounds.filter((s) => s.at > before && s.at <= now).map((s) => s.play);
