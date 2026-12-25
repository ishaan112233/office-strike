import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { Box, MapDef } from '../../core/types';
import { buildDecor } from './decor';
import { asphalt, corrugated, deckPlate, facade, hazard, planks, speckled } from './textures';
import { themes } from './themes';
import type { Theme } from './themes/types';

interface Style { material: THREE.MeshStandardMaterial; tile: number; shape?: (b: Box) => THREE.BufferGeometry }

function styles(): Record<string, Style> {
  const make = (p: THREE.MeshStandardMaterialParameters) => new THREE.MeshStandardMaterial({ roughness: 0.75, metalness: 0.2, ...p });
  return {
    container: { material: make({ map: corrugated(), vertexColors: true, emissive: 0x141414 }), tile: 1.2 },
    deck: { material: make({ map: deckPlate(), roughness: 0.9 }), tile: 6 },
    crate: { material: make({ map: planks(), metalness: 0 }), tile: 0 },
    stairs: { material: make({ map: deckPlate(), color: 0xaab0b5 }), tile: 1.5 },
    rail: { material: make({ color: 0xd8dde0 }), tile: 1 },
    crane: { material: make({ map: hazard() }), tile: 1.6 },
    barrel: {
      material: make({ vertexColors: true, metalness: 0.5, roughness: 0.45 }),
      tile: 0,
      shape: (b) => new THREE.CylinderGeometry(b.size.x / 2, b.size.x / 2, b.size.y, 14),
    },
    dirt: { material: make({ map: speckled('#8a6f4e', '#3f2f1e', '#c2a57a', '#5e4a32'), roughness: 1, metalness: 0 }), tile: 9 },
    sand: { material: make({ map: speckled('#c9a86a', '#7a5f34', '#ecd49b', '#b08d52'), roughness: 1, metalness: 0 }), tile: 4 },
    concrete: { material: make({ map: speckled('#a9a7a0', '#56554f', '#d8d6cf', '#8d8a80'), metalness: 0 }), tile: 4 },
    rubble: { material: make({ map: speckled('#8f8679', '#3c362d', '#c5beb0', '#55663a'), metalness: 0 }), tile: 2.5 },
    street: { material: make({ map: asphalt(), roughness: 0.95, metalness: 0 }), tile: 12 },
    building: { material: make({ map: facade(), vertexColors: true, metalness: 0 }), tile: 3 },
    beam: { material: make({ color: 0xc8622a, metalness: 0.5, roughness: 0.55 }), tile: 2 },
    fence: { material: make({ map: corrugated(), color: 0x8c9aa3 }), tile: 1.2 },
    pipe: {
      material: make({ color: 0x9aa3a8, metalness: 0.6, roughness: 0.4 }),
      tile: 0,
      shape: (b) => new THREE.CylinderGeometry(b.size.y / 2, b.size.y / 2, b.size.x, 12).rotateZ(Math.PI / 2),
    },
    car: { material: make({ vertexColors: true, metalness: 0.55, roughness: 0.4 }), tile: 0 },
    trunk: { material: make({ color: 0x5b4331, metalness: 0 }), tile: 1 },
    default: { material: make({ color: 0x8a7a62 }), tile: 2 },
  };
}

/** A box whose texture repeats by real size, so large and small faces look alike. */
function boxGeometry({ size }: Box, tile: number): THREE.BufferGeometry {
  const g = new THREE.BoxGeometry(size.x, size.y, size.z);
  if (!tile) return g; // crates stretch one picture over each face
  const faces = [[size.z, size.y], [size.z, size.y], [size.x, size.z], [size.x, size.z], [size.x, size.y], [size.x, size.y]];
  const uv = g.getAttribute('uv') as THREE.BufferAttribute;
  for (let i = 0; i < uv.count; i++) {
    const [w, h] = faces[Math.floor(i / 4)]!;
    uv.setXY(i, (uv.getX(i) * w!) / tile, (uv.getY(i) * h!) / tile);
  }
  return g;
}

function tint(g: THREE.BufferGeometry, color: number): void {
  const c = new THREE.Color(color);
  const count = g.getAttribute('position').count;
  const data = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) data.set([c.r, c.g, c.b], i * 3);
  g.setAttribute('color', new THREE.BufferAttribute(data, 3));
}

/** Steel frames and top rails, drawn only, so containers read as containers. */
function containerTrim(b: Box): THREE.BufferGeometry[] {
  const { x, y, z } = b.size;
  const bar = 0.14;
  const out: THREE.BufferGeometry[] = [];
  const add = (w: number, h: number, d: number, px: number, py: number, pz: number) =>
    out.push(new THREE.BoxGeometry(w, h, d).translate(b.center.x + px, b.center.y + py, b.center.z + pz));
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) add(bar, y, bar, (sx * x) / 2, 0, (sz * z) / 2);
  for (const sy of [-1, 1]) {
    for (const s of [-1, 1]) {
      add(x, bar, bar, 0, (sy * y) / 2, (s * z) / 2);
      add(bar, bar, z, (s * x) / 2, (sy * y) / 2, 0);
    }
  }
  // door locking bars on one short end
  const alongX = x > z;
  for (const k of [-0.55, -0.2, 0.2, 0.55]) {
    if (alongX) add(0.06, y - 0.3, 0.06, x / 2 + 0.04, 0, (k * z) / 1.4);
    else add(0.06, y - 0.3, 0.06, (k * x) / 1.4, 0, z / 2 + 0.04);
  }
  return out;
}

/** Windows on the cabin, wheels under the body. */
function carTrim(b: Box): THREE.BufferGeometry[] {
  const { x, y, z } = b.size;
  const at = (g: THREE.BufferGeometry, px: number, py: number, pz: number) => g.translate(b.center.x + px, b.center.y + py, b.center.z + pz);
  if (b.center.y > 0.9) return [at(new THREE.BoxGeometry(x * 0.86, y * 0.62, z + 0.04), 0, 0.02, 0), at(new THREE.BoxGeometry(x + 0.04, y * 0.62, z * 0.8), 0, 0.02, 0)];
  const wheel = () => new THREE.CylinderGeometry(0.36, 0.36, 0.3, 12).rotateX(Math.PI / 2);
  return [-1, 1].flatMap((sx) => [-1, 1].map((sz) => at(wheel(), sx * x * 0.32, -y / 2 + 0.34, (sz * z) / 2)));
}

function buildMap(map: MapDef): THREE.Group {
  const table = styles();
  const batches = new Map<string, THREE.BufferGeometry[]>();
  const trim: THREE.BufferGeometry[] = [];
  const push = (key: string, g: THREE.BufferGeometry) => batches.set(key, [...(batches.get(key) ?? []), g]);

  for (const b of map.boxes) {
    const key = b.kind && table[b.kind] ? b.kind : 'default';
    const style = table[key]!;
    const g = style.shape?.(b) ?? boxGeometry(b, style.tile);
    g.translate(b.center.x, b.center.y, b.center.z);
    if (style.material.vertexColors) tint(g, b.color ?? 0xffffff);
    push(key, g);
    if (b.kind === 'container') trim.push(...containerTrim(b));
    if (b.kind === 'car') trim.push(...carTrim(b));
  }

  const group = new THREE.Group();
  const addMesh = (parts: THREE.BufferGeometry[], material: THREE.Material) => {
    const mesh = new THREE.Mesh(mergeGeometries(parts), material);
    mesh.castShadow = mesh.receiveShadow = true;
    group.add(mesh);
  };
  for (const [key, parts] of batches) addMesh(parts, table[key]!.material);
  if (trim.length) addMesh(trim, new THREE.MeshStandardMaterial({ color: 0x2b2f33, metalness: 0.5, roughness: 0.6 }));
  return group;
}

function sky({ top, horizon }: Theme['sky']): THREE.Mesh {
  const material = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      sun: { value: new THREE.Vector3(0.45, 0.65, 0.35).normalize() },
      top: { value: new THREE.Vector3(...top) },
      horizon: { value: new THREE.Vector3(...horizon) },
    },
    vertexShader: 'varying vec3 dir; void main(){ dir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
    fragmentShader: `
      uniform vec3 sun; uniform vec3 top; uniform vec3 horizon; varying vec3 dir;
      float hash(vec2 p){ return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5453); }
      float noise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f);
        return mix(mix(hash(i), hash(i+vec2(1,0)), f.x), mix(hash(i+vec2(0,1)), hash(i+vec2(1,1)), f.x), f.y); }
      void main(){
        vec3 d = normalize(dir);
        float up = clamp(d.y, 0.0, 1.0);
        vec3 col = mix(horizon, top, pow(up, 0.55));
        vec2 p = d.xz / (d.y + 0.12) * 1.6;
        float cloud = noise(p) * 0.55 + noise(p*2.3) * 0.3 + noise(p*5.1) * 0.15;
        col = mix(col, vec3(0.97), smoothstep(0.52, 0.8, cloud) * smoothstep(0.02, 0.2, d.y));
        col += vec3(1.0,0.9,0.7) * pow(max(dot(d, sun), 0.0), 600.0) * 2.0;
        gl_FragColor = vec4(col, 1.0);
        #include <colorspace_fragment>
      }`,
  });
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(900, 32, 16), material);
  mesh.frustumCulled = false;
  return mesh;
}

export function createWorld(map: MapDef, shadows: boolean) {
  const scene = new THREE.Scene();
  const theme = themes[map.theme ?? 'cargo'] ?? themes.cargo!;
  const dome = sky(theme.sky);
  const half = Math.max(...map.boxes.map((b) => Math.abs(b.center.x) + b.size.x / 2));
  scene.add(dome, buildMap(map), theme.scenery(half), buildDecor(map.decor ?? []));
  scene.fog = new THREE.Fog(theme.fog.color, theme.fog.near, theme.fog.far);

  const sun = new THREE.DirectionalLight(theme.sun, 2.6);
  sun.castShadow = shadows;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -45, right: 45, top: 45, bottom: -45, near: 1, far: 220 });
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.04;
  scene.add(sun, sun.target, new THREE.HemisphereLight(0xcfe3f5, 0x8a745c, 1.7));

  return {
    scene,
    /** keeps shadows sharp around the viewer */
    follow(x: number, z: number): void {
      dome.position.set(x, 0, z);
      sun.target.position.set(x, 0, z);
      sun.position.set(x + 45, 65, z + 35);
    },
  };
}
