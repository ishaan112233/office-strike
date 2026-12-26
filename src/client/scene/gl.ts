/** A WebGL context set up the way every full view of a map is drawn: the match and the menu's preview. */
import * as THREE from 'three';

export function createGl(canvas: HTMLCanvasElement, quality: 'high' | 'low'): THREE.WebGLRenderer {
  const gl = new THREE.WebGLRenderer({ canvas, antialias: quality === 'high' });
  gl.setPixelRatio(quality === 'high' ? Math.min(devicePixelRatio, 1.5) : 0.75);
  gl.shadowMap.enabled = quality === 'high';
  gl.shadowMap.type = THREE.PCFShadowMap;
  gl.toneMapping = THREE.ACESFilmicToneMapping;
  gl.toneMappingExposure = 1.05;
  gl.autoClear = false;
  return gl;
}

/** Keeps the picture the size of its canvas, and returns its width over its height. */
export function fitToCanvas(gl: THREE.WebGLRenderer, camera: THREE.PerspectiveCamera): number {
  const { clientWidth: w, clientHeight: h } = gl.domElement;
  const size = gl.getSize(new THREE.Vector2());
  if (size.x !== w || size.y !== h) gl.setSize(w, h, false);
  camera.aspect = w / Math.max(1, h);
  camera.updateProjectionMatrix();
  return camera.aspect;
}
