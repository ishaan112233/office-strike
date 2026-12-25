/**
 * The real objects a map places: cars, barrels, scaffolding and so on.
 * All copies of one model are drawn together, with less detail further away, and only when in view.
 */
import * as THREE from 'three';
import type { MapDef, Prop } from '../../core/types';
import { LEVELS, type Part } from './lod';

const NEAR = 30; // this close they are kept even behind the viewer, so their shadows stay

interface Placed { matrix: THREE.Matrix4; ball: THREE.Sphere }
interface Kind { placed: Placed[]; meshes: THREE.InstancedMesh[][] /* by level */; parts: Part[] }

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

export function buildObjects(map: MapDef, models: Map<string, Part[]>) {
  const group = new THREE.Group();
  const kinds: Kind[] = [];
  for (const id of new Set((map.props ?? []).map((p) => p.model))) {
    const parts = models.get(id);
    if (!parts) throw new Error(`missing model: ${id}`);
    const ball = ballOf(parts);
    const placed = map.props!.filter((p) => p.model === id).map((p) => place(p, ball));
    const meshes = LEVELS.map((_, level) => parts.map((part) => {
      const mesh = new THREE.InstancedMesh(part.levels[level], part.material, placed.length);
      mesh.frustumCulled = false; // each copy is checked here instead
      mesh.castShadow = level === 0;
      mesh.receiveShadow = true;
      mesh.count = 0;
      group.add(mesh);
      return mesh;
    }));
    kinds.push({ placed, meshes, parts });
  }

  const view = new THREE.Frustum();
  const matrix = new THREE.Matrix4();
  return {
    object: group,
    cull(camera: THREE.PerspectiveCamera): void {
      camera.updateMatrixWorld();
      view.setFromProjectionMatrix(matrix.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
      // a scope brings things closer, so they need their detail back
      const zoom = camera.zoom * (Math.tan(THREE.MathUtils.degToRad(37)) / Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)));
      for (const kind of kinds) {
        const counts = LEVELS.map(() => 0);
        for (const { matrix: at, ball } of kind.placed) {
          const distance = camera.position.distanceTo(ball.center) - ball.radius;
          if (distance > NEAR && !view.intersectsSphere(ball)) continue;
          const level = LEVELS.findIndex((l) => distance / Math.max(1, zoom) <= l.within);
          if (level < 0) continue;
          kind.meshes[level]!.forEach((mesh, i) => mesh.setMatrixAt(counts[level]!, matrix.multiplyMatrices(at, kind.parts[i]!.matrix)));
          counts[level]!++;
        }
        kind.meshes.forEach((meshes, level) => {
          for (const mesh of meshes) {
            mesh.count = counts[level]!;
            mesh.visible = mesh.count > 0;
            mesh.instanceMatrix.needsUpdate = true;
          }
        });
      }
    },
  };
}
