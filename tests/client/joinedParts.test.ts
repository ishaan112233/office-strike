import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { joinedParts } from '../../src/client/scene/merge';

const meshes = (o: THREE.Object3D) => {
  const out: THREE.Mesh[] = [];
  o.traverse((c) => { if (c instanceof THREE.Mesh) out.push(c); });
  return out;
};
const bounds = (o: THREE.Object3D) => {
  const box = new THREE.Box3().setFromObject(o, true);
  return [...box.min.toArray(), ...box.max.toArray()].map((n) => Math.round(n * 1000) / 1000);
};
/** Signed volume of a closed mesh: positive when its faces point outwards. */
const volume = (mesh: THREE.Mesh) => {
  const p = mesh.geometry.getAttribute('position');
  const index = mesh.geometry.index!;
  const [a, b, c] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
  let sum = 0;
  for (let i = 0; i < index.count; i += 3) {
    a.fromBufferAttribute(p, index.getX(i));
    b.fromBufferAttribute(p, index.getX(i + 1));
    c.fromBufferAttribute(p, index.getX(i + 2));
    sum += a.dot(b.clone().cross(c)) / 6;
  }
  return sum;
};

/** a gun-like model: two parts of one metal, one of them turned inside a group, and a wooden part */
function model() {
  const metal = new THREE.MeshStandardMaterial();
  const wood = new THREE.MeshStandardMaterial();
  const root = new THREE.Group();
  const turned = new THREE.Group();
  turned.rotation.y = Math.PI / 2;
  turned.scale.setScalar(0.5);
  const barrel = new THREE.Mesh(new THREE.BoxGeometry(2, 0.2, 0.2), metal);
  barrel.position.x = 1;
  barrel.castShadow = true;
  const sight = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.2, 0.2), metal);
  sight.position.y = 0.5;
  const stock = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.4, 0.4), wood);
  stock.position.x = -1;
  turned.add(barrel, sight, stock);
  root.add(turned);
  return root;
}

describe('joinedParts', () => {
  it('draws one mesh for each material, in the same place', () => {
    const original = model();
    const joined = joinedParts(original);
    expect(meshes(joined)).toHaveLength(2);
    expect(bounds(joined)).toEqual(bounds(original));
    expect(meshes(joined).some((m) => m.castShadow)).toBe(true);
    expect(meshes(original)).toHaveLength(3); // the parts stay, for whoever needs them
  });

  it('is built once for a model', () => {
    const original = model();
    expect(joinedParts(original)).toBe(joinedParts(original));
  });

  it('keeps a mirrored part facing outwards', () => {
    const material = new THREE.MeshStandardMaterial();
    const root = new THREE.Group();
    const mirrored = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), material);
    mirrored.scale.x = -1;
    root.add(mirrored);
    expect(volume(meshes(joinedParts(root))[0]!)).toBeCloseTo(1);
  });

  it('gives back the model itself when its parts cannot be joined', () => {
    const material = new THREE.MeshStandardMaterial();
    const root = new THREE.Group();
    const bare = new THREE.BoxGeometry(1, 1, 1);
    bare.deleteAttribute('uv');
    root.add(new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), material), new THREE.Mesh(bare, material));
    expect(joinedParts(root)).toBe(root);
  });
});
