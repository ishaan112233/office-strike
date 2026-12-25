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
}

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

function poseArm(root: THREE.Object3D, side: 'L' | 'R', hand: HandPose, shoulder: THREE.Vector3): void {
  const bones: THREE.Object3D[] = [];
  root.traverse((o) => bones.push(o));
  const find = (part: string) => bones.find((b) => b.name.startsWith(`${side}_${part}`))!;
  const upper = find('arm');
  const elbow = find('elbow');
  const wrist = find('wrist');
  root.updateMatrixWorld(true);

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
  const pole = new THREE.Vector3(side === 'R' ? 0.6 : -0.6, -1, 0.1);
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
  for (const finger of ['point', 'middle', 'ring', 'pink']) {
    for (let joint = 1; joint <= 3; joint++) turn(find(`${finger}${joint}`), new THREE.Quaternion().setFromAxisAngle(hinge, hand.curl));
  }
  // the thumb lies along the grip instead of sticking out
  const base = find('thumb1');
  const lie = nowFingers.clone().addScaledVector(nowPalm, 0.45).normalize();
  const now = worldPos(find('thumb3')).sub(worldPos(base)).normalize();
  turn(base, new THREE.Quaternion().slerp(new THREE.Quaternion().setFromUnitVectors(now, lie), 0.7));
}

/** A posed pair of arms. Build once per grip: the pose does not change. */
export function createArms(model: THREE.Object3D, right: HandPose, left: HandPose): THREE.Group {
  const group = new THREE.Group();
  const body = SkeletonUtils.clone(model);
  group.add(body);
  group.updateMatrixWorld(true);
  const bone = (name: string) => {
    let found: THREE.Object3D | undefined;
    body.traverse((o) => { if (!found && o.name.startsWith(name)) found = o; });
    return found!;
  };
  const length = () => worldPos(bone('R_arm')).distanceTo(worldPos(bone('R_elbow'))) + worldPos(bone('R_elbow')).distanceTo(worldPos(bone('R_wrist')));
  body.scale.setScalar(SIZE / length());
  body.rotation.y = Math.PI; // the source reaches towards +Z
  group.updateMatrixWorld(true);
  poseArm(group, 'R', right, new THREE.Vector3(0.2, -0.26, 0.2));
  poseArm(group, 'L', left, new THREE.Vector3(-0.22, -0.3, 0.02));
  body.traverse((o) => { if (o instanceof THREE.SkinnedMesh) o.frustumCulled = false; });
  return group;
}
