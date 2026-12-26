/** A* over the walk map. One finder is shared by all bots, and its working memory is reused. */
import { CELL, type WalkGrid } from './walkGrid';

export interface Waypoint {
  node: number;
  /** how this place is reached from the one before */
  move: 'walk' | 'drop' | 'climb';
  /** which way to face for a climb */
  yaw: number;
}

/** most places looked at in one search; beyond it the path stops as near the goal as it got */
const MAX_LOOKED = 40_000;
const DIAGONAL = CELL * Math.SQRT2;
const TIGHT_COST = 0.3;
const DROP_COST = 1;
const CLIMB_COST = 2.5;
/** above 1 the search heads for the goal more eagerly, at the price of a slightly longer path */
const EAGER = 1.2;

export function createPathFinder(grid: WalkGrid) {
  const cost = new Float32Array(grid.size);
  const from = new Int32Array(grid.size);
  const seen = new Uint32Array(grid.size);
  const done = new Uint32Array(grid.size);
  /** 0 walk, 1 drop, 2+k a climb facing CLIMB_YAWS[k] */
  const how = new Uint8Array(grid.size);
  const yawTo = new Float32Array(grid.size);
  const heap: number[] = [];
  const key = new Float32Array(grid.size);
  let search = 0;

  function push(node: number): void {
    let at = heap.push(node) - 1;
    while (at > 0) {
      const up = (at - 1) >> 1;
      if (key[heap[up]!]! <= key[node]!) break;
      heap[at] = heap[up]!;
      at = up;
    }
    heap[at] = node;
  }
  function pop(): number {
    const first = heap[0]!;
    const last = heap.pop()!;
    if (!heap.length) return first;
    let at = 0;
    for (;;) {
      let next = at * 2 + 1;
      if (next >= heap.length) break;
      if (next + 1 < heap.length && key[heap[next + 1]!]! < key[heap[next]!]!) next++;
      if (key[heap[next]!]! >= key[last]!) break;
      heap[at] = heap[next]!;
      at = next;
    }
    heap[at] = last;
    return first;
  }

  /** The way from one node to another, without the starting node. Empty when already there. */
  return function find(start: number, goal: number, maxLooked = MAX_LOOKED): Waypoint[] {
    search++;
    heap.length = 0;
    const gx = grid.x(goal);
    const gy = grid.y(goal);
    const gz = grid.z(goal);
    const left = (n: number) => {
      const dx = Math.abs(grid.x(n) - gx);
      const dz = Math.abs(grid.z(n) - gz);
      return Math.max(dx, dz) + 0.414 * Math.min(dx, dz) + Math.abs(grid.y(n) - gy) * 0.5;
    };
    const relax = (node: number, next: number, step: number, way: number, yaw: number) => {
      if (done[next] === search) return;
      const total = cost[node]! + step + (grid.tight[next] ? TIGHT_COST : 0);
      if (seen[next] === search && total >= cost[next]!) return;
      seen[next] = search;
      cost[next] = total;
      from[next] = node;
      how[next] = way;
      yawTo[next] = yaw;
      key[next] = total + left(next) * EAGER;
      push(next);
    };

    seen[start] = search;
    cost[start] = 0;
    key[start] = left(start) * EAGER;
    push(start);
    let closest = start;
    let closestLeft = left(start);
    for (let looked = 0; heap.length && looked < maxLooked; ) {
      const node = pop();
      if (done[node] === search) continue;
      done[node] = search;
      looked++;
      if (node === goal) {
        closest = node;
        break;
      }
      const distance = left(node);
      if (distance < closestLeft) {
        closest = node;
        closestLeft = distance;
      }
      for (let d = 0; d < 8; d++) {
        const next = grid.walk[node * 8 + d]!;
        if (next < 0) continue;
        const drop = grid.y(next) < grid.y(node) - 0.35;
        relax(node, next, (d < 4 ? CELL : DIAGONAL) + (drop ? DROP_COST : 0), drop ? 1 : 0, 0);
      }
      for (const climb of grid.climbs(node)) relax(node, climb.to, CLIMB_COST, 2, climb.yaw);
    }

    const path: Waypoint[] = [];
    for (let n = closest; n !== start; n = from[n]!) {
      path.push({ node: n, move: how[n] === 2 ? 'climb' : how[n] === 1 ? 'drop' : 'walk', yaw: yawTo[n]! });
    }
    return path.reverse();
  };
}
export type PathFinder = ReturnType<typeof createPathFinder>;
