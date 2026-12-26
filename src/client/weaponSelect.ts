/** Which of the carried weapons is in hand, by slot. */

/** silence that ends a swipe */
const QUIET_MS = 150;
/** lighter than this is a brush of the trackpad, or the last of a glide */
const MIN_DELTA = 4;

export function createWeaponSelect(count: number, start: number, usable: (slot: number) => boolean = () => true) {
  let slot = start;
  let before = start; // where back() returns to
  const take = (next: number) => {
    if (next === slot) return;
    before = slot;
    slot = next;
  };
  let last = { at: -Infinity, size: 0, way: 0 };
  let peak = 0;
  let steppedAt = -Infinity;
  return {
    slot: (): number => slot,
    pick(next: number): void {
      if (next >= 0 && next < count && usable(next)) take(next);
    },
    /** what was in hand before this, for when the hand runs out */
    back(): void {
      take(before);
    },
    /**
     * Cycles one weapon per swipe or wheel notch. A trackpad swipe arrives as a long run of events that
     * speed up and then glide to a stop, so a new swipe is: the first event after silence, a turn back,
     * or a glide that speeds up again.
     */
    scroll(deltaX: number, deltaY: number, nowMs: number): void {
      const delta = Math.abs(deltaX) > Math.abs(deltaY) ? deltaX : deltaY;
      const size = Math.abs(delta);
      if (size < MIN_DELTA) return;
      const way = Math.sign(delta);
      const spedUp = last.size < peak / 2 && size > last.size * 2 && nowMs - steppedAt > QUIET_MS;
      if (nowMs - last.at > QUIET_MS || way !== last.way || spedUp) {
        let next = slot;
        do next = (next + way + count) % count; while (next !== slot && !usable(next)); // nothing to hold there
        take(next);
        steppedAt = nowMs;
        peak = size;
      } else peak = Math.max(peak, size);
      last = { at: nowMs, size, way };
    },
    reset(): void {
      slot = before = start;
    },
  };
}
