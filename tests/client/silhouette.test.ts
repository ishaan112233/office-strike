import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { sideTriangles } from '../../src/client/ui/silhouette';

describe('the inventory picture of a model', () => {
  const box = () => new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.3, 1));
  it('is its right side: the muzzle (-Z) to the right and up as up', () => {
    const mesh = box();
    mesh.position.set(5, 2, -3);
    const flat = sideTriangles(mesh);
    const [xs, ys] = [0, 1].map((axis) => flat.filter((_, i) => i % 2 === axis));
    expect([Math.min(...xs!), Math.max(...xs!)]).toEqual([2.5, 3.5]);
    expect(Math.min(...ys!)).toBeCloseTo(-2.15);
    expect(Math.max(...ys!)).toBeCloseTo(-1.85);
  });
  it('winds every face the same way, so faces that overlap do not cancel', () => {
    const flat = sideTriangles(box());
    for (let i = 0; i < flat.length; i += 6) {
      const [ax, ay, bx, by, cx, cy] = flat.slice(i, i + 6) as [number, number, number, number, number, number];
      expect((bx - ax) * (cy - ay) - (cx - ax) * (by - ay)).toBeGreaterThanOrEqual(0);
    }
  });
});
