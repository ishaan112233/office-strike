/** The arms and gun seen in first person. Drawn in its own scene, so it never pokes through walls. */
import * as THREE from 'three';
import type { Assets, GunId } from './assets';

const HOLD: Record<GunId, { hip: [number, number, number]; aim: [number, number, number]; support: number; kick: number }> = {
  rifle: { hip: [0.22, -0.29, -0.64], aim: [0, -0.232, -0.46], support: 0.3, kick: 0.05 },
  sniper: { hip: [0.22, -0.23, -0.68], aim: [0, -0.14, -0.48], support: 0.34, kick: 0.12 },
  pistol: { hip: [0.16, -0.2, -0.52], aim: [0, -0.115, -0.44], support: 0.02, kick: 0.07 },
};

/** A camouflage sleeve: each face gets one of three shades. */
function camoTube(length: number): THREE.BufferGeometry {
  const g = new THREE.CylinderGeometry(0.036, 0.056, length, 9, 7).rotateX(-Math.PI / 2).toNonIndexed();
  const shades = [0x76854c, 0x525f33, 0xa39a68].map((c) => new THREE.Color(c));
  const colors = new Float32Array(g.getAttribute('position').count * 3);
  for (let i = 0; i < colors.length / 3; i++) {
    const face = Math.floor(i / 6);
    const shade = shades[Math.floor((Math.abs(Math.sin(face * 91.7) * 43758.5453) % 1) * shades.length)]!;
    colors.set([shade.r, shade.g, shade.b], i * 3);
  }
  g.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  return g;
}

function arm(from: THREE.Vector3, to: THREE.Vector3): THREE.Group {
  const group = new THREE.Group();
  const sleeve = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, flatShading: true });
  const glove = new THREE.MeshStandardMaterial({ color: 0x33322c, roughness: 0.8, flatShading: true });
  const skin = new THREE.MeshStandardMaterial({ color: 0xc99673, roughness: 0.9, flatShading: true });
  const add = (geometry: THREE.BufferGeometry, material: THREE.Material, at: number) => {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.lerpVectors(from, to, at);
    mesh.lookAt(to);
    group.add(mesh);
    return mesh;
  };
  add(camoTube(from.distanceTo(to) * 0.92), sleeve, 0.46);
  add(new THREE.CylinderGeometry(0.043, 0.043, 0.045, 9).rotateX(-Math.PI / 2), glove, 0.86);
  const hand = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.07, 0.09), glove);
  hand.position.copy(to);
  group.add(hand);
  for (let i = 0; i < 4; i++) {
    const finger = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.018, 0.022), i < 1 ? skin : glove);
    finger.position.copy(to).add(new THREE.Vector3(0, 0.025 - i * 0.021, -0.045));
    group.add(finger);
  }
  const thumb = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.028, 0.075), skin);
  thumb.position.copy(to).add(new THREE.Vector3(-0.042, 0.032, -0.012));
  group.add(thumb);
  return group;
}

export function createViewModel(assets: Assets) {
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(60, 1, 0.01, 10);
  const sun = new THREE.DirectionalLight(0xfff1d6, 2.4);
  sun.position.set(0.5, 1, 0.4);
  scene.add(sun, new THREE.HemisphereLight(0xcfe3f5, 0x6b5a48, 1.5));
  const rig = new THREE.Group();
  scene.add(rig);

  let id: GunId | null = null;
  let kick = 0;
  let aimed = 0;
  let bob = 0;
  let reload = 0;
  let swap = 0;
  const muzzle = new THREE.Object3D();
  // two hands on the ledge, shown in place of the gun while climbing
  const grip = new THREE.Group();
  for (const side of [-1, 1]) grip.add(arm(new THREE.Vector3(side * 0.3, -0.42, -0.05), new THREE.Vector3(side * 0.17, -0.06, -0.52)));
  scene.add(grip);

  // built once per gun: switching must not create new GPU objects
  const built = new Map<GunId, THREE.Object3D[]>();
  const build = (next: GunId): THREE.Object3D[] => {
    const { support } = HOLD[next];
    return [
      assets.guns[next].model.clone(),
      arm(new THREE.Vector3(0.13, -0.27, 0.3), new THREE.Vector3(0.005, -0.045, 0.02)),
      arm(new THREE.Vector3(-0.34, -0.32, 0.05), new THREE.Vector3(-0.012, -0.04, -support)),
    ];
  };

  function equip(next: GunId): void {
    id = next;
    rig.clear();
    const gun = assets.guns[next];
    if (!built.has(next)) built.set(next, build(next));
    rig.add(...built.get(next)!);
    muzzle.position.set(0, gun.barrel, -gun.muzzle);
    rig.add(muzzle);
    swap = 1;
  }

  return {
    scene,
    camera,
    fire(): void {
      if (id) kick = 1;
    },
    /** muzzle position relative to the eye */
    muzzleOffset(): THREE.Vector3 {
      rig.updateMatrixWorld(true);
      return muzzle.getWorldPosition(new THREE.Vector3());
    },
    update(s: { weapon: GunId; aiming: boolean; speed: number; reloading: boolean; aspect: number; climb: number | null }, dt: number): void {
      if (s.weapon !== id) equip(s.weapon);
      grip.visible = s.climb !== null;
      rig.visible = s.climb === null;
      // the hands reach up, then push down past the view as the body comes over
      if (s.climb !== null) grip.position.set(0, 0.16 - s.climb * 0.45, 0);
      if (s.climb !== null) swap = 1; // bring the gun back up afterwards
      const ease = (value: number, target: number, rate: number) => value + (target - value) * Math.min(1, dt * rate);
      aimed = ease(aimed, s.aiming ? 1 : 0, 14);
      reload = ease(reload, s.reloading ? 1 : 0, 8);
      kick = ease(kick, 0, 12);
      swap = ease(swap, 0, 9);
      bob += dt * (s.speed > 0.3 ? 4 + s.speed : 1.2);
      const sway = (s.speed > 0.3 ? 0.004 + s.speed * 0.0016 : 0.0015) * (1 - aimed * 0.85);
      const { hip, aim, kick: strength } = HOLD[id!];
      const mix = (i: number) => hip[i]! + (aim[i]! - hip[i]!) * aimed;
      rig.position.set(
        mix(0) + Math.cos(bob) * sway,
        mix(1) + Math.abs(Math.sin(bob)) * sway - reload * 0.09 - swap * 0.25 + kick * strength * 0.15,
        mix(2) + kick * strength,
      );
      const sprinting = s.speed > 4.5 && !s.aiming ? 1 : 0;
      rig.rotation.set(kick * strength * 1.6 - reload * 0.5, sprinting * 0.6 + (1 - aimed) * 0.11, reload * 0.6);
      camera.aspect = s.aspect;
      camera.updateProjectionMatrix();
    },
  };
}
