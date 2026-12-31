/** Small objects that come and go with the snapshot: grenades and items in the air or lying. Loot bags are in `lootBags.ts`. */
import * as THREE from 'three';
import type { ItemSnapshot, ThrownSnapshot, Vec3 } from '../../core/types';

/** Keeps one object in the scene for every item in a list, by id. */
export function createSynced<T extends { id: number; pos: Vec3 }>(scene: THREE.Scene, make: (item: T) => THREE.Object3D) {
  const objects = new Map<number, THREE.Object3D>();
  return function sync(items: T[], animate?: (object: THREE.Object3D, item: T) => void): void {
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
      animate?.(object, item);
    }
    for (const [id, object] of objects) {
      if (seen.has(id)) continue;
      scene.remove(object);
      objects.delete(id);
    }
  };
}

export function createGrenadeProps(scene: THREE.Scene, models: Record<string, THREE.Object3D>) {
  const sync = createSynced<ThrownSnapshot>(scene, (g) => (models[g.kind] ?? models.frag!).clone());
  return (list: ThrownSnapshot[]) => sync(list, (o) => {
    if (!o.userData.pointed) {
      o.rotation.x += 0.2;
      o.rotation.z += 0.13;
      return;
    }
    // a rocket does not tumble: it points the way it has just moved
    const was = o.userData.was as THREE.Vector3 | undefined;
    if (was && !was.equals(o.position)) o.lookAt(o.position.clone().multiplyScalar(2).sub(was));
    if (!was?.equals(o.position)) o.userData.was = o.position.clone();
  });
}

/** A bazooka waiting on the map: it turns at waist height over a ring, under a faint beam that shows from far off. */
export function createPickupProps(scene: THREE.Scene, models: Record<string, THREE.Object3D>) {
  const ring = new THREE.RingGeometry(0.55, 0.7, 32).rotateX(-Math.PI / 2);
  const beam = new THREE.CylinderGeometry(0.22, 0.22, 9, 12, 1, true).translate(0, 4.5, 0);
  const glow = new THREE.MeshBasicMaterial({ color: 0x5dff7a, transparent: true, opacity: 0.7, depthWrite: false });
  const faint = new THREE.MeshBasicMaterial({ color: 0x5dff7a, transparent: true, opacity: 0.16, depthWrite: false, side: THREE.DoubleSide });
  const sync = createSynced<ThrownSnapshot>(scene, (item) => {
    const root = new THREE.Group();
    const thing = (models[item.kind] ?? new THREE.Object3D()).clone();
    thing.name = 'thing';
    thing.position.y = 0.9;
    const marker = new THREE.Mesh(ring, glow);
    marker.position.y = 0.03;
    root.add(thing, marker, new THREE.Mesh(beam, faint));
    return root;
  });
  return (list: ThrownSnapshot[], seconds: number) => sync(list, (o) => { o.getObjectByName('thing')!.rotation.y = seconds * 1.5; });
}

/** Thrown items tumble in the air, and lie flat with a ring around them so they can be found. */
export function createItemProps(scene: THREE.Scene, models: Record<string, THREE.Object3D>) {
  const ring = new THREE.RingGeometry(0.3, 0.38, 24).rotateX(-Math.PI / 2);
  const glow = new THREE.MeshBasicMaterial({ color: 0xffc43d, transparent: true, opacity: 0.55, depthWrite: false });
  const sync = createSynced<ItemSnapshot>(scene, (item) => {
    const root = new THREE.Group();
    const thing = models[item.kind]!.clone();
    thing.name = 'thing';
    const marker = new THREE.Mesh(ring, glow);
    marker.name = 'marker';
    marker.position.y = 0.03;
    root.add(thing, marker);
    return root;
  });
  return (list: ItemSnapshot[]) => sync(list, (o, item) => {
    const thing = o.getObjectByName('thing')!;
    o.getObjectByName('marker')!.visible = item.lying;
    thing.position.y = item.lying ? (thing.userData.lift as number) : 0;
    if (item.lying) thing.rotation.set(0, item.id * 1.7, 0);
    else {
      thing.rotation.x += 0.2;
      thing.rotation.z += 0.13;
    }
  });
}
