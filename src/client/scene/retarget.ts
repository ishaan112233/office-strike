/**
 * Plays one skeleton's animations on another. The clips are baked once at load time:
 * every bone takes the same change in world direction as its partner, measured from a matching pose.
 */
import * as THREE from 'three';
import * as SkeletonUtils from 'three/examples/jsm/utils/SkeletonUtils.js';

/** our soldier's bone -> the bone of the animation library that drives it */
const BONES: Record<string, string> = {
  Hips: 'defhips', Spine02: 'defspine001', Spine01: 'defspine002', Spine: 'defspine003', neck: 'defneck', Head: 'defhead',
  LeftShoulder: 'defshoulderl', LeftArm: 'defupperarml', LeftForeArm: 'defforearml', LeftHand: 'defhandl',
  RightShoulder: 'defshoulderr', RightArm: 'defupperarmr', RightForeArm: 'defforearmr', RightHand: 'defhandr',
  LeftUpLeg: 'defthighl', LeftLeg: 'defshinl', LeftFoot: 'deffootl', LeftToeBase: 'deftoel',
  RightUpLeg: 'defthighr', RightLeg: 'defshinr', RightFoot: 'deffootr', RightToeBase: 'deftoer',
};
/** which child gives a bone its direction, for the limbs whose rest pose differs */
const AIM: Record<string, string> = {
  LeftArm: 'LeftForeArm', LeftForeArm: 'LeftHand', RightArm: 'RightForeArm', RightForeArm: 'RightHand',
  LeftUpLeg: 'LeftLeg', LeftLeg: 'LeftFoot', RightUpLeg: 'RightLeg', RightLeg: 'RightFoot',
};
const FPS = 30;

const key = (name: string) => name.replace(/[^a-z0-9]/gi, '').toLowerCase();
const worldPos = (o: THREE.Object3D) => o.getWorldPosition(new THREE.Vector3());
const worldQuat = (o: THREE.Object3D) => o.getWorldQuaternion(new THREE.Quaternion());

export function retargetClips(sourceScene: THREE.Object3D, clips: THREE.AnimationClip[], targetScene: THREE.Object3D): THREE.AnimationClip[] {
  const source = SkeletonUtils.clone(sourceScene);
  const target = SkeletonUtils.clone(targetScene);
  const from = new Map<string, THREE.Object3D>();
  source.traverse((o) => from.set(key(o.name), o));
  const bones: THREE.Object3D[] = []; // parents before children
  target.traverse((o) => { if (BONES[o.name]) bones.push(o); });
  const partner = (bone: THREE.Object3D) => from.get(BONES[bone.name]!)!;

  const mixer = new THREE.AnimationMixer(source);
  const pose = (clip: THREE.AnimationClip, time: number) => {
    mixer.stopAllAction();
    mixer.clipAction(clip).play();
    mixer.setTime(time);
    source.updateMatrixWorld(true);
  };

  // the matching pose: the library's T pose, with our limbs swung to point the same way
  const rest = THREE.AnimationClip.findByName(clips, 'A_TPose');
  if (!rest) throw new Error('missing animation: A_TPose');
  pose(rest, 0);
  target.updateMatrixWorld(true);
  const sourceRest = new Map(bones.map((b) => [b, worldQuat(partner(b)).invert()]));
  const hipsRest = worldPos(partner(bones[0]!));
  for (const bone of bones) {
    const child = bones.find((c) => c.name === AIM[bone.name]);
    if (!child) continue;
    const have = worldPos(child).sub(worldPos(bone)).normalize();
    const want = worldPos(partner(child)).sub(worldPos(partner(bone))).normalize();
    const world = new THREE.Quaternion().setFromUnitVectors(have, want).multiply(worldQuat(bone));
    bone.quaternion.copy(worldQuat(bone.parent!).invert().multiply(world));
    bone.updateMatrixWorld(true);
  }
  const targetRest = new Map(bones.map((b) => [b, worldQuat(b)]));
  const hips = bones[0]!;
  const hipsHome = worldPos(hips);
  const hipsLocal = hips.position.clone();
  const scale = hipsHome.y / hipsRest.y;

  return clips.map((clip) => {
    const frames = Math.max(2, Math.ceil(clip.duration * FPS) + 1);
    const times = new Float32Array(frames);
    const turns = new Map(bones.map((b) => [b, new Float32Array(frames * 4)]));
    const moves = new Float32Array(frames * 3);
    for (let i = 0; i < frames; i++) {
      times[i] = Math.min(clip.duration, i / FPS);
      pose(clip, Math.min(times[i]!, clip.duration - 1e-4));
      hips.position.copy(hipsLocal);
      hips.updateMatrixWorld(true);
      const shift = worldPos(partner(hips)).sub(hipsRest).multiplyScalar(scale);
      hips.position.copy(hips.parent!.worldToLocal(hipsHome.clone().add(shift)));
      hips.position.toArray(moves, i * 3);
      for (const bone of bones) {
        const world = worldQuat(partner(bone)).multiply(sourceRest.get(bone)!).multiply(targetRest.get(bone)!);
        bone.quaternion.copy(worldQuat(bone.parent!).invert().multiply(world));
        bone.updateMatrixWorld(true);
        bone.quaternion.toArray(turns.get(bone)!, i * 4);
      }
    }
    const tracks: THREE.KeyframeTrack[] = bones.map((b) => new THREE.QuaternionKeyframeTrack(`${b.name}.quaternion`, times, turns.get(b)!));
    tracks.push(new THREE.VectorKeyframeTrack(`${hips.name}.position`, times, moves));
    return new THREE.AnimationClip(clip.name, clip.duration, tracks);
  });
}
