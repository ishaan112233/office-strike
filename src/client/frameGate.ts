/** A screen refresh can come this early and still count, so a little jitter does not halve the rate. */
const EARLY_MS = 3;

/** Says which screen refreshes to draw, so a frame limit holds on a screen of any speed. `fps` 0 is no limit. */
export function createFrameGate() {
  let next = 0;
  return (now: number, fps: number): boolean => {
    if (!fps) return true;
    if (now < next - EARLY_MS) return false;
    const gap = 1000 / fps;
    next = now - next > gap ? now + gap : next + gap; // after a pause, do not catch up
    return true;
  };
}
