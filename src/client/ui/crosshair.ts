/** The player's crosshair: what can be chosen, and how it is put on an element with the `crosshair` class. */
export const CROSSHAIR_STYLES = ['cross', 'dot', 'cross-dot', 'circle'] as const;

export interface Crosshair {
  style: (typeof CROSSHAIR_STYLES)[number];
  /** '#rrggbb' */
  color: string;
  /** px, arm length */
  length: number;
  /** px */
  thickness: number;
  /** px from the centre to where an arm (or the circle) starts */
  gap: number;
  /** a dark edge so it shows on bright ground */
  outline: boolean;
  /** opens up while the player moves */
  moves: boolean;
}

export const CROSSHAIR_DEFAULT: Crosshair = { style: 'cross-dot', color: '#ffffff', length: 8, thickness: 2, gap: 6, outline: true, moves: true };
export const CROSSHAIR_LIMITS = { length: [2, 24], thickness: [1, 6], gap: [0, 20] } as const;

/** whatever was saved, made usable: anything wrong falls back to the default */
export function cleanCrosshair(saved: unknown): Crosshair {
  const s = (saved ?? {}) as Record<string, unknown>;
  const size = (key: keyof typeof CROSSHAIR_LIMITS) => {
    const [min, max] = CROSSHAIR_LIMITS[key];
    const value = s[key];
    return typeof value === 'number' && Number.isFinite(value) ? Math.min(max, Math.max(min, Math.round(value))) : CROSSHAIR_DEFAULT[key];
  };
  const flag = (key: 'outline' | 'moves') => {
    const value = s[key];
    return typeof value === 'boolean' ? value : CROSSHAIR_DEFAULT[key];
  };
  return {
    style: CROSSHAIR_STYLES.find((style) => style === s.style) ?? CROSSHAIR_DEFAULT.style,
    color: typeof s.color === 'string' && /^#[0-9a-f]{6}$/i.test(s.color) ? s.color : CROSSHAIR_DEFAULT.color,
    length: size('length'),
    thickness: size('thickness'),
    gap: size('gap'),
    outline: flag('outline'),
    moves: flag('moves'),
  };
}

export function applyCrosshair(el: HTMLElement, c: Crosshair, speed = 0): void {
  el.style.setProperty('--len', `${c.length}px`);
  el.style.setProperty('--thick', `${c.thickness}px`);
  el.style.setProperty('--gap', `${c.gap + (c.moves ? speed * 2.5 : 0)}px`);
  el.style.setProperty('--color', c.color);
  el.dataset.style = c.style;
  el.classList.toggle('outline', c.outline);
}
