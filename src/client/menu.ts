import { DEFAULT_DIFFICULTY, difficulties } from '../content/difficulties';
import { DEFAULT_MAP, maps, PLAY_MAPS } from '../content/maps';
import { PRIMARY_IDS } from '../content/weapons';
import { JoinError } from '../net/clientPeer';
import type { Link } from '../net/clientPeer';
import { createControlsPanel } from './controls/panel';
import { createFrameGate } from './frameGate';
import { startGame, type Game } from './game';
import { createPlayerFields } from './playerFields';
import { createRenderer } from './render';
import { loadAssets } from './scene/assets';
import { loadLook } from './scene/look';
import { themeOf } from './scene/world';
import { hostRoom, joinRoom } from './session';
import { RESTING_FPS, saveSettings, settings } from './settings';

const byId = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
const canvas = byId<HTMLCanvasElement>('view');
const codeInput = byId<HTMLInputElement>('code');
const statuses = document.querySelectorAll<HTMLElement>('[data-form] .status');
const statusOf = (form: string) => document.querySelector<HTMLElement>(`[data-form="${form}"] .status`)!;
const buttons = [byId<HTMLButtonElement>('create'), byId<HTMLButtonElement>('join')];

let game: Game | null = null;
let panel = 'main';

/** Shows one menu page, or none while playing. */
function show(name: string | null): void {
  byId('menu').hidden = name === null;
  if (name !== null) panel = name;
  for (const page of document.querySelectorAll<HTMLElement>('[data-panel]')) page.hidden = page.dataset.panel !== name;
}
const home = () => (game ? 'pause' : 'main');

for (const button of document.querySelectorAll<HTMLElement>('[data-open]')) button.addEventListener('click', () => show(button.dataset.open!));
for (const button of document.querySelectorAll<HTMLElement>('[data-back]')) button.addEventListener('click', () => show(home()));
const player = createPlayerFields(byId<HTMLTemplateElement>('playerFields'), document.querySelectorAll('[data-player-fields]'), {
  name: localStorage.getItem('fps.name') ?? '',
  weapon: PRIMARY_IDS[0]!,
});

createControlsPanel(byId('keyRows'), byId('keyNote'), byId('keyReset'));

const mapPicker = byId<HTMLSelectElement>('map');
mapPicker.append(...PLAY_MAPS.map((m) => new Option(m.name ?? m.id, m.id)));

const botPicker = byId<HTMLSelectElement>('bots');
botPicker.append(...difficulties.all().map((d) => new Option(d.name, d.id)), new Option('No bots', ''));
botPicker.value = DEFAULT_DIFFICULTY;

const sensitivity = byId<HTMLInputElement>('sensitivity');
const volume = byId<HTMLInputElement>('volume');
const quality = byId<HTMLSelectElement>('quality');
const frameLimit = byId<HTMLSelectElement>('frameLimit');
sensitivity.value = String(settings.sensitivity);
volume.value = String(settings.volume);
quality.value = settings.quality;
frameLimit.value = String(settings.frameLimit);
for (const control of [sensitivity, volume, quality, frameLimit]) {
  control.addEventListener('input', () => {
    Object.assign(settings, { sensitivity: Number(sensitivity.value), volume: Number(volume.value), quality: quality.value, frameLimit: Number(frameLimit.value) });
    saveSettings();
  });
}

codeInput.value = location.pathname.match(/^\/r\/([A-Za-z2-9]{6})$/)?.[1]?.toUpperCase() ?? '';

// everything a match needs is fetched before joining, so nobody stands in a match while downloading
const loading = (async () => {
  const assets = await loadAssets((fraction) => (byId('loading').textContent = `Loading ${Math.round(fraction * 100)}%`));
  byId('loading').textContent = 'Loading maps…';
  await Promise.all(PLAY_MAPS.map((m) => loadLook(themeOf(m).sky)));
  return assets;
})();
loading.catch(() => (byId('loading').textContent = 'Could not load the game files. Please reload the page.'));

// the map turns slowly behind the menu until you join
let backdrop = true;
let connecting = false; // the backdrop rests then: drawing it would delay the connection
void loading.then(async (assets) => {
  const map = maps.get(DEFAULT_MAP);
  const look = await loadLook(themeOf(map).sky);
  if (!backdrop) return; // a match started while the sky was loading
  byId('loading').textContent = '';
  const scene = document.createElement('canvas');
  scene.id = 'backdrop';
  document.body.prepend(scene);
  const renderer = createRenderer(scene, map, assets, look, settings.quality);
  const due = createFrameGate();
  let drawn = performance.now();
  const spin = (now: number) => {
    if (!backdrop) {
      renderer.dispose();
      scene.remove();
      return;
    }
    if (!connecting && due(now, RESTING_FPS)) {
      renderer.flyover(now / 1000, [], Math.min(0.1, (now - drawn) / 1000));
      drawn = now;
    }
    requestAnimationFrame(spin);
  };
  requestAnimationFrame(spin);
});

async function enter(status: HTMLElement, connect: () => Promise<Link>, waiting: string): Promise<void> {
  buttons.forEach((b) => (b.disabled = true));
  statuses.forEach((other) => (other.textContent = ''));
  status.textContent = waiting;
  localStorage.setItem('fps.name', player.name());
  try {
    const assets = await loading;
    connecting = true;
    const link = await connect();
    backdrop = false;
    game = await startGame({ link, name: player.name(), primary: player.weapon(), assets, canvas });
    status.textContent = '';
    show('pause');
  } catch (error) {
    console.warn(error);
    status.textContent = error instanceof JoinError ? error.message : 'Could not start the game. Please try again.';
    buttons.forEach((b) => (b.disabled = false));
  } finally {
    connecting = false;
  }
}

byId('create').addEventListener('click', () =>
  enter(statusOf('create'), async () => {
    const minutes = Number(byId<HTMLSelectElement>('minutes').value);
    const { code, link } = await hostRoom({ mapId: mapPicker.value, minutes, bots: botPicker.value });
    byId('room').textContent = `Room ${code}`;
    byId('invite').textContent = `${location.origin}/r/${code}`;
    byId('hostTip').hidden = false;
    addEventListener('beforeunload', (e) => e.preventDefault());
    return link;
  }, 'Creating room...'),
);

byId('join').addEventListener('click', () => {
  const code = codeInput.value.trim().toUpperCase();
  const status = statusOf('join');
  if (!/^[A-Z2-9]{6}$/.test(code)) {
    status.textContent = 'Enter the 6 character room code.';
    return;
  }
  void enter(status, () => joinRoom(code), 'Joining. Click Allow if your browser asks about your local network.').then(() => {
    if (game) byId('room').textContent = `Room ${code}`;
  });
});

byId('resume').addEventListener('click', () => {
  show(null);
  void canvas.requestPointerLock();
});
byId('again').addEventListener('click', () => { location.href = '/'; });
byId('leave').addEventListener('click', () => {
  // leaving the page ends the match; the host is asked to confirm first
  location.href = '/';
});

// Esc releases the mouse, which opens the pause menu
document.addEventListener('pointerlockchange', () => {
  if (!game) return;
  show(document.pointerLockElement === canvas ? null : 'pause');
});
canvas.addEventListener('click', () => { if (game && panel === 'pause') show(null); });

show('main');
