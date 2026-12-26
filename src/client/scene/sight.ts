import * as THREE from 'three';

/** What the camera can see in this frame. */
export function createSight() {
  const view = new THREE.Frustum();
  const matrix = new THREE.Matrix4();
  const ball = new THREE.Sphere();
  return {
    view,
    look(camera: THREE.Camera): void {
      camera.updateMatrixWorld();
      view.setFromProjectionMatrix(matrix.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
    },
    /** true when any part of a ball round this point is in view */
    sees(x: number, y: number, z: number, radius: number): boolean {
      ball.center.set(x, y, z);
      ball.radius = radius;
      return view.intersectsSphere(ball);
    },
  };
}
export type Sight = ReturnType<typeof createSight>;
