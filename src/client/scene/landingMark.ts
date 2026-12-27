/**
 * Where an aimed grenade or item lands: one glowing circle on the floor or wall, at the end of the arc.
 * It is as big to the eye far away as near. A circle flat on the floor is a thin line from a standing
 * eye, so where it would be seen too edge-on it leans towards the eye, just enough to read as a circle.
 * A throw that goes off in the air has the circle facing the thrower. Nothing hides it, so it cannot
 * sink into the floor or flicker.
 */
import * as THREE from 'three';
import type { Aim } from '../../core/grenades';
import type { Vec3 } from '../../core/types';

/** radius in metres: so much for each metre from the eye, kept between the two */
const RADIUS = { perMetre: 0.045, least: 0.45, most: 2 };
/** the least of its round that the eye is ever shown: 1 is face on, 0 is edge on */
const ROUND = 0.4;
/** metres off the surface */
const LIFT = 0.04;
const BRIGHT = 0xffe58a;
const WARM = 0xffa61a;
/** an edge that shows against a pale floor */
const DARK = 0x201800;
const SEGMENTS = 48;
const UP = new THREE.Vector3(0, 1, 0);

/** the circle from the middle out: [share of the radius, colour, how solid] */
const RINGS: [number, number, number][] = [
  [0, WARM, 0.25], [0.58, WARM, 0.25], // the middle
  [0.66, BRIGHT, 0.85], [0.96, BRIGHT, 0.85], // the ring, as see-through as the arc
  [1.02, DARK, 0.6], [1.08, WARM, 0.4], [1.4, WARM, 0], // its edge, and the glow around it
];

/** a flat disc that joins each ring to the next */
function disc(): THREE.BufferGeometry {
  const places: number[] = [];
  const colours: number[] = [];
  const index: number[] = [];
  for (const [i, [radius, hex, solid]] of RINGS.entries()) {
    const colour = new THREE.Color(hex);
    for (let k = 0; k < SEGMENTS; k++) {
      const turn = (k / SEGMENTS) * Math.PI * 2;
      places.push(Math.cos(turn) * radius, 0, Math.sin(turn) * radius);
      colours.push(colour.r, colour.g, colour.b, solid);
      if (i === 0) continue;
      const a = (i - 1) * SEGMENTS + k;
      const b = (i - 1) * SEGMENTS + ((k + 1) % SEGMENTS);
      index.push(a, b, a + SEGMENTS, b, b + SEGMENTS, a + SEGMENTS);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(places, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colours, 4));
  geometry.setIndex(index);
  return geometry;
}

export function createLandingMark(scene: THREE.Scene) {
  const material = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthTest: false, depthWrite: false, fog: false, toneMapped: false, side: THREE.DoubleSide });
  const mark = new THREE.Mesh(disc(), material);
  mark.renderOrder = 10;
  mark.visible = false;
  scene.add(mark);
  const normal = new THREE.Vector3();
  const toEye = new THREE.Vector3();
  const lean = new THREE.Vector3();

  return {
    show(toss: Aim | null, eye: Vec3): void {
      const spot = toss?.flight.at(-1);
      mark.visible = !!spot;
      if (!toss || !spot) return;
      toEye.set(eye.x - spot.x, eye.y - spot.y, eye.z - spot.z);
      const away = toEye.length();
      toEye.normalize();
      const { face } = toss;
      if (face) normal.set(face.x, face.y, face.z);
      else normal.copy(toEye);
      const seen = normal.dot(toEye);
      if (seen < ROUND) {
        lean.copy(normal).addScaledVector(toEye, -seen).normalize();
        normal.copy(toEye).multiplyScalar(ROUND).addScaledVector(lean, Math.sqrt(1 - ROUND * ROUND)).normalize();
      }
      mark.position.set(spot.x, spot.y, spot.z).addScaledVector(normal, LIFT);
      mark.quaternion.setFromUnitVectors(UP, normal);
      mark.scale.setScalar(THREE.MathUtils.clamp(away * RADIUS.perMetre, RADIUS.least, RADIUS.most));
    },
  };
}
