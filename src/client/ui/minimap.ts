/** Top-down map that shows the level and only you. It turns with you. */
import type { MapDef } from '../../core/types';

const SCALE = 1.6; // pixels per metre

export function createMinimap(canvas: HTMLCanvasElement, map: MapDef) {
  const g = canvas.getContext('2d')!;
  const solid = map.boxes.filter((b) => b.center.y + b.size.y / 2 > 0.1 && b.center.y - b.size.y / 2 < 2.5);
  const size = canvas.width;

  return function draw(x: number, z: number, yaw: number): void {
    g.clearRect(0, 0, size, size);
    g.save();
    g.beginPath();
    g.arc(size / 2, size / 2, size / 2 - 1, 0, Math.PI * 2);
    g.clip();
    g.fillStyle = 'rgba(12,18,24,0.72)';
    g.fillRect(0, 0, size, size);
    g.translate(size / 2, size / 2);
    g.rotate(yaw);
    g.scale(SCALE, SCALE);
    g.translate(-x, -z);
    g.fillStyle = 'rgba(190,205,215,0.75)';
    const reach = size / SCALE;
    for (const b of solid) {
      if (Math.abs(b.center.x - x) > reach || Math.abs(b.center.z - z) > reach) continue;
      g.fillRect(b.center.x - b.size.x / 2, b.center.z - b.size.z / 2, b.size.x, b.size.z);
    }
    g.restore();
    g.fillStyle = '#ffb321';
    g.beginPath();
    g.moveTo(size / 2, size / 2 - 8);
    g.lineTo(size / 2 + 5, size / 2 + 6);
    g.lineTo(size / 2 - 5, size / 2 + 6);
    g.fill();
  };
}
