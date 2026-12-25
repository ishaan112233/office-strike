/** The arms and gun seen in first person. Drawn in its own scene, so it never pokes through walls. */
import * as THREE from 'three';
import type { Assets, GunId } from './assets';
import { camo } from './textures';

const HOLD: Record<GunId, { hip: [number, number, number]; aim: [number, number, number]; support: number; kick: number }> = {
  rifle: { hip: [0.22, -0.29, -0.64], aim: [0, -0.232, -0.46], support: 0.3, kick: 0.05 },
  sniper: { hip: [0.22, -0.23, -0.68], aim: [0, -0.14, -0.48], support: 0.34, kick: 0.12 },
  pistol: { hip: [0.16, -0.2, -0.52], aim: [0, -0.115, -0.44], support: 0.02, kick: 0.07 },
};

/** Without sky reflections, shiny metal is near black. */
function matte<T extends THREE.Object3D>(model: T): T {
  model.traverse((o) => {
    if (!(o instanceof THREE.Mesh)) return;
    const dull = (m: THREE.MeshStandardMaterial) => Object.assign(m.clone(), { metalness: 0.25 });
    o.material = Array.isArray(o.material) ? o.material.map(dull) : dull(o.material as THREE.MeshStandardMaterial);
  });
  return model;
}

const finger = (radius: number, length: number) => new THREE.CapsuleGeometry(radius, length, 4, 10).rotateZ(Math.PI / 2);

function arm(from: THREE.Vector3, to: THREE.Vector3, cloth: THREE.Texture): THREE.Group {
  const group = new THREE.Group();
  const sleeve = new THREE.MeshStandardMaterial({ map: cloth, roughness: 0.92 });
  const glove = new THREE.MeshStandardMaterial({ color: 0x2c2b27, roughness: 0.65 });
  const skin = new THREE.MeshStandardMaterial({ color: 0xc08a68, roughness: 0.6 });
  const add = (geometry: THREE.BufferGeometry, material: THREE.Material, position: THREE.Vector3) => {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.copy(position);
    group.add(mesh);
    return mesh;
  };
  const along = (at: number) => new THREE.Vector3().lerpVectors(from, to, at);
  const length = from.distanceTo(to) * 0.92;
  add(new THREE.CylinderGeometry(0.036, 0.058, length, 20, 1).rotateX(-Math.PI / 2), sleeve, along(0.46)).lookAt(to);
  add(new THREE.CylinderGeometry(0.043, 0.043, 0.045, 20).rotateX(-Math.PI / 2), glove, along(0.86)).lookAt(to);
  add(new THREE.CapsuleGeometry(0.036, 0.04, 6, 14).rotateX(Math.PI / 2), glove, to).scale.set(1, 0.95, 1);
  const beside = (x: number, y: number, z: number) => to.clone().add(new THREE.Vector3(x, y, z));
  for (let i = 0; i < 4; i++) add(finger(0.0105, 0.062), i < 1 ? skin : glove, beside(0, 0.025 - i * 0.021, -0.045));
  add(new THREE.CapsuleGeometry(0.013, 0.05, 4, 10).rotateX(Math.PI / 2), skin, beside(-0.042, 0.032, -0.012));
  return group;
}

export function createViewModel(assets: Assets, high = true) {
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
  const cloth = camo();
  const grip = new THREE.Group();
  for (const side of [-1, 1]) grip.add(arm(new THREE.Vector3(side * 0.3, -0.42, -0.05), new THREE.Vector3(side * 0.17, -0.06, -0.52), cloth));
  scene.add(grip);

  // built once per gun: switching must not create new GPU objects
  const built = new Map<GunId, THREE.Object3D[]>();
  const build = (next: GunId): THREE.Object3D[] => {
    const { support } = HOLD[next];
    return [
      high ? assets.guns[next].model.clone() : matte(assets.guns[next].model.clone()),
      arm(new THREE.Vector3(0.13, -0.27, 0.3), new THREE.Vector3(0.005, -0.045, 0.02), cloth),
      arm(new THREE.Vector3(-0.34, -0.32, 0.05), new THREE.Vector3(-0.012, -0.04, -support), cloth),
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
