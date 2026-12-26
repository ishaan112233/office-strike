/**
 * A range input that shows what is chosen, with the part before the knob filled in. The steps, limits
 * and keys are the browser's own.
 */
export function createSlider(input: HTMLInputElement, readout: HTMLElement, describe: (value: number) => string): void {
  const show = () => {
    const [min, max, value] = [Number(input.min), Number(input.max), Number(input.value)];
    input.style.setProperty('--fill', `${((value - min) / (max - min)) * 100}%`);
    readout.textContent = describe(value);
    input.setAttribute('aria-valuetext', readout.textContent);
  };
  input.addEventListener('input', show);
  show();
}
