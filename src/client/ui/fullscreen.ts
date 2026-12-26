/**
 * The Enter / Exit fullscreen buttons. Browsers leave fullscreen on Esc, which is also how a player opens
 * the pause menu, so one who asked for fullscreen gets it back on going back into the match.
 */

/** one Esc gives up the mouse and fullscreen together; both are reported within this long */
const SAME_KEY_MS = 1000;

export function createFullscreen(buttons: Iterable<HTMLElement>, page: Document = document) {
  const all = [...buttons];
  const on = () => Boolean(page.fullscreenElement);
  let wanted = false;
  let mouseFreedAt = -Infinity;
  const label = () => { for (const b of all) b.textContent = on() ? 'Exit fullscreen' : 'Enter fullscreen'; };
  // a browser may refuse, and the click that asked must still do the rest of its work
  const refused = (error: unknown) => console.warn(error);
  const enter = () => void page.documentElement.requestFullscreen().catch(refused);

  for (const button of all) {
    button.hidden = !page.fullscreenEnabled;
    button.addEventListener('click', () => {
      wanted = !on();
      if (wanted) enter();
      else void page.exitFullscreen().catch(refused);
    });
  }
  page.addEventListener('pointerlockchange', () => { if (!page.pointerLockElement) mouseFreedAt = performance.now(); });
  page.addEventListener('fullscreenchange', () => {
    label();
    // left from a menu, not by the Esc that paused the match: they meant to
    if (!on() && !page.pointerLockElement && performance.now() - mouseFreedAt > SAME_KEY_MS) wanted = false;
  });
  label();

  return {
    /** call from the click that goes back into the match */
    restore(): void {
      if (wanted && !on()) enter();
    },
  };
}
