/** Plays a reload clip on the gun and arms in first person. */
import * as THREE from 'three';
import type { ReloadClip, Triple } from '../../../content/reloads/types';
import type { Arms, HandPose } from '../arms';
import { sampleHand, sampleMove, type HandValues, type MovePose } from './timeline';

export interface Holding { arms: Arms; right: HandPose; left: HandPose }
const STILL: MovePose = { move: [0, 0, 0], turn: [0, 0, 0], hidden: false };

const triple = (v: THREE.Vector3): Triple => [v.x, v.y, v.z];
const values = (h: HandPose): HandValues => ({
  wrist: triple(h.wrist), fingers: triple(h.fingers), palm: triple(h.palm), curl: h.curl,
  extra: h.extra, point: h.point?.map(triple), thumb: h.thumb?.map(triple),
});
const vector = (t: Triple) => new THREE.Vector3(...t);
const pose = (h: HandValues): HandPose => ({
  wrist: vector(h.wrist), fingers: vector(h.fingers), palm: vector(h.palm), curl: h.curl,
  extra: h.extra, point: h.point?.map(vector), thumb: h.thumb?.map(vector), held: h.held,
});

/** `model` and `spares` must still be unmoved, so that their space is the gun's */
function matching(model: THREE.Object3D, nodes: RegExp): THREE.Object3D[] {
  const found: THREE.Object3D[] = [];
  model.traverse((o) => { if (nodes.test(o.name)) found.push(o); });
  return found;
}

export function createReloadRig(clip: ReloadClip, model: THREE.Object3D, spares: THREE.Object3D, holding: Holding) {
  model.updateMatrixWorld(true);
  spares.updateMatrixWorld(true);
  const parts = clip.parts.flatMap((track) => {
    let nodes = matching(model, track.nodes);
    const spare = !nodes.length;
    if (spare) nodes = matching(spares, track.nodes).map((o) => o.clone());
    if (!nodes.length) return []; // a gun file without this part still reloads, only without it
    const holder = new THREE.Group();
    model.add(holder);
    model.updateMatrixWorld(true);
    // a part already on the gun keeps its place; a spare brings the one it had beside the gun
    for (const o of nodes) spare ? holder.add(o) : holder.attach(o);
    const middle = new THREE.Box3().setFromObject(holder, true).getCenter(new THREE.Vector3());
    const home = track.seat ? new THREE.Vector3(...track.seat) : middle.clone();
    const pivot = new THREE.Group();
    pivot.position.copy(home).add(new THREE.Vector3(...(track.pivot ?? [0, 0, 0])));
    model.add(pivot);
    holder.position.add(home.clone().sub(middle));
    model.updateMatrixWorld(true);
    for (const o of [...holder.children]) pivot.attach(o);
    holder.removeFromParent();
    return [{ track, pivot, rest: pivot.position.clone(), home }];
  });
  const right = values(holding.right);
  const left = values(holding.left);
  let posed = false;

  return {
    /** puts parts and hands where they are at `t` (null = not reloading) and says how the gun is held */
    apply(t: number | null): MovePose {
      for (const { track, pivot, rest } of parts) {
        const at = t === null ? STILL : sampleMove(track.keys, t);
        pivot.position.set(rest.x + at.move[0], rest.y + at.move[1], rest.z + at.move[2]);
        pivot.rotation.set(...at.turn);
        pivot.visible = track.loose ? t !== null && t < 1 && !at.hidden : !at.hidden;
      }
      if (t === null) {
        if (posed) holding.arms.pose(holding.right, holding.left);
        posed = false;
        return STILL;
      }
      const anchor = (name: string): Triple => {
        const part = parts.find((p) => p.track.name === name);
        if (!part) return [0, 0, 0];
        const { move } = sampleMove(part.track.keys, t);
        return [part.home.x + move[0], part.home.y + move[1], part.home.z + move[2]];
      };
      const gun = sampleMove(clip.gun, t);
      // the shoulders go along with the gun so the hands can still reach it, but they neither roll nor rise
      // with it: a raised shoulder would bring the cut end of the arm into view
      const body = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(...gun.turn)).invert()
        .multiply(new THREE.Matrix4().makeTranslation(0, -gun.move[1], 0));
      holding.arms.pose(pose(sampleHand(clip.right ?? [{ at: 0 }], t, right, anchor)), pose(sampleHand(clip.left, t, left, anchor)), body);
      posed = true;
      return gun;
    },
  };
}
export type ReloadRig = ReturnType<typeof createReloadRig>;
