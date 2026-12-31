/** Top-down map of the level, turning with you. Besides you it shows whoever has just fired, and where a bazooka lies. */
import type { MapDef, Vec3 } from '../../core/types';

export interface Shooter { pos: Vec3; yaw: number }

const SCALE = 1.6; // pixels per metre
const MARK = 8; // from the middle of a shooter's triangle to its tip, in pixels

interface Stance { x: number; z: number; yaw: number }
/** `dx`, `dy` from the centre of the map; `turn` is the way it points, clockwise from straight up */
export interface Mark { dx: number; dy: number; turn: number; off: boolean }

/**
 * Where a player shows on the map, in pixels from its centre, and which way they face there. Outside
 * the map they are held on the rim, in the right direction.
 */
export function markAt(me: Stance, them: Stance, pxPerM: number, rimPx: number): Mark {
  const x = (them.x - me.x) * pxPerM;
  const z = (them.z - me.z) * pxPerM;
  const sin = Math.sin(me.yaw);
  const cos = Math.cos(me.yaw);
  const far = Math.hypot(x, z);
  const pull = far > rimPx ? rimPx / far : 1;
  // adding 0 turns -0 into 0
  return { dx: (x * cos - z * sin) * pull + 0, dy: (x * sin + z * cos) * pull + 0, turn: me.yaw - them.yaw, off: far > rimPx };
}

/** a red triangle pointing the way the shooter faces; smaller and fainter when they are off the map */
function drawMark(g: CanvasRenderingContext2D, centre: number, { dx, dy, turn, off }: Mark): void {
  g.save();
  g.translate(centre + dx, centre + dy);
  g.rotate(turn);
  if (off) {
    g.scale(0.75, 0.75);
    g.globalAlpha = 0.65;
  }
  g.beginPath();
  g.moveTo(0, -MARK);
  g.lineTo(MARK * 0.65, MARK * 0.65);
  g.lineTo(-MARK * 0.65, MARK * 0.65);
  g.closePath();
  g.fillStyle = '#ff3b2a';
  g.strokeStyle = '#fff';
  g.lineWidth = 1.5;
  g.fill();
  g.stroke();
  g.restore();
}

/** a green diamond where a bazooka lies; smaller and fainter on the rim when it is off the map */
function drawPickup(g: CanvasRenderingContext2D, centre: number, { dx, dy, off }: Mark): void {
  g.save();
  g.translate(centre + dx, centre + dy);
  g.rotate(Math.PI / 4);
  if (off) {
    g.scale(0.75, 0.75);
    g.globalAlpha = 0.65;
  }
  g.fillStyle = '#5dff7a';
  g.strokeStyle = '#06210c';
  g.lineWidth = 1.5;
  g.fillRect(-4.5, -4.5, 9, 9);
  g.strokeRect(-4.5, -4.5, 9, 9);
  g.restore();
}

export function createMinimap(canvas: HTMLCanvasElement, map: MapDef) {
  const g = canvas.getContext('2d')!;
  const solid = map.boxes.filter((b) => b.center.y + b.size.y / 2 > 0.1 && b.center.y - b.size.y / 2 < 2.5);
  const size = canvas.width;

  return function draw(x: number, z: number, yaw: number, shooters: Shooter[] = [], pickups: Vec3[] = []): void {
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
    for (const at of pickups) drawPickup(g, size / 2, markAt({ x, z, yaw }, { x: at.x, z: at.z, yaw: 0 }, SCALE, size / 2 - 9));
    g.fillStyle = '#ffb321';
    g.beginPath();
    g.moveTo(size / 2, size / 2 - 8);
    g.lineTo(size / 2 + 5, size / 2 + 6);
    g.lineTo(size / 2 - 5, size / 2 + 6);
    g.fill();
    for (const { pos, yaw: facing } of shooters) drawMark(g, size / 2, markAt({ x, z, yaw }, { x: pos.x, z: pos.z, yaw: facing }, SCALE, size / 2 - MARK - 3));
  };
}
