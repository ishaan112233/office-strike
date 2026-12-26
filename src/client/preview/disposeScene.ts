/**
 * Takes everything a scene put on the graphics card off it again. Things shared with other scenes (the
 * models, the photo surfaces) are safe: they are simply uploaded again when next drawn.
 */
import * as THREE from 'three';

function disposeMaterial(material: THREE.Material): void {
  for (const value of Object.values(material)) if (value instanceof THREE.Texture) value.dispose();
  material.dispose();
}

export function disposeScene(scene: THREE.Scene): void {
  scene.traverse((o) => {
    if (o instanceof THREE.InstancedMesh) o.dispose();
    if (o instanceof THREE.DirectionalLight) o.dispose(); // its shadow map
    const { geometry, material, customDepthMaterial } = o as THREE.Mesh;
    geometry?.dispose();
    for (const m of [material, customDepthMaterial].flat()) if (m) disposeMaterial(m);
  });
}
