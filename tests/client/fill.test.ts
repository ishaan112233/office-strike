import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { createFill } from '../../src/client/scene/fill';
import { themes } from '../../src/client/scene/themes';

const sun = new THREE.Vector3(0.55, 0.74, 0.38).normalize();
/** how strongly the fill lands on a face that looks this way */
const lands = (light: THREE.DirectionalLight, x: number, y: number, z: number) =>
  Math.max(0, light.position.clone().sub(light.target.position).normalize().dot(new THREE.Vector3(x, y, z)));

describe('fill light for the sides turned from the sun', () => {
  const fill = createFill({ color: 0xffffff, strength: 1 }, sun)!;

  it('lands on walls that face away from the sun', () => {
    expect(lands(fill, -1, 0, 0)).toBeGreaterThan(0.5);
    expect(lands(fill, 0, 0, -1)).toBeGreaterThan(0.5);
  });

  it('lands on ceilings, like light thrown back up by the ground', () => {
    expect(lands(fill, 0, -1, 0)).toBeGreaterThan(0.35);
  });

  it('leaves the ground and the sunlit walls as they were', () => {
    expect(lands(fill, 0, 1, 0)).toBe(0);
    expect(lands(fill, 1, 0, 0)).toBe(0);
    expect(lands(fill, 0, 0, 1)).toBe(0);
  });

  it('casts no shadow, so it is cheap to draw', () => {
    expect(fill.castShadow).toBe(false);
  });

  it('is left out where a theme asks for none', () => {
    expect(createFill(undefined, sun)).toBeNull();
  });

  it.each(Object.entries(themes))('%s: a map with a strong sun has a fill', (_name, theme) => {
    if (theme.sun.strength >= 2) expect(theme.fill?.strength ?? 0).toBeGreaterThan(0);
  });

  it.each(Object.entries(themes))('%s: the shaded side stays darker than the sunlit side', (_name, theme) => {
    const light = createFill(theme.fill, sun);
    // two walls facing opposite ways: one gets the sun, one the fill
    if (light) expect(light.intensity * lands(light, -1, 0, 0)).toBeLessThan(theme.sun.strength * sun.x);
  });
});
