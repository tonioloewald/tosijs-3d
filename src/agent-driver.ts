/*#
# agent driver

**How an agent drives: with the controls, never by moving things.** An
`AgentDriver` turns a command into `ControlInput` each frame, which the
controllable in focus merges in place of the player's (see
[agents](/b3d-agent/)). So an agent's car obeys the same grip, walls and
traffic as yours, and anything it can do, a player could.

Three commands:

- **hold**: some controls held for a time (`{ forward: 1, turn: -0.3 }` for
  2 s). The raw form.
- **go**: get to a point. A ground vehicle aims its heading at it, slows
  for the turn and for the stop, and brakes to rest on arrival. A person
  (`walk`, the speeds of whoever is walking) turns to face it where they
  stand, then walks: at their own pace unless a `speed` is asked for, and one
  above their pace runs. A straight line, no route finding: when it stops
  making progress (a vehicle 3 m in 5 s, the rule traffic uses; a person 1 m
  in 4 s) it reports `stuck` rather than pushing on.

- **face**: a person turns, where they stand, to face a point or a heading:
  what they look along, which with a weapon up is its aim. Done within two
  degrees; `stuck` if the turn stops coming round.

Any deliberate input from the player cancels the command: the player's own
hands always win. Pure: no Babylon, no clock (time is the `dt` it is given).

```javascript
import { AgentDriver } from 'tosijs-3d/agent-driver'
const d = new AgentDriver()
d.go({ x: 30, z: 40 }, { place: 'harbour', speed: 12 })
const input = d.step(dt, { x, z, heading, speed })   // each frame
d.status   // { state: 'running', distance: 41.2, … } → 'arrived'

// On foot: walks at 1.3 m/s, runs at 7, and is set to walk.
d.go({ x: 3, z: 8 }, { walk: { walk: 1.3, run: 7, sprint: 0 } })
```
*/
/*{ "parent": "b3d-agent", "order": 10 }*/

import type { ControlInput } from './control-input.js'

type Vec = { x: number; y?: number; z: number }

/** Degrees, 0 = +z, 90 = +x, from a direction. */
export function headingDeg(dir: Vec): number {
  const h = (Math.atan2(dir.x, dir.z) * 180) / Math.PI
  return h < 0 ? h + 360 : h
}

/** The turn from `heading` at `from` to face `to`: -180..180, + is right. */
export function bearingDeg(from: Vec, heading: number, to: Vec): number {
  let d = headingDeg({ x: to.x - from.x, z: to.z - from.z }) - heading
  while (d > 180) d -= 360
  while (d <= -180) d += 360
  return d
}

/** Where the driven thing is: world metres, heading in degrees, speed along its nose in m/s. */
export interface DriverPose {
  x: number
  z: number
  heading: number
  speed: number
  /**
   * Where it looks, degrees, when that is not its heading: a person with a
   * weapon up looks along its aim, and the stick turns that.
   */
  look?: number
}

export type DriverState =
  | 'idle'
  | 'running'
  | 'arrived'
  | 'done'
  | 'stuck'
  | 'cancelled'

export interface DriverStatus {
  state: DriverState
  command?: 'hold' | 'go' | 'face'
  /** A go's destination, by name when it has one. */
  place?: string
  target?: { x: number; z: number }
  /** Metres left, on a go. */
  distance?: number
  /** Degrees left to turn, on a face: negative is left. */
  bearing?: number
  /** Seconds since the command started (world time). */
  elapsed: number
  /** Why it ended, when it did not simply finish. */
  reason?: string
}

/**
 * How fast whoever is walking goes, in metres per second at full stick:
 * `walk` with no sprint, `run` with all of it, and `sprint`, the share of
 * running their pace gives already (0 walks, 0.5 jogs, 1 runs).
 */
export interface WalkProfile {
  walk: number
  run: number
  sprint?: number
}

/** A walker's speed at full stick with the sprint left alone. */
export function paceSpeed(w: WalkProfile): number {
  return w.walk + clamp(w.sprint ?? 0, 0, 1) * Math.max(0, w.run - w.walk)
}

/** How a go gets there: the defaults suit a car in town, or a person. */
export interface GoOptions {
  place?: string
  /** Top speed, m/s (default 10; on foot, the walker's own pace). */
  speed?: number
  /** Close enough, metres (default 4; on foot, 1). */
  arrive?: number
  /** Give up after this long, seconds of world time (default 120). */
  timeout?: number
  /** On foot: turn to face it, then walk. Without it, a vehicle drives. */
  walk?: WalkProfile
}

/** Smallest stick or button the player can press on purpose. */
export const DELIBERATE = 0.2

/** Is the player pressing anything? A twitch under `DELIBERATE` is not. */
export function isDeliberate(input: ControlInput): boolean {
  for (const v of Object.values(input))
    if (typeof v === 'number' && Math.abs(v) >= DELIBERATE) return true
  return false
}

function clamp(v: number, lo = -1, hi = 1): number {
  return Math.max(lo, Math.min(hi, v))
}

/** Progress needed to not be stuck: this far in this long. */
const PROGRESS_M = 3
const PROGRESS_S = 5
/** On foot: a person covers less ground, and stops sooner at a wall. */
const WALK_PROGRESS_M = 1
const WALK_PROGRESS_S = 4
/** On foot, stand and turn while the place is further round than this. */
const WALK_FACING_DEG = 60
/** Facing it: within this many degrees. */
const FACING_DEG = 2
/** A turn that has not come round by this much in this long is stuck. */
const TURN_PROGRESS_DEG = 5
const TURN_PROGRESS_S = 3

export class AgentDriver {
  private _status: DriverStatus = { state: 'idle', elapsed: 0 }
  private hold: { input: Partial<ControlInput>; seconds: number } | null = null
  private goal:
    | (Required<Omit<GoOptions, 'place' | 'walk'>> & {
        x: number
        z: number
        walk: WalkProfile | null
      })
    | null = null
  private facing:
    | { x: number; z: number; heading?: undefined }
    | { heading: number }
    | null = null
  private best = Infinity
  private sinceProgress = 0

  get status(): DriverStatus {
    return { ...this._status }
  }

  get running(): boolean {
    return this._status.state === 'running'
  }

  /** Hold some controls for `seconds` of world time. */
  holdInput(input: Partial<ControlInput>, seconds: number): void {
    this.reset()
    this.hold = { input, seconds: Math.max(0, seconds) }
    this._status = { state: 'running', command: 'hold', elapsed: 0 }
  }

  /** Get to `target` (world metres): driving, or on foot with `walk`. */
  go(target: { x: number; z: number }, options: GoOptions = {}): void {
    this.reset()
    const walk = options.walk ?? null
    this.goal = {
      x: target.x,
      z: target.z,
      speed:
        walk != null
          ? clamp(
              options.speed ?? paceSpeed(walk),
              0.2,
              Math.max(walk.walk, walk.run)
            )
          : options.speed ?? 10,
      arrive: options.arrive ?? (walk != null ? 1 : 4),
      timeout: options.timeout ?? 120,
      walk,
    }
    this._status = {
      state: 'running',
      command: 'go',
      ...(options.place ? { place: options.place } : {}),
      target: { x: target.x, z: target.z },
      elapsed: 0,
    }
  }

  /**
   * Turn, where it stands, to face a point (world metres) or a heading
   * (degrees): for what turns on the spot, a person.
   */
  face(
    target: { x: number; z: number } | { heading: number },
    options: { place?: string } = {}
  ): void {
    this.reset()
    this.facing =
      'heading' in target
        ? { heading: target.heading }
        : { x: target.x, z: target.z }
    this._status = {
      state: 'running',
      command: 'face',
      ...(options.place ? { place: options.place } : {}),
      ...('heading' in target ? {} : { target: { x: target.x, z: target.z } }),
      elapsed: 0,
    }
  }

  /** End the command: `cancelled` with a reason. */
  stop(reason = 'stopped'): void {
    if (!this.running) return
    this._status = { ...this._status, state: 'cancelled', reason }
    this.hold = null
    this.goal = null
    this.facing = null
  }

  private reset(): void {
    this.hold = null
    this.goal = null
    this.facing = null
    this.best = Infinity
    this.sinceProgress = 0
  }

  private end(state: DriverState, reason?: string): void {
    this._status = { ...this._status, state, ...(reason ? { reason } : {}) }
    this.hold = null
    this.goal = null
    this.facing = null
  }

  /**
   * One frame: the controls to apply, or null when there is no command (the
   * player's input stands).
   */
  step(dt: number, pose: DriverPose): Partial<ControlInput> | null {
    if (!this.running) return null
    this._status.elapsed += dt
    if (this.hold != null) {
      if (this._status.elapsed >= this.hold.seconds) {
        this.end('done')
        return null
      }
      return this.hold.input
    }
    const f = this.facing
    if (f != null) {
      const look = pose.look ?? pose.heading
      let bearing =
        f.heading != null ? f.heading - look : bearingDeg(pose, look, f)
      while (bearing > 180) bearing -= 360
      while (bearing <= -180) bearing += 360
      this._status.bearing = Math.round(bearing * 10) / 10
      const round = Math.abs(bearing)
      if (round <= FACING_DEG) {
        this.end('done')
        return { turn: 0 }
      }
      if (round < this.best - TURN_PROGRESS_DEG) {
        this.best = round
        this.sinceProgress = 0
      } else if ((this.sinceProgress += dt) >= TURN_PROGRESS_S) {
        this.end(
          'stuck',
          `not turning: ${round.toFixed(0)}° round after ${TURN_PROGRESS_S} s`
        )
        return { turn: 0 }
      }
      return { turn: clamp(bearing / 30) }
    }
    const g = this.goal
    if (g == null) return null
    const dist = Math.hypot(g.x - pose.x, g.z - pose.z)
    this._status.distance = Math.round(dist * 10) / 10

    const w = g.walk
    if (dist <= g.arrive) {
      // A person stops where they stand.
      if (w != null) {
        this.end('arrived')
        return { forward: 0 }
      }
      // Brake to rest; arrived once stopped.
      if (Math.abs(pose.speed) < 0.5) {
        this.end('arrived')
        return { forward: 0, jump: 1 }
      }
      return { forward: pose.speed > 0 ? -1 : 1 }
    }
    const [progress, within] =
      w != null ? [WALK_PROGRESS_M, WALK_PROGRESS_S] : [PROGRESS_M, PROGRESS_S]
    if (dist < this.best - progress) {
      this.best = dist
      this.sinceProgress = 0
    } else if ((this.sinceProgress += dt) >= within) {
      this.end(
        'stuck',
        `no progress in ${within} s, ${dist.toFixed(w != null ? 1 : 0)} m short`
      )
      return { forward: 0 }
    }
    if (this._status.elapsed >= g.timeout) {
      this.end('stuck', `not there after ${g.timeout} s`)
      return { forward: 0 }
    }

    const bearing = bearingDeg(pose, pose.heading, g)
    if (w != null) return walkTo(w, g.speed, dist, bearing)
    // Slow for the stop (about 3 m/s² of braking) and for the turn.
    const brakeTo = Math.sqrt(2 * 3 * Math.max(0, dist - g.arrive * 0.5))
    const turnFactor = Math.max(
      0.25,
      Math.cos((Math.min(90, Math.abs(bearing)) * Math.PI) / 180)
    )
    const want = Math.min(g.speed, brakeTo) * turnFactor
    const forward = clamp((want - pose.speed) * 0.4)
    const turn = clamp(bearing / 25)
    return { forward, turn }
  }
}

/**
 * A walker's controls toward a place `dist` metres off and `bearing` degrees
 * round: turn to it, standing while it is far round, and walk as it comes
 * ahead. Near the place the speed comes down so a run does not step over it.
 */
function walkTo(
  w: WalkProfile,
  speed: number,
  dist: number,
  bearing: number
): Partial<ControlInput> {
  const turn = clamp(bearing / 30)
  const round = Math.abs(bearing)
  if (round >= WALK_FACING_DEG) return { forward: 0, turn }
  // 1 dead ahead, 0 at the edge: the feet follow the facing, so it cannot
  // circle a place inside its own turn.
  const ahead = Math.cos((round / WALK_FACING_DEG) * (Math.PI / 2))
  const v = Math.min(speed, Math.max(0.6, dist * 4)) * ahead
  const pace = paceSpeed(w)
  if (v <= pace || w.run <= w.walk)
    return { forward: pace > 0 ? clamp(v / pace, 0, 1) : 0, turn }
  return {
    forward: 1,
    turn,
    sprint: clamp((v - w.walk) / (w.run - w.walk), 0, 1),
  }
}
