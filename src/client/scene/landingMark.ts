/**
 * Where an aimed grenade or item will end up: a ring on the spot, and a dot over it that stays the same
 * size on screen, so the spot can still be picked out at the far end of a long throw.
 */
import * as THREE from 'three';
import type { Vec3 } from '../../core/types';

const COLOUR = [0xff, 0xd2, 0x3f] as const;
/** the dot's width, as a share of the distance to it: about 2% of the screen's height */
const DOT = 0.03;
const PIXELS = 32;

/** a filled centre with a dark edge, so it shows against a bright sky as well as a dark floor */
function dotPicture(): THREE.DataTexture {
  const data = new Uint8Array(PIXELS * PIXELS * 4);
  for (let y = 0; y < PIXELS; y++) {
    for (let x = 0; x < PIXELS; x++) {
      const r = Math.hypot(x + 0.5 - PIXELS / 2, y + 0.5 - PIXELS / 2) / (PIXELS / 2);
      if (r > 0.95) continue;
      data.set(r > 0.6 ? [20, 16, 0, 220] : [...COLOUR, 255], (y * PIXELS + x) * 4);
    }
  }
  const picture = new THREE.DataTexture(data, PIXELS, PIXELS);
  picture.colorSpace = THREE.SRGBColorSpace;
  picture.magFilter = THREE.LinearFilter;
  picture.needsUpdate = true;
  return picture;
}

export function createLandingMark(scene: THREE.Scene) {
  // both show even behind cover, and are never faded by the weather
  const through = { transparent: true, depthTest: false, depthWrite: false, fog: false };
  const ring = new THREE.Mesh(
    new THREE.RingGeometry(0.75, 1.05, 40).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({ ...through, color: 0xffd23f, opacity: 0.85, side: THREE.DoubleSide }),
  );
  const dot = new THREE.Sprite(new THREE.SpriteMaterial({ ...through, map: dotPicture(), sizeAttenuation: false }));
  dot.scale.setScalar(DOT);
  for (const part of [ring, dot]) {
    part.renderOrder = 10;
    part.visible = false;
    scene.add(part);
  }

  return {
    show(at: Vec3 | null): void {
      for (const part of [ring, dot]) {
        part.visible = !!at;
        if (at) part.position.set(at.x, at.y + 0.04, at.z);
      }
    },
  };
}
