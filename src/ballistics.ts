/*#
# ballistics

**Where an unguided round goes.** Gravity plus drag, as a pure function. The
same integrator flies the live projectile and draws the bomb sight, so the arc
you are shown is the arc you get. [[b3d-launcher]] and [[b3d-turret]] are
built on it.

```javascript
import { ballisticStep, predictPath, ballisticAim, flatFireAim } from 'tosijs-3d/ballistics'

const params = { gravity: { x: 0, y: -9.81, z: 0 }, dragCoeff: 0.002, mass: 1 }
const shell = { pos: { x: 0, y: 2, z: 0 }, vel: { x: 0, y: 30, z: 80 } }

ballisticStep(shell, params, 1 / 60) // advance one frame, in place

// The whole arc ahead of time (a bomb sight), stopping where it lands:
const { points, impact } = predictPath(shell, params, {
  dt: 1 / 30,
  maxSteps: 600,
  hitTest: (p) => p.y <= 0,
})

// The direction to fire at `speed` to hit a target, allowing for the drop
// (null if it is out of reach). The last argument allows for drag too.
const aim = ballisticAim(shell.pos, { x: 0, y: 0, z: 200 }, 120, -9.81, params)

// The same from a formula alone, with how long the shot takes: for something
// that aims every frame, as a turret does.
const { dir, time } = flatFireAim(shell.pos, { x: 0, y: 0, z: 200 }, 120, -9.81, params)
```

Gravity does not depend on mass; drag is quadratic and is divided by mass, so
a heavy round carries further. For a moving target, see [[guidance]].
*/
/*{ "parent": "b3d-launcher", "order": 10 }*/

/**
 * Pure, Babylon-free ballistic flight (see COMBAT-DESIGN.md). Plain `{x,y,z}`,
 * deterministic — the SAME integrator drives live projectile flight AND the bomb
 * sight, so the predicted arc is truthful (prediction == simulation).
 *
 * Model: gravity + quadratic drag opposing motion. Gravity is mass-independent;
 * drag deceleration scales with `dragCoeff / mass` (heavier flies flatter and
 * further; lighter/draggier arcs and stops sooner). Air density/area are folded
 * into `dragCoeff` — plausible, not a wind tunnel.
 */

export interface Vec3 {
  x: number
  y: number
  z: number
}

export interface BallisticParams {
  /** World gravity, e.g. { x: 0, y: -9.81, z: 0 }. */
  gravity: Vec3
  /** Drag coefficient (air density/area folded in). 0 = no drag. */
  dragCoeff: number
  /** Mass — scales how much drag slows the projectile. */
  mass: number
}

export interface BallisticState {
  pos: Vec3
  vel: Vec3
}

/** Advance one projectile by `dt` seconds (mutates `state`). */
export function ballisticStep(
  state: BallisticState,
  params: BallisticParams,
  dt: number
): void {
  const v = state.vel
  const speed = Math.sqrt(v.x * v.x + v.y * v.y + v.z * v.z)
  // Quadratic drag: a_drag = -(dragCoeff/mass) * |v| * v, opposing motion.
  const k = params.mass > 0 ? params.dragCoeff / params.mass : 0
  const ax = params.gravity.x - k * speed * v.x
  const ay = params.gravity.y - k * speed * v.y
  const az = params.gravity.z - k * speed * v.z
  v.x += ax * dt
  v.y += ay * dt
  v.z += az * dt
  state.pos.x += v.x * dt
  state.pos.y += v.y * dt
  state.pos.z += v.z * dt
}

/**
 * **Firing-elevation solver** — the launch DIRECTION (unit vector) that lands a shot of
 * constant `speed` on `target` from `origin` under gravity `gravityY` (e.g. -9.81),
 * compensating for **drop**. Picks the *low* (direct) arc. Returns `null` when the
 * target is out of range at that speed (no real solution).
 *
 * Give `drag` (the round's `BallisticParams` will do) for a shot that slows on its
 * way: without it a 40 m/s arrow aimed at something 25 m off falls half a metre
 * short of it. The answer is then flown and corrected until it is on the target.
 *
 * This is what lets a turret "aim high to reach": as `speed` drops or range grows, the
 * returned direction tilts up to keep the shot on target instead of falling short.
 */
export function ballisticAim(
  origin: Vec3,
  target: Vec3,
  speed: number,
  gravityY: number,
  drag?: { dragCoeff: number; mass: number }
): Vec3 | null {
  if (drag != null && drag.dragCoeff > 0 && drag.mass > 0)
    return dragAim(origin, target, speed, gravityY, drag)
  const dx = target.x - origin.x
  const dy = target.y - origin.y
  const dz = target.z - origin.z
  const horiz = Math.sqrt(dx * dx + dz * dz)
  const g = Math.abs(gravityY)
  if (g < 1e-9) {
    // No gravity → straight line.
    const d = Math.sqrt(dx * dx + dy * dy + dz * dz)
    return d > 1e-9 ? { x: dx / d, y: dy / d, z: dz / d } : null
  }
  if (horiz < 1e-6) return { x: 0, y: dy >= 0 ? 1 : -1, z: 0 } // straight up/down
  const v2 = speed * speed
  // Real launch angle exists iff v⁴ ≥ g(g·d² + 2·h·v²).
  const disc = v2 * v2 - g * (g * horiz * horiz + 2 * dy * v2)
  if (disc < 0) return null
  const tanAngle = (v2 - Math.sqrt(disc)) / (g * horiz) // low arc
  const angle = Math.atan(tanAngle)
  const c = Math.cos(angle)
  const s = Math.sin(angle)
  // Unit already: (c·ĥ)² + s² = c² + s² = 1.
  return { x: (dx / horiz) * c, y: s, z: (dz / horiz) * c }
}

/** A firing solution: where to point, and how long the shot takes to get there. */
export interface FiringSolution {
  /** The direction to launch in (a unit vector). */
  dir: Vec3
  /** Seconds until the shot arrives. */
  time: number
}

/**
 * `ballisticAim` as a FORMULA, drag included, with the shot's time of flight:
 * nothing is flown, so it costs the same at any range (a tenth of a
 * microsecond, where flying the shot takes 4 to 60). For what aims every frame.
 *
 * Quadratic drag slows a shot by `e^(-k × path length)` exactly, and its slope
 * falls by `g / vx²` per metre exactly; the one approximation is the path's
 * length, taken as the ground distance stretched by the arc's mean slope. For
 * arcs under about 30° it lands within 0.2 m of the flown shot at 30 m, and a
 * shell's own flight differs by 0.1 m there between 60 and 120 frames a second.
 * Steeper, or at the very end of its reach, it falls short by more. Without
 * drag it is `ballisticAim`'s answer.
 *
 * Null when the target is out of reach.
 */
export function flatFireAim(
  origin: Vec3,
  target: Vec3,
  speed: number,
  gravityY: number,
  drag?: { dragCoeff: number; mass: number }
): FiringSolution | null {
  const dx = target.x - origin.x
  const dy = target.y - origin.y
  const dz = target.z - origin.z
  const x = Math.hypot(dx, dz)
  const far = Math.hypot(x, dy)
  if (far < 1e-9 || !(speed > 0)) return null
  const g = Math.abs(gravityY)
  const k =
    drag != null && drag.mass > 0 ? Math.max(0, drag.dragCoeff) / drag.mass : 0
  // Straight up or down, or no gravity: a straight line.
  if (x < 1e-6 || g < 1e-9)
    return {
      dir: { x: dx / far, y: dy / far, z: dz / far },
      time: k > 0 ? Math.expm1(k * far) / (k * speed) : far / speed,
    }
  const chord = dy / x
  const sec = (slope: number) => Math.sqrt(1 + slope * slope)
  let slope = chord
  // Drag per metre of GROUND: k times how much longer the path is.
  let K = k
  for (let pass = 0; pass < (k > 0 ? 3 : 1); pass++) {
    const u = 2 * K * x
    // The drop's distance term: x²/2 without drag.
    const D =
      u < 1e-4
        ? ((x * x) / 2) * (1 + u / 3)
        : (Math.expm1(u) / (2 * K) - x) / (2 * K)
    const a = (g * D) / (speed * speed)
    const disc = x * x - 4 * a * (dy + a)
    if (disc < 0) return null
    slope = (x - Math.sqrt(disc)) / (2 * a) // the low arc
    // The slope runs from `slope` at launch to about 2·chord - slope on arrival.
    K = (k * (sec(slope) + 4 * sec(chord) + sec(2 * chord - slope))) / 6
  }
  const cos = 1 / sec(slope)
  return {
    dir: { x: (dx / x) * cos, y: slope * cos, z: (dz / x) * cos },
    time: K > 0 ? Math.expm1(K * x) / (K * speed * cos) : x / (speed * cos),
  }
}

/** `ballisticAim` with drag: aim as if there were none, fly it, aim higher by the miss. */
function dragAim(
  origin: Vec3,
  target: Vec3,
  speed: number,
  gravityY: number,
  drag: { dragCoeff: number; mass: number }
): Vec3 | null {
  const horiz = Math.hypot(target.x - origin.x, target.z - origin.z)
  const params: BallisticParams = {
    gravity: { x: 0, y: -Math.abs(gravityY), z: 0 },
    dragCoeff: drag.dragCoeff,
    mass: drag.mass,
  }
  // By name: a Babylon Vector3's x, y and z are getters, which a spread drops.
  const at = { x: target.x, y: target.y, z: target.z }
  for (let i = 0; i < 12; i++) {
    const dir = ballisticAim(origin, at, speed, gravityY)
    if (dir == null || horiz < 1e-6) return dir
    const y = heightAt(origin, dir, speed, params, horiz)
    // Never gets that far: out of range.
    if (y == null) return null
    const miss = target.y - y
    if (Math.abs(miss) < 0.005) return dir
    at.y += miss
  }
  // The correction does not settle: at the very edge of its range, or past it.
  return null
}

/** How high a shot is when it has gone `horiz` along the ground, or null: it never does. */
function heightAt(
  origin: Vec3,
  dir: Vec3,
  speed: number,
  params: BallisticParams,
  horiz: number
): number | null {
  const s: BallisticState = {
    pos: { x: origin.x, y: origin.y, z: origin.z },
    vel: { x: dir.x * speed, y: dir.y * speed, z: dir.z * speed },
  }
  let d0 = 0
  let y0 = origin.y
  for (let i = 0; i < 600; i++) {
    ballisticStep(s, params, 1 / 75)
    const d = Math.hypot(s.pos.x - origin.x, s.pos.z - origin.z)
    if (d >= horiz) return y0 + ((s.pos.y - y0) * (horiz - d0)) / (d - d0)
    d0 = d
    y0 = s.pos.y
  }
  return null
}

export interface PredictOptions {
  /** Integration step (use the same `dt` as live flight for a truthful preview). */
  dt: number
  /** Max steps before giving up (caps the preview length). */
  maxSteps: number
  /** Returns true when `p` has hit something (terrain/collider). Bridge-supplied. */
  hitTest?: (p: Vec3) => boolean
}

/**
 * Run the integrator FORWARD from `state0` (without mutating it) to project the
 * flight path and the first impact point — this is the bomb sight. Returns the
 * polyline `points` (starting at the launch point) and `impact` (the first point
 * where `hitTest` fired, if any).
 */
export function predictPath(
  state0: BallisticState,
  params: BallisticParams,
  opts: PredictOptions
): { points: Vec3[]; impact?: Vec3 } {
  const s: BallisticState = {
    pos: { ...state0.pos },
    vel: { ...state0.vel },
  }
  const points: Vec3[] = [{ ...s.pos }]
  for (let i = 0; i < opts.maxSteps; i++) {
    ballisticStep(s, params, opts.dt)
    points.push({ ...s.pos })
    if (opts.hitTest != null && opts.hitTest(s.pos)) {
      return { points, impact: { ...s.pos } }
    }
  }
  return { points }
}
