import * as THREE from 'three';
import { facade, facadeShine } from '../textures';

/** Adds coloured boxes to a group; used for scenery that never collides. */
export function blockMaker(group: THREE.Group) {
  const materials = new Map<string, THREE.Material>();
  const shine = facadeShine();
  const wall = facade();
  /** `windows` draws the box as a building, one window every 4 metres */
  return (w: number, h: number, d: number, x: number, y: number, z: number, color: number, windows = false) => {
    const key = `${color}${windows}`;
    let material = materials.get(key);
    if (!material) {
      const params: THREE.MeshStandardMaterialParameters = windows
        ? { color, map: wall, roughnessMap: shine, metalnessMap: shine, metalness: 1 }
        : { color, roughness: 0.85 };
      materials.set(key, (material = new THREE.MeshStandardMaterial(params)));
    }
    const geometry = new THREE.BoxGeometry(w, h, d);
    if (windows) {
      const uv = geometry.getAttribute('uv') as THREE.BufferAttribute;
      const faces = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]];
      for (let i = 0; i < uv.count; i++) {
        const [a, b] = faces[Math.floor(i / 4)]!;
        uv.setXY(i, (uv.getX(i) * a!) / 4, (uv.getY(i) * b!) / 4);
      }
    }
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.set(x, y, z);
    group.add(mesh);
    return mesh;
  };
}
