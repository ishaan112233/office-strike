/** Gloved first person arms, bent so the hands land where asked. */
import * as THREE from 'three';
import * as SkeletonUtils from 'three/examples/jsm/utils/SkeletonUtils.js';

export interface HandPose {
  /** where the wrist goes, and which way the fingers point, in view space */
  wrist: THREE.Vector3;
  fingers: THREE.Vector3;
  /** which way the palm faces */
  palm: THREE.Vector3;
  /** how far each finger joint closes, in radians */
  curl: number;
  /** added to `curl` joint by joint: three each for the first, middle, ring and little finger */
  extra?: readonly number[];
  /** where the three parts of the first finger and of the thumb point, for a hand set on a gun */
  point?: readonly THREE.Vector3[];
  thumb?: readonly THREE.Vector3[];
  /** how far `point` and `thumb` are followed, 0..1 */
  held?: number;
}

/** the hands in the file are large for these guns; they shrink towards the knuckles, so poses keep their points of contact */
const HAND_SIZE = 0.85;
const FINGERS = ['point', 'middle', 'ring', 'pink'];

const SIZE = 0.56; // shoulder to wrist, in metres
const v = () => new THREE.Vector3();
const worldPos = (o: THREE.Object3D) => o.getWorldPosition(v());
const worldQuat = (o: THREE.Object3D) => o.getWorldQuaternion(new THREE.Quaternion());

/** turns a bone by a rotation given in world space */
function turn(bone: THREE.Object3D, by: THREE.Quaternion): void {
  const world = by.clone().multiply(worldQuat(bone));
  bone.quaternion.copy(worldQuat(bone.parent!).invert().multiply(world));
  bone.updateMatrixWorld(true);
}
const swing = (bone: THREE.Object3D, child: THREE.Object3D, to: THREE.Vector3) =>
  turn(bone, new THREE.Quaternion().setFromUnitVectors(worldPos(child).sub(worldPos(bone)).normalize(), to.clone().sub(worldPos(bone)).normalize()));

const frame = (fingers: THREE.Vector3, palm: THREE.Vector3) => {
  const x = fingers.clone().normalize();
  const z = v().crossVectors(x, palm).normalize();
  return new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, v().crossVectors(z, x), z));
};

/** turns the three parts of one finger, knuckle first, to point where asked */
function point(find: (part: string) => THREE.Object3D, finger: string, towards: readonly THREE.Vector3[] | undefined, much: number): void {
  if (!towards || much <= 0) return;
  towards.forEach((direction, i) => {
    const bone = find(`${finger}${i + 1}`);
    const now = worldPos(find(`${finger}${i + 2}`)).sub(worldPos(bone)).normalize();
    turn(bone, new THREE.Quaternion().slerp(new THREE.Quaternion().setFromUnitVectors(now, direction.clone().normalize()), much));
  });
}

/** hand and shoulder are given in the arms' own space, wherever the arms have been put since */
function poseArm(root: THREE.Object3D, bones: THREE.Object3D[], side: 'L' | 'R', asked: HandPose, from: THREE.Vector3, body: THREE.Matrix4): void {
  const find = (part: string) => bones.find((b) => b.name.startsWith(`${side}_${part}`))!;
  const upper = find('arm');
  const elbow = find('elbow');
  const wrist = find('wrist');
  root.updateWorldMatrix(true, true);
  const space = root.getWorldQuaternion(new THREE.Quaternion());
  const turned = (d: THREE.Vector3) => d.clone().applyQuaternion(space);
  const hand: HandPose = {
    wrist: root.localToWorld(asked.wrist.clone()), fingers: turned(asked.fingers), palm: turned(asked.palm),
    curl: asked.curl, extra: asked.extra, point: asked.point?.map(turned), thumb: asked.thumb?.map(turned), held: asked.held,
  };
  const knuckle = find('middle1');
  hand.wrist.addScaledVector(hand.fingers.clone().normalize(), worldPos(knuckle).distanceTo(worldPos(wrist)) * (1 / HAND_SIZE - 1));
  const shoulder = root.localToWorld(from.clone().applyMatrix4(body));

  // move the whole shoulder into place, then solve the two bones
  upper.position.copy(upper.parent!.worldToLocal(shoulder.clone()));
  upper.updateMatrixWorld(true);
  const a = worldPos(elbow).distanceTo(worldPos(upper));
  const b = worldPos(wrist).distanceTo(worldPos(elbow));
  const reach = hand.wrist.clone().sub(shoulder);
  const d = Math.min(reach.length(), a + b - 0.001);
  const along = (a * a - b * b + d * d) / (2 * d);
  const out = Math.sqrt(Math.max(0, a * a - along * along));
  const dir = reach.normalize();
  // elbows hang down and out
  const pole = turned(new THREE.Vector3(side === 'R' ? 0.6 : -0.6, -1, 0.1).applyQuaternion(new THREE.Quaternion().setFromRotationMatrix(body)));
  pole.addScaledVector(dir, -pole.dot(dir)).normalize();
  swing(upper, elbow, shoulder.clone().addScaledVector(dir, along).addScaledVector(pole, out));
  swing(elbow, wrist, hand.wrist);

  // the hand: line up its fingers and palm with what was asked
  const tip = find('middle1');
  const fingers = worldPos(tip).sub(worldPos(wrist));
  const across = worldPos(find('pink1')).sub(worldPos(find('point1')));
  const palm = v().crossVectors(fingers, across).normalize();
  if (palm.dot(worldPos(find('thumb3')).sub(worldPos(wrist))) < 0) palm.negate();
  turn(wrist, frame(hand.fingers, hand.palm).multiply(frame(fingers, palm).invert()));

  // close the fingers towards the palm
  const nowFingers = hand.fingers.clone().normalize();
  const nowPalm = hand.palm.clone().normalize();
  const hinge = v().crossVectors(nowFingers, nowPalm).normalize();
  FINGERS.forEach((finger, f) => {
    for (let joint = 1; joint <= 3; joint++) {
      const angle = hand.curl + (hand.extra?.[f * 3 + joint - 1] ?? 0);
      turn(find(`${finger}${joint}`), new THREE.Quaternion().setFromAxisAngle(hinge, angle));
    }
  });
  // the thumb lies along the grip instead of sticking out
  const base = find('thumb1');
  const lie = nowFingers.clone().addScaledVector(nowPalm, 0.45).normalize();
  const now = worldPos(find('thumb3')).sub(worldPos(base)).normalize();
  turn(base, new THREE.Quaternion().slerp(new THREE.Quaternion().setFromUnitVectors(now, lie), 0.7));
  point(find, 'point', hand.point, hand.held ?? 1);
  point(find, 'thumb', hand.thumb, hand.held ?? 1);
}

/**
 * A posed pair of arms. `pose` moves the hands, as often as every frame. When the gun they hold is moved,
 * `body` says where the shoulders then are, seen from the gun: they stay with the player.
 */
export interface Arms { group: THREE.Group; pose(right: HandPose, left: HandPose, body?: THREE.Matrix4): void }

export function createArms(model: THREE.Object3D, right: HandPose, left: HandPose): Arms {
  const group = new THREE.Group();
  const body = SkeletonUtils.clone(model);
  group.add(body);
  group.updateMatrixWorld(true);
  const bones: THREE.Object3D[] = [];
  body.traverse((o) => bones.push(o));
  const bone = (name: string) => bones.find((o) => o.name.startsWith(name))!;
  const length = () => worldPos(bone('R_arm')).distanceTo(worldPos(bone('R_elbow'))) + worldPos(bone('R_elbow')).distanceTo(worldPos(bone('R_wrist')));
  body.scale.setScalar(SIZE / length());
  for (const side of ['L', 'R']) bone(`${side}_wrist`).scale.multiplyScalar(HAND_SIZE);
  body.rotation.y = Math.PI; // the source reaches towards +Z
  group.updateMatrixWorld(true);
  body.traverse((o) => { if (o instanceof THREE.SkinnedMesh) o.frustumCulled = false; });
  // posing adds to what is there, so every pose starts again from the file's own
  const rest = bones.map((b) => ({ b, position: b.position.clone(), quaternion: b.quaternion.clone() }));
  const pose = (r: HandPose, l: HandPose, body = new THREE.Matrix4()): void => {
    for (const { b, position, quaternion } of rest) {
      b.position.copy(position);
      b.quaternion.copy(quaternion);
    }
    poseArm(group, bones, 'R', r, new THREE.Vector3(0.2, -0.26, 0.2), body);
    poseArm(group, bones, 'L', l, new THREE.Vector3(-0.22, -0.3, 0.02), body);
  };
  pose(right, left);
  return { group, pose };
}
