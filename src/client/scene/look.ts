/** Photo textures and skies (CC0, see LICENSES.md), loaded once and shared by all materials. */
import * as THREE from 'three';
import { HDRLoader } from 'three/examples/jsm/loaders/HDRLoader.js';

export const SURFACES = ['asphalt', 'concrete', 'wall', 'plate', 'ribbed', 'planks', 'soil', 'grass', 'rubble', 'rust', 'brick'] as const;
export type SurfaceName = (typeof SURFACES)[number];
export type SkyName = 'day' | 'afternoon' | 'overcast';

interface Maps { map: THREE.Texture; normal: THREE.Texture; arm: THREE.Texture }
export interface Look {
  /** a material with colour, bumps, shine and shading taken from real photos */
  material(name: SurfaceName, params?: THREE.MeshStandardMaterialParameters): THREE.MeshStandardMaterial;
  sky: THREE.DataTexture;
  /** direction towards the sun in that sky */
  sunDirection: THREE.Vector3;
}

const surfaces = new Map<SurfaceName, Promise<Maps>>();
const skies = new Map<SkyName, Promise<THREE.DataTexture>>();

async function texture(url: string, color: boolean): Promise<THREE.Texture> {
  const t = await new THREE.TextureLoader().loadAsync(url);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = color ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  t.anisotropy = 8;
  return t;
}

function surface(name: SurfaceName): Promise<Maps> {
  let found = surfaces.get(name);
  if (!found) {
    const at = (kind: string) => `/assets/surfaces/${name}_${kind}.jpg`;
    found = Promise.all([texture(at('diff'), true), texture(at('nor'), false), texture(at('arm'), false)])
      .then(([map, normal, arm]) => ({ map, normal, arm }))
      .catch((error: unknown) => {
        surfaces.delete(name); // so the next try downloads it again
        throw error;
      });
    surfaces.set(name, found);
  }
  return found;
}

function sky(name: SkyName): Promise<THREE.DataTexture> {
  let found = skies.get(name);
  if (!found) {
    found = new HDRLoader().loadAsync(`/assets/skies/${name}.hdr`).then((t) => {
      t.mapping = THREE.EquirectangularReflectionMapping;
      return t;
    }).catch((error: unknown) => {
      skies.delete(name);
      throw error;
    });
    skies.set(name, found);
  }
  return found;
}

/** The brightest spot of the sky, kept high enough that shadows stay readable. */
function findSun(t: THREE.DataTexture): THREE.Vector3 {
  const { width, height, data } = t.image as { width: number; height: number; data: Uint16Array };
  let best = 0;
  let at = 0;
  for (let i = 0; i < (width * height) / 2; i++) {
    const light = THREE.DataUtils.fromHalfFloat(data[i * 4]!) + THREE.DataUtils.fromHalfFloat(data[i * 4 + 1]!);
    if (light > best) [best, at] = [light, i];
  }
  const around = ((at % width) / width - 0.5) * Math.PI * 2;
  const up = Math.max(0.45, (0.5 - Math.floor(at / width) / height) * Math.PI);
  return new THREE.Vector3(Math.cos(around) * Math.cos(up), Math.sin(up), Math.sin(around) * Math.cos(up));
}

export async function loadLook(skyName: SkyName): Promise<Look> {
  const loaded = new Map(await Promise.all(SURFACES.map(async (n) => [n, await surface(n)] as const)));
  const dome = await sky(skyName);
  return {
    sky: dome,
    sunDirection: findSun(dome),
    material(name, params) {
      const { map, normal, arm } = loaded.get(name)!;
      return new THREE.MeshStandardMaterial({ map, normalMap: normal, roughnessMap: arm, aoMap: arm, roughness: 1, metalness: 0, ...params });
    },
  };
}
