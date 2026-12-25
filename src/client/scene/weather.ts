/** Things in the air around the viewer. Add a kind here and name it in a theme. */
import * as THREE from 'three';

export interface Weather { object: THREE.Object3D; update(dt: number, around: THREE.Vector3): void }

const AREA = 40;
const HEIGHT = 18;

function falling(count: number, speed: number, streak: number, material: THREE.Material): Weather {
  const points = streak > 0 ? 2 : 1;
  const home = Array.from({ length: count }, () => new THREE.Vector3((Math.random() - 0.5) * AREA, Math.random() * HEIGHT, (Math.random() - 0.5) * AREA));
  const geometry = new THREE.BufferGeometry();
  const data = new Float32Array(count * points * 3);
  geometry.setAttribute('position', new THREE.BufferAttribute(data, 3));
  const object = streak > 0 ? new THREE.LineSegments(geometry, material as THREE.LineBasicMaterial) : new THREE.Points(geometry, material as THREE.PointsMaterial);
  object.frustumCulled = false;
  const wrap = (v: number) => ((((v + AREA / 2) % AREA) + AREA) % AREA) - AREA / 2;
  return {
    object,
    update(dt, around) {
      for (const [i, p] of home.entries()) {
        p.y = (p.y - speed * dt + HEIGHT) % HEIGHT;
        p.x += dt * 0.6;
        // drops stay put in the world and re-enter on the far side as the viewer moves
        const x = around.x + wrap(p.x - around.x);
        const z = around.z + wrap(p.z - around.z);
        data.set([x, p.y, z], i * points * 3);
        if (streak > 0) data.set([x - 0.02, p.y + streak, z], i * points * 3 + 3);
      }
      geometry.getAttribute('position').needsUpdate = true;
    },
  };
}

export const weathers = {
  clear: null,
  rain: () => falling(1400, 16, 0.55, new THREE.LineBasicMaterial({ color: 0xbcd0e0, transparent: true, opacity: 0.35 })),
  dust: () => falling(500, 0.25, 0, new THREE.PointsMaterial({ color: 0xe8cfa0, size: 0.035, transparent: true, opacity: 0.6 })),
} satisfies Record<string, (() => Weather) | null>;
export type WeatherName = keyof typeof weathers;
