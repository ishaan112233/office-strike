import * as THREE from 'three';
import { expect, it } from 'vitest';
import { createLandingMark } from '../../src/client/scene/landingMark';

const shown = (scene: THREE.Scene) => scene.children.filter((o) => o.visible);

it('marks only where a throw will end, with no line on the way there', () => {
  const scene = new THREE.Scene();
  const mark = createLandingMark(scene);
  expect(shown(scene)).toHaveLength(0);
  mark.show({ x: 3, y: 0, z: -40 });
  expect(shown(scene).length).toBeGreaterThan(0);
  for (const o of shown(scene)) {
    expect(o).not.toBeInstanceOf(THREE.InstancedMesh);
    expect(o.position.x).toBeCloseTo(3);
    expect(o.position.z).toBeCloseTo(-40);
    expect(o.position.y).toBeLessThan(0.2);
  }
  mark.show(null);
  expect(shown(scene)).toHaveLength(0);
});
