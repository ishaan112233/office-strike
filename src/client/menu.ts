import { JoinError } from '../net/clientPeer';
import { startGame } from './game';
import { hostRoom, joinRoom } from './session';

const byId = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const nameInput = byId<HTMLInputElement>('name');
const codeInput = byId<HTMLInputElement>('code');
const buttons = [byId<HTMLButtonElement>('create'), byId<HTMLButtonElement>('join')];
const status = byId('status');

codeInput.value = location.pathname.match(/^\/r\/([A-Za-z2-9]{6})$/)?.[1]?.toUpperCase() ?? '';

async function enter(action: () => Promise<void>, waiting: string): Promise<void> {
  buttons.forEach((b) => (b.disabled = true));
  status.textContent = waiting;
  try {
    await action();
    byId('menu').hidden = true;
  } catch (error) {
    console.warn(error);
    status.textContent = error instanceof JoinError ? error.message : 'Could not start the game. Please try again.';
    buttons.forEach((b) => (b.disabled = false));
  }
}

const playerName = () => nameInput.value.trim() || 'Player';

byId('create').addEventListener('click', () =>
  enter(async () => {
    const { code, link } = await hostRoom();
    byId('room').textContent = `Room ${code}  ·  ${location.origin}/r/${code}  ·  keep this tab visible`;
    addEventListener('beforeunload', (e) => e.preventDefault());
    await startGame(link, playerName());
  }, 'Creating room...'),
);

byId('join').addEventListener('click', () => {
  const code = codeInput.value.trim().toUpperCase();
  if (!/^[A-Z2-9]{6}$/.test(code)) {
    status.textContent = 'Enter the 6 character room code.';
    return;
  }
  void enter(async () => startGame(await joinRoom(code), playerName()), 'Joining. Click Allow if your browser asks about your local network.');
});
