/**
 * Where a player put their HUD, kept in this browser. Only what they changed is stored, so a part they
 * never touched follows the game's own layout. Touch and desktop keep separate layouts.
 */
import type { ControlMode } from '../device/mode';

export interface Placement {
  /** the middle of the part, as a share of the safe width and height */
  x?: number;
  y?: number;
  scale?: number;
  opacity?: number;
  /** false is shown; unset follows the part's default */
  off?: boolean;
}
export interface Layout { opacity: number; items: Record<string, Placement> }
export interface Storage { getItem(key: string): string | null; setItem(key: string, value: string): void }

export const SCALE_RANGE = [0.6, 1.6] as const;
/** never fully invisible: a button that cannot be seen cannot be fixed */
export const OPACITY_RANGE = [0.25, 1] as const;
const KEY = 'fps.hud';
const VERSION = 1;

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const within = (v: unknown, [low, high]: readonly [number, number]): number | undefined =>
  typeof v === 'number' && Number.isFinite(v) ? Math.min(high, Math.max(low, v)) : undefined;

/** Keeps only what is well formed, so a broken or old save can never hide the controls. */
function placement(v: unknown): Placement {
  if (!isRecord(v)) return {};
  const out: Placement = {
    x: within(v.x, [0, 1]),
    y: within(v.y, [0, 1]),
    scale: within(v.scale, SCALE_RANGE),
    opacity: within(v.opacity, OPACITY_RANGE),
    off: typeof v.off === 'boolean' ? v.off : undefined,
  };
  return Object.fromEntries(Object.entries(out).filter(([, value]) => value !== undefined));
}

const layout = (v: unknown): Layout => {
  const record = isRecord(v) ? v : {};
  const items = isRecord(record.items) ? record.items : {};
  return {
    opacity: within(record.opacity, OPACITY_RANGE) ?? 1,
    items: Object.fromEntries(Object.entries(items).map(([id, item]) => [id, placement(item)])),
  };
};

export function createLayoutStore(storage: Storage, profile: () => ControlMode) {
  const read = (): Record<ControlMode, Layout> => {
    try {
      const saved: unknown = JSON.parse(storage.getItem(KEY) ?? '{}');
      const record = isRecord(saved) && saved.version === VERSION ? saved : {};
      return { touch: layout(record.touch), desktop: layout(record.desktop) };
    } catch {
      return { touch: layout({}), desktop: layout({}) };
    }
  };
  const all = read();
  const save = (): void => {
    try {
      storage.setItem(KEY, JSON.stringify({ version: VERSION, ...all }));
    } catch {
      // storage is blocked: the layout lasts until the tab closes
    }
  };

  return {
    layout: (): Readonly<Layout> => all[profile()],
    item: (id: string): Readonly<Placement> => all[profile()].items[id] ?? {},
    set(id: string, change: Placement): void {
      const items = all[profile()].items;
      items[id] = placement({ ...items[id], ...change });
      save();
    },
    setOpacity(opacity: number): void {
      all[profile()].opacity = within(opacity, OPACITY_RANGE) ?? 1;
      save();
    },
    reset(): void {
      all[profile()] = layout({});
      save();
    },
  };
}
export type LayoutStore = ReturnType<typeof createLayoutStore>;
