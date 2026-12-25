import type * as THREE from 'three';

/** How a map looks: sky, haze and what stands beyond its edge. */
export interface Theme {
  sky: { top: [number, number, number]; horizon: [number, number, number] };
  fog: { color: number; near: number; far: number };
  sun: number;
  scenery(half: number): THREE.Object3D;
}
