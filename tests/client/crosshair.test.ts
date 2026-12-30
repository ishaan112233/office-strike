import { describe, expect, it } from 'vitest';
import { applyCrosshair, cleanCrosshair, CROSSHAIR_DEFAULT } from '../../src/client/ui/crosshair';

/** as much of an element as the crosshair touches */
function fake() {
  const vars: Record<string, string> = {};
  const classes = new Set<string>();
  const el = {
    style: { setProperty: (name: string, value: string) => (vars[name] = value) },
    dataset: {} as Record<string, string>,
    classList: { toggle: (name: string, on: boolean) => (on ? classes.add(name) : classes.delete(name)) },
  };
  return { el: el as unknown as HTMLElement, vars, classes, dataset: el.dataset };
}

describe('crosshair', () => {
  it('repairs a damaged save', () => {
    const fixed = cleanCrosshair({ style: 'star', color: 'red', length: 999 });
    expect(fixed).toMatchObject({ style: CROSSHAIR_DEFAULT.style, color: CROSSHAIR_DEFAULT.color, gap: CROSSHAIR_DEFAULT.gap, length: 24 });
  });

  it('draws the choice, and opens up with speed only when asked to', () => {
    const { el, vars, classes, dataset } = fake();
    const chosen = { style: 'circle', color: '#00ff00', length: 10, thickness: 3, gap: 4, outline: true, moves: true } as const;
    applyCrosshair(el, chosen, 2);
    expect(vars).toEqual({ '--len': '10px', '--thick': '3px', '--gap': '9px', '--color': '#00ff00' });
    expect(dataset.style).toBe('circle');
    expect(classes.has('outline')).toBe(true);
    applyCrosshair(el, { ...chosen, outline: false, moves: false }, 2);
    expect(vars['--gap']).toBe('4px');
    expect(classes.has('outline')).toBe(false);
  });
});
