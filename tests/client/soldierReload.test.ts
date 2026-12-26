import * as THREE from 'three';
import { expect, it } from 'vitest';
import type { Assets } from '../../src/client/scene/assets';
import { CLIPS } from '../../src/client/scene/clips';
import { createSoldierFactory } from '../../src/client/scene/soldier';
import { PLAY_MAPS } from '../../src/content/maps';
import { createMover } from '../../src/core/movement';
import type { PlayerSnapshot } from '../../src/core/types';
import { botMatch } from '../bots/helpers';

/** a body of one right hand, which the reload clip turns a quarter of the way round */
function stubAssets(): Assets {
  const body = new THREE.Group();
  const hand = new THREE.Bone();
  hand.name = 'RightHand';
  body.add(hand, new THREE.Mesh(new THREE.BoxGeometry(1, 2, 1)));
  const clips = CLIPS.map((name) => {
    const turn = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), name === 'Pistol_Reload' ? Math.PI / 2 : 0);
    return new THREE.AnimationClip(name, 1, [new THREE.QuaternionKeyframeTrack('RightHand.quaternion', [0, 1], [...turn.toArray(), ...turn.toArray()])]);
  });
  // marked in userData: the soldier holds a rebuilt copy of the model, which keeps that but not the name
  const gun = (name: string) => ({ model: Object.assign(new THREE.Group(), { userData: { gun: name } }) });
  return { soldier: body, clips, guns: { rifle: gun('rifle'), sniper: gun('sniper'), pistol: gun('pistol') }, items: {} } as unknown as Assets;
}

const player = (over: Partial<PlayerSnapshot>) => ({
  pos: { x: 0, y: 0, z: 0 }, yaw: 0, pitch: 0, crouched: false, grounded: true, climb: null, alive: true, weapon: 'rifle', reloading: false, ...over,
}) as PlayerSnapshot;

const barrelOf = (root: THREE.Object3D, gun: string) => {
  root.updateMatrixWorld(true);
  let held: THREE.Object3D | undefined;
  root.traverse((o) => { if (o.userData.gun === gun) held = o; });
  return new THREE.Vector3(0, 0, -1).applyQuaternion(held!.getWorldQuaternion(new THREE.Quaternion()));
};

it('still points the gun ahead after switching in the middle of a reload', () => {
  const soldier = createSoldierFactory(stubAssets())(0);
  const run = (p: PlayerSnapshot) => { for (let i = 0; i < 30; i++) soldier.update(p, 1 / 30); };
  run(player({}));
  run(player({ reloading: true }));
  expect(Math.abs(barrelOf(soldier.root, 'rifle').y)).toBeGreaterThan(0.9); // the hand really is turned by the reload
  run(player({ weapon: 'pistol' }));
  expect(barrelOf(soldier.root, 'pistol').z).toBeCloseTo(-1);
});

it('plays on a bot that reloads in a match', async () => {
  const map = PLAY_MAPS[0]!;
  const match = botMatch(map, await createMover(map));
  match.crew.fill(0);
  const reloadingBot = () => match.players().find((p) => p.alive && p.reloading && !p.climb);
  for (let second = 0; second < 180 && !reloadingBot(); second++) match.run(1);
  const bot = reloadingBot()!;
  expect(bot.id).toMatch(/^bot:/);
  const soldier = createSoldierFactory(stubAssets())(0);
  for (let i = 0; i < 30; i++) soldier.update({ ...bot, reloading: false }, 1 / 30);
  expect(barrelOf(soldier.root, bot.weapon).y).toBeCloseTo(0);
  for (let i = 0; i < 30; i++) soldier.update(bot, 1 / 30);
  expect(Math.abs(barrelOf(soldier.root, bot.weapon).y)).toBeGreaterThan(0.9);
});
