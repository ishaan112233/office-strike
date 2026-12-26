/**
 * The map behind the menu: the one picked, turning slowly. One canvas and one graphics context serve
 * every map, so switching leaves nothing behind.
 */
import * as THREE from 'three';
import type { MapDef } from '../../core/types';
import { createFrameGate } from '../frameGate';
import type { Assets } from '../scene/assets';
import { createGl, fitToCanvas } from '../scene/gl';
import { loadLook } from '../scene/look';
import { createWorld, themeOf } from '../scene/world';
import { RESTING_FPS } from '../settings';
import { disposeScene } from './disposeScene';
import { findOrbit, type Orbit } from './orbit';

/** a quick run down the list builds only the map it stops on */
const SETTLE_MS = 150;
/** radians a second */
const TURN = 0.04;

interface Shown { id: string; world: ReturnType<typeof createWorld>; orbit: Orbit }

export function createMapPreview(assets: Assets, quality: 'high' | 'low') {
  const canvas = document.createElement('canvas');
  canvas.id = 'backdrop';
  document.body.prepend(canvas);
  const gl = createGl(canvas, quality);
  const camera = new THREE.PerspectiveCamera(60, 1, 0.08, 1200);
  const due = createFrameGate();
  let shown: Shown | null = null;
  let wanted = '';
  let resting = false;
  let stopped = false;
  let settle: ReturnType<typeof setTimeout> | undefined;
  let building = Promise.resolve(); // one map at a time
  let drawn = performance.now();

  const stale = (map: MapDef) => stopped || map.id !== wanted;

  function place(orbit: Orbit, seconds: number): void {
    const angle = seconds * TURN;
    camera.position.set(Math.sin(angle) * orbit.radius, orbit.height, Math.cos(angle) * orbit.radius);
    camera.lookAt(0, 3, 0);
    fitToCanvas(gl, camera);
  }

  async function build(map: MapDef): Promise<void> {
    const look = await loadLook(themeOf(map).sky);
    if (stale(map) || map.id === shown?.id) return;
    // the last picture stays on the canvas until the new map is ready to draw
    if (shown) disposeScene(shown.world.scene);
    shown = null;
    const world = createWorld(map, look, assets.props, quality === 'high');
    const orbit = findOrbit(map.boxes);
    place(orbit, performance.now() / 1000);
    world.look(camera);
    await gl.compileAsync(world.scene, camera); // so the menu is not held up while shaders are made
    if (stale(map)) return disposeScene(world.scene);
    shown = { id: map.id, world, orbit };
  }

  function frame(now: number): void {
    if (stopped) return;
    requestAnimationFrame(frame);
    if (!shown || resting || !due(now, RESTING_FPS)) return;
    const dt = Math.min(0.1, (now - drawn) / 1000);
    drawn = now;
    place(shown.orbit, now / 1000);
    shown.world.look(camera);
    // shadows stay over the middle
    shown.world.follow(camera, dt, [], '', camera.position.clone().multiplyScalar(0.4));
    gl.clear();
    gl.render(shown.world.scene, camera);
  }
  requestAnimationFrame(frame);

  if (import.meta.env.DEV || import.meta.env.MODE === 'e2e') {
    Object.assign(window, { __preview: () => ({ map: shown?.id, ...gl.info.memory }) });
  }

  return {
    show(map: MapDef): void {
      wanted = map.id;
      clearTimeout(settle);
      // the first map is wanted at once
      settle = setTimeout(() => {
        building = building.then(() => build(map)).catch((error: unknown) => console.warn(error));
      }, shown ? SETTLE_MS : 0);
    },
    /** no drawing while something more urgent is going on */
    rest(on: boolean): void {
      resting = on;
    },
    stop(): void {
      stopped = true;
      clearTimeout(settle);
      canvas.remove();
      // a map still being built must finish first: three.js cannot drop shaders it is waiting for
      void building.then(() => {
        if (shown) disposeScene(shown.world.scene);
        gl.dispose();
        gl.forceContextLoss();
      });
    },
  };
}
export type MapPreview = ReturnType<typeof createMapPreview>;
