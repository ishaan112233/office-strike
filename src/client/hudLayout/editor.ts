/**
 * The Customize HUD screen: the real HUD with sample values. Drag a part to move it, tap it to set its
 * size and transparency, or take it off.
 */
import { applyLayout, isOff, safeArea } from './apply';
import { HUD_ITEMS, type HudItem } from './items';
import { OPACITY_RANGE, SCALE_RANGE, type LayoutStore } from './store';

export interface EditorOptions {
  store: LayoutStore;
  touch: () => boolean;
  /** shows the HUD with sample values in it, and returns how to put it away again */
  show: () => () => void;
  onClose: () => void;
}

const percent = (share: number) => Math.round(share * 100);

function slider(label: string, min: number, max: number, onInput: (value: number) => void) {
  const row = document.createElement('label');
  const input = Object.assign(document.createElement('input'), { type: 'range', min: String(min), max: String(max), step: '5' });
  const read = document.createElement('output');
  const name = document.createElement('span');
  name.textContent = label;
  input.addEventListener('input', () => {
    read.textContent = `${input.value}%`;
    onInput(Number(input.value));
  });
  row.append(name, input, read);
  return { row, set: (value: number) => { input.value = String(value); read.textContent = `${value}%`; } };
}

export function createHudEditor({ store, touch, show, onClose }: EditorOptions) {
  const panel = document.createElement('div');
  panel.id = 'hudEditor';
  panel.hidden = true;
  const title = document.createElement('h2');
  title.textContent = 'Customize HUD';
  const hint = document.createElement('p');
  hint.className = 'hint';
  const most = percent(1 - OPACITY_RANGE[0]);
  const size = slider('Size', percent(SCALE_RANGE[0]), percent(SCALE_RANGE[1]), (v) => change({ scale: v / 100 }));
  const faint = slider('Transparency', 0, most, (v) => change({ opacity: 1 - v / 100 }));
  const all = slider('Whole HUD', 0, most, (v) => {
    store.setOpacity(1 - v / 100);
    draw();
  });
  const shown = Object.assign(document.createElement('input'), { type: 'checkbox' });
  const shownRow = document.createElement('label');
  shownRow.append('Show on screen', shown);
  const buttons = document.createElement('div');
  buttons.className = 'row';
  const reset = Object.assign(document.createElement('button'), { textContent: 'Reset', id: 'hudReset' });
  const done = Object.assign(document.createElement('button'), { textContent: 'Done', id: 'hudDone', className: 'primary' });
  buttons.append(reset, done);
  panel.append(title, hint, size.row, faint.row, shownRow, all.row, buttons);
  document.body.append(panel);

  let selected: HudItem | null = null;
  let putAway = () => {};
  let off = new AbortController();

  const items = () => HUD_ITEMS.filter((item) => touch() || !item.touchOnly);
  const elementOf = (item: HudItem) => document.getElementById(item.element);

  function draw(): void {
    applyLayout(store.layout(), safeArea());
    for (const item of items()) {
      const el = elementOf(item);
      el?.classList.toggle('hud-ghost', isOff(item, store.item(item.id)));
      el?.classList.toggle('hud-selected', item === selected);
    }
  }

  function panelState(): void {
    const at = selected ? store.item(selected.id) : {};
    hint.textContent = selected ? selected.label : 'Drag a part to move it. Tap it for more.';
    size.row.hidden = faint.row.hidden = !selected;
    shownRow.hidden = !selected?.optional;
    size.set(percent(at.scale ?? 1));
    faint.set(percent(1 - (at.opacity ?? 1)));
    all.set(percent(1 - store.layout().opacity));
    shown.checked = selected ? !isOff(selected, at) : true;
  }

  /** where a part's middle is now, as a share of the safe area */
  function middle(el: Element): { x: number; y: number } {
    const box = el.getBoundingClientRect();
    const area = safeArea();
    return { x: (box.left + box.width / 2 - area.left) / area.width, y: (box.top + box.height / 2 - area.top) / area.height };
  }

  function change(patch: Parameters<LayoutStore['set']>[1]): void {
    if (!selected) return;
    const el = elementOf(selected);
    // a resized part is held by its middle, or it would grow off the edge it was placed from
    const held = patch.scale !== undefined && store.item(selected.id).x === undefined && el ? middle(el) : {};
    store.set(selected.id, { ...held, ...patch });
    draw();
  }

  function drag(item: HudItem, el: HTMLElement, from: PointerEvent): void {
    const start = middle(el);
    const area = safeArea();
    const move = (e: PointerEvent) => {
      const [dx, dy] = [e.clientX - from.clientX, e.clientY - from.clientY];
      if (e.pointerId !== from.pointerId || (Math.abs(dx) < 4 && Math.abs(dy) < 4 && !panel.classList.contains('away'))) return;
      panel.classList.add('away'); // out of the way while something is being placed
      store.set(item.id, { x: start.x + dx / area.width, y: start.y + dy / area.height });
      draw();
    };
    const end = (e: PointerEvent) => {
      if (e.pointerId !== from.pointerId) return;
      panel.classList.remove('away');
      removeEventListener('pointermove', move);
      removeEventListener('pointerup', end);
      removeEventListener('pointercancel', end);
      panelState();
    };
    addEventListener('pointermove', move, { signal: off.signal });
    addEventListener('pointerup', end, { signal: off.signal });
    addEventListener('pointercancel', end, { signal: off.signal });
  }

  function press(e: PointerEvent): void {
    if (panel.contains(e.target as Node)) return;
    const item = items().find((i) => elementOf(i)?.contains(e.target as Node));
    e.preventDefault();
    selected = item ?? null;
    draw();
    panelState();
    if (item) drag(item, elementOf(item)!, e);
  }

  function close(): void {
    if (panel.hidden) return;
    panel.hidden = true;
    off.abort();
    document.body.classList.remove('editing');
    for (const item of HUD_ITEMS) elementOf(item)?.classList.remove('hud-ghost', 'hud-selected', 'hud-item');
    putAway();
    applyLayout(store.layout(), safeArea());
    onClose();
  }

  shown.addEventListener('change', () => change({ off: !shown.checked }));
  reset.addEventListener('click', () => {
    store.reset();
    selected = null;
    draw();
    panelState();
  });
  done.addEventListener('click', close);

  return {
    open(): void {
      off = new AbortController();
      selected = null;
      document.body.classList.add('editing');
      panel.hidden = false;
      putAway = show();
      for (const item of items()) elementOf(item)?.classList.add('hud-item');
      addEventListener('pointerdown', press, { signal: off.signal });
      addEventListener('resize', draw, { signal: off.signal });
      draw();
      panelState();
    },
    close,
    isOpen: () => !panel.hidden,
  };
}
export type HudEditor = ReturnType<typeof createHudEditor>;
