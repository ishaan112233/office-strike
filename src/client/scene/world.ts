import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { Box, MapDef } from '../../core/types';
import { corrugated, deckPlate, hazard, planks } from './textures';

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

/** Scenery outside the play area: ship hull, sea, harbour cranes and a bridge tower. None of it collides. */
function scenery(half: number): THREE.Group {
  const group = new THREE.Group();
  const solid = (color: number) => new THREE.MeshStandardMaterial({ color, roughness: 0.8, flatShading: true });
  const block = (w: number, h: number, d: number, x: number, y: number, z: number, color: number) => {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), solid(color));
    mesh.position.set(x, y, z);
    group.add(mesh);
  };
  block(half * 2 + 1, 9, half * 2 + 1, 0, -5.6, 0, 0x7a2a22);
  // painted walkway lines along the deck
  for (const x of [-7.6, 7.6]) block(0.22, 0.02, half * 2 - 8, x, 0.012, 0, 0xe3b113);
  for (let z = -half + 8; z < half - 8; z += 9) block(0.18, 0.02, 4, 0, 0.011, z, 0xd9dde0);
  // bridge windows
  for (const y of [6, 12, 18, 24]) for (let x = -12; x <= 12; x += 4) block(2.4, 2, 0.2, x, y, -half - 1.9, 0x2b4a66);
  const sea = new THREE.Mesh(new THREE.PlaneGeometry(6000, 6000), new THREE.MeshStandardMaterial({ color: 0x1d5570, roughness: 0.25, metalness: 0.35 }));
  sea.rotation.x = -Math.PI / 2;
  sea.position.y = -9;
  group.add(sea);
  // bridge tower of the ship
  block(30, 26, 14, 0, 13, -half - 9, 0xe8ecee);
  block(36, 4, 16, 0, 28, -half - 9, 0x22303c);
  block(3, 14, 3, 8, 37, -half - 9, 0xc0392b);
  for (const side of [-1, 1]) {
    for (const z of [-110, -30, 60, 140]) {
      const x = side * (half + 70);
      for (const dz of [-9, 9]) block(3, 60, 3, x, 21, z + dz, 0xd9822b);
      block(70, 4, 6, x - side * 18, 52, z, 0xd9822b);
      block(8, 6, 8, x - side * 40, 47, z, 0x2c3e50);
    }
  }
  return group;
}

function sky(): THREE.Mesh {
  const material = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: { sun: { value: new THREE.Vector3(0.45, 0.65, 0.35).normalize() } },
    vertexShader: 'varying vec3 dir; void main(){ dir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
    fragmentShader: `
      uniform vec3 sun; varying vec3 dir;
      float hash(vec2 p){ return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5453); }
      float noise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f);
        return mix(mix(hash(i), hash(i+vec2(1,0)), f.x), mix(hash(i+vec2(0,1)), hash(i+vec2(1,1)), f.x), f.y); }
      void main(){
        vec3 d = normalize(dir);
        float up = clamp(d.y, 0.0, 1.0);
        vec3 col = mix(vec3(0.78,0.86,0.92), vec3(0.20,0.45,0.78), pow(up, 0.55));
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
  const dome = sky();
  const half = Math.max(...map.boxes.map((b) => Math.abs(b.center.x) + b.size.x / 2));
  scene.add(dome, buildMap(map), scenery(half));
  scene.fog = new THREE.Fog(0xbfd3e0, 180, 700);

  const sun = new THREE.DirectionalLight(0xfff1d6, 2.6);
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
