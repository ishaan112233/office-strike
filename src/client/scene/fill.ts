/**
 * Light that the ground throws back onto the sides turned away from the sun, and onto ceilings. The sky
 * picture alone leaves them almost black. It casts no shadow, so it costs next to nothing, and it comes
 * from below, so the ground and the sunlit walls stay as they were.
 */
import * as THREE from 'three';
import type { Theme } from './themes/types';

/** how steeply it rises, compared with its reach sideways */
const FROM_BELOW = 0.5;

export function createFill(fill: Theme['fill'], sunDirection: THREE.Vector3): THREE.DirectionalLight | null {
  if (!fill) return null;
  const light = new THREE.DirectionalLight(fill.color, fill.strength);
  // it shines at the origin, so this is its direction wherever the viewer stands
  const flat = Math.hypot(sunDirection.x, sunDirection.z);
  light.position.set(-sunDirection.x / flat, -FROM_BELOW, -sunDirection.z / flat).normalize();
  return light;
}
