/**
 * The way an aimed grenade or item will fly, as one soft line: in from the bottom right, as if from the
 * throwing shoulder, and ending exactly where it first lands. It is laid out as the screen sees it, so
 * it looks the same through any lens, and is drawn after the hands so they never hide it.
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
/** how far from its true place the line starts on screen: right, and down past the bottom edge */
const SHOULDER = { x: 0.75, y: -1.1 };
/** how far the line swells upwards on its way, so that it comes down onto the spot */
const LIFT = 0.16;
/** metres ahead that nearer points are drawn at, so the start does not blow up at the eye */
const NEAR = 1;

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
  /** the middle of the line on screen (-1..1 each way), and how far ahead each point is */
  const spine = Array.from({ length: SAMPLES }, () => ({ x: 0, y: 0, depth: 0 }));
  const point = new THREE.Vector3();

  return {
    show(flight: Vec3[] | null, camera: THREE.PerspectiveCamera): void {
      line.visible = !!flight && flight.length > 1;
      if (!flight || flight.length < 2) return;
      camera.updateMatrixWorld();
      line.matrix.copy(camera.matrixWorld);
      line.matrixWorldNeedsUpdate = true;
      // half the width and the height of what is seen at one metre
      const wide = 1 / camera.projectionMatrix.elements[0]!;
      const tall = 1 / camera.projectionMatrix.elements[5]!;
      for (let i = 0; i < SAMPLES; i++) {
        const u = i / (SAMPLES - 1);
        const at = u * (flight.length - 1);
        const j = Math.min(Math.floor(at), flight.length - 2);
        const a = flight[j]!;
        const b = flight[j + 1]!;
        const t = at - j;
        point.set(a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t, a.z + (b.z - a.z) * t).applyMatrix4(camera.matrixWorldInverse);
        const s = spine[i]!;
        s.depth = Math.max(NEAR, -point.z);
        // at u = 1 nothing is left of either shift, and the line is on the real spot
        s.x = point.x / (s.depth * wide) + SHOULDER.x * (1 - u) ** 1.5;
        s.y = point.y / (s.depth * tall) + SHOULDER.y * (1 - u) ** 2 + LIFT * Math.sin(Math.PI * u);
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
          places.setXYZ(i * ACROSS + k, x * s.depth * wide, y * s.depth * tall, -s.depth);
        }
      }
      places.needsUpdate = true;
    },
  };
}
