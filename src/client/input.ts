import type { InputCmd } from '../core/types';

const SENSITIVITY = 0.0022;

export function createInput(canvas: HTMLCanvasElement) {
  const keys = new Set<string>();
  let yaw = 0;
  let pitch = 0;
  let firing = false;
  const locked = () => document.pointerLockElement === canvas;

  canvas.addEventListener('click', () => void canvas.requestPointerLock());
  addEventListener('keydown', (e) => keys.add(e.code));
  addEventListener('keyup', (e) => keys.delete(e.code));
  addEventListener('blur', () => { keys.clear(); firing = false; });
  addEventListener('mousedown', (e) => { if (e.button === 0 && locked()) firing = true; });
  addEventListener('mouseup', (e) => { if (e.button === 0) firing = false; });
  addEventListener('mousemove', (e) => {
    if (!locked()) return;
    yaw -= e.movementX * SENSITIVITY;
    pitch = Math.max(-1.55, Math.min(1.55, pitch - e.movementY * SENSITIVITY));
  });

  const axis = (plus: string, minus: string) => Number(keys.has(plus)) - Number(keys.has(minus));

  return {
    look: () => ({ yaw, pitch }),
    command(seq: number, viewTimeMs: number): InputCmd {
      return {
        seq,
        viewTimeMs,
        yaw,
        pitch,
        moveX: axis('KeyD', 'KeyA'),
        moveZ: axis('KeyW', 'KeyS'),
        sprint: keys.has('ShiftLeft') || keys.has('ShiftRight'),
        crouch: keys.has('KeyC'),
        fire: firing,
      };
    },
  };
}
