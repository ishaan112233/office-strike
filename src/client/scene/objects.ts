/**
 * The real objects a map places: cars, barrels, scaffolding and so on.
 * All copies of one model are drawn together, with less detail further away, and only when in view.
 * Their shadows come from lighter shapes that are never drawn themselves.
 */
import * as THREE from 'three';
import type { MapDef, Prop } from '../../core/types';
import { LEVELS, type Part } from './lod';
import { SHADOW_LAYER } from './shadowKeeper';

interface Placed { matrix: THREE.Matrix4; ball: THREE.Sphere }
interface Kind { placed: Placed[]; meshes: THREE.InstancedMesh[][] /* by level */; casters: THREE.InstancedMesh[]; parts: Part[] }

function ballOf(parts: Part[]): THREE.Sphere {
  const box = new THREE.Box3();
  for (const p of parts) {
    p.levels[0]!.computeBoundingBox();
    box.union(p.levels[0]!.boundingBox!.clone().applyMatrix4(p.matrix));
  }
  return box.getBoundingSphere(new THREE.Sphere());
}

function place(p: Prop, ball: THREE.Sphere): Placed {
  const matrix = new THREE.Matrix4().makeRotationY((p.turn * Math.PI) / 2).setPosition(p.pos.x, p.pos.y, p.pos.z);
  return { matrix, ball: ball.clone().applyMatrix4(matrix) };
}

/** one instanced mesh that is filled each time with the copies worth drawing */
function copies(geometry: THREE.BufferGeometry, material: Part['material'], most: number): THREE.InstancedMesh {
  const mesh = new THREE.InstancedMesh(geometry, material, most);
  mesh.frustumCulled = false; // each copy is checked here instead
  mesh.count = 0;
  return mesh;
}

function show(mesh: THREE.InstancedMesh, count: number): void {
  mesh.count = count;
  mesh.visible = count > 0;
  mesh.instanceMatrix.needsUpdate = true;
}

export function buildObjects(map: MapDef, models: Map<string, Part[]>, shadows: boolean) {
  const group = new THREE.Group();
  const kinds: Kind[] = [];
  for (const id of new Set((map.props ?? []).map((p) => p.model))) {
    const parts = models.get(id);
    if (!parts) throw new Error(`missing model: ${id}`);
    const ball = ballOf(parts);
    const placed = map.props!.filter((p) => p.model === id).map((p) => place(p, ball));
    const meshes = LEVELS.map((_, level) => parts.map((part) => {
      const mesh = copies(part.levels[level]!, part.material, placed.length);
      mesh.receiveShadow = true;
      group.add(mesh);
      return mesh;
    }));
    const casters = !shadows ? [] : parts.map((part) => {
      const mesh = copies(part.caster, part.material, placed.length);
      mesh.castShadow = true;
      mesh.layers.set(SHADOW_LAYER);
      group.add(mesh);
      return mesh;
    });
    kinds.push({ placed, meshes, casters, parts });
  }

  const matrix = new THREE.Matrix4();
  const set = (mesh: THREE.InstancedMesh, i: number, at: THREE.Matrix4, part: Part) => mesh.setMatrixAt(i, matrix.multiplyMatrices(at, part.matrix));
  return {
    object: group,
    cull(camera: THREE.PerspectiveCamera, view: THREE.Frustum): void {
      // a scope brings things closer, so they need their detail back
      const zoom = camera.zoom * (Math.tan(THREE.MathUtils.degToRad(37)) / Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)));
      for (const kind of kinds) {
        const counts = LEVELS.map(() => 0);
        for (const { matrix: at, ball } of kind.placed) {
          if (!view.intersectsSphere(ball)) continue;
          const distance = camera.position.distanceTo(ball.center) - ball.radius;
          const level = LEVELS.findIndex((l) => distance / Math.max(1, zoom) <= l.within);
          if (level < 0) continue;
          kind.meshes[level]!.forEach((mesh, i) => set(mesh, counts[level]!, at, kind.parts[i]!));
          counts[level]!++;
        }
        kind.meshes.forEach((meshes, level) => { for (const mesh of meshes) show(mesh, counts[level]!); });
      }
    },
    /** picks what can throw a shadow into the patch the shadow map covers */
    cast(patch: THREE.Frustum): void {
      for (const kind of kinds) {
        if (!kind.casters.length) continue;
        let count = 0;
        for (const { matrix: at, ball } of kind.placed) {
          if (!patch.intersectsSphere(ball)) continue;
          kind.casters.forEach((mesh, i) => set(mesh, count, at, kind.parts[i]!));
          count++;
        }
        for (const mesh of kind.casters) show(mesh, count);
      }
    },
  };
}
