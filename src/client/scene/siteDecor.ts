/** Building site clutter that is only drawn: steel rods, loose planks, heaps, culverts, a crane mast, puddles. */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { Kind } from './decor';

/** reinforcing rods sticking out of unfinished concrete, one unit tall */
function rebar(): THREE.BufferGeometry {
  return mergeGeometries([[-0.14, -0.14], [0.14, -0.14], [-0.14, 0.14], [0.14, 0.14], [0, 0]].map(([x, z], i) =>
    new THREE.CylinderGeometry(0.014, 0.014, 1 - (i % 3) * 0.18, 6).translate(0, (1 - (i % 3) * 0.18) / 2, 0).rotateZ(x! * 0.5).rotateX(-z! * 0.4).translate(x!, 0, z!)));
}

/** a few boards dropped on top of each other, two metres long */
function planks(): THREE.BufferGeometry {
  return mergeGeometries([[0, 0, 0], [0.24, 0, 0.09], [-0.27, 0, -0.06], [0.05, 0.055, 0.35], [-0.1, 0.11, -0.22]].map(([z, y, turn]) =>
    new THREE.BoxGeometry(2, 0.05, 0.2).rotateY(turn!).translate(0, y! + 0.025, z!)));
}

/** a heap of sand or gravel, one unit in radius */
function heap(): THREE.BufferGeometry {
  const g = new THREE.ConeGeometry(1, 0.45, 40, 10).translate(0, 0.225, 0);
  const at = g.getAttribute('position');
  for (let i = 0; i < at.count; i++) {
    const x = at.getX(i), y = at.getY(i), z = at.getZ(i);
    // the same bump for every point at one place, so the surface does not split open
    const bump = 1 + 0.12 * Math.sin(x * 11 + z * 7) * Math.sin(z * 13 - y * 9);
    at.setXYZ(i, x * bump, y * bump, z * bump);
  }
  g.computeVertexNormals();
  const uv = g.getAttribute('uv');
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 6, uv.getY(i) * 2);
  return g;
}

/** a concrete drain ring lying on its side, hollow, one unit across */
function culvert(): THREE.BufferGeometry {
  const profile = [[0.4, -0.7], [0.5, -0.7], [0.5, 0.7], [0.4, 0.7], [0.4, -0.7]].map(([x, y]) => new THREE.Vector2(x, y));
  return new THREE.LatheGeometry(profile, 32).rotateZ(Math.PI / 2).translate(0, 0.5, 0);
}

/** the lattice mast of a tower crane, 34 m tall */
function mast(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  for (const x of [-0.95, 0.95]) for (const z of [-0.95, 0.95]) parts.push(new THREE.BoxGeometry(0.16, 34, 0.16).translate(x, 17, z));
  const brace = (turn: number, y: number, lean: number) =>
    parts.push(new THREE.BoxGeometry(2.65, 0.07, 0.07).rotateZ(lean).translate(0, y, 0.95).rotateY(turn));
  for (let y = 1; y < 34; y += 2) for (let side = 0; side < 4; side++) {
    brace((side * Math.PI) / 2, y, side % 2 ? 0.8 : -0.8);
    brace((side * Math.PI) / 2, y + 1, 0);
  }
  return mergeGeometries(parts);
}

/** a ragged patch of growth lying flat that fades out at the edge; one unit in radius */
function patch(): THREE.BufferGeometry {
  const g = new THREE.RingGeometry(0.001, 1, 48, 6);
  const at = g.getAttribute('position');
  const rgba = new Float32Array(at.count * 4).fill(1);
  const uv = g.getAttribute('uv');
  for (let i = 0; i < at.count; i++) {
    const [x, y] = [at.getX(i), at.getY(i)];
    const a = Math.atan2(y, x);
    const edge = Math.hypot(x, y);
    const r = 1 + 0.22 * Math.sin(a * 5) * Math.sin(a * 3 + 1) + 0.1 * Math.sin(a * 11);
    at.setXY(i, x * r, y * r);
    uv.setXY(i, x * r * 2.2, y * r * 2.2);
    // solid in the middle, broken up further out
    rgba[i * 4 + 3] = Math.max(0, Math.min(1, (1 - edge) * 1.8 + 0.25 * Math.sin(x * 23) * Math.sin(y * 19)));
  }
  g.setAttribute('color', new THREE.BufferAttribute(rgba, 4));
  return g.rotateX(-Math.PI / 2).translate(0, 0.018, 0);
}

export const SITE_KINDS: Record<string, Kind> = {
  moss: { geometry: patch, colors: [0xffffff, 0xc8ccb0, 0xa9b08c], material: (look) => look.material('grass', { color: 0x8d9a6c, vertexColors: true, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }) },
  stone: {
    geometry: () => new THREE.DodecahedronGeometry(1, 0).scale(1, 0.55, 0.8).translate(0, 0.35, 0),
    colors: [0x6e665c, 0x564e46, 0x7c746a, 0x5f5044],
  },
  rebar: { geometry: rebar, colors: [0x6b4a36, 0x7a5338, 0x57453a], shadow: true },
  planks: { geometry: planks, colors: [0xffffff, 0xcbb394, 0xa89478], shadow: true, material: (look) => look.material('planks') },
  heap: { geometry: heap, colors: [0xffffff, 0xd8c8a4], shadow: true, material: (look) => look.material('soil', { color: 0xb0905e }) },
  gravelheap: { geometry: heap, colors: [0xffffff, 0xc4c4c4], shadow: true, material: (look) => look.material('rubble') },
  culvert: { geometry: culvert, colors: [0xffffff, 0xd6d0c4], shadow: true, material: (look) => look.material('concrete', { side: THREE.DoubleSide }) },
  mast: { geometry: mast, colors: [0xe0a21b], shadow: true },
  puddle: {
    geometry: () => new THREE.CircleGeometry(1, 24).rotateX(-Math.PI / 2).scale(1, 1, 0.65).translate(0, 0.012, 0),
    colors: [0xffffff],
    material: () => new THREE.MeshStandardMaterial({ color: 0x3b3128, roughness: 0.04, metalness: 0.4, transparent: true, opacity: 0.82 }),
  },
};
