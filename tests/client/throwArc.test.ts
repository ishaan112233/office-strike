import * as THREE from 'three';
import { expect, it } from 'vitest';
import { ACROSS, createThrowArc } from '../../src/client/scene/throwArc';

/** a player at the origin, eyes 1.6 m up, looking along -z */
function looking(fov = 75, aspect = 16 / 10, pitch = 0) {
  const camera = new THREE.PerspectiveCamera(fov, aspect, 0.08, 1200);
  camera.position.set(0, 1.6, 0);
  camera.rotation.set(pitch, 0, 0);
  camera.updateProjectionMatrix();
  camera.updateMatrixWorld();
  return camera;
}
/** a throw from the eye that goes up and comes down 20 m ahead */
const flight = Array.from({ length: 60 }, (_, i) => {
  const u = i / 59;
  return { x: 0, y: 1.6 + 3 * u - 4.6 * u * u, z: -20 * u };
});

function setup() {
  const scene = new THREE.Scene();
  const arc = createThrowArc(scene);
  const mesh = scene.children[0] as THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;
  /** every vertex of the line, where it stands in the world */
  const vertices = () => {
    const at = mesh.geometry.getAttribute('position');
    return Array.from({ length: at.count }, (_, i) => new THREE.Vector3().fromBufferAttribute(at, i).applyMatrix4(mesh.matrix));
  };
  /** the middle of the line along its length, in the world and on screen (-1..1 each way) */
  const spine = (camera: THREE.PerspectiveCamera) => {
    const all = vertices();
    return Array.from({ length: all.length / ACROSS }, (_, i) => {
      const world = all.slice(i * ACROSS, (i + 1) * ACROSS).reduce((sum, v) => sum.add(v), new THREE.Vector3()).divideScalar(ACROSS);
      return { world, screen: world.clone().project(camera) };
    });
  };
  return { scene, arc, mesh, vertices, spine };
}

it('draws nothing until a throw is aimed, and then one line in one draw call', () => {
  const { scene, arc, mesh } = setup();
  expect(mesh.visible).toBe(false);
  arc.show(flight, looking());
  expect(mesh.visible).toBe(true);
  expect(scene.children).toHaveLength(1);
  arc.show(null, looking());
  expect(mesh.visible).toBe(false);
});

/** a flat desktop window, a squarer one, and a phone held sideways */
const WINDOWS = [16 / 10, 4 / 3, 19.5 / 9];

it('comes in at the right edge below the middle, and humps over the right half, in any window', () => {
  for (const aspect of WINDOWS) {
    for (const fov of [75, 30]) {
      const { arc, spine } = setup();
      const camera = looking(fov, aspect);
      arc.show(flight, camera);
      const line = spine(camera).map((p) => p.screen);
      expect(line[0]!.x).toBeCloseTo(0.94, 2);
      expect(line[0]!.y).toBeCloseTo(-0.38, 2);
      const top = line.reduce((high, p) => (p.y > high.y ? p : high));
      expect(top.y).toBeGreaterThan(0.05);
      expect(top.y).toBeLessThan(0.2);
      expect(top.x).toBeGreaterThan(0.35);
      expect(top.x).toBeLessThan(0.65);
      for (const p of line.slice(0, -1)) expect(p.x).toBeGreaterThan(0);
    }
  }
});

it('comes down onto the very spot where the throw first lands, at any angle and in any window', () => {
  const spot = flight.at(-1)!;
  // looking steeply down, level, and lobbing high
  for (const pitch of [-1.2, -0.3, 0, 0.2, 0.45, 0.9]) {
    for (const aspect of WINDOWS) {
      const { arc, spine } = setup();
      const camera = looking(75, aspect, pitch);
      arc.show(flight, camera);
      const line = spine(camera).map((p) => p.screen);
      const [before, end] = [line.at(-2)!, line.at(-1)!];
      const seen = new THREE.Vector3(spot.x, spot.y, spot.z).project(camera);
      expect(end.x).toBeCloseTo(seen.x, 4);
      expect(end.y).toBeCloseTo(seen.y, 4);
      expect(before.y).toBeGreaterThan(end.y);
      expect(before.x).toBeGreaterThan(end.x);
    }
  }
});

it('is unbroken and see-through, with a soft edge, and is never hidden', () => {
  const { arc, mesh, vertices } = setup();
  arc.show(flight, looking());
  const index = mesh.geometry.getIndex()!;
  const joined = new Set<number>();
  for (let i = 0; i < index.count; i += 3) {
    const sections = [0, 1, 2].map((k) => Math.floor(index.getX(i + k) / ACROSS));
    if (Math.max(...sections) === Math.min(...sections) + 1) joined.add(Math.min(...sections));
  }
  expect(joined.size).toBe(vertices().length / ACROSS - 1); // no gaps, so no dashes
  const colour = mesh.geometry.getAttribute('color');
  expect(colour.itemSize).toBe(4);
  const alpha = Array.from({ length: colour.count }, (_, i) => colour.getW(i));
  expect(Math.max(...alpha)).toBeLessThan(1);
  expect(Math.max(...alpha)).toBeGreaterThan(0.6);
  expect(alpha.slice(0, ACROSS).at(0)).toBe(0);
  expect(alpha.slice(0, ACROSS).at(-1)).toBe(0);
  expect(mesh.material.transparent).toBe(true);
  expect(mesh.material.depthTest).toBe(false);
});
