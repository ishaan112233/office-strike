import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

type Handler = (event: Record<string, unknown>) => void;

/** the browser, as far as the keyboard goes */
async function keyboard() {
  const handlers: Record<string, Handler> = {};
  const canvas = { addEventListener: () => {}, requestPointerLock: () => {} };
  vi.stubGlobal('addEventListener', (type: string, handler: Handler) => { handlers[type] = handler; });
  vi.stubGlobal('document', { pointerLockElement: canvas, addEventListener: () => {} });
  const { createInput } = await import('../../src/client/input');
  const gate = { playing: () => true, touch: () => false, enter: () => {}, leave: () => {}, onChange: () => () => {} };
  const input = createInput(canvas as unknown as HTMLCanvasElement, 0, gate);
  const send = (type: string) => (code: string) => handlers[type]!({ code, key: code, repeat: false, preventDefault: () => {} });
  return { down: send('keydown'), up: send('keyup'), command: () => input.command(1, 0), input };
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

describe('the screen controls, which act like the keys', () => {
  const grenade = 'grenade:frag';
  it('steers by the stick while it is held, and by the keys once it is let go', async () => {
    const { input, down, command } = await keyboard();
    down('KeyW');
    input.stick({ moveX: 0.6, moveZ: 0.8, sprint: false });
    expect(command()).toMatchObject({ moveX: 0.6, moveZ: 0.8, sprint: false });
    input.stick(null);
    expect(command()).toMatchObject({ moveX: 0, moveZ: 1, sprint: true });
  });
  it('fires while either fire button is held, and stops when the last one lifts', async () => {
    const { input, command } = await keyboard();
    input.start('fire', 'fire');
    input.start('fire', 'fireLeft');
    input.end('fire', 'fire');
    expect(command().fire).toBe(true);
    input.end('fire', 'fireLeft');
    expect(command().fire).toBe(false);
  });
  it('fires a shot for a tap shorter than one tick', async () => {
    const { input, command } = await keyboard();
    input.start('fire', 'fire');
    input.end('fire', 'fire');
    expect(command().fire).toBe(true);
    expect(command().fire).toBe(false);
  });
  it('throws on lifting the finger', async () => {
    const { input, command } = await keyboard();
    input.start(grenade, 'frag');
    expect(input.tossing()).toBe('frag');
    expect(command().grenade).toBe('');
    input.end(grenade, 'frag');
    expect(command().grenade).toBe('frag');
  });
  it('throws nothing when the finger is taken away', async () => {
    const { input, command } = await keyboard();
    input.start(grenade, 'frag');
    input.cancel(grenade, 'frag');
    expect(input.tossing()).toBe('');
    expect(command().grenade).toBe('');
  });
  it('keeps crouch and aim on until tapped again, but not into a new life', async () => {
    const { input, command } = await keyboard();
    input.start('crouch', 'toggle');
    input.start('aim', 'toggle');
    expect(command()).toMatchObject({ crouch: true, aim: true });
    input.face(0);
    expect(command()).toMatchObject({ crouch: false, aim: false });
  });
});
