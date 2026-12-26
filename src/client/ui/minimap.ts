/** Top-down map of the level, turning with you. Besides you it shows whoever has just fired. */
import type { MapDef, Vec3 } from '../../core/types';

const SCALE = 1.6; // pixels per metre
const MARK = 5; // radius of a shooter's dot, in pixels

/**
 * Where a place shows on the map, in pixels from its centre. Outside the map it is held on the rim,
 * in the right direction.
 */
export function markAt(me: { x: number; z: number; yaw: number }, place: { x: number; z: number }, pxPerM: number, rimPx: number): { dx: number; dy: number; off: boolean } {
  const x = (place.x - me.x) * pxPerM;
  const z = (place.z - me.z) * pxPerM;
  const sin = Math.sin(me.yaw);
  const cos = Math.cos(me.yaw);
  const far = Math.hypot(x, z);
  const pull = far > rimPx ? rimPx / far : 1;
  // adding 0 turns -0 into 0
  return { dx: (x * cos - z * sin) * pull + 0, dy: (x * sin + z * cos) * pull + 0, off: far > rimPx };
}

/** a red dot, or a red arrow head pointing outwards when the shooter is off the map */
function drawMark(g: CanvasRenderingContext2D, centre: number, { dx, dy, off }: ReturnType<typeof markAt>): void {
  g.save();
  g.translate(centre + dx, centre + dy);
  g.beginPath();
  if (off) {
    g.rotate(Math.atan2(dy, dx));
    g.moveTo(MARK + 2, 0);
    g.lineTo(-MARK, -MARK);
    g.lineTo(-MARK, MARK);
    g.closePath();
  } else g.arc(0, 0, MARK, 0, Math.PI * 2);
  g.fillStyle = '#ff3b2a';
  g.strokeStyle = '#fff';
  g.lineWidth = 1.5;
  g.fill();
  g.stroke();
  g.restore();
}

export function createMinimap(canvas: HTMLCanvasElement, map: MapDef) {
  const g = canvas.getContext('2d')!;
  const solid = map.boxes.filter((b) => b.center.y + b.size.y / 2 > 0.1 && b.center.y - b.size.y / 2 < 2.5);
  const size = canvas.width;

  return function draw(x: number, z: number, yaw: number, shooters: Vec3[] = []): void {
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
    for (const shooter of shooters) drawMark(g, size / 2, markAt({ x, z, yaw }, shooter, SCALE, size / 2 - MARK - 3));
  };
}
