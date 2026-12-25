/** A sea that reflects the sky, with moving ripples. */
import * as THREE from 'three';
import type { Scenery } from './types';

function ripples(size = 256): THREE.DataTexture {
  const data = new Uint8Array(size * size * 4);
  const tau = Math.PI * 2;
  const height = (x: number, y: number) =>
    Math.sin((tau * (3 * x + y)) / size) + 0.6 * Math.sin((tau * (-2 * x + 5 * y)) / size) + 0.35 * Math.sin((tau * (11 * x + 7 * y)) / size);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const n = new THREE.Vector3(height(x - 1, y) - height(x + 1, y), height(x, y - 1) - height(x, y + 1), 0.55).normalize();
      data.set([(n.x + 1) * 127.5, (n.y + 1) * 127.5, (n.z + 1) * 127.5, 255], (y * size + x) * 4);
    }
  }
  const t = new THREE.DataTexture(data, size, size);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.magFilter = THREE.LinearFilter;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.needsUpdate = true;
  return t;
}

export function sea(level: number): Scenery {
  const normal = ripples();
  normal.repeat.set(300, 300);
  const object = new THREE.Mesh(
    new THREE.PlaneGeometry(6000, 6000),
    new THREE.MeshStandardMaterial({ color: 0x0f3a4d, roughness: 0.12, metalness: 0.7, normalMap: normal, normalScale: new THREE.Vector2(0.5, 0.5) }),
  );
  object.rotation.x = -Math.PI / 2;
  object.position.y = level;
  return { object, update: (seconds) => normal.offset.set(seconds * 0.03, seconds * 0.018) };
}
