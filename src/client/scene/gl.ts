/** A WebGL context set up the way every full view of a map is drawn: the match and the menu's preview. */
import * as THREE from 'three';
import type { ControlMode } from '../device/mode';
import { deviceMode } from '../settings';

export function createGl(canvas: HTMLCanvasElement, quality: 'high' | 'low'): THREE.WebGLRenderer {
  const gl = new THREE.WebGLRenderer({ canvas, antialias: quality === 'high' });
  gl.setPixelRatio(pixelRatio(quality, deviceMode(), devicePixelRatio));
  gl.shadowMap.enabled = quality === 'high';
  gl.shadowMap.type = THREE.PCFShadowMap;
  gl.toneMapping = THREE.ACESFilmicToneMapping;
  gl.toneMappingExposure = 1.05;
  gl.autoClear = false;
  return gl;
}

/**
 * Picture dots per screen point. A phone's screen is small and very fine, so its low setting stays sharper
 * than a laptop's: 0.75 there would look smeared.
 */
export function pixelRatio(quality: 'high' | 'low', mode: ControlMode, screen: number): number {
  if (quality === 'high') return Math.min(screen, 1.5);
  return mode === 'touch' ? Math.min(screen, 1.25) : 0.75;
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
