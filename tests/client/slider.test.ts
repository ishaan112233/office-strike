import { describe, expect, it, vi } from 'vitest';
import { createSlider } from '../../src/client/ui/slider';

/** as much of an input as the slider touches */
function fake(value: string) {
  const style = { setProperty: vi.fn() };
  const input = Object.assign(new EventTarget(), { min: '5', max: '20', value, style, setAttribute: vi.fn() });
  const readout = { textContent: '' };
  createSlider(input as unknown as HTMLInputElement, readout as HTMLElement, (n) => `${n} minutes`);
  return { input, readout, style };
}

describe('slider', () => {
  it('shows the starting choice', () => {
    const { input, readout, style } = fake('15');
    expect(readout.textContent).toBe('15 minutes');
    expect(style.setProperty).toHaveBeenLastCalledWith('--fill', `${(10 / 15) * 100}%`);
    expect(input.setAttribute).toHaveBeenLastCalledWith('aria-valuetext', '15 minutes');
  });

  it('follows the knob to both ends', () => {
    const { input, readout, style } = fake('15');
    for (const [value, fill] of [['5', '0%'], ['20', '100%']] as const) {
      input.value = value;
      input.dispatchEvent(new Event('input'));
      expect(readout.textContent).toBe(`${value} minutes`);
      expect(style.setProperty).toHaveBeenLastCalledWith('--fill', fill);
    }
  });
});
