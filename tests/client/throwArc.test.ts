import * as THREE from 'three';
import { expect, it } from 'vitest';
import { ACROSS, createThrowArc } from '../../src/client/scene/throwArc';

/** a player at the origin, eyes 1.6 m up, looking along -z */
function looking(fov = 75) {
  const camera = new THREE.PerspectiveCamera(fov, 16 / 10, 0.08, 1200);
  camera.position.set(0, 1.6, 0);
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

it('comes in from the bottom right and runs down the right side of the screen, through any lens', () => {
  for (const fov of [75, 30]) {
    const { arc, spine } = setup();
    const camera = looking(fov);
    arc.show(flight, camera);
    const line = spine(camera);
    expect(line[0]!.screen.x).toBeGreaterThan(0.5);
    expect(line[0]!.screen.y).toBeLessThan(-0.95);
    expect(line[Math.floor(line.length / 2)]!.screen.x).toBeGreaterThan(0.25);
    for (const p of line.slice(0, -1)) expect(p.screen.x).toBeGreaterThan(0);
  }
});

it('ends exactly where the throw first lands', () => {
  const { arc, spine } = setup();
  const camera = looking();
  arc.show(flight, camera);
  const end = spine(camera).at(-1)!.world;
  expect(end.x).toBeCloseTo(0, 3);
  expect(end.y).toBeCloseTo(flight.at(-1)!.y, 3);
  expect(end.z).toBeCloseTo(-20, 3);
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

it('rises over the landing spot and comes down onto it, even for a flat throw', () => {
  const { arc, spine } = setup();
  const camera = looking();
  // no higher than the eye at any point: seen from the eye it only ever falls
  const flat = Array.from({ length: 30 }, (_, i) => ({ x: 0, y: 1.6 * (1 - (i / 29) ** 2), z: -(14 * i) / 29 }));
  arc.show(flat, camera);
  const line = spine(camera).map((p) => p.screen);
  const [before, end] = [line.at(-2)!, line.at(-1)!];
  expect(Math.max(...line.map((p) => p.y)) - end.y).toBeGreaterThan(0.08);
  expect(before.y - end.y).toBeGreaterThan(Math.abs(before.x - end.x) * camera.aspect); // more down than sideways
});
