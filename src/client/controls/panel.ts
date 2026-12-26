/** The Controls page: one row per action. Click a box, then press the new key or mouse button. */
import { ACTIONS } from './actions';
import { isBindable, keyName, SLOTS } from './bindings';
import { keys } from './keys';

interface Waiting { action: string; slot: number; button: HTMLButtonElement }

const PROMPT = 'Press a key, or click this box with a mouse button. Esc cancels, Backspace removes the key.';

export function createControlsPanel(rows: HTMLElement, note: HTMLElement, resetButton: HTMLElement): void {
  let waiting: Waiting | null = null;
  let ignoreClick = false; // the click that follows binding the left button
  const boxes: Waiting[] = [];
  const labelOf = (action: string) => ACTIONS.find((a) => a.id === action)?.label ?? action;

  function render(): void {
    for (const { action, slot, button } of boxes) {
      const code = keys.all()[action]![slot]!;
      button.textContent = code ? keyName(code) : '-';
      button.classList.toggle('waiting', button === waiting?.button);
    }
    if (waiting) waiting.button.textContent = 'Press…';
  }
  function finish(message = ''): void {
    waiting = null;
    note.textContent = message;
    render();
  }
  function bind({ action, slot }: Waiting, code: string): void {
    const previous = keys.all()[action]![slot]!;
    const other = keys.rebind(action, slot, code);
    const now = previous ? `now uses ${keyName(previous)}` : 'lost that key';
    finish(other ? `${keyName(code)} moved here. "${labelOf(other)}" ${now}.` : '');
  }

  for (const { id, label } of ACTIONS) {
    const row = document.createElement('tr');
    row.insertCell().textContent = label;
    for (let slot = 0; slot < SLOTS; slot++) {
      const button = document.createElement('button');
      button.dataset.action = id;
      button.dataset.slot = String(slot);
      const box = { action: id, slot, button };
      boxes.push(box);
      button.addEventListener('click', () => {
        if (ignoreClick) {
          ignoreClick = false;
          return;
        }
        waiting = box;
        note.textContent = PROMPT;
        render();
      });
      row.insertCell().append(button);
    }
    rows.append(row);
  }
  resetButton.addEventListener('click', () => {
    keys.reset();
    finish('Default keys are back.');
  });

  // capture phase: the new key must not also press a button or reach the game
  addEventListener('keydown', (e) => {
    if (!waiting) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    if (e.code === 'Escape') finish();
    else if (e.code === 'Backspace' || e.code === 'Delete') {
      keys.clear(waiting.action, waiting.slot);
      finish();
    } else if (isBindable(e.code)) bind(waiting, e.code);
    else note.textContent = 'The browser uses that key. Press another one.';
  }, true);
  addEventListener('mousedown', (e) => {
    ignoreClick = false;
    if (!waiting) return;
    if (e.target !== waiting.button) return finish(); // clicked somewhere else
    e.preventDefault();
    e.stopImmediatePropagation();
    ignoreClick = e.button === 0;
    bind(waiting, `Mouse${e.button}`);
  }, true);
  addEventListener('mouseup', (e) => { if (e.button > 2) e.preventDefault(); }, true);
  rows.addEventListener('contextmenu', (e) => e.preventDefault());

  render();
}
