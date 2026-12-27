/**
 * Shrinks a model's textures as it is loaded. Phones have far less memory than laptops and show the game
 * on a small screen, where half the detail cannot be told apart.
 */
import * as THREE from 'three';

type Picture = HTMLImageElement | ImageBitmap | HTMLCanvasElement;

export function cappedSize(width: number, height: number, max: number): { width: number; height: number } | null {
  const over = Math.max(width, height) / max;
  if (over <= 1) return null;
  return { width: Math.max(1, Math.round(width / over)), height: Math.max(1, Math.round(height / over)) };
}

function shrunk(image: Picture, max: number): HTMLCanvasElement | null {
  const size = cappedSize(image.width, image.height, max);
  if (!size) return null;
  const canvas = Object.assign(document.createElement('canvas'), size);
  canvas.getContext('2d')!.drawImage(image, 0, 0, size.width, size.height);
  return canvas;
}

export function capTextures(root: THREE.Object3D, max: number): void {
  const done = new Set<THREE.Texture["source"]>();
  root.traverse((o) => {
    if (!(o instanceof THREE.Mesh)) return;
    for (const material of [o.material].flat()) {
      for (const value of Object.values(material)) {
        if (!(value instanceof THREE.Texture) || done.has(value.source)) continue;
        done.add(value.source); // textures that share a picture share the smaller one
        const image = value.image as Picture | undefined;
        const small = image && shrunk(image, max);
        if (!small) continue;
        value.source.data = small;
        value.needsUpdate = true;
        if (image instanceof ImageBitmap) image.close();
      }
    }
  });
}
