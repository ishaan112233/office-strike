import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { aimPose } from '../../src/client/scene/sights/aimPose';
import { redDotGlass, redDotSight, WINDOW } from '../../src/client/scene/sights/redDot';
import { gripFor } from '../../src/content/grips';

const optic = { x: -0.008, axis: 0.204, ahead: 0.1, seat: 0.134 };

describe('aiming pose', () => {
  it('brings the sight line to the middle of the view, at the distance the grip says', () => {
    const sight = { x: 0.01, y: 0.09 };
    const [x, y, z] = aimPose(gripFor('pistol'), sight);
    expect([x + sight.x, y + sight.y, z]).toEqual([0, 0, gripFor('pistol').aim[2]]);
  });
  it('is the grip\'s own for a gun with no sight line', () => {
    expect(aimPose(gripFor('sniper'))).toEqual(gripFor('sniper').aim);
  });
});

describe('red dot sight', () => {
  /** what a line of sight from the eye hits, `right` and `up` metres off the sight line at the window */
  const hits = (right: number, up: number): number => {
    const sight = redDotSight(optic);
    const eye = new THREE.Vector3(optic.x, optic.axis, 0.32);
    const to = new THREE.Vector3(optic.x + right, optic.axis + up, -optic.ahead).sub(eye).normalize();
    sight.updateMatrixWorld(true);
    return new THREE.Raycaster(eye, to).intersectObject(sight, true).length;
  };
  it('leaves the whole window clear to look through', () => {
    const [w, h] = [WINDOW.width * 0.4, WINDOW.height * 0.4];
    for (const right of [-w, 0, w]) for (const up of [-h, 0, h]) expect(hits(right, up)).toBe(0);
  });
  it('has a frame round the window', () => {
    for (const [right, up] of [[WINDOW.width / 2 + 0.002, 0], [0, WINDOW.height / 2 + 0.002]] as const) expect(hits(right, up)).toBeGreaterThan(0);
  });
  it('puts its glass on the sight line', () => {
    expect(redDotGlass(optic).position.toArray()).toEqual([optic.x, optic.axis, -optic.ahead]);
  });
});
