/**
 * Where an aimed grenade or item is going, as one soft line: in from the right edge, over a hump on the
 * right half of the screen, and down onto the spot where it first lands. Only that end is the real
 * flight's. The way there is a curve on the screen, so it looks the same at every angle and through any
 * lens or window. It is drawn after the hands, and nothing hides it.
 */
import * as THREE from 'three';
import type { Vec3 } from '../../core/types';

const SAMPLES = 48;
/** the line from side to side: soft edge, core, core, soft edge */
const SIDE = [-1, -0.3, 0.3, 1];
const ALPHA = [0, 0.8, 0.8, 0];
const COLOUR = [0xffa61a, 0xffe58a, 0xffe58a, 0xffa61a];
export const ACROSS = SIDE.length;
/** half the width of line and glow, in halves of the screen's height */
const HALF_WIDTH = 0.018;
/** how much the far end narrows, for depth */
const TAPER = 0.45;
/** where the line comes in, as the screen sees it (-1..1 each way): the right edge, a bit below the middle */
const START = { x: 0.94, y: -0.38 };
/** how high the hump stands; it goes higher only when the spot itself is higher */
const TOP = 0.1;
/** the curve's two handles: where the first stands, and how far right of the spot the second does */
const RISE_X = 0.86;
const FALL_X = 0.22;
/** metres ahead the line is drawn: nothing hides it, so any distance looks the same */
const AHEAD = 1;

/** a flat strip of `SAMPLES` cross-sections; only the places of its corners change */
function strip(): THREE.BufferGeometry {
  const geometry = new THREE.BufferGeometry();
  const colour = new Float32Array(SAMPLES * ACROSS * 4);
  const shades = COLOUR.map((hex) => new THREE.Color(hex));
  for (let i = 0; i < SAMPLES * ACROSS; i++) {
    shades[i % ACROSS]!.toArray(colour, i * 4);
    colour[i * 4 + 3] = ALPHA[i % ACROSS]!;
  }
  const index: number[] = [];
  for (let i = 0; i + 1 < SAMPLES; i++) {
    for (let k = 0; k + 1 < ACROSS; k++) {
      const a = i * ACROSS + k;
      const b = a + ACROSS;
      index.push(a, b, a + 1, a + 1, b, b + 1);
    }
  }
  geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(SAMPLES * ACROSS * 3), 3).setUsage(THREE.DynamicDrawUsage));
  geometry.setAttribute('color', new THREE.BufferAttribute(colour, 4));
  geometry.setIndex(index);
  return geometry;
}

export function createThrowArc(scene: THREE.Scene) {
  const material = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthTest: false, depthWrite: false, fog: false, toneMapped: false, side: THREE.DoubleSide });
  const line = new THREE.Mesh(strip(), material);
  line.frustumCulled = false;
  line.matrixAutoUpdate = false; // the corners are written as the camera sees them
  line.visible = false;
  scene.add(line);
  const places = line.geometry.getAttribute('position') as THREE.BufferAttribute;
  /** the middle of the line on screen */
  const spine = Array.from({ length: SAMPLES }, () => ({ x: 0, y: 0 }));
  const point = new THREE.Vector3();

  return {
    show(flight: Vec3[] | null, camera: THREE.PerspectiveCamera): void {
      const spot = flight?.at(-1);
      line.visible = !!spot;
      if (!spot) return;
      camera.updateMatrixWorld();
      line.matrix.copy(camera.matrixWorld);
      line.matrixWorldNeedsUpdate = true;
      // half the width and the height of what is seen at one metre
      const wide = 1 / camera.projectionMatrix.elements[0]!;
      const tall = 1 / camera.projectionMatrix.elements[5]!;
      point.set(spot.x, spot.y, spot.z).applyMatrix4(camera.matrixWorldInverse);
      const ahead = Math.max(camera.near, -point.z);
      const end = { x: point.x / (ahead * wide), y: point.y / (ahead * tall) };
      // a cubic curve whose two handles share one height, chosen so that its middle reaches the top
      const lift = (Math.max(TOP, end.y) - (START.y + end.y) / 8) / 0.75;
      for (let i = 0; i < SAMPLES; i++) {
        const u = i / (SAMPLES - 1);
        const v = 1 - u;
        const s = spine[i]!;
        s.x = v ** 3 * START.x + 3 * v * v * u * RISE_X + 3 * v * u * u * (end.x + FALL_X) + u ** 3 * end.x;
        s.y = v ** 3 * START.y + 3 * v * u * lift + u ** 3 * end.y;
      }
      const aspect = wide / tall;
      for (let i = 0; i < SAMPLES; i++) {
        const before = spine[Math.max(0, i - 1)]!;
        const after = spine[Math.min(SAMPLES - 1, i + 1)]!;
        const dx = (after.x - before.x) * aspect;
        const dy = after.y - before.y;
        const long = Math.hypot(dx, dy) || 1;
        const half = HALF_WIDTH * (1 - (TAPER * i) / (SAMPLES - 1));
        const s = spine[i]!;
        for (let k = 0; k < ACROSS; k++) {
          // square to the line, as measured on screen
          const x = s.x - ((dy / long) * half * SIDE[k]!) / aspect;
          const y = s.y + (dx / long) * half * SIDE[k]!;
          places.setXYZ(i * ACROSS + k, x * AHEAD * wide, y * AHEAD * tall, -AHEAD);
        }
      }
      places.needsUpdate = true;
    },
  };
}
