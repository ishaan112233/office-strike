/** Puts the player's choices on the HUD's elements. Untouched parts keep the style sheet's place. */
import { HUD_ITEMS, type HudItem } from './items';
import { OPACITY_RANGE, type Layout, type Placement } from './store';

export interface Area { left: number; top: number; width: number; height: number }

export const isOff = (item: HudItem, at: Placement): boolean => at.off ?? item.offByDefault ?? false;

/** The middle of a part in pixels, kept wholly inside the area whatever size the screen is now. */
export function spot(at: { x: number; y: number }, size: { width: number; height: number }, area: Area): { x: number; y: number } {
  const keep = (share: number, start: number, room: number, half: number) =>
    start + Math.min(Math.max(half, share * room), Math.max(half, room - half));
  return { x: keep(at.x, area.left, area.width, size.width / 2), y: keep(at.y, area.top, area.height, size.height / 2) };
}

/** The screen less the notch and the home bar. */
export function safeArea(): Area {
  const probe = document.createElement('div');
  probe.id = 'safeProbe';
  document.body.append(probe);
  const box = probe.getBoundingClientRect();
  probe.remove();
  return box.width ? { left: box.left, top: box.top, width: box.width, height: box.height } : { left: 0, top: 0, width: innerWidth, height: innerHeight };
}

export function applyLayout(layout: Layout, area: Area = safeArea()): void {
  for (const item of HUD_ITEMS) {
    const el = document.getElementById(item.element);
    if (!el) continue;
    const at = layout.items[item.id] ?? {};
    el.classList.toggle('hud-off', isOff(item, at));
    const moved = at.x !== undefined && at.y !== undefined;
    el.classList.toggle('hud-moved', moved);
    el.style.scale = at.scale === undefined ? '' : String(at.scale);
    const opacity = Math.max(OPACITY_RANGE[0], layout.opacity * (at.opacity ?? 1));
    el.style.opacity = opacity === 1 ? '' : String(opacity);
    el.style.left = el.style.top = '';
    if (!moved) continue;
    const scale = at.scale ?? 1;
    // a part that is not on the screen right now has no size, and is only kept inside the area
    const size = { width: el.offsetWidth * scale, height: el.offsetHeight * scale };
    const { x, y } = spot({ x: at.x!, y: at.y! }, size, area);
    const parent = el.offsetParent?.getBoundingClientRect();
    el.style.left = `${x - (parent?.left ?? 0)}px`;
    el.style.top = `${y - (parent?.top ?? 0)}px`;
  }
}
