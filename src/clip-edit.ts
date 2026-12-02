/*#
# clip editing

**Cutting a clip down to the part you want, and making it loop.** A motion
capture runs on: a BVH from a suit, a webcam take, ten seconds of someone
waving. What a character plays is usually a piece of it, and an idle or a
wave has to come round again without a pop. These are the edits, on the clip
format every source shares ([[glb-clips]]'s `GlbClip`), so they serve BVH,
GLB clips and captures alike:

- `trimClip(clip, from, to)` keeps the part between two times (seconds), as a
  clip of its own starting at 0.
- `clipFrame(clip, t)` keeps one moment: a POSE, as a clip that holds it.
  Scrub to the frame you want and keep it; more precise than holding still.
- `bestLoop(source, clip, { from, to })` moves a trim's two ends, each within
  `reach` seconds of where it is, to the pair of frames whose poses are
  closest, so the loop's seam is as small as the clip allows.
- `loopBlend(source, clip, seconds)` cross-fades the clip's last `seconds`
  into its first, so the end flows into the start. The clip is `seconds`
  shorter: its first `seconds` are what the tail fades into.

```javascript
import { readBvh } from 'tosijs-3d/bvh'
import { trimClip, bestLoop, loopBlend } from 'tosijs-3d/clip-edit'

const source = readBvh(text)
const take = source.clips[0]
const { from, to } = bestLoop(source, take, { from: 2, to: 4.5 })
const loop = loopBlend(source, trimClip(take, from, to), 0.25)
```

The [character builder](/character-builder/) does this from its playback row:
drag the trim handles, **best loop**, **loop blend**, then keep the result as
a clip of your own.

## How the seam is measured

Two poses are as far apart as the sum, over every turning joint, of the angle
between them, plus how differently the hips are moving (their velocity, in
m/s, times `velocityWeight`, default 2): a walk whose legs match but whose
body is stopping at one end and moving at the other still pops. Positions
are not compared, since a clip that travels ends somewhere else by design.

## How the blend keeps travel

Rotations are slerped and the hips' position lerped, eased in and out. A clip
that travels (root motion) would be dragged back to where it began by a
plain blend, so the head it fades into is moved on by how far the hips went
across the loop, sideways only: their height blends straight, so the end
meets the start.

Pure: no DOM, no Babylon.
*/
/*{ "parent": "retarget" }*/

import { sampleChannel } from './glb-clips.js'
import type { GlbClip, GlbClipChannel, GlbClipSource } from './glb-clips.js'

/** Keys a second for the edits that resample (default 30). */
const FPS = 30

const clamp = (v: number, lo: number, hi: number) =>
  Math.max(lo, Math.min(hi, v))

/** A channel's value size (rotations 4, translation and scale 3). */
const sizeOf = (ch: GlbClipChannel) =>
  ch.path === 'rotation' ? 4 : ch.path === 'weights' ? 0 : 3

/** A channel rebuilt from samples at `times` (LINEAR, or STEP kept). */
function resampled(
  ch: GlbClipChannel,
  times: number[],
  value: (t: number, i: number) => number[],
  shift: number
): GlbClipChannel {
  const size = sizeOf(ch)
  const values = new Float64Array(times.length * size)
  times.forEach((t, i) => values.set(value(t, i), i * size))
  return {
    node: ch.node,
    path: ch.path,
    interpolation: ch.interpolation === 'STEP' ? 'STEP' : 'LINEAR',
    times: Float64Array.from(times, (t) => t - shift),
    values,
  }
}

/** The times a channel needs between `from` and `to`: both ends and its own keys between. */
function keyTimes(ch: GlbClipChannel, from: number, to: number): number[] {
  const out = [from]
  for (const t of ch.times) if (t > from + 1e-6 && t < to - 1e-6) out.push(t)
  if (to > from) out.push(to)
  return out
}

/**
 * The part of `clip` between `from` and `to` (seconds, clamped to the clip),
 * as a clip of its own that starts at 0. Its keys are the clip's own keys
 * between, plus the values at both ends.
 */
export function trimClip(
  clip: GlbClip,
  from: number,
  to: number,
  name = `${clip.name} (trimmed)`
): GlbClip {
  const a = clamp(Math.min(from, to), clip.start, clip.end)
  const b = clamp(Math.max(from, to), clip.start, clip.end)
  const channels = clip.channels
    .filter((ch) => sizeOf(ch) > 0)
    .map((ch) =>
      resampled(ch, keyTimes(ch, a, b), (t) => sampleChannel(ch, t), a)
    )
  return { name, start: 0, end: b - a, channels }
}

/**
 * One moment of `clip` as a clip that holds it: a POSE. Two keys a frame
 * apart, the same, so it plays and loops as any clip does.
 */
export function clipFrame(
  clip: GlbClip,
  t: number,
  name = `${clip.name} (pose)`
): GlbClip {
  const at = clamp(t, clip.start, clip.end)
  const hold = 1 / FPS
  const channels = clip.channels
    .filter((ch) => sizeOf(ch) > 0)
    .map((ch) => {
      const v = sampleChannel(ch, at)
      return resampled(ch, [0, hold], () => v, 0)
    })
  return { name, start: 0, end: hold, channels }
}

/** The angle between two rotations (x, y, z, w), radians. */
function angleBetween(a: number[], b: number[]): number {
  const d = Math.abs(a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3])
  return 2 * Math.acos(Math.min(1, d))
}

/**
 * How fast a joint turns from `a` to `b` over `seconds`: its axis times its
 * angle a second (the shortest way). Signed, so a joint passing an angle one
 * way and the same joint passing it back the other way are told apart.
 */
function turning(a: number[], b: number[], seconds: number): number[] {
  if (!(seconds > 0)) return [0, 0, 0]
  // b times a's inverse (a conjugate, for a unit rotation).
  const [ax, ay, az, aw] = [-a[0], -a[1], -a[2], a[3]]
  const [bx, by, bz, bw] = b
  let x = bw * ax + bx * aw + by * az - bz * ay
  let y = bw * ay - bx * az + by * aw + bz * ax
  let z = bw * az + bx * ay - by * ax + bz * aw
  let w = bw * aw - bx * ax - by * ay - bz * az
  if (w < 0) [x, y, z, w] = [-x, -y, -z, -w]
  const s = Math.hypot(x, y, z)
  if (s < 1e-12) return [0, 0, 0]
  const k = (2 * Math.atan2(s, w)) / s / seconds
  return [x * k, y * k, z * k]
}

export interface BestLoopOptions {
  /** The trim's start now, seconds (default the clip's start). */
  from?: number
  /** The trim's end now, seconds (default the clip's end). */
  to?: number
  /** How far either end may move, seconds (default 0.5). */
  reach?: number
  /** The loop's shortest length, seconds (default 0.5). */
  minLength?: number
  /** Frames a second searched (default 30). */
  fps?: number
  /** Radians of joint angle a metre a second of hip velocity counts as (default 2). */
  velocityWeight?: number
  /** Radians of joint angle a radian a second of a joint's turning counts as (default 0.1). */
  turnWeight?: number
}

/**
 * The best place to cut a loop near a trim: the frames within `reach` of each
 * end whose poses are closest (summed joint angles, how each joint is turning,
 * and the hips' velocity). `cost` is that distance, in radians (0: the seam is
 * invisible). Matching the turning as well as the angle is what keeps an arm
 * that passes the same angle on its way back from reading as a seam.
 */
export function bestLoop(
  source: GlbClipSource,
  clip: GlbClip,
  options: BestLoopOptions = {}
): { from: number; to: number; cost: number } {
  const fps = options.fps ?? FPS
  const reach = options.reach ?? 0.5
  const minLength = options.minLength ?? 0.5
  const kv = options.velocityWeight ?? 2
  const kw = options.turnWeight ?? 0.1
  const from = clamp(options.from ?? clip.start, clip.start, clip.end)
  const to = clamp(options.to ?? clip.end, clip.start, clip.end)
  const rot = clip.channels.filter((ch) => ch.path === 'rotation')
  const hips = clip.channels.find(
    (ch) => ch.path === 'translation' && ch.node === source.roles.hips
  )
  const frames = (lo: number, hi: number) => {
    const a = clamp(lo, clip.start, clip.end)
    const b = clamp(hi, clip.start, clip.end)
    const n = Math.max(0, Math.round((b - a) * fps))
    return Array.from({ length: n + 1 }, (_, i) =>
      n === 0 ? a : a + (i / n) * (b - a)
    )
  }
  const dt = 1 / fps
  // Velocities as playback crosses the seam: the frame INTO the loop's end
  // (side -1) and the frame OUT of its start (side 1), both inside the trim,
  // so every candidate is measured alike, at the clip's own ends too. Divided
  // by the time actually sampled (less than a frame only against the clip's
  // edge, for a loop shorter than a frame).
  const pose = (t: number, side: 1 | -1) => {
    const ta = side > 0 ? t : Math.max(clip.start, t - dt)
    const tb = side > 0 ? Math.min(clip.end, t + dt) : t
    const span = tb - ta
    return {
      q: rot.map((ch) => sampleChannel(ch, t)),
      w: rot.map((ch) =>
        turning(sampleChannel(ch, ta), sampleChannel(ch, tb), span)
      ),
      v:
        hips == null || !(span > 0)
          ? [0, 0, 0]
          : (() => {
              const a = sampleChannel(hips, ta)
              const b = sampleChannel(hips, tb)
              return b.map((x, i) => (x - a[i]) / span)
            })(),
    }
  }
  const ins = frames(from - reach, from + reach).map((t) => ({
    t,
    p: pose(t, 1),
  }))
  const outs = frames(to - reach, to + reach).map((t) => ({
    t,
    p: pose(t, -1),
  }))
  let best = { from, to, cost: Infinity }
  for (const i of ins)
    for (const o of outs) {
      if (o.t - i.t < minLength - 1e-9) continue
      let cost = 0
      for (let k = 0; k < i.p.q.length; k++) {
        const wi = i.p.w[k]
        const wo = o.p.w[k]
        cost +=
          angleBetween(i.p.q[k], o.p.q[k]) +
          kw * Math.hypot(wo[0] - wi[0], wo[1] - wi[1], wo[2] - wi[2])
      }
      cost +=
        kv *
        Math.hypot(
          o.p.v[0] - i.p.v[0],
          o.p.v[1] - i.p.v[1],
          o.p.v[2] - i.p.v[2]
        )
      if (cost < best.cost) best = { from: i.t, to: o.t, cost }
    }
  return best.cost === Infinity ? { from, to, cost: Infinity } : best
}

/** Slerp, the short way round. */
function slerp(a: number[], b: number[], u: number): number[] {
  let dot = a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3]
  const bb = dot < 0 ? b.map((x) => -x) : b
  dot = Math.abs(dot)
  if (dot > 0.9995) {
    const r = a.map((x, i) => x + (bb[i] - x) * u)
    const l = Math.hypot(...r) || 1
    return r.map((x) => x / l)
  }
  const th = Math.acos(dot)
  const s = Math.sin(th)
  return a.map(
    (x, i) => (x * Math.sin((1 - u) * th) + bb[i] * Math.sin(u * th)) / s
  )
}

/** Up, in a top joint's own space (the model root's +Y through its parent's turn). */
function upIn(source: GlbClipSource, node: string): number[] {
  const m = source.aboveMatrix.get(node)
  if (m == null) return [0, 1, 0]
  // Column-major: row 1 of the rotation is +Y taken back into the joint's space.
  const u = [m[1], m[5], m[9]]
  const l = Math.hypot(u[0], u[1], u[2]) || 1
  return u.map((x) => x / l)
}

/**
 * `clip` made to loop: its last `seconds` cross-fade into its first, so the
 * end flows into the start. The result starts where the fade's head ends, and
 * is `seconds` shorter. `seconds` is at most a third of the clip.
 */
export function loopBlend(
  source: GlbClipSource,
  clip: GlbClip,
  seconds: number,
  name = clip.name
): GlbClip {
  const length = clip.end - clip.start
  const s = clamp(seconds, 0, length / 3)
  if (s <= 0) return { ...clip, name }
  const a = clip.start + s
  const b = clip.end
  const fadeFrom = b - s
  // The clip's own keys up to the fade (a capture is not smeared by resampling
  // it), then the fade sampled at FPS.
  const n = Math.max(1, Math.round(s * FPS))
  const fade = Array.from({ length: n }, (_, i) => fadeFrom + ((i + 1) / n) * s)
  const ease = (u: number) => u * u * (3 - 2 * u)
  const channels = clip.channels
    .filter((ch) => sizeOf(ch) > 0)
    .map((ch) => {
      // Travel: the head moves on by how far this channel went across the
      // loop, sideways only (a hips' height must meet the start).
      let shift = [0, 0, 0]
      if (ch.path === 'translation') {
        const d = sampleChannel(ch, b).map(
          (x, i) => x - sampleChannel(ch, a)[i]
        )
        const up = upIn(source, ch.node)
        const h = d[0] * up[0] + d[1] * up[1] + d[2] * up[2]
        shift = d.map((x, i) => x - h * up[i])
      }
      return resampled(
        ch,
        [...keyTimes(ch, a, fadeFrom), ...fade],
        (t) => {
          const tail = sampleChannel(ch, t)
          if (t <= fadeFrom) return tail
          const u = ease((t - fadeFrom) / s)
          const head = sampleChannel(ch, t - (b - a))
          if (ch.path === 'rotation') return slerp(tail, head, u)
          return tail.map((x, i) => x + (head[i] + shift[i] - x) * u)
        },
        a
      )
    })
  return { name, start: 0, end: b - a, channels }
}
