/** Darkens the foot of every upright surface, where real walls collect dirt and lose light. */
import type * as THREE from 'three';

export function groundShade<T extends THREE.Material>(material: T): T {
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying float vGround;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        vec4 groundWorld = modelMatrix * vec4(transformed, 1.0);
        vec3 groundNormal = normalize(mat3(modelMatrix) * objectNormal);
        vGround = groundNormal.y > 0.5 ? 100.0 : groundWorld.y;`);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying float vGround;')
      .replace('#include <map_fragment>', '#include <map_fragment>\n diffuseColor.rgb *= mix(0.55, 1.0, smoothstep(0.0, 1.4, vGround));');
  };
  return material;
}
