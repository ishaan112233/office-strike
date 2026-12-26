import * as THREE from 'three';
import { expect, it } from 'vitest';
import { aimSun, createShadowKeeper, SHADOW_CELL } from '../../src/client/scene/shadowKeeper';

const at = (x: number, z = 0) => ({ x, z });

it('draws the shadows once, then keeps them while nothing changes', () => {
  const keep = createShadowKeeper();
  expect(keep(at(0), false, '').redraw).toBe(true);
  expect(keep(at(0.5), false, '').redraw).toBe(false);
});
it('moves the shadowed patch in whole cells, and draws it again when it moves', () => {
  const keep = createShadowKeeper();
  keep(at(0), false, '');
  const next = keep(at(SHADOW_CELL * 0.9, -SHADOW_CELL * 2), false, '');
  expect(next).toEqual({ x: SHADOW_CELL, z: -SHADOW_CELL * 2, moved: true, redraw: true });
});
it('draws every frame while something moves, and once more after it has gone', () => {
  const keep = createShadowKeeper();
  keep(at(0), false, '');
  expect([true, true, false, false].map((moving) => keep(at(0), moving, '').redraw)).toEqual([true, true, true, false]);
});
it('draws again when a thing is dropped or picked up', () => {
  const keep = createShadowKeeper();
  keep(at(0), false, '');
  const changed = keep(at(0), false, 'bag7');
  expect([changed.redraw, changed.moved, keep(at(0), false, 'bag7').redraw, keep(at(0), false, '').redraw]).toEqual([true, false, false, true]);
});
it('covers the whole patch before the shadow map has ever been drawn', () => {
  const sun = new THREE.DirectionalLight();
  Object.assign(sun.shadow.camera, { left: -45, right: 45, top: 45, bottom: -45, near: 1, far: 220 });
  const patch = aimSun(sun, new THREE.Vector3(0.4, 0.8, 0.3).normalize(), { x: 100, z: -40 });
  const inPatch = (x: number) => patch.intersectsSphere(new THREE.Sphere(new THREE.Vector3(x, 0, -40), 1));
  expect([inPatch(130), inPatch(200)]).toEqual([true, false]);
});
