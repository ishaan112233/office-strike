/**
 * A red dot sight drawn by the game: a clamp on top of the gun, a riser and an open window. The dot is not
 * part of the model: the screen draws it at its very middle, which is where the shots go.
 */
import * as THREE from 'three';

/** the glass you look through, in metres */
export const WINDOW = { width: 0.07, height: 0.052 };
const RIM = 0.005;
const DEPTH = 0.014;

const metal = new THREE.MeshStandardMaterial({ color: 0x17191c, roughness: 0.55, metalness: 0.6 });
const glass = new THREE.MeshBasicMaterial({ color: 0x9fd0ff, transparent: true, opacity: 0.07, depthWrite: false });

function rounded<T extends THREE.Path>(path: T, width: number, height: number, radius: number): T {
  const x = width / 2;
  const y = height / 2;
  path.moveTo(-x + radius, -y);
  path.lineTo(x - radius, -y);
  path.quadraticCurveTo(x, -y, x, -y + radius);
  path.lineTo(x, y - radius);
  path.quadraticCurveTo(x, y, x - radius, y);
  path.lineTo(-x + radius, y);
  path.quadraticCurveTo(-x, y, -x, y - radius);
  path.lineTo(-x, -y + radius);
  path.quadraticCurveTo(-x, -y, -x + radius, -y);
  return path;
}

/** the frame round the window, centred on the sight line */
function hood(): THREE.BufferGeometry {
  const outside = rounded(new THREE.Shape(), WINDOW.width + RIM * 2, WINDOW.height + RIM * 2, 0.012);
  outside.holes.push(rounded(new THREE.Path(), WINDOW.width, WINDOW.height, 0.009));
  return new THREE.ExtrudeGeometry(outside, { depth: DEPTH, bevelEnabled: false, curveSegments: 4 }).translate(0, 0, -DEPTH / 2);
}

const block = (width: number, height: number, length: number, y: number, z: number) =>
  new THREE.BoxGeometry(width, height, length).translate(0, y, z);

/**
 * The sight in gun space, ready to add to the gun: the window is centred on the sight line at `axis`
 * metres above the grip and `ahead` metres in front of it, and the clamp sits on the gun's top at `seat`.
 */
export function redDotSight({ x, axis, ahead, seat }: { x: number; axis: number; ahead: number; seat: number }): THREE.Group {
  const sill = axis - WINDOW.height / 2 - RIM;
  const clamp = 0.018;
  const body = 0.014;
  const top = seat + clamp - 0.004;
  const parts = [
    block(0.038, clamp, 0.09, seat + clamp / 2 - 0.004, 0), // the clamp on the gun
    block(0.03, sill - body - top + 0.002, 0.062, (sill - body + top) / 2, 0), // the riser
    block(WINDOW.width + RIM * 2, body, 0.046, sill - body / 2 + 0.002, 0.006), // the body under the window
    block(0.012, 0.012, 0.02, sill - body / 2, 0.036), // the brightness knob
    hood().translate(0, axis, 0),
  ];
  const sight = new THREE.Group();
  sight.name = 'redDot';
  for (const geometry of parts) {
    const mesh = new THREE.Mesh(geometry, metal);
    mesh.castShadow = true;
    sight.add(mesh);
  }
  sight.position.set(x, 0, -ahead);
  return sight;
}

/** the tinted glass, for the player's own view only: on a soldier it is too small to see */
export function redDotGlass({ x, axis, ahead }: { x: number; axis: number; ahead: number }): THREE.Mesh {
  const lens = new THREE.Mesh(new THREE.PlaneGeometry(WINDOW.width, WINDOW.height), glass);
  lens.name = 'redDotGlass';
  lens.position.set(x, axis, -ahead);
  return lens;
}
