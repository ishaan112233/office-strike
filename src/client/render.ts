import * as THREE from 'three';
import { EYE } from '../core/constants';
import type { Body, MapDef, MatchEvent, PlayerSnapshot, Snapshot, Vec3 } from '../core/types';
import type { Assets } from './scene/assets';
import { createEffects } from './scene/effects';
import { createArc } from './scene/arc';
import { createLootBags } from './scene/lootBags';
import { createGrenadeProps, createItemProps } from './scene/props';
import { createSoldierFactory, type Soldier } from './scene/soldier';
import { createViewModel } from './scene/viewModel';
import type { Look } from './scene/look';
import { createWorld } from './scene/world';

export const BASE_FOV = 78;
export interface View {
  me: Body;
  yaw: number;
  pitch: number;
  /** a gun id, a throwable id, or '' for empty hands */
  weapon: string;
  aiming: boolean;
  speed: number;
  /** 0..1 over a reload, null otherwise */
  reload: number | null;
  alive: boolean;
  /** 0..1 while climbing */
  climb: number | null;
  /** where the grenade or item being aimed would fly */
  toss?: Vec3[] | null;
}

export function createRenderer(canvas: HTMLCanvasElement, map: MapDef, assets: Assets, look: Look, quality: 'high' | 'low') {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: quality === 'high' });
  renderer.setPixelRatio(quality === 'high' ? Math.min(devicePixelRatio, 1.5) : 0.75);
  renderer.shadowMap.enabled = quality === 'high';
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.autoClear = false;

  const world = createWorld(map, look, assets.props, quality === 'high');
  const camera = new THREE.PerspectiveCamera(BASE_FOV, 1, 0.08, 1200);
  camera.rotation.order = 'YXZ';
  const gun = createViewModel(assets, quality === 'high');
  if (quality === 'high') {
    gun.scene.environment = look.sky;
    gun.scene.environmentIntensity = 0.5;
  }
  const effects = createEffects(world.scene);
  const arc = createArc(world.scene);
  const syncGrenades = createGrenadeProps(world.scene, assets.grenades);
  const syncBags = createLootBags(world.scene);
  const syncItems = createItemProps(world.scene, assets.items);
  const makeSoldier = createSoldierFactory(assets);
  const soldiers = new Map<string, Soldier>();
  let myId = '';
  let flashAtMuzzle = false;
  /** where the things that move are, for their shadows; and a name for what lies still */
  let flying: Vec3[] = [];
  let lying = '';

  const vector = (v: Vec3) => new THREE.Vector3(v.x, v.y, v.z);
  /** my gun's muzzle, placed in the world */
  const myMuzzle = () => gun.muzzleOffset().applyQuaternion(camera.quaternion).add(camera.position);

  function resize(): number {
    const { clientWidth: w, clientHeight: h } = canvas;
    const size = renderer.getSize(new THREE.Vector2());
    if (size.x !== w || size.y !== h) renderer.setSize(w, h, false);
    camera.aspect = w / Math.max(1, h);
    camera.updateProjectionMatrix();
    return camera.aspect;
  }

  /** returns where the soldiers in sight stand; the others are not drawn at all */
  function syncSoldiers(players: PlayerSnapshot[], dt: number): Vec3[] {
    const seen = new Set<string>();
    const shown: Vec3[] = [];
    for (const [index, p] of players.entries()) {
      if (p.id === myId) continue;
      seen.add(p.id);
      let soldier = soldiers.get(p.id);
      if (!soldier) {
        soldier = makeSoldier(index);
        soldier.root.position.set(p.pos.x, p.pos.y, p.pos.z);
        soldiers.set(p.id, soldier);
        world.scene.add(soldier.root);
      }
      soldier.update(p, dt);
      // wide enough to take in the soldier's shadow and the gun
      soldier.root.visible = world.sight.sees(p.pos.x, p.pos.y + 1, p.pos.z, 4.5);
      if (soldier.root.visible) shown.push(p.pos);
    }
    for (const [id, soldier] of soldiers) {
      if (seen.has(id)) continue;
      world.scene.remove(soldier.root);
      soldier.dispose();
      soldiers.delete(id);
    }
    return shown;
  }

  return {
    camera,
    props(snap: Snapshot): void {
      syncGrenades(snap.grenades);
      syncBags(snap.bags, performance.now() / 1000);
      syncItems(snap.thrown);
      flying = [...snap.grenades, ...snap.thrown.filter((i) => !i.lying)].map((i) => i.pos);
      lying = [...snap.bags.map((b) => `bag${b.id}`), ...snap.thrown.filter((i) => i.lying).map((i) => `item${i.id}`)].join();
    },
    events(events: MatchEvent[]): void {
      if (document.hidden) return; // nothing is drawn, so effects would only pile up
      for (const e of events) {
        if (e.type === 'shot') {
          if (e.by === myId) {
            gun.fire();
            flashAtMuzzle = true;
          } else {
            const shooter = soldiers.get(e.by);
            shooter?.fired();
            effects.flash(shooter?.muzzle() ?? vector(e.pos), 0.6);
          }
        } else if (e.type === 'explode') {
          effects.explode(e.pos, e.kind);
        } else if (e.type === 'impact') {
          const from = e.by === myId ? myMuzzle() : (soldiers.get(e.by)?.muzzle() ?? vector(e.from));
          effects.tracer(from, vector(e.pos));
          if (e.surface !== 'none') effects.impact(e.pos, e.normal, e.surface);
        }
      }
    },
    draw(view: View, players: PlayerSnapshot[], id: string, dt: number): void {
      myId = id;
      const aspect = resize();
      const eye = view.alive ? (view.me.crouched ? EYE.crouch : EYE.stand) : 0.5;
      const y = view.me.pos.y + eye;
      // ease the height, so stairs and crouching do not jolt the view
      const height = Math.abs(camera.position.y - y) > 2 ? y : camera.position.y + (y - camera.position.y) * Math.min(1, dt * 18);
      camera.position.set(view.me.pos.x, height, view.me.pos.z);
      camera.rotation.set(view.pitch, view.yaw, view.alive ? 0 : 0.35);
      const fov = view.aiming ? (view.weapon === 'sniper' ? 18 : 58) : BASE_FOV;
      camera.fov += (fov - camera.fov) * Math.min(1, dt * 14);
      camera.updateProjectionMatrix();

      world.look(camera);
      world.follow(camera, dt, [...syncSoldiers(players, dt), ...flying], lying);
      const scoped = view.aiming && view.weapon === 'sniper';
      gun.update({ ...view, aspect }, dt);
      if (flashAtMuzzle) {
        camera.updateMatrixWorld();
        effects.flash(myMuzzle(), scoped ? 0.01 : 0.16);
        flashAtMuzzle = false;
      }
      effects.update(dt);
      arc.show(view.toss ?? null, view.yaw);
      renderer.clear();
      renderer.render(world.scene, camera);
      if (view.alive && !scoped) {
        renderer.clearDepth();
        renderer.render(gun.scene, gun.camera);
      }
    },
    /** slow flight over the map, behind the main menu */
    flyover(seconds: number, players: PlayerSnapshot[] = [], dt = 0.016): void {
      resize();
      const angle = seconds * 0.04;
      camera.fov = 60;
      camera.position.set(Math.sin(angle) * 62, 17, Math.cos(angle) * 62);
      camera.lookAt(0, 3, 0);
      camera.updateProjectionMatrix();
      world.look(camera);
      // shadows stay over the middle
      world.follow(camera, dt, syncSoldiers(players, dt), lying, camera.position.clone().multiplyScalar(0.4));
      renderer.clear();
      renderer.render(world.scene, camera);
    },
    dispose(): void {
      renderer.dispose();
      // the shared pictures outlive this view, so drop its copies with the context
      if (canvas.id === 'backdrop') renderer.forceContextLoss();
    },
  };
}
export type Renderer = ReturnType<typeof createRenderer>;
