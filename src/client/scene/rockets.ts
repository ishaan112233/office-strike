/**
 * Rockets in flight. The host says where each one is thirty times a second, which at a rocket's speed is two
 * metres a step, so between those words it is drawn where its speed has carried it. It leaves from the
 * launcher's mouth rather than from the eye the host fires it from, and joins the line it really flies over
 * the first metres. A flame burns at its tail and a trail of smoke hangs behind it.
 */
import * as THREE from 'three';
import type { ThrownSnapshot } from '../../core/types';
import type { Effects } from './effects';

/** metres over which a rocket comes in from the launcher's mouth to its true line */
const JOIN_M = 14;
/** a puff of smoke for every so many metres flown */
const PUFF_EVERY_M = 0.8;
/** never drawn further past the host's last word than this many seconds */
const AHEAD_SEC = 0.12;
/** a launch waits this long for its rocket to show up */
const LAUNCH_KEPT_SEC = 1;

interface Launch { eye: THREE.Vector3; mouth: THREE.Vector3; at: number }
interface Flying {
  object: THREE.Object3D;
  /** the host's last word, and when it came */
  seen: THREE.Vector3;
  seenAt: number;
  speed: number;
  /** which way it flies, once that is known */
  heading: THREE.Vector3 | null;
  /** from the true line to the launcher's mouth, at the launch */
  aside: THREE.Vector3;
  flown: number;
  /** where it was last drawn, and how far since the last puff */
  drawn: THREE.Vector3 | null;
  sincePuff: number;
}

export function createRockets(scene: THREE.Scene, models: Record<string, THREE.Object3D>, effects: Effects, speedOf: (kind: string) => number) {
  const flying = new Map<number, Flying>();
  let launches: Launch[] = [];
  const ease = (t: number) => t * t * (3 - 2 * t);

  function start(g: ThrownSnapshot, now: number): Flying {
    const seen = new THREE.Vector3(g.pos.x, g.pos.y, g.pos.z);
    launches = launches.filter((l) => now - l.at < LAUNCH_KEPT_SEC);
    const launch = launches.shift();
    const away = launch ? seen.clone().sub(launch.eye) : null;
    const heading = away && away.lengthSq() > 1e-6 ? away.clone().normalize() : null;
    const object = models[g.kind]!.clone();
    const flame = effects.ember(0.55);
    flame.position.z = -0.36;
    object.add(flame);
    object.visible = false; // until it has a place
    scene.add(object);
    if (launch && heading) effects.launch(launch.mouth, heading);
    return {
      object, seen, seenAt: now, speed: speedOf(g.kind), heading,
      aside: launch ? launch.mouth.clone().sub(launch.eye) : new THREE.Vector3(),
      flown: away ? away.length() : JOIN_M, drawn: null, sincePuff: 0,
    };
  }

  return {
    /** true for the kinds drawn here rather than tumbling like a grenade */
    flies: (kind: string): boolean => models[kind]?.userData.pointed === true,
    /** a launcher has just gone off: `eye` is where the host starts the rocket, `mouth` where it is seen to leave */
    launched(eye: THREE.Vector3, mouth: THREE.Vector3, now: number): void {
      launches.push({ eye, mouth, at: now });
    },
    /** the rockets the host says are in the air now; `now` is in seconds */
    sync(list: ThrownSnapshot[], now: number): void {
      const there = new Set<number>();
      for (const g of list) {
        there.add(g.id);
        const f = flying.get(g.id);
        if (!f) {
          flying.set(g.id, start(g, now));
          continue;
        }
        if (f.seen.x === g.pos.x && f.seen.y === g.pos.y && f.seen.z === g.pos.z) continue;
        const step = new THREE.Vector3(g.pos.x, g.pos.y, g.pos.z).sub(f.seen);
        f.flown += step.length();
        f.heading = step.clone().normalize();
        f.seen.add(step);
        f.seenAt = now;
      }
      for (const [id, f] of flying) {
        if (there.has(id)) continue;
        scene.remove(f.object);
        f.object.traverse((o) => { if (o instanceof THREE.Sprite) o.material.dispose(); }); // its flame; the rest is shared with the model
        flying.delete(id);
      }
    },
    /** moves each rocket on a little, once a frame */
    update(now: number): void {
      for (const f of flying.values()) {
        const ahead = f.heading ? Math.min(now - f.seenAt, AHEAD_SEC) * f.speed : 0;
        const at = f.seen.clone();
        if (f.heading) at.addScaledVector(f.heading, ahead);
        at.addScaledVector(f.aside, 1 - ease(Math.min(1, (f.flown + ahead) / JOIN_M)));
        const moved = f.drawn ? at.clone().sub(f.drawn) : null;
        f.object.position.copy(at);
        f.object.visible = true;
        if (moved && moved.lengthSq() > 1e-6) {
          f.object.lookAt(at.clone().add(moved));
          const back = moved.clone().normalize().negate();
          f.sincePuff += moved.length();
          while (f.sincePuff >= PUFF_EVERY_M) {
            f.sincePuff -= PUFF_EVERY_M; // now the way flown since that puff
            effects.puff(at.clone().addScaledVector(back, 0.5 + f.sincePuff), 0.22 + Math.random() * 0.12, 0.9 + Math.random() * 0.5);
          }
        }
        f.drawn = at;
      }
    },
  };
}
