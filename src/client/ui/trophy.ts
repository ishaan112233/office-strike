/** Gold, silver and bronze cups, modelled in 3D and rendered once into pictures. */
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';

const COLORS = [0xffc641, 0xdfe6ee, 0xcd7f43];
const SIZE = 160;
let cache: string[] | undefined;

function cup(material: THREE.Material): THREE.Group {
  const group = new THREE.Group();
  const profile = [
    [0, 0], [0.55, 0], [0.55, 0.14], [0.4, 0.2], [0.14, 0.3], [0.1, 0.62], [0.2, 0.72],
    [0.48, 0.92], [0.62, 1.3], [0.66, 1.72], [0.6, 1.74], [0.52, 1.3], [0.3, 1.02], [0, 0.96],
  ].map(([x, y]) => new THREE.Vector2(x, y));
  group.add(new THREE.Mesh(new THREE.LatheGeometry(profile, 48), material));
  for (const side of [-1, 1]) {
    const handle = new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.06, 12, 32, Math.PI * 1.25), material);
    handle.position.set(side * 0.62, 1.35, 0);
    handle.rotation.z = side > 0 ? -Math.PI * 0.62 : Math.PI * 0.37;
    group.add(handle);
  }
  return group;
}

/** Empty strings if this computer cannot make a second 3D view; the table then has no pictures. */
export function trophyImages(): string[] {
  if (cache) return cache;
  try {
    const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true, preserveDrawingBuffer: true });
    renderer.setSize(SIZE, SIZE);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    const scene = new THREE.Scene();
    const pmrem = new THREE.PMREMGenerator(renderer);
    scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 20);
    camera.position.set(0.9, 2, 4.2);
    camera.lookAt(0, 0.86, 0);
    cache = COLORS.map((color) => {
      const material = new THREE.MeshStandardMaterial({ color, metalness: 1, roughness: 0.22 });
      const model = cup(material);
      scene.add(model);
      renderer.render(scene, camera);
      scene.remove(model);
      material.dispose();
      return renderer.domElement.toDataURL();
    });
    pmrem.dispose();
    renderer.dispose();
    renderer.forceContextLoss();
  } catch {
    cache = [];
  }
  return cache;
}
