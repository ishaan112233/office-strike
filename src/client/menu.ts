import { DEFAULT_DIFFICULTY, difficulties } from '../content/difficulties';
import { maps, PLAY_MAPS } from '../content/maps';
import { PRIMARY_IDS } from '../content/weapons';
import { JoinError } from '../net/clientPeer';
import type { Link } from '../net/clientPeer';
import { createControlsPanel } from './controls/panel';
import { startGame, type Game } from './game';
import { createPlayerFields } from './playerFields';
import { createMapPreview, type MapPreview } from './preview/mapPreview';
import { loadAssets, type Assets } from './scene/assets';
import { loadLook } from './scene/look';
import { themeOf } from './scene/world';
import { hostRoom, joinRoom } from './session';
import { saveSettings, settings } from './settings';
import { createFullscreen } from './ui/fullscreen';
import { createSlider } from './ui/slider';

const byId = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
const canvas = byId<HTMLCanvasElement>('view');
const codeInput = byId<HTMLInputElement>('code');
const statuses = document.querySelectorAll<HTMLElement>('[data-form] .status');
const statusOf = (form: string) => document.querySelector<HTMLElement>(`[data-form="${form}"] .status`)!;
/** off while a room is being created or joined */
const busy = [byId<HTMLButtonElement>('create'), byId<HTMLButtonElement>('join'), byId<HTMLSelectElement>('map')];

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
const player = createPlayerFields(byId<HTMLTemplateElement>('playerFields'), document.querySelectorAll('[data-player-fields]'), localStorage.getItem('fps.name') ?? '');
const fullscreen = createFullscreen(document.querySelectorAll<HTMLElement>('[data-fullscreen]'));

createControlsPanel(byId('keyRows'), byId('keyNote'), byId('keyReset'));

const minutesPicker = byId<HTMLInputElement>('minutes');
createSlider(minutesPicker, byId('minutesChosen'), (minutes) => `${minutes} minutes`);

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

// the picked map turns slowly behind the menu until you join
let preview: MapPreview | null = null;
const showPreview = (assets: Assets) => {
  preview ??= createMapPreview(assets, settings.quality);
  preview.show(maps.get(mapPicker.value));
};
void loading.then((assets) => {
  showPreview(assets);
  byId('loading').textContent = '';
});
mapPicker.addEventListener('change', () => preview?.show(maps.get(mapPicker.value)));

async function enter(status: HTMLElement, connect: () => Promise<Link>, waiting: string): Promise<void> {
  busy.forEach((b) => (b.disabled = true));
  statuses.forEach((other) => (other.textContent = ''));
  status.textContent = waiting;
  localStorage.setItem('fps.name', player.name());
  try {
    const assets = await loading;
    preview?.rest(true); // drawing it would delay the connection
    const link = await connect();
    preview?.stop();
    preview = null;
    // every gun is carried; the first is in hand at the start
    game = await startGame({ link, name: player.name(), primary: PRIMARY_IDS[0]!, assets, canvas });
    status.textContent = '';
    show('pause');
  } catch (error) {
    console.warn(error);
    status.textContent = error instanceof JoinError ? error.message : 'Could not start the game. Please try again.';
    busy.forEach((b) => (b.disabled = false));
    // the preview was stopped if the room turned out to be full; a failed download is already on screen
    void loading.then(showPreview).catch((failed: unknown) => console.warn(failed));
  } finally {
    preview?.rest(false);
  }
}

byId('create').addEventListener('click', () =>
  enter(statusOf('create'), async () => {
    const minutes = Number(minutesPicker.value);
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
  fullscreen.restore(); // after the mouse: this one needs the click more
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
canvas.addEventListener('click', () => {
  if (!game) return;
  fullscreen.restore();
  if (panel === 'pause') show(null);
});

show('main');
