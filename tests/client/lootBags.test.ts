import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { createLootBags } from '../../src/client/scene/lootBags';

const bag = (id: number, x = 0) => ({ id, pos: { x, y: 0, z: 0 } });

function setup() {
  const scene = new THREE.Scene();
  const sync = createLootBags(scene);
  const part = (name: string) => scene.getObjectByName(name) as THREE.InstancedMesh;
  /** where one copy of a part stands, and the space it fills */
  const place = (name: string, i = 0) => {
    const mesh = part(name);
    const matrix = new THREE.Matrix4();
    mesh.getMatrixAt(i, matrix);
    mesh.geometry.computeBoundingBox();
    const box = mesh.geometry.boundingBox!.clone().applyMatrix4(matrix);
    return { at: new THREE.Vector3().setFromMatrixPosition(matrix), size: box.getSize(new THREE.Vector3()), box };
  };
  return { scene, sync, part, place };
}
const material = (mesh: THREE.InstancedMesh) => mesh.material as THREE.MeshStandardMaterial;

describe('loot boxes', () => {
  it('draws any number of bags with the same three draw calls', () => {
    const { scene, sync, part } = setup();
    sync(Array.from({ length: 40 }, (_, i) => bag(i, i * 3)), 0);
    expect(scene.children).toHaveLength(3);
    for (const name of ['bag-box', 'bag-glow', 'bag-marker']) expect(part(name).count).toBe(40);
    sync([], 1);
    expect(part('bag-box').count).toBe(0);
  });
  it('is 0.84 times the first size, and sits on the ground', () => {
    const { sync, place } = setup();
    sync([bag(1, 5)], 0);
    const { size, box, at } = place('bag-box');
    expect(at.x).toBe(5);
    expect(size.x).toBeCloseTo(0.462);
    expect(size.z).toBeCloseTo(0.353);
    expect(size.y).toBeCloseTo(0.286);
    expect(box.min.y).toBeCloseTo(0);
    expect(place('bag-marker').size.y).toBeCloseTo(0.151);
    // the glow shrinks with the box, or it would swallow it
    expect(place('bag-glow').size.x).toBeCloseTo(1.09, 1);
    expect(place('bag-glow').size.y).toBeCloseTo(0.92, 1);
  });
  it('bounces the marker up and down, always clear of the box', () => {
    const { sync, place } = setup();
    const heights = Array.from({ length: 60 }, (_, i) => {
      sync([bag(1)], i / 30);
      return place('bag-marker').box.min.y;
    });
    expect(Math.min(...heights)).toBeGreaterThan(0.31); // the box is 0.29 tall
    expect(Math.min(...heights)).toBeLessThan(0.39); // and the marker does not float off it
    expect(Math.max(...heights) - Math.min(...heights)).toBeGreaterThan(0.12);
    expect(Math.max(...heights) - Math.min(...heights)).toBeLessThan(0.18);
  });
  it('pulses the glow of the box and of the ground', () => {
    const { sync, part } = setup();
    const seen = Array.from({ length: 40 }, (_, i) => {
      sync([bag(1)], i / 20);
      return [material(part('bag-box')).emissiveIntensity, material(part('bag-glow')).opacity];
    });
    for (const k of [0, 1]) expect(Math.max(...seen.map((s) => s[k]!)) - Math.min(...seen.map((s) => s[k]!))).toBeGreaterThan(0.4);
  });
  it('shows the glow only where the bag could be seen', () => {
    const { part } = setup();
    expect(material(part('bag-glow')).depthTest).toBe(true);
    expect(material(part('bag-glow')).depthWrite).toBe(false);
    // haze on added light would paint a pale patch round a far bag
    expect(material(part('bag-glow')).fog).toBe(false);
  });
});
