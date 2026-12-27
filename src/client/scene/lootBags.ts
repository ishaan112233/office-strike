/**
 * The bags dead players leave: a box with a pulsing glow and a marker that bounces over it. Every bag
 * is a copy of the same three parts, so a floor full of them costs no more draw calls than one.
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { Vec3 } from '../../core/types';

/** the size of the box, the glow and the marker together, in one number */
const SCALE = 0.84;
/** more than can lie at once: a bag lasts a minute and a player dies at most every few seconds */
const MOST = 256;
const PULSES_PER_SEC = 1.2;
const BOUNCES_PER_SEC = 1.4;
/** the marker's height at the bottom of a bounce, and how high it goes from there, before `SCALE` */
const MARKER_LOW = 0.525 * SCALE;
const MARKER_BOUNCE = 0.2 * SCALE;
const AMBER = 0xffc43d;

/** one colour over a whole shape, or a shade per corner from where the corner is */
function paint(g: THREE.BufferGeometry, shade: (x: number, y: number, z: number) => THREE.Color): THREE.BufferGeometry {
  const at = g.getAttribute('position');
  const data = new Float32Array(at.count * 3);
  for (let i = 0; i < at.count; i++) shade(at.getX(i), at.getY(i), at.getZ(i)).toArray(data, i * 3);
  g.setAttribute('color', new THREE.BufferAttribute(data, 3));
  return g;
}

/** the sack and the strap round it, standing on the ground */
function boxShape(): THREE.BufferGeometry {
  const cloth = new THREE.Color(0x6d7542);
  const leather = new THREE.Color(0x3b2f22);
  const sack = paint(new THREE.BoxGeometry(0.55, 0.32, 0.4).translate(0, 0.16, 0), () => cloth);
  const strap = paint(new THREE.BoxGeometry(0.1, 0.34, 0.42).translate(0, 0.17, 0), () => leather);
  return mergeGeometries([sack, strap]).scale(SCALE, SCALE, SCALE);
}

/**
 * A pool of light on the ground and a faint column rising from it. Added light only, so black is
 * invisible and the edges fade out without a picture.
 */
function glowShape(): THREE.BufferGeometry {
  const amber = new THREE.Color(AMBER);
  const fade = (strength: number) => amber.clone().multiplyScalar(Math.max(0, strength));
  const reach = 0.65;
  const pool = paint(new THREE.RingGeometry(0.001, reach, 24, 4).rotateX(-Math.PI / 2).translate(0, 0.015, 0), (x, _y, z) => fade(0.55 * (1 - Math.hypot(x, z) / reach)));
  const tall = 1.1;
  const column = paint(new THREE.CylinderGeometry(0.31, 0.36, tall, 20, 4, true).translate(0, tall / 2, 0), (_x, y) => fade(0.1 * (1 - y / tall) ** 2));
  return mergeGeometries([pool, column]).scale(SCALE, SCALE, SCALE);
}

export function createLootBags(scene: THREE.Scene) {
  const solid = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, flatShading: true, emissive: AMBER });
  const light = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false });
  const part = (name: string, geometry: THREE.BufferGeometry, material: THREE.Material) => {
    const mesh = new THREE.InstancedMesh(geometry, material, MOST);
    mesh.name = name;
    mesh.count = 0;
    mesh.frustumCulled = false; // the copies are all over the map
    scene.add(mesh);
    return mesh;
  };
  const box = part('bag-box', boxShape(), solid);
  box.castShadow = true;
  const glow = part('bag-glow', glowShape(), light);
  const marker = part('bag-marker', new THREE.OctahedronGeometry(0.09 * SCALE), new THREE.MeshBasicMaterial({ color: AMBER }));
  const spot = new THREE.Object3D();

  return function sync(bags: { id: number; pos: Vec3 }[], timeSec: number): void {
    const pulse = 0.5 + 0.5 * Math.sin(timeSec * Math.PI * 2 * PULSES_PER_SEC);
    solid.emissiveIntensity = 0.45 * pulse;
    light.opacity = 0.25 + 0.75 * pulse;
    const count = Math.min(bags.length, MOST);
    for (let i = 0; i < count; i++) {
      const { id, pos } = bags[i]!;
      spot.position.set(pos.x, pos.y, pos.z);
      spot.rotation.set(0, 0, 0);
      spot.updateMatrix();
      box.setMatrixAt(i, spot.matrix);
      glow.setMatrixAt(i, spot.matrix);
      // each bag starts its bounce at its own moment
      spot.position.y += MARKER_LOW + MARKER_BOUNCE * Math.abs(Math.sin(timeSec * Math.PI * BOUNCES_PER_SEC + id));
      spot.rotation.y = timeSec * 2.4;
      spot.updateMatrix();
      marker.setMatrixAt(i, spot.matrix);
    }
    for (const mesh of [box, glow, marker]) {
      mesh.count = count;
      if (count) mesh.instanceMatrix.needsUpdate = true;
    }
  };
}
