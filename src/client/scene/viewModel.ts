/** The arms and gun seen in first person. Drawn in its own scene, so it never pokes through walls. */
import * as THREE from 'three';
import { createArms, type HandPose } from './arms';
import type { Assets, GunId } from './assets';
import { runsWithGunDown } from './pose';

const HOLD: Record<GunId, { hip: [number, number, number]; aim: [number, number, number]; kick: number }> = {
  rifle: { hip: [0.17, -0.2, -0.46], aim: [0, -0.125, -0.56], kick: 0.05 },
  sniper: { hip: [0.16, -0.18, -0.5], aim: [0, -0.11, -0.56], kick: 0.12 },
  pistol: { hip: [0.13, -0.16, -0.44], aim: [0, -0.1, -0.4], kick: 0.07 },
};
const at = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

/** hands wrapped round the grip and under the front of the gun */
function holding(model: THREE.Object3D, support: number, twoHandGrip: boolean): THREE.Group {
  const right: HandPose = { wrist: at(0.035, -0.035, 0.085), fingers: at(-0.15, -0.2, -1), palm: at(-1, 0, 0), curl: 0.75 };
  const left: HandPose = twoHandGrip
    ? { wrist: at(-0.04, -0.065, 0.075), fingers: at(0.55, 0.05, -1), palm: at(1, 0.35, 0), curl: 0.95 }
    : { wrist: at(-0.055, -0.04, -support + 0.07), fingers: at(0.45, 0, -1), palm: at(0.3, 1, 0), curl: 0.6 };
  return createArms(model, right, left);
}

/** Without sky reflections, shiny metal is near black. */
function matte<T extends THREE.Object3D>(model: T): T {
  model.traverse((o) => {
    if (!(o instanceof THREE.Mesh)) return;
    const dull = (m: THREE.MeshStandardMaterial) => Object.assign(m.clone(), { metalness: 0.25 });
    o.material = Array.isArray(o.material) ? o.material.map(dull) : dull(o.material as THREE.MeshStandardMaterial);
  });
  return model;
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
  let lowered = 0;
  let sinceShot = Infinity;
  const muzzle = new THREE.Object3D();
  // two hands on the ledge, shown in place of the gun while climbing
  const reach = (x: number): HandPose => ({ wrist: at(x, -0.1, -0.4), fingers: at(0, 0.5, -1), palm: at(0, -1, -0.3), curl: 0.5 });
  const grip = createArms(assets.arms, reach(0.17), reach(-0.17));
  scene.add(grip);

  // built once per gun: switching must not create new GPU objects
  const built = new Map<GunId, THREE.Object3D[]>();
  const build = (next: GunId): THREE.Object3D[] => {
    const model = assets.guns[next].model.clone();
    return [high ? model : matte(model), holding(assets.arms, assets.guns[next].support, next === 'pistol')];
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
      if (!id) return;
      kick = 1;
      sinceShot = 0;
    },
    /** muzzle position relative to the eye */
    muzzleOffset(): THREE.Vector3 {
      rig.updateMatrixWorld(true);
      return muzzle.getWorldPosition(new THREE.Vector3());
    },
    update(s: { weapon: GunId; aiming: boolean; speed: number; reloading: boolean; aspect: number; climb: number | null; toss?: unknown }, dt: number): void {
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
      lowered = ease(lowered, s.toss ? 1 : 0, 14); // out of the way of the aim line
      swap = ease(swap, 0, 9);
      bob += dt * (s.speed > 0.3 ? 4 + s.speed : 1.2);
      sinceShot += dt;
      const sway = (s.speed > 0.3 ? 0.004 + s.speed * 0.0016 : 0.0015) * (1 - aimed * 0.85);
      const { hip, aim, kick: strength } = HOLD[id!];
      const mix = (i: number) => hip[i]! + (aim[i]! - hip[i]!) * aimed;
      rig.position.set(
        mix(0) + Math.cos(bob) * sway,
        mix(1) + Math.abs(Math.sin(bob)) * sway - reload * 0.09 - swap * 0.25 - lowered * 0.17 + kick * strength * 0.15,
        mix(2) + kick * strength,
      );
      const sprinting = runsWithGunDown(s.speed, sinceShot) && !s.aiming ? 1 : 0;
      rig.rotation.set(kick * strength * 1.6 - reload * 0.5, sprinting * 0.6 + (1 - aimed) * 0.11, reload * 0.6);
      camera.aspect = s.aspect;
      camera.updateProjectionMatrix();
    },
  };
}
