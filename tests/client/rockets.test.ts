import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import type { Effects } from '../../src/client/scene/effects';
import { createRockets } from '../../src/client/scene/rockets';

/** one rocket flying down -Z at 60 m/s, fired from the eye at the origin and seen to leave half a metre to the right */
function setup() {
  const scene = new THREE.Scene();
  const model = new THREE.Group();
  model.userData.pointed = true;
  const effects = { ember: () => new THREE.Sprite(), puff: () => {}, launch: () => {} } as unknown as Effects;
  const rockets = createRockets(scene, { bazooka: model }, effects, () => 60);
  rockets.launched(new THREE.Vector3(0, 0, 0), new THREE.Vector3(0.5, 0, 0), 0);
  const word = (z: number, now: number) => rockets.sync([{ id: 1, kind: 'bazooka', pos: { x: 0, y: 0, z } }], now);
  const drawn = () => scene.children[0]!.position;
  return { rockets, word, drawn };
}

describe('a rocket in flight', () => {
  it('is seen to leave the launcher, and is on its true line 14 m out', () => {
    const s = setup();
    s.word(-1, 0);
    s.rockets.update(0);
    expect(s.drawn().x).toBeGreaterThan(0.45); // still beside the eye, at the launcher's mouth
    s.word(-14, 0.2);
    s.rockets.update(0.2);
    expect(s.drawn().x).toBeCloseTo(0);
    expect(s.drawn().z).toBeCloseTo(-14);
  });
  it('flies on between two words from the host, but never far past the last one', () => {
    const s = setup();
    s.word(-20, 0);
    s.word(-22, 1 / 30);
    s.rockets.update(1 / 30 + 0.05);
    expect(s.drawn().z).toBeCloseTo(-25); // 60 m/s for 0.05 s
    s.rockets.update(5);
    expect(s.drawn().z).toBeCloseTo(-22 - 60 * 0.12);
  });
});
