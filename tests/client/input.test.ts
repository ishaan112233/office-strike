import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

type Handler = (event: Record<string, unknown>) => void;

/** the browser, as far as the keyboard goes */
async function keyboard() {
  const handlers: Record<string, Handler> = {};
  const canvas = { addEventListener: () => {}, requestPointerLock: () => {} };
  vi.stubGlobal('addEventListener', (type: string, handler: Handler) => { handlers[type] = handler; });
  vi.stubGlobal('document', { pointerLockElement: canvas, addEventListener: () => {} });
  const { createInput } = await import('../../src/client/input');
  const input = createInput(canvas as unknown as HTMLCanvasElement, 0);
  const send = (type: string) => (code: string) => handlers[type]!({ code, key: code, repeat: false, preventDefault: () => {} });
  return { down: send('keydown'), up: send('keyup'), command: () => input.command(1, 0) };
}

beforeEach(() => { vi.resetModules(); });
afterEach(() => { vi.unstubAllGlobals(); });

describe('running and walking', () => {
  it('runs with no key but forward held', async () => {
    const keys = await keyboard();
    keys.down('KeyW');
    expect(keys.command()).toMatchObject({ moveZ: 1, sprint: true });
  });
  it.each(['ShiftLeft', 'ShiftRight'])('walks while %s is held, and runs again when it is let go', async (shift) => {
    const keys = await keyboard();
    keys.down('KeyW');
    keys.down(shift);
    expect(keys.command().sprint).toBe(false);
    keys.up(shift);
    expect(keys.command().sprint).toBe(true);
  });
});
