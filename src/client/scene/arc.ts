/** The dotted line that shows where an aimed grenade will fly, with a ring where it goes off. */
import * as THREE from 'three';
import type { Vec3 } from '../../core/types';

const DOTS = 70;

export function createArc(scene: THREE.Scene) {
  const material = new THREE.MeshBasicMaterial({ color: 0xffd23f, transparent: true, opacity: 0.85, depthWrite: false, fog: false });
  const dots = new THREE.InstancedMesh(new THREE.SphereGeometry(0.05, 8, 6), material, DOTS);
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.75, 1.05, 40).rotateX(-Math.PI / 2), material.clone());
  ring.material.side = THREE.DoubleSide;
  ring.material.depthTest = false; // the landing place shows even behind cover
  ring.renderOrder = 10;
  dots.frustumCulled = false;
  dots.visible = ring.visible = false;
  scene.add(dots, ring);
  const at = new THREE.Matrix4();

  return {
    show(path: Vec3[] | null, yaw = 0): void {
      dots.visible = ring.visible = !!path;
      if (!path) return;
      // skip the first points: they would cover the screen
      const usable = path.slice(6);
      // start the line at the throwing hand, low and to the right, or it is seen end on as one upright stroke
      const hand = { x: Math.cos(yaw) * 0.9, y: -0.55, z: -Math.sin(yaw) * 0.9 };
      const step = Math.max(1, Math.ceil(usable.length / DOTS));
      let count = 0;
      for (let i = 0; i < usable.length && count < DOTS; i += step) {
        const p = usable[i]!;
        const near = (1 - i / usable.length) ** 2;
        dots.setMatrixAt(count++, at.makeTranslation(p.x + hand.x * near, p.y + hand.y * near, p.z + hand.z * near));
      }
      dots.count = count;
      dots.instanceMatrix.needsUpdate = true;
      const end = path.at(-1)!;
      ring.position.set(end.x, end.y + 0.04, end.z);
    },
  };
}
