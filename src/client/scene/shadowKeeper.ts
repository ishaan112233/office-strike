/**
 * Shadows of things that stand still are drawn once and kept. The shadow map is drawn again only when
 * the patch of ground it covers moves on, or something in it changes.
 */
import type * as THREE from 'three';

export const SHADOW_CELL = 4; // metres
/** things on this layer cast shadows and are never drawn themselves */
export const SHADOW_LAYER = 1;
/** the patch moves in whole steps, so it does not have to be drawn again for every small step */
export const shadowCell = (at: { x: number; z: number }) => ({ x: Math.round(at.x / SHADOW_CELL) * SHADOW_CELL, z: Math.round(at.z / SHADOW_CELL) * SHADOW_CELL });

/** puts the sun over a patch of ground, and returns what its shadow map will cover there */
export function aimSun(sun: THREE.DirectionalLight, direction: THREE.Vector3, centre: { x: number; z: number }): THREE.Frustum {
  sun.target.position.set(centre.x, 0, centre.z);
  sun.position.copy(direction).multiplyScalar(90).add(sun.target.position);
  sun.updateMatrixWorld();
  sun.target.updateMatrixWorld();
  // three only does this when it first draws the map, which is too late for choosing what goes in it
  sun.shadow.camera.updateProjectionMatrix();
  sun.shadow.updateMatrices(sun);
  return sun.shadow.getFrustum();
}

export function createShadowKeeper() {
  let drawn = '';
  let standing = '';
  let wasMoving = false;
  /**
   * `moving`: something that casts a shadow is in sight and may have moved.
   * `still`: names what lies about, so a change in it is noticed.
   */
  return (at: { x: number; z: number }, moving: boolean, still: string) => {
    const { x, z } = shadowCell(at);
    const moved = `${x},${z}` !== drawn;
    // one more after the last mover, or its shadow would stay behind
    const redraw = moved || moving || wasMoving || still !== standing;
    drawn = `${x},${z}`;
    standing = still;
    wasMoving = moving;
    return { x, z, moved, redraw };
  };
}
