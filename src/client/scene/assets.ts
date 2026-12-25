import * as THREE from 'three';
import { FBXLoader } from 'three/examples/jsm/loaders/FBXLoader.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';

/** Length in metres, and where the hand holds it (metres behind the model origin). */
/** `barrel` is the height of the barrel above the grip, in metres. */
const GUNS = {
  rifle: { length: 0.85, grip: 0.02, barrel: 0.13 },
  sniper: { length: 1.15, grip: 0.04, barrel: 0.05 },
  pistol: { length: 0.26, grip: 0.0, barrel: 0.08 },
} as const;
export type GunId = keyof typeof GUNS;

export interface Gun { model: THREE.Group; muzzle: number; barrel: number }
export interface Assets {
  soldier: THREE.Object3D;
  clips: THREE.AnimationClip[];
  guns: Record<GunId, Gun>;
}

/** Turns a raw gun model so its barrel points to -Z, with the grip at the origin. */
function prepareGun(raw: THREE.Object3D, { length, grip, barrel }: (typeof GUNS)[GunId]): Gun {
  const box = new THREE.Box3().setFromObject(raw);
  const scale = length / box.getSize(new THREE.Vector3()).x;
  raw.traverse((o) => {
    if (!(o instanceof THREE.Mesh)) return;
    const convert = (m: THREE.MeshPhongMaterial) =>
      new THREE.MeshStandardMaterial({ color: m.color.clone().multiplyScalar(1.3).lerp(new THREE.Color(0x8a8f96), 0.15), metalness: 0.75, roughness: 0.34, flatShading: true });
    o.material = Array.isArray(o.material) ? o.material.map(convert) : convert(o.material as THREE.MeshPhongMaterial);
    o.castShadow = true;
  });
  const turned = new THREE.Group();
  turned.add(raw);
  turned.scale.setScalar(scale);
  turned.rotation.y = Math.PI / 2; // the source barrels point along +X
  turned.position.z = -grip;
  const model = new THREE.Group();
  model.add(turned);
  return { model, muzzle: box.max.x * scale + grip, barrel };
}

export async function loadAssets(onProgress: (fraction: number) => void): Promise<Assets> {
  const ids = Object.keys(GUNS) as GunId[];
  let done = 0;
  const track = <T>(p: Promise<T>): Promise<T> => p.then((v) => { onProgress(++done / (ids.length + 1)); return v; });
  const [character, ...raws] = await Promise.all([
    track(new GLTFLoader().loadAsync('/assets/soldier/soldier-base.glb')),
    ...ids.map((id) => track(new FBXLoader().loadAsync(`/assets/guns/${id}.fbx`))),
  ]);
  const guns = Object.fromEntries(ids.map((id, i) => [id, prepareGun(raws[i] as THREE.Group, GUNS[id])])) as Record<GunId, Gun>;
  return { soldier: character.scene, clips: character.animations, guns };
}
