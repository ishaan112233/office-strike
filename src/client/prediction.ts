import type { Mover } from '../core/movement';
import type { Body, InputCmd } from '../core/types';

/** Start from the host's answer and replay the inputs it has not seen yet. */
export function reconcile(server: Body, lastSeq: number, pending: InputCmd[], mover: Mover, dt: number): Body {
  return pending.filter((c) => c.seq > lastSeq).reduce((body, c) => mover.step(body, c, dt), server);
}
