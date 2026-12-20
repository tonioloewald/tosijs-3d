/*#
# pose solve

**The three ways to pose a skeleton by its joints**, as pure functions on joint
positions, and the note a correction becomes. [[pose-editor]] drags joints with
them; the library browser's Pose panel uses that to show how a clip should look
instead of describing it.

- **reach** moves a joint, and the two bones above it bend to follow (two-bone
  IK, the middle joint bending the way it already bends).
- **bend** swings a middle joint (an elbow, a knee) round the line through the
  joints either side of it, which stay put: what a pole does.
- **turn** turns one bone about its own head toward the pointer; what hangs
  from it comes along.

```javascript
import { reachTurn, bendTurn, turnToward, mirrorName } from 'tosijs-3d/pose-solve'

const r = reachTurn(shoulder, elbow, wrist, goal) // { first, second, mid, end }
const pole = bendTurn(shoulder, elbow, wrist, pointer) // a world turn about the shoulder
const aim = turnToward(elbow, wrist, pointer) // a world turn about the elbow
mirrorName('forearm.L') // 'forearm.R': the bone a mirrored drag also turns
```

Every turn is in world space; the caller puts it on its bones. A `PoseNote` is
what a person sends: per frame of a clip, each bone's local rotation before and
after, the joints they moved and where to, and the camera they looked through,
so the pose can be rebuilt exactly.

Pure: no Babylon.
*/
/*{ "parent": "aim" }*/

import {
  quatFromAxisAngle,
  sub,
  type Quat,
  type Vec3,
} from './spatial-transform.js'
import { rotationBetween, twoBoneIk, type TwoBoneTurn } from './two-bone-ik.js'

export type PoseDrag = 'reach' | 'bend' | 'turn'

const dot = (p: Vec3, q: Vec3) => p.x * q.x + p.y * q.y + p.z * q.z
const cross = (p: Vec3, q: Vec3): Vec3 => ({
  x: p.y * q.z - p.z * q.y,
  y: p.z * q.x - p.x * q.z,
  z: p.x * q.y - p.y * q.x,
})
const length = (v: Vec3) => Math.hypot(v.x, v.y, v.z)
const scale = (v: Vec3, k: number): Vec3 => ({
  x: v.x * k,
  y: v.y * k,
  z: v.z * k,
})
const normalize = (v: Vec3): Vec3 => {
  const l = length(v)
  return l > 1e-12 ? scale(v, 1 / l) : { x: 0, y: 0, z: 0 }
}

/**
 * REACH: `end` goes to `goal` (or as near as the two bones reach), the middle
 * joint bending the way it bends now. When the limb is straight there is no
 * bend to keep, and `straightBend` (any direction off the limb) chooses one.
 * `first` is the upper bone's world turn about `root`, `second` the lower
 * bone's (the first included), `mid`/`end` where those joints go. Null when
 * there is nothing to do.
 */
export function reachTurn(
  root: Vec3,
  mid: Vec3,
  end: Vec3,
  goal: Vec3,
  straightBend?: Vec3
): TwoBoneTurn | null {
  const limb = normalize(sub(end, root))
  const off = sub(mid, root)
  const bend = sub(off, scale(limb, dot(off, limb)))
  const lim = length(sub(mid, root)) + length(sub(end, mid))
  if (length(bend) > 1e-4 * lim) return twoBoneIk(root, mid, end, goal, bend)
  // straight: any direction off the line to the goal will do
  const toGoal = normalize(sub(goal, root))
  const pick =
    straightBend ??
    (Math.abs(toGoal.y) < 0.9 ? { x: 0, y: 1, z: 0 } : { x: 1, y: 0, z: 0 })
  return twoBoneIk(root, mid, end, goal, pick)
}

/**
 * BEND: the world turn about the line from `root` to `end` that swings `mid`
 * toward `toward`. Both ends stay where they are. Null when the line has no
 * length or either point lies on it.
 */
export function bendTurn(
  root: Vec3,
  mid: Vec3,
  end: Vec3,
  toward: Vec3
): Quat | null {
  const axis = normalize(sub(end, root))
  if (length(axis) === 0) return null
  const off = (p: Vec3) => {
    const v = sub(p, root)
    return sub(v, scale(axis, dot(v, axis)))
  }
  const a = off(mid)
  const b = off(toward)
  const lim = length(sub(end, root))
  if (length(a) < 1e-5 * lim || length(b) < 1e-5 * lim) return null
  const angle = Math.atan2(dot(axis, cross(a, b)), dot(a, b))
  return quatFromAxisAngle(axis, angle)
}

/**
 * TURN: the shortest world turn about `pivot` taking `from` toward `toward`.
 * Null when either is at the pivot.
 */
export function turnToward(pivot: Vec3, from: Vec3, toward: Vec3): Quat | null {
  const a = sub(from, pivot)
  const b = sub(toward, pivot)
  const l = Math.max(length(a), length(b))
  if (length(a) < 1e-6 * l || length(b) < 1e-6 * l || l === 0) return null
  return rotationBetween(normalize(a), normalize(b))
}

const SIDE: Record<string, string> = {
  L: 'R',
  R: 'L',
  l: 'r',
  r: 'l',
  Left: 'Right',
  Right: 'Left',
  left: 'right',
  right: 'left',
  LEFT: 'RIGHT',
  RIGHT: 'LEFT',
}

/**
 * The name of the bone on the other side: a side as a suffix (`forearm.L` →
 * `forearm.R`, `upperarm_l`, `Hand-L`), a prefix (`L_hand`, `l.foot`) or a
 * word (`LeftArm`, `mixamorig:RightHand`, `hand_left`); null for a bone on
 * the middle line.
 */
export function mirrorName(name: string): string | null {
  let m = name.match(/[._\- ]([LRlr])$/)
  if (m) return name.slice(0, -1) + SIDE[m[1]]
  m = name.match(/^([LRlr])[._\- ]/)
  if (m) return SIDE[m[1]] + name.slice(1)
  // a capitalised word anywhere (camel case); a lower-case one only on its own
  m =
    name.match(/(Left|Right|LEFT|RIGHT)/) ??
    name.match(/(?<![A-Za-z])(left|right)(?![a-z])/)
  if (m)
    return (
      name.slice(0, m.index!) +
      SIDE[m[1]] +
      name.slice(m.index! + m[1].length)
    )
  return null
}

/** The angle between two rotations, in degrees. */
export function quatAngleDeg(a: Quat, b: Quat): number {
  const d = Math.abs(a.x * b.x + a.y * b.y + a.z * b.z + a.w * b.w)
  return (2 * Math.acos(Math.min(1, d)) * 180) / Math.PI
}

export type Quad = [number, number, number, number]
export type Triple = [number, number, number]

/** A bone's local rotation (the file's node rotation) before and after. */
export interface PoseBoneChange {
  was: Quad
  now: Quad
}

/** One drag: which joint, how, from where to where (the model's own space, metres). */
export interface PoseMove {
  drag: PoseDrag
  joint: string
  from: Triple
  to: Triple
  /** Made in mirror mode: the bones on the other side took the same turn, mirrored. */
  mirror?: boolean
}

/** The corrections on one frame of one clip. */
export interface PoseFrameNote {
  clip: string
  /** Seconds from the clip's start. */
  time: number
  bones: Record<string, PoseBoneChange>
  moves: PoseMove[]
}

/** What a person sends: their corrections to a subject's clips, and how they saw them. */
export interface PoseNote {
  kind: 'pose-note'
  /** The subject's name, and the file the corrections are against. */
  subject: string
  mesh: string
  /** The model's size (its largest extent), for reading the moves in body lengths. */
  size: number
  /** The camera they looked through, in the model's space. */
  camera: { position: Triple; target: Triple }
  frames: PoseFrameNote[]
  comment: string
}

const round = (n: number, places = 5) => {
  const k = 10 ** places
  return Math.round(n * k) / k
}
export const quad = (q: Quat): Quad => [
  round(q.x),
  round(q.y),
  round(q.z),
  round(q.w),
]
export const triple = (v: Vec3): Triple => [round(v.x), round(v.y), round(v.z)]

/** The bones that changed by more than `minDeg`, dropping the rest. */
export function changedBones(
  bones: Record<string, PoseBoneChange>,
  minDeg = 0.05
): Record<string, PoseBoneChange> {
  const out: Record<string, PoseBoneChange> = {}
  for (const [name, c] of Object.entries(bones)) {
    const [ax, ay, az, aw] = c.was
    const [bx, by, bz, bw] = c.now
    if (
      quatAngleDeg(
        { x: ax, y: ay, z: az, w: aw },
        { x: bx, y: by, z: bz, w: bw }
      ) >= minDeg
    )
      out[name] = c
  }
  return out
}

/** One line for a frame's corrections: `crawl at 0.40 s: forearm.L 20°, upper_arm.L 12°`. */
export function frameSummary(frame: PoseFrameNote, most = 4): string {
  const turns = Object.entries(frame.bones)
    .map(([name, c]) => {
      const [ax, ay, az, aw] = c.was
      const [bx, by, bz, bw] = c.now
      return {
        name,
        deg: quatAngleDeg(
          { x: ax, y: ay, z: az, w: aw },
          { x: bx, y: by, z: bz, w: bw }
        ),
      }
    })
    .filter((t) => t.deg >= 0.05)
    .sort((p, q) => q.deg - p.deg)
  const at = `${frame.clip} at ${frame.time.toFixed(2)} s`
  if (!turns.length) return `${at}: no change`
  const shown = turns
    .slice(0, most)
    .map((t) => `${t.name} ${Math.round(t.deg)}°`)
  const more = turns.length > most ? `, ${turns.length - most} more` : ''
  return `${at}: ${shown.join(', ')}${more}`
}

/**
 * A note as posts of at most `maxBytes` of JSON each (the dev server's debug
 * sink takes 64 KB a post): the frames shared out, every part carrying the
 * rest of the note and `part`/`parts` to put them back together.
 */
export function splitNote(
  note: PoseNote,
  maxBytes = 60000
): (PoseNote & { part: number; parts: number })[] {
  const size = (n: unknown) =>
    new TextEncoder().encode(JSON.stringify(n)).length
  const groups: PoseFrameNote[][] = [[]]
  const empty = size({ ...note, frames: [], part: 0, parts: 0 })
  let used = empty
  for (const f of note.frames) {
    const s = size(f) + 1
    if (groups[groups.length - 1].length && used + s > maxBytes) {
      groups.push([])
      used = empty
    }
    groups[groups.length - 1].push(f)
    used += s
  }
  return groups.map((frames, i) => ({
    ...note,
    frames,
    part: i + 1,
    parts: groups.length,
  }))
}
