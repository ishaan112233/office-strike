import * as THREE from 'three';

/** Adds plain coloured boxes to a group; used for scenery that never collides. */
export function blockMaker(group: THREE.Group) {
  const materials = new Map<number, THREE.Material>();
  return (w: number, h: number, d: number, x: number, y: number, z: number, color: number) => {
    let material = materials.get(color);
    if (!material) materials.set(color, (material = new THREE.MeshStandardMaterial({ color, roughness: 0.85, flatShading: true })));
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material);
    mesh.position.set(x, y, z);
    group.add(mesh);
    return mesh;
  };
}
