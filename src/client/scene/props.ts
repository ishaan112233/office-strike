/** Small objects that come and go with the snapshot: grenades in the air, loot bags. */
import * as THREE from 'three';
import type { ThrownSnapshot, Vec3 } from '../../core/types';

/** Keeps one object in the scene for every item in a list, by id. */
export function createSynced<T extends { id: number; pos: Vec3 }>(scene: THREE.Scene, make: (item: T) => THREE.Object3D) {
  const objects = new Map<number, THREE.Object3D>();
  return function sync(items: T[], animate?: (object: THREE.Object3D) => void): void {
    const seen = new Set<number>();
    for (const item of items) {
      seen.add(item.id);
      let object = objects.get(item.id);
      if (!object) {
        object = make(item);
        objects.set(item.id, object);
        scene.add(object);
      }
      object.position.set(item.pos.x, item.pos.y, item.pos.z);
      animate?.(object);
    }
    for (const [id, object] of objects) {
      if (seen.has(id)) continue;
      scene.remove(object);
      objects.delete(id);
    }
  };
}

export function createGrenadeProps(scene: THREE.Scene) {
  const shape = new THREE.IcosahedronGeometry(0.11, 0);
  const look: Record<string, THREE.Material> = {
    frag: new THREE.MeshStandardMaterial({ color: 0x3f5a2a, roughness: 0.6, flatShading: true }),
    flash: new THREE.MeshStandardMaterial({ color: 0xd5dbe0, roughness: 0.3, metalness: 0.6, flatShading: true }),
  };
  const sync = createSynced<ThrownSnapshot>(scene, (g) => new THREE.Mesh(shape, look[g.kind] ?? look.frag));
  return (list: ThrownSnapshot[]) => sync(list, (o) => { o.rotation.x += 0.2; o.rotation.z += 0.13; });
}

export function createBagProps(scene: THREE.Scene) {
  const sack = new THREE.BoxGeometry(0.55, 0.32, 0.4);
  const strap = new THREE.BoxGeometry(0.1, 0.34, 0.42);
  const beacon = new THREE.OctahedronGeometry(0.09);
  const cloth = new THREE.MeshStandardMaterial({ color: 0x5b6238, roughness: 0.95, flatShading: true });
  const leather = new THREE.MeshStandardMaterial({ color: 0x3b2f22, roughness: 0.8 });
  const glow = new THREE.MeshBasicMaterial({ color: 0xffc43d });
  const sync = createSynced<{ id: number; pos: Vec3 }>(scene, () => {
    const bag = new THREE.Group();
    const body = new THREE.Mesh(sack, cloth);
    body.position.y = 0.16;
    body.castShadow = true;
    const band = new THREE.Mesh(strap, leather);
    band.position.y = 0.17;
    const marker = new THREE.Mesh(beacon, glow);
    marker.position.y = 0.7;
    marker.name = 'marker';
    bag.add(body, band, marker);
    return bag;
  });
  return (list: { id: number; pos: Vec3 }[]) => sync(list, (o) => { o.getObjectByName('marker')!.rotation.y += 0.04; });
}
