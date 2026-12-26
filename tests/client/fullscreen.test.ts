import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createFullscreen } from '../../src/client/ui/fullscreen';

/** as much of the page as the buttons touch */
function fakePage() {
  const page = Object.assign(new EventTarget(), {
    fullscreenEnabled: true,
    fullscreenElement: null as object | null,
    pointerLockElement: null as object | null,
    documentElement: {
      requestFullscreen: vi.fn(async () => { page.fullscreen(true); }),
    },
    exitFullscreen: vi.fn(async () => { page.fullscreen(false); }),
    fullscreen(on: boolean) {
      page.fullscreenElement = on ? {} : null;
      page.dispatchEvent(new Event('fullscreenchange'));
    },
    mouse(locked: boolean) {
      page.pointerLockElement = locked ? {} : null;
      page.dispatchEvent(new Event('pointerlockchange'));
    },
  });
  return page;
}
const fakeButton = () => Object.assign(new EventTarget(), { textContent: '', hidden: false }) as unknown as HTMLElement;

describe('fullscreen buttons', () => {
  let page: ReturnType<typeof fakePage>;
  let button: HTMLElement;
  let fullscreen: ReturnType<typeof createFullscreen>;
  const click = () => button.dispatchEvent(new Event('click'));
  beforeEach(() => {
    vi.useFakeTimers();
    page = fakePage();
    button = fakeButton();
    fullscreen = createFullscreen([button], page as unknown as Document);
  });

  it('enters and exits, and says what a click will do', () => {
    expect(button.textContent).toBe('Enter fullscreen');
    click();
    expect(button.textContent).toBe('Exit fullscreen');
    click();
    expect(button.textContent).toBe('Enter fullscreen');
  });

  it('follows a change made some other way', () => {
    page.fullscreen(true);
    expect(button.textContent).toBe('Exit fullscreen');
    page.fullscreen(false);
    expect(button.textContent).toBe('Enter fullscreen');
  });

  it('comes back after the Esc that paused the match, whichever is reported first', () => {
    for (const order of [['mouse', 'fullscreen'], ['fullscreen', 'mouse']] as const) {
      if (!page.fullscreenElement) click();
      page.mouse(true);
      for (const what of order) page[what](false);
      page.documentElement.requestFullscreen.mockClear();
      fullscreen.restore();
      expect(page.documentElement.requestFullscreen).toHaveBeenCalledOnce();
    }
  });

  it('stays off after leaving it from a menu', () => {
    page.mouse(true);
    page.mouse(false);
    vi.advanceTimersByTime(5000);
    click();
    page.fullscreen(false); // the browser's own way out, on a menu
    page.documentElement.requestFullscreen.mockClear();
    fullscreen.restore();
    expect(page.documentElement.requestFullscreen).not.toHaveBeenCalled();
  });

  it('stays off after the Exit button, and is never forced on anyone', () => {
    fullscreen.restore();
    click();
    click();
    page.documentElement.requestFullscreen.mockClear();
    fullscreen.restore();
    expect(page.documentElement.requestFullscreen).not.toHaveBeenCalled();
  });

  it('hides where the browser has no fullscreen', () => {
    const other = fakeButton();
    createFullscreen([other], Object.assign(fakePage(), { fullscreenEnabled: false }) as unknown as Document);
    expect(other.hidden).toBe(true);
  });
});
