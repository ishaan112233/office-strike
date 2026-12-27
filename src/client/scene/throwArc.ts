/**
 * Where an aimed grenade or item is going, as one soft line: a parabola in the world from the throwing
 * shoulder to the spot where the throw first lands. The shoulder is beside and a little behind the eye,
 * so the line has no visible start: it comes in over the right edge, thick and close, and thins with
 * distance. It bows out to the right and up so that the arc can be seen; the real flight, seen from the
 * eye, is nearly a straight line to the middle. So only the end of the line is the real flight's. It is
 * drawn after the hands, and nothing hides it.
 */
import * as THREE from 'three';
import type { Vec3 } from '../../core/types';

const SAMPLES = 64;
/** the line from side to side: soft edge, core, core, soft edge */
const SIDE = [-1, -0.3, 0.3, 1];
const ALPHA = [0, 0.8, 0.8, 0];
const COLOUR = [0xffa61a, 0xffe58a, 0xffe58a, 0xffa61a];
export const ACROSS = SIDE.length;
/** the throwing shoulder, from the eye, in metres: the line starts here, out of sight */
const SHOULDER = { right: 0.25, down: 0.33, back: 0.15 };
/** where the curve is pulled towards, which gives it its bow: as the screen sees it (-1..1 each way) */
const PULL = { x: 0.57, y: 0.45 };
/** how far ahead that pull is, in metres: `at1m` for a spot 1 m away, growing with the throw */
const PULL_AHEAD = { at1m: 0.73, grow: 0.62 };
/** how much higher the pull goes when the spot is low in view, as for a lob, so that a lob looks high */
const LOB = 0.25;
/** half the width of line and glow: so many metres, but on screen never thinner or thicker than this (halves of its height) */
const HALF_WIDTH = { metres: 0.044, least: 0.009, most: 0.038 };
/** metres ahead: what is nearer, or behind the eye, is cut away. The cut is well off the screen. */
const CUT = 0.1;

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
  /** the middle of the line on screen, and how far ahead each point of it is */
  const spine = Array.from({ length: SAMPLES }, () => ({ x: 0, y: 0, ahead: 1 }));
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

      // the three points of the parabola (a quadratic curve), as right, up and ahead of the eye
      const end = { right: point.x, up: point.y, ahead: -point.z };
      const low = Math.max(0, -end.up / (Math.max(end.ahead, CUT) * tall) - 0.25);
      const reach = PULL_AHEAD.at1m * Math.max(1, end.ahead) ** PULL_AHEAD.grow;
      const pull = { right: PULL.x * reach * wide, up: (PULL.y + LOB * low) * reach * tall, ahead: reach };
      const start = { right: SHOULDER.right, up: -SHOULDER.down, ahead: -SHOULDER.back };

      // how far along the curve it comes out in front of the cut
      const a = start.ahead - 2 * pull.ahead + end.ahead;
      const b = 2 * (pull.ahead - start.ahead);
      const c = start.ahead - CUT;
      const square = b * b - 4 * a * c;
      const from = square > 0 ? Math.min(1, (-2 * c) / (b + Math.sqrt(square))) : 0;

      for (let i = 0; i < SAMPLES; i++) {
        // closer together near the eye, where a short step is a long way on screen
        const u = from + (1 - from) * (i / (SAMPLES - 1)) ** 2;
        const [p, q, r] = [(1 - u) ** 2, 2 * u * (1 - u), u ** 2];
        const s = spine[i]!;
        s.ahead = Math.max(CUT, p * start.ahead + q * pull.ahead + r * end.ahead);
        s.x = (p * start.right + q * pull.right + r * end.right) / (s.ahead * wide);
        s.y = (p * start.up + q * pull.up + r * end.up) / (s.ahead * tall);
      }

      const aspect = wide / tall;
      let half = HALF_WIDTH.most;
      for (let i = 0; i < SAMPLES; i++) {
        const before = spine[Math.max(0, i - 1)]!;
        const after = spine[Math.min(SAMPLES - 1, i + 1)]!;
        const dx = (after.x - before.x) * aspect;
        const dy = after.y - before.y;
        const long = Math.hypot(dx, dy) || 1;
        const s = spine[i]!;
        // never thicker again further along, even where the line comes back towards the eye
        half = Math.min(half, Math.max(HALF_WIDTH.least, HALF_WIDTH.metres / (s.ahead * tall)));
        for (let k = 0; k < ACROSS; k++) {
          // square to the line, as measured on screen
          const x = s.x - ((dy / long) * half * SIDE[k]!) / aspect;
          const y = s.y + (dx / long) * half * SIDE[k]!;
          places.setXYZ(i * ACROSS + k, x * s.ahead * wide, y * s.ahead * tall, -s.ahead);
        }
      }
      places.needsUpdate = true;
    },
  };
}
