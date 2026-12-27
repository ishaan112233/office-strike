/**
 * The "install as app" popup for phone browsers. Installed, the game opens full screen with no tabs or
 * address bar. On a room link it is a small banner, so it never stands between a player and Join.
 */
import { copyText } from '../ui/copyText';
import { installPlatform, browserFacts, type InstallPlatform } from './platform';
import { STEPS } from './steps';

/** the browser's own install offer, where it makes one (Chrome on Android) */
interface InstallOffer extends Event { prompt(): Promise<{ outcome: string }> }

const SNOOZE_KEY = 'fps.install.snooze';
const SNOOZE_MS = 3 * 24 * 60 * 60 * 1000;

export const snoozed = (saved: string | null, now: number): boolean => now < Number(saved ?? 0);

const make = <K extends keyof HTMLElementTagNameMap>(tag: K, props: Partial<HTMLElementTagNameMap[K]> = {}) =>
  Object.assign(document.createElement(tag), props);

export function createInstallSheet(openers: Iterable<HTMLElement>, roomCode: string, platform: InstallPlatform = installPlatform(browserFacts())) {
  const available = platform !== 'installed' && platform !== 'desktop';
  const sheet = make('div', { id: 'install', hidden: true });
  sheet.setAttribute('role', 'dialog');
  sheet.setAttribute('aria-label', 'Install the game');
  let offer: InstallOffer | null = null;
  let compact = false;

  function copy(text: string, button: HTMLButtonElement): void {
    // where nothing can be copied, the text itself is shown, to be copied by hand
    void copyText(text).then((copied) => { button.textContent = copied ? 'Copied' : text; });
  }

  function render(): void {
    if (platform === 'installed' || platform === 'desktop') return;
    const head = make('div', { className: 'installHead' });
    const text = make('div');
    text.append(make('h2', { textContent: 'Install Office Strike' }), make('p', { textContent: 'Full screen, no tabs or address bar.' }));
    head.append(make('img', { src: '/icons/icon-192.png', alt: '' }), text);
    const body = make('div', { className: 'installBody' });
    const list = make('ol');
    list.append(...STEPS[platform].map((step) => make('li', { textContent: step })));
    const actions = make('div', { className: 'row' });
    const later = make('button', { textContent: 'Not now', id: 'installLater' });
    later.addEventListener('click', () => {
      sheet.hidden = true;
      try {
        localStorage.setItem(SNOOZE_KEY, String(Date.now() + SNOOZE_MS));
      } catch {
        // storage is blocked: it will ask again next time
      }
    });
    actions.append(later);
    if (offer) {
      const install = make('button', { textContent: 'Install', className: 'primary', id: 'installNow' });
      install.addEventListener('click', () => {
        void offer!.prompt().then(() => { sheet.hidden = true; }, (error: unknown) => console.warn(error));
        offer = null; // an offer can be used once
      });
      actions.append(install);
    } else if (compact) {
      const how = make('button', { textContent: 'How', className: 'primary', id: 'installHow' });
      how.addEventListener('click', () => {
        compact = false;
        render();
      });
      actions.append(how);
    } else body.append(list);
    if (platform === 'in-app') {
      const link = make('button', { textContent: 'Copy link' });
      link.addEventListener('click', () => copy(location.href, link));
      actions.append(link);
    }
    // the installed app opens at the front page, so the room code has to travel by hand
    if (roomCode && !compact) {
      const code = make('button', { textContent: `Copy room code ${roomCode}`, id: 'installCode' });
      code.addEventListener('click', () => copy(roomCode, code));
      body.append(code);
    }
    sheet.classList.toggle('compact', compact);
    sheet.replaceChildren(head, body, actions);
  }

  function open(small: boolean): void {
    compact = small;
    render();
    sheet.hidden = false;
  }

  if (available) {
    document.body.append(sheet);
    addEventListener('beforeinstallprompt', (e) => {
      e.preventDefault(); // ours is shown in its place
      offer = e as InstallOffer;
      render();
    });
    addEventListener('appinstalled', () => { sheet.hidden = true; });
    if (!snoozed(localStorage.getItem(SNOOZE_KEY), Date.now())) open(roomCode !== '');
  }
  for (const button of openers) {
    button.hidden = !available;
    button.addEventListener('click', () => open(false));
  }
  return { close: () => { sheet.hidden = true; } };
}
