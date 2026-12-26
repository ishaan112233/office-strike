/** Follows a path over the walk map: cuts corners it can see, pulls up onto ledges, and notices when it is stuck. */
import type { Climb, Vec3 } from '../../core/types';
import type { PathFinder, Waypoint } from './findPath';
import type { WalkGrid } from './walkGrid';

export interface Body { pos: Vec3; grounded: boolean; climb: Climb | null }
export interface Stride {
  /** world direction to move in, length 0 or 1 */
  x: number;
  z: number;
  /** stop, face this way and jump: there is a ledge to pull up onto */
  climbYaw: number | null;
  /** a plain hop, to get free */
  hop: boolean;
  /** metres in a straight line before the next turn */
  far: number;
}

const REACHED_M = 0.35;
/** a jump from farther than this from the chosen spot is not tried */
const CLIMB_SPOT_M = 0.6;
const LOOK_AHEAD = 16;
const SHORTCUT_SEC = 0.1;
const STUCK_SEC = 0.8;
const STUCK_M = 0.35;
/** a new goal this close to the old one does not need a new path */
const SAME_GOAL_M = 2;

const STILL: Stride = { x: 0, z: 0, climbYaw: null, hop: false, far: 0 };

/** Shares out the path searches, so many bots never all search in the same tick. */
export function createPlanner(grid: WalkGrid, find: PathFinder) {
  let queue: (() => void)[] = [];
  return {
    grid,
    find,
    ask(job: () => void): void {
      queue.push(job);
    },
    /** does one waiting search */
    run(): void {
      queue.shift()?.();
    },
  };
}
export type Planner = ReturnType<typeof createPlanner>;

export function createWalker({ grid, find, ask }: Planner) {
  let goal: Vec3 | null = null;
  let waiting = false;
  let path: Waypoint[] = [];
  let next = 0;
  let start = -1;
  let from: Vec3 = { x: 0, y: 0, z: 0 };
  let shortcutIn = 0;
  let stuckFor = 0;
  let stuckTimes = 0;
  let mark: Vec3 = { x: 0, y: 0, z: 0 };

  const flat = (a: Vec3, node: number) => Math.hypot(grid.x(node) - a.x, grid.z(node) - a.z);

  function plan(): void {
    waiting = false;
    if (!goal) return;
    start = grid.nodeAt(from);
    const end = grid.nodeAt(goal);
    path = start >= 0 && end >= 0 ? find(start, end) : [];
    next = 0;
    if (!path.length) goal = null;
  }
  function request(): void {
    if (waiting) return;
    waiting = true;
    ask(plan);
  }
  function stop(): void {
    goal = null;
    path = [];
    next = 0;
  }

  /** skips ahead to the farthest point that can be walked to in a straight line */
  function shortcut(pos: Vec3): void {
    let to = next;
    for (let i = next + 1; i < path.length && i <= next + LOOK_AHEAD; i++) {
      if (path[i]!.move !== 'walk' || path[to]!.move !== 'walk') break;
      if (grid.straight(pos, grid.point(path[i]!.node))) to = i;
    }
    next = to;
  }

  function unstick(body: Body, dt: number): boolean {
    stuckFor += dt;
    if (stuckFor < STUCK_SEC) return false;
    const moved = Math.hypot(body.pos.x - mark.x, body.pos.y - mark.y, body.pos.z - mark.z);
    stuckFor = 0;
    mark = { ...body.pos };
    if (moved >= STUCK_M) {
      stuckTimes = 0;
      return false;
    }
    stuckTimes++;
    if (stuckTimes === 2) request();
    if (stuckTimes >= 4) {
      stuckTimes = 0;
      stop();
    }
    return true;
  }

  return {
    goal: () => goal,
    /** nothing left to walk */
    idle: () => !goal || (!waiting && next >= path.length),
    stop,
    goTo(to: Vec3): void {
      if (goal && Math.hypot(goal.x - to.x, goal.y - to.y, goal.z - to.z) < SAME_GOAL_M) return;
      goal = { ...to };
      request();
    },
    step(body: Body, dt: number): Stride {
      from = body.pos;
      if (!goal || body.climb) return STILL;
      while (next < path.length) {
        const node = path[next]!.node;
        if (flat(body.pos, node) > REACHED_M || Math.abs(body.pos.y - grid.y(node)) > 0.7) break;
        next++;
        stuckTimes = 0;
      }
      const point = path[next];
      if (!point) return STILL;
      const hop = unstick(body, dt);
      if (!goal) return STILL; // given up
      let target = point.node;
      if (point.move === 'climb') {
        const spot = next > 0 ? path[next - 1]!.node : start;
        if (Math.abs(body.pos.y - grid.y(point.node)) < 0.15) {
          next++;
          stuckTimes = 0;
          return STILL;
        }
        // jump only when it would really catch the ledge; a few centimetres decide that
        const ledge = flat(body.pos, spot) <= CLIMB_SPOT_M ? grid.ledge(body.pos, point.yaw) : null;
        if (ledge && Math.abs(ledge.y - grid.y(point.node)) < 0.15) return { ...STILL, climbYaw: point.yaw };
        target = spot; // step back to where the climb was found
      } else {
        shortcutIn -= dt;
        if (shortcutIn <= 0) {
          shortcutIn = SHORTCUT_SEC;
          shortcut(body.pos);
          target = path[next]!.node;
        }
      }
      const dx = grid.x(target) - body.pos.x;
      const dz = grid.z(target) - body.pos.z;
      const far = Math.hypot(dx, dz);
      // fallen off the path: find a new one
      if (far > 12 || body.pos.y - grid.y(target) > 4) request();
      if (far < 0.01) return STILL;
      return { x: dx / far, z: dz / far, climbYaw: null, hop, far };
    },
  };
}
export type Walker = ReturnType<typeof createWalker>;
