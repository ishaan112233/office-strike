/**
 * Blurs the picture outside a scope's circle. It copies the finished frame, blurs the copy at a quarter
 * of its size and lays that over the outside, so nothing is drawn twice. Nothing is made until the first
 * look through a scope, and it costs nothing while no scope is up.
 */
import * as THREE from 'three';

const SHRINK = 4;
/** how bright the blurred surround is, against 1 inside the circle */
const DIM = 0.72;

const vertex = 'varying vec2 at; void main() { at = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';
/** four taps between texels, so that shrinking does not skip any */
const shrink = `uniform sampler2D map; uniform vec2 texel; varying vec2 at;
void main() {
  gl_FragColor = 0.25 * (texture2D(map, at + texel * vec2(-1.0, -1.0)) + texture2D(map, at + texel * vec2(1.0, -1.0))
    + texture2D(map, at + texel * vec2(-1.0, 1.0)) + texture2D(map, at + texel * vec2(1.0, 1.0)));
}`;
/** a soft blur along one direction: five reads that stand for nine */
const soften = `uniform sampler2D map; uniform vec2 texel; varying vec2 at;
void main() {
  vec4 sum = texture2D(map, at) * 0.227027;
  sum += (texture2D(map, at + texel * 1.384615) + texture2D(map, at - texel * 1.384615)) * 0.316216;
  sum += (texture2D(map, at + texel * 3.230769) + texture2D(map, at - texel * 3.230769)) * 0.070270;
  gl_FragColor = sum;
}`;
const surround = `uniform sampler2D map; uniform vec2 centre; uniform float radius; uniform float dim; varying vec2 at;
void main() {
  float outside = smoothstep(radius - 3.0, radius + 3.0, distance(gl_FragCoord.xy, centre));
  if (outside <= 0.0) discard;
  gl_FragColor = vec4(texture2D(map, at).rgb * dim, outside);
}`;

/** these shaders pass colours through as they are: the frame they read is already finished */
function pass(fragmentShader: string, uniforms: Record<string, THREE.IUniform>, transparent = false): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({ vertexShader: vertex, fragmentShader, uniforms, transparent, depthTest: false, depthWrite: false });
}

function createPasses() {
  const shrunk = pass(shrink, { map: { value: null }, texel: { value: new THREE.Vector2() } });
  const blurred = pass(soften, { map: { value: null }, texel: { value: new THREE.Vector2() } });
  const laid = pass(surround, { map: { value: null }, centre: { value: new THREE.Vector2() }, radius: { value: 0 }, dim: { value: DIM } }, true);
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), shrunk);
  quad.frustumCulled = false;
  const scene = new THREE.Scene();
  scene.add(quad);
  const options = { depthBuffer: false, stencilBuffer: false };
  const small = [new THREE.WebGLRenderTarget(1, 1, options), new THREE.WebGLRenderTarget(1, 1, options)] as const;
  return { shrunk, blurred, laid, quad, scene, camera: new THREE.OrthographicCamera(), small };
}

export function createScopeBlur(gl: THREE.WebGLRenderer) {
  let passes: ReturnType<typeof createPasses> | null = null;
  let frame: THREE.FramebufferTexture | null = null;
  const size = new THREE.Vector2();

  return {
    /** call after the world is drawn; `radius` is the circle left sharp, as a share of the shorter side */
    draw(radius: number): void {
      passes ??= createPasses();
      const { shrunk, blurred, laid, quad, scene, camera, small } = passes;
      gl.getDrawingBufferSize(size);
      if (!frame || frame.image.width !== size.x || frame.image.height !== size.y) {
        frame?.dispose();
        frame = new THREE.FramebufferTexture(size.x, size.y);
        frame.minFilter = frame.magFilter = THREE.LinearFilter;
        for (const target of small) target.setSize(Math.ceil(size.x / SHRINK), Math.ceil(size.y / SHRINK));
      }
      gl.copyFramebufferToTexture(frame);
      const [a, b] = small;
      const run = (material: THREE.ShaderMaterial, map: THREE.Texture, to: THREE.WebGLRenderTarget | null) => {
        material.uniforms.map!.value = map;
        quad.material = material;
        gl.setRenderTarget(to);
        gl.render(scene, camera);
      };
      shrunk.uniforms.texel!.value.set(1 / size.x, 1 / size.y);
      run(shrunk, frame, a);
      const step = blurred.uniforms.texel!.value as THREE.Vector2;
      for (const spread of [1, 1.6]) {
        step.set(spread / a.width, 0);
        run(blurred, a.texture, b);
        step.set(0, spread / a.height);
        run(blurred, b.texture, a);
      }
      laid.uniforms.centre!.value.set(size.x / 2, size.y / 2);
      laid.uniforms.radius!.value = radius * Math.min(size.x, size.y);
      run(laid, a.texture, null);
    },
    dispose(): void {
      frame?.dispose();
      for (const target of passes?.small ?? []) target.dispose();
    },
  };
}
