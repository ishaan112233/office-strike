import * as THREE from 'three';
import * as SkeletonUtils from 'three/examples/jsm/utils/SkeletonUtils.js';
import type { PlayerSnapshot } from '../../core/types';
import type { Assets, GunId } from './assets';

const HEIGHT = 1.76;
const UPPER = /spine|neck|head|shoulder|arm|hand|thumb|f_/i;
const SHIRTS = [0x6f7f45, 0xa8945f, 0x5a6e82, 0x85603f, 0x4a755c, 0x8d8d86];

type Part = 'skin' | 'uniform' | 'trousers' | 'glove' | 'boot';
function partFor(bone: string): Part {
  if (/head|neck/i.test(bone)) return 'skin';
  if (/hand|thumb|f_/i.test(bone)) return 'glove';
  if (/foot|toe/i.test(bone)) return 'boot';
  if (/thigh|shin|hips/i.test(bone)) return 'trousers';
  return 'uniform';
}

/** Colours the plain mannequin as a soldier in camouflage, by which bone moves each vertex. */
function dress(mesh: THREE.SkinnedMesh, shirt: number): THREE.BufferGeometry {
  const g = mesh.geometry.clone();
  const position = g.getAttribute('position');
  const index = g.getAttribute('skinIndex');
  const weight = g.getAttribute('skinWeight');
  const colors = new Float32Array(position.count * 3);
  const base: Record<Part, THREE.Color> = {
    skin: new THREE.Color(0xc99673), uniform: new THREE.Color(shirt), trousers: new THREE.Color(shirt).multiplyScalar(0.7),
    glove: new THREE.Color(0x2a2a26), boot: new THREE.Color(0x1e1a16),
  };
  const box = new THREE.Box3().setFromBufferAttribute(position as THREE.BufferAttribute);
  const size = box.getSize(new THREE.Vector3());
  const cell = size.length() / 26;
  // the mannequin is very thin: push clothed surfaces outwards to give it a soldier's bulk
  const bulk = Math.max(size.x, size.y, size.z);
  const swell: Record<Part, number> = { skin: 0, uniform: 0.014, trousers: 0.017, glove: 0.004, boot: 0.012 };
  const normal = g.getAttribute('normal');
  for (let i = 0; i < position.count; i++) {
    let bone = 0;
    let best = -1;
    for (let k = 0; k < 4; k++) {
      if (weight.getComponent(i, k) > best) {
        best = weight.getComponent(i, k);
        bone = index.getComponent(i, k);
      }
    }
    const part = partFor(mesh.skeleton.bones[bone]?.name ?? '');
    const color = base[part].clone();
    if (part === 'uniform' || part === 'trousers') {
      const [x, y, z] = [position.getX(i), position.getY(i), position.getZ(i)].map((v) => Math.floor(v / cell));
      const patch = Math.abs(Math.sin(x! * 12.9898 + y! * 78.233 + z! * 37.719) * 43758.5453) % 1;
      color.multiplyScalar(patch < 0.3 ? 0.55 : patch > 0.75 ? 1.35 : 1);
    }
    colors.set([color.r, color.g, color.b], i * 3);
    const d = swell[part] * bulk;
    position.setXYZ(i, position.getX(i) + normal.getX(i) * d, position.getY(i) + normal.getY(i) * d, position.getZ(i) + normal.getZ(i) * d);
  }
  g.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  return g;
}

/** Splits a clip into the legs or the arms, so a soldier can run while aiming. */
function half(clip: THREE.AnimationClip, upper: boolean, name: string): THREE.AnimationClip {
  return new THREE.AnimationClip(name, clip.duration, clip.tracks.filter((t) => UPPER.test(t.name.split('.')[0]!) === upper));
}

function prepareClips(all: THREE.AnimationClip[]) {
  const get = (name: string) => {
    const clip = THREE.AnimationClip.findByName(all, name);
    if (!clip) throw new Error(`missing animation: ${name}`);
    return clip;
  };
  return {
    idle: half(get('Pistol_Idle_Loop'), false, 'idle'),
    jog: half(get('Jog_Fwd_Loop'), false, 'jog'),
    sprint: half(get('Sprint_Loop'), false, 'sprint'),
    crouchIdle: half(get('Crouch_Idle_Loop'), false, 'crouchIdle'),
    crouchWalk: half(get('Crouch_Fwd_Loop'), false, 'crouchWalk'),
    aim: half(get('Pistol_Aim_Neutral'), true, 'aim'),
    aimUp: half(get('Pistol_Aim_Up'), true, 'aimUp'),
    aimDown: half(get('Pistol_Aim_Down'), true, 'aimDown'),
    runArms: half(get('Sprint_Loop'), true, 'runArms'),
    jump: half(get('Jump_Loop'), false, 'jump'),
    climb: half(get('Jump_Start'), false, 'climb'),
    death: get('Death01'),
  };
}
type Legs = 'idle' | 'jog' | 'sprint' | 'crouchIdle' | 'crouchWalk' | 'jump' | 'climb';

function material(color: number, rough = 0.8): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({ color, roughness: rough, flatShading: true });
}

export function createSoldierFactory(assets: Assets) {
  const clips = prepareClips(assets.clips);
  const skin = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, flatShading: true });
  const dressed = new Map<string, THREE.BufferGeometry>();
  const shapes = {
    helmet: new THREE.SphereGeometry(0.155, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.58),
    goggles: new THREE.BoxGeometry(0.2, 0.055, 0.05),
    vest: new THREE.BoxGeometry(0.38, 0.34, 0.27),
    pouch: new THREE.BoxGeometry(0.085, 0.12, 0.05),
    pack: new THREE.BoxGeometry(0.3, 0.36, 0.14),
    belt: new THREE.BoxGeometry(0.33, 0.07, 0.23),
    pad: new THREE.BoxGeometry(0.11, 0.13, 0.06),
    shoulder: new THREE.SphereGeometry(0.085, 8, 6),
  };
  const gear = { olive: material(0x3d442c), dark: material(0x23251f), lens: material(0xd9822b, 0.25), tan: material(0x6e5f42) };

  return function createSoldier(shirtIndex: number) {
    const root = new THREE.Group();
    const model = SkeletonUtils.clone(assets.soldier);
    model.rotation.y = Math.PI; // the source faces +Z, the game looks down -Z
    root.add(model);

    const shirt = SHIRTS[shirtIndex % SHIRTS.length]!;
    const bones = new Map<string, THREE.Object3D>();
    model.traverse((o) => {
      if (o instanceof THREE.Bone) bones.set(o.name.replace(/[^a-z0-9]/gi, '').toLowerCase(), o);
      if (!(o instanceof THREE.SkinnedMesh)) return;
      const key = `${shirt}:${o.geometry.uuid}`; // the model has a body mesh and a joints mesh
      if (!dressed.has(key)) dressed.set(key, dress(o, shirt));
      o.geometry = dressed.get(key)!;
      o.material = skin;
      o.castShadow = o.receiveShadow = true;
      o.frustumCulled = false;
    });
    root.updateMatrixWorld(true);
    const tall = new THREE.Box3().setFromObject(model).max.y;
    model.scale.setScalar(HEIGHT / tall);

    const mixer = new THREE.AnimationMixer(model);
    const actions = Object.fromEntries(Object.entries(clips).map(([k, c]) => [k, mixer.clipAction(c)])) as Record<keyof typeof clips, THREE.AnimationAction>;
    actions.death.setLoop(THREE.LoopOnce, 1).clampWhenFinished = true;

    // Pose the soldier once, then hang gear and gun on the bones where they sit in that pose.
    actions.idle.play();
    actions.aim.play();
    mixer.update(0);
    root.updateMatrixWorld(true);
    const at = (name: string) => bones.get(name)!.getWorldPosition(new THREE.Vector3());
    const wear = (bone: string, geometry: THREE.BufferGeometry, mat: THREE.Material, pos: THREE.Vector3) => {
      const mesh = new THREE.Mesh(geometry, mat);
      mesh.position.copy(pos);
      mesh.castShadow = true;
      root.add(mesh);
      root.updateMatrixWorld(true);
      bones.get(bone)!.attach(mesh);
    };
    const v = (p: THREE.Vector3, x: number, y: number, z: number) => p.clone().add(new THREE.Vector3(x, y, z));
    const head = at('defhead');
    wear('defhead', shapes.helmet, gear.olive, v(head, 0, 0.1, 0));
    wear('defhead', shapes.goggles, gear.lens, v(head, 0, 0.08, -0.12));
    const chest = at('defspine002');
    wear('defspine002', shapes.vest, gear.olive, v(chest, 0, 0.02, -0.01));
    for (const x of [-0.11, 0, 0.11]) wear('defspine002', shapes.pouch, gear.tan, v(chest, x, -0.06, -0.17));
    wear('defspine002', shapes.pack, gear.dark, v(chest, 0, 0, 0.19));
    wear('defhips', shapes.belt, gear.dark, v(at('defhips'), 0, 0.04, 0));
    for (const side of ['l', 'r']) {
      const knee = at(`defshin${side}`);
      wear(`defshin${side}`, shapes.pad, gear.dark, v(knee, 0, 0.01, -0.08));
      wear(`defupperarm${side}`, shapes.shoulder, gear.olive, v(at(`defupperarm${side}`), 0, 0.02, 0));
    }

    const hand = bones.get('defhandr')!;
    const holder = new THREE.Group();
    holder.position.copy(at('defhandr')).add(new THREE.Vector3(-0.02, 0.03, -0.05));
    root.add(holder);
    root.updateMatrixWorld(true);
    hand.attach(holder);

    let gunId: GunId | null = null;
    let legs: Legs = 'idle';
    let armsRunning = false;
    let dead = false;
    const last = new THREE.Vector3();
    let speed = 0;
    for (const a of [actions.aimUp, actions.aimDown, actions.runArms]) a.play().setEffectiveWeight(0);

    const restart = () => {
      mixer.stopAllAction();
      for (const k of ['idle', 'aim', 'aimUp', 'aimDown', 'runArms'] as const) actions[k].reset().setEffectiveWeight(k === 'idle' || k === 'aim' ? 1 : 0).play();
      legs = 'idle';
      armsRunning = false;
    };

    return {
      root,
      dispose(): void {
        model.traverse((o) => { if (o instanceof THREE.SkinnedMesh) o.skeleton.dispose(); });
      },
      muzzle: () => holder.getWorldPosition(new THREE.Vector3()),
      update(p: PlayerSnapshot, dt: number): void {
        if (p.weapon !== gunId) {
          gunId = p.weapon as GunId;
          holder.clear();
          const gun = assets.guns[gunId].model.clone();
          holder.add(gun);
          root.updateMatrixWorld(true);
          // barrel points where the soldier looks, whatever the angle of the wrist
          const facing = root.getWorldQuaternion(new THREE.Quaternion());
          holder.quaternion.copy(hand.getWorldQuaternion(new THREE.Quaternion()).invert().multiply(facing));
          holder.scale.setScalar(1 / hand.getWorldScale(new THREE.Vector3()).x);
        }
        if (!p.alive) {
          if (!dead) {
            dead = true;
            mixer.stopAllAction();
            actions.death.reset().play();
          }
          mixer.update(dt);
          return;
        }
        if (dead) {
          dead = false;
          restart();
          last.set(p.pos.x, p.pos.y, p.pos.z);
        }
        const moved = Math.hypot(p.pos.x - last.x, p.pos.z - last.z) / Math.max(dt, 1e-3);
        speed += (Math.min(moved, 8) - speed) * Math.min(1, dt * 8);
        last.set(p.pos.x, p.pos.y, p.pos.z);
        root.position.set(p.pos.x, p.pos.y, p.pos.z);
        root.rotation.y = p.yaw;

        const next: Legs = p.climb ? 'climb' : !p.grounded ? 'jump' : p.crouched ? (speed > 0.3 ? 'crouchWalk' : 'crouchIdle') : speed > 4.5 ? 'sprint' : speed > 0.4 ? 'jog' : 'idle';
        if (next !== legs) {
          actions[next].reset().setEffectiveWeight(1).fadeIn(0.15).play();
          actions[legs].fadeOut(0.15);
          legs = next;
        }
        if ((next === 'sprint') !== armsRunning) armsRunning = next === 'sprint';
        const up = Math.max(0, Math.min(1, p.pitch / 1.2));
        const down = Math.max(0, Math.min(1, -p.pitch / 1.2));
        // climbing: gun away, arms reaching up for the ledge, body leaning into it
        holder.visible = !p.climb;
        model.rotation.x = p.climb ? -0.35 * Math.sin(Math.PI * p.climb.t) : 0;
        actions.runArms.setEffectiveWeight(armsRunning ? 1 : 0);
        actions.aim.setEffectiveWeight(armsRunning || p.climb ? 0 : Math.max(0.001, 1 - up - down));
        actions.aimUp.setEffectiveWeight(p.climb ? 1 : armsRunning ? 0 : up);
        actions.aimDown.setEffectiveWeight(armsRunning ? 0 : down);
        actions[legs].timeScale = next === 'jog' ? Math.max(0.6, speed / 3.6) : 1;
        mixer.update(dt);
      },
    };
  };
}
export type Soldier = ReturnType<ReturnType<typeof createSoldierFactory>>;
