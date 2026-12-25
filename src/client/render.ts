import * as THREE from 'three';
import { EYE, HEAD_RADIUS, HEIGHT, PLAYER_RADIUS } from '../core/constants';
import type { Body, MapDef, PlayerSnapshot } from '../core/types';

/** Geometries and materials are made once and shared, so respawns do not use more memory. */
function createPlayerFactory(): () => THREE.Group {
  const bodyHeight = HEIGHT.stand - 2 * HEAD_RADIUS;
  const bodyShape = new THREE.CapsuleGeometry(PLAYER_RADIUS, bodyHeight - 2 * PLAYER_RADIUS);
  const headShape = new THREE.SphereGeometry(HEAD_RADIUS);
  const gunShape = new THREE.BoxGeometry(0.1, 0.12, 0.8);
  const shirt = new THREE.MeshLambertMaterial({ color: 0xc2703d });
  const skin = new THREE.MeshLambertMaterial({ color: 0xe8c39e });
  const metal = new THREE.MeshLambertMaterial({ color: 0x222222 });

  return () => {
    const group = new THREE.Group();
    const body = new THREE.Mesh(bodyShape, shirt);
    body.position.y = bodyHeight / 2;
    const head = new THREE.Mesh(headShape, skin);
    head.position.y = HEIGHT.stand - HEAD_RADIUS;
    const gun = new THREE.Mesh(gunShape, metal);
    gun.position.set(0.25, 1.2, -0.5);
    group.add(body, head, gun);
    return group;
  };
}

export function createRenderer(canvas: HTMLCanvasElement, map: MapDef) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x9ec9e8);
  const camera = new THREE.PerspectiveCamera(80, 1, 0.05, 1000);
  camera.rotation.order = 'YXZ';
  const sun = new THREE.DirectionalLight(0xffffff, 1.8);
  sun.position.set(30, 60, 20);
  scene.add(sun, new THREE.HemisphereLight(0xffffff, 0x886644, 1.2));

  map.boxes.forEach((b, i) => {
    const mesh = new THREE.Mesh(
      new THREE.BoxGeometry(b.size.x, b.size.y, b.size.z),
      new THREE.MeshLambertMaterial({ color: i === 0 ? 0xb9a27c : 0x7a6a55 }),
    );
    mesh.position.set(b.center.x, b.center.y, b.center.z);
    scene.add(mesh);
  });

  const playerModel = createPlayerFactory();
  const others = new Map<string, THREE.Group>();

  return {
    draw(me: Body, yaw: number, pitch: number, players: PlayerSnapshot[], myId: string): void {
      const { clientWidth: w, clientHeight: h } = canvas;
      if (canvas.width !== w || canvas.height !== h) {
        renderer.setSize(w, h, false);
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
      }
      camera.position.set(me.pos.x, me.pos.y + (me.crouched ? EYE.crouch : EYE.stand), me.pos.z);
      camera.rotation.set(pitch, yaw, 0);

      const seen = new Set<string>();
      for (const p of players) {
        if (p.id === myId || !p.alive) continue;
        seen.add(p.id);
        let model = others.get(p.id);
        if (!model) {
          model = playerModel();
          others.set(p.id, model);
          scene.add(model);
        }
        model.position.set(p.pos.x, p.pos.y, p.pos.z);
        model.rotation.y = p.yaw;
        model.scale.y = p.crouched ? HEIGHT.crouch / HEIGHT.stand : 1;
      }
      for (const [id, model] of others) {
        if (!seen.has(id)) {
          scene.remove(model);
          others.delete(id);
        }
      }
      renderer.render(scene, camera);
    },
  };
}
