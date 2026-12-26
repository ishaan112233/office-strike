/**
 * Light that comes back onto the sides turned away from the sun. The sky picture alone leaves them
 * almost black. It lies flat and casts no shadow, so it costs next to nothing and does not touch the
 * ground or the sunlit walls.
 */
import * as THREE from 'three';
import type { Theme } from './themes/types';

export function createFill(fill: Theme['fill'], sunDirection: THREE.Vector3): THREE.DirectionalLight | null {
  if (!fill) return null;
  const light = new THREE.DirectionalLight(fill.color, fill.strength);
  // it shines at the origin, so this is its direction wherever the viewer stands
  light.position.set(-sunDirection.x, 0, -sunDirection.z).normalize();
  return light;
}
