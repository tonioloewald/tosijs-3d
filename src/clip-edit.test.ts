import { describe, expect, test } from 'bun:test'
import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { bestLoop, clipFrame, loopBlend, trimClip } from './clip-edit.js'
import { readBvh, writeBvh } from './bvh.js'
import {
  readGlbClips,
  sampleChannel,
  type GlbClip,
  type GlbClipChannel,
  type GlbClipSource,
} from './glb-clips.js'

const UAL = join(
  import.meta.dir,
  '..',
  '..',
  'static-assets',
  'assets',
  'quaternius',
  'UAL1.glb'
)

/** A turn about Y of `a` radians, as x, y, z, w. */
const yaw = (a: number) => [0, Math.sin(a / 2), 0, Math.cos(a / 2)]

/** A channel sampled from `f` at `fps` over [0, length]. */
function channel(
  node: string,
  path: 'rotation' | 'translation',
  length: number,
  f: (t: number) => number[],
  fps = 30
): GlbClipChannel {
  const n = Math.round(length * fps)
  const times = Float64Array.from({ length: n + 1 }, (_, i) => i / fps)
  const size = path === 'rotation' ? 4 : 3
  const values = new Float64Array(times.length * size)
  times.forEach((t, i) => values.set(f(t), i * size))
  return { node, path, interpolation: 'LINEAR', times, values }
}

/** A sway with a one-second period, and hips that walk forward at 1 m/s and bob. */
const SWAY: GlbClip = {
  name: 'sway',
  start: 0,
  end: 4,
  channels: [
    channel('Spine', 'rotation', 4, (t) =>
      yaw(0.4 * Math.sin(2 * Math.PI * t))
    ),
    channel('Hips', 'translation', 4, (t) => [
      0,
      1 + 0.05 * Math.sin(2 * Math.PI * t),
      t,
    ]),
  ],
}

const SOURCE: GlbClipSource = {
  bones: [
    {
      name: 'Hips',
      parent: null,
      rest: { x: 0, y: 0, z: 0, w: 1 },
      position: { x: 0, y: 1, z: 0 },
    },
    {
      name: 'Spine',
      parent: 'Hips',
      rest: { x: 0, y: 0, z: 0, w: 1 },
      position: { x: 0, y: 0.1, z: 0 },
    },
  ] as any,
  roles: { hips: 'Hips', spine: 'Spine' } as any,
  above: new Map(),
  aboveMatrix: new Map(),
  clips: [SWAY],
}

const angle = (a: number[], b: number[]) =>
  2 *
  Math.acos(
    Math.min(1, Math.abs(a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3]))
  )

describe('trimClip', () => {
  test('keeps the part between two times, from 0, with the values at both ends', () => {
    const t = trimClip(SWAY, 1.25, 2.6)
    expect(t.start).toBe(0)
    expect(t.end).toBeCloseTo(1.35, 9)
    expect(t.name).toBe('sway (trimmed)')
    for (const [ch, orig] of t.channels.map(
      (c, i) => [c, SWAY.channels[i]] as const
    )) {
      expect(ch.times[0]).toBe(0)
      expect(ch.times[ch.times.length - 1]).toBeCloseTo(1.35, 9)
      for (const at of [0, 0.4, 1.35])
        sampleChannel(ch, at).forEach((v, i) =>
          expect(v).toBeCloseTo(sampleChannel(orig, 1.25 + at)[i], 6)
        )
    }
  })

  test('ends are put in order and held to the clip', () => {
    const t = trimClip(SWAY, 9, -1)
    expect(t.end).toBe(4)
  })
})

describe('clipFrame', () => {
  test('one moment, held: two equal keys a frame apart', () => {
    const p = clipFrame(SWAY, 0.25)
    expect(p.end).toBeCloseTo(1 / 30, 9)
    for (const [ch, orig] of p.channels.map(
      (c, i) => [c, SWAY.channels[i]] as const
    )) {
      expect(ch.times.length).toBe(2)
      expect(sampleChannel(ch, 0)).toEqual(sampleChannel(ch, 1 / 30))
      sampleChannel(ch, 0).forEach((v, i) =>
        expect(v).toBeCloseTo(sampleChannel(orig, 0.25)[i], 9)
      )
    }
  })
})

describe('bestLoop', () => {
  test('moves a rough trim to whole periods, where the seam vanishes', () => {
    const r = bestLoop(SOURCE, SWAY, { from: 0.3, to: 2.9 })
    expect(r.cost).toBeLessThan(0.01)
    const len = r.to - r.from
    expect(Math.abs(len - Math.round(len))).toBeLessThan(0.05)
    expect(Math.abs(r.from - 0.3)).toBeLessThanOrEqual(0.5 + 1e-9)
    expect(Math.abs(r.to - 2.9)).toBeLessThanOrEqual(0.5 + 1e-9)
  })

  test('a frame where the pose matches but the body moves the other way is not a seam', () => {
    // sin is the same at t and 0.5 - t, moving opposite ways: the velocity tells them apart.
    const r = bestLoop(SOURCE, SWAY, {
      from: 0.1,
      to: 0.9,
      reach: 0.15,
      minLength: 0.1,
    })
    const v = (t: number) => Math.cos(2 * Math.PI * t)
    expect(Math.sign(v(r.from))).toBe(Math.sign(v(r.to)))
  })

  test('with the hips still, a joint swinging back the other way is not a seam', () => {
    // A wave: the arm passes each angle twice a period, once each way, and
    // the hips do not move, so only the arm's own turning can tell them apart.
    const wave: GlbClip = {
      name: 'wave',
      start: 0,
      end: 4,
      channels: [
        channel('Arm', 'rotation', 4, (t) =>
          yaw(0.8 * Math.sin(2 * Math.PI * t))
        ),
        channel('Hips', 'translation', 4, () => [0, 1, 0]),
      ],
    }
    // The arm's speed, radians a second. Across a good seam it barely changes:
    // a seam at a turnaround (both ends by the top of the swing) is fine; one
    // where the arm passes the middle going up at one end and down at the
    // other (a jump of 2 x 5 rad/s) is what the hips cannot catch.
    const speed = (t: number) => 0.8 * 2 * Math.PI * Math.cos(2 * Math.PI * t)
    for (const [from, to] of [
      [0.5, 2.6],
      [0.3, 2.9],
      [1.2, 3.1],
      [0.6, 1.8],
    ]) {
      const r = bestLoop(SOURCE, wave, { from, to })
      expect(Math.abs(speed(r.to) - speed(r.from))).toBeLessThan(1.5)
      expect(r.cost).toBeLessThan(0.05)
    }
  })

  test("a trim that already loops at the clip's own ends is kept", () => {
    // A walk with no bob, one period a second: (0, 2) loops exactly. At the
    // clip's first frame the hips' speed must still read as 1.2 m/s.
    const walk: GlbClip = {
      name: 'walk',
      start: 0,
      end: 3,
      channels: [
        channel('Spine', 'rotation', 3, (t) =>
          yaw(0.4 * Math.sin(2 * Math.PI * t))
        ),
        channel('Hips', 'translation', 3, (t) => [0, 1, 1.2 * t]),
      ],
    }
    const exact = bestLoop(SOURCE, walk, { from: 0, to: 2, reach: 0 })
    expect(exact.cost).toBeLessThan(0.01)
    const r = bestLoop(SOURCE, walk, { from: 0, to: 2 })
    expect(r.cost).toBeLessThan(0.01)
    const len = r.to - r.from
    expect(Math.abs(len - Math.round(len))).toBeLessThan(0.05)
  })
})

describe('loopBlend', () => {
  test('the end meets the start; the clip is the fade shorter', () => {
    const rough = trimClip(SWAY, 0.3, 2.65)
    const raw = angle(
      sampleChannel(rough.channels[0], 0),
      sampleChannel(rough.channels[0], rough.end)
    )
    expect(raw).toBeGreaterThan(0.3)
    const l = loopBlend(SOURCE, rough, 0.3)
    expect(l.end).toBeCloseTo(rough.end - 0.3, 6)
    const spine = l.channels[0]
    expect(
      angle(sampleChannel(spine, 0), sampleChannel(spine, l.end))
    ).toBeLessThan(1e-6)
    // Before the fade, the clip is as it was (shifted by the fade).
    sampleChannel(spine, 0.5).forEach((x, i) =>
      expect(x).toBeCloseTo(sampleChannel(rough.channels[0], 0.8)[i], 6)
    )
  })

  test('travel is kept sideways, and the height meets the start', () => {
    const rough = trimClip(SWAY, 0.3, 2.65)
    const l = loopBlend(SOURCE, rough, 0.3)
    const hips = l.channels[1]
    const [, y0, z0] = sampleChannel(hips, 0)
    const [, y1, z1] = sampleChannel(hips, l.end)
    expect(y1).toBeCloseTo(y0, 6)
    // It still walked forward the whole way, never dragged back.
    expect(z1 - z0).toBeCloseTo(l.end, 1)
    let last = -Infinity
    for (let t = 0; t <= l.end; t += 1 / 30) {
      const z = sampleChannel(hips, t)[2]
      expect(z).toBeGreaterThan(last - 1e-9)
      last = z
    }
  })

  test('a fade longer than a third of the clip is held to a third', () => {
    const l = loopBlend(SOURCE, SWAY, 3)
    expect(l.end).toBeCloseTo(4 - 4 / 3, 6)
  })
})

describe.skipIf(!existsSync(UAL))("on UAL's own clips", () => {
  const ual = existsSync(UAL)
    ? readGlbClips(new Uint8Array(readFileSync(UAL)))
    : (null as unknown as GlbClipSource)

  test('a trimmed and blended idle survives BVH, and loops', () => {
    const idle = ual.clips.find((c) => /^Idle/.test(c.name)) ?? ual.clips[0]
    const len = idle.end - idle.start
    const near = bestLoop(ual, idle, {
      from: idle.start + len * 0.1,
      to: idle.end - len * 0.1,
    })
    expect(Number.isFinite(near.cost)).toBe(true)
    const loop = loopBlend(
      ual,
      trimClip(idle, near.from, near.to),
      0.2,
      'idle loop'
    )
    const back = readBvh(writeBvh(ual, loop), { name: 'idle loop' })
    expect(back.clips[0].end).toBeCloseTo(loop.end, 1)
    // Every turning joint's seam, after the round trip, under a degree.
    for (const ch of back.clips[0].channels.filter(
      (c) => c.path === 'rotation'
    )) {
      const seam = angle(
        sampleChannel(ch, 0),
        sampleChannel(ch, back.clips[0].end)
      )
      expect(seam).toBeLessThan((1 * Math.PI) / 180)
    }
  })
})

describe('long clips and morph weights', () => {
  // Two morph targets: a blink that closes and opens once a second.
  const blink: GlbClipChannel = (() => {
    const times = Float64Array.from({ length: 121 }, (_, i) => i / 30)
    const values = new Float64Array(times.length * 2)
    times.forEach((t, i) =>
      values.set([Math.abs(Math.sin(Math.PI * t)), 0.5], i * 2)
    )
    return {
      node: 'Face',
      path: 'weights',
      interpolation: 'LINEAR',
      times,
      values,
    }
  })()
  const FACE: GlbClip = { ...SWAY, channels: [...SWAY.channels, blink] }

  test('trim, pose and loop keep a morph weights channel, its values per key', () => {
    for (const out of [
      trimClip(FACE, 0.5, 3),
      clipFrame(FACE, 1.5),
      loopBlend(SOURCE, FACE, 0.5),
    ]) {
      const w = out.channels.find((c) => c.path === 'weights')!
      expect(w).toBeDefined()
      expect(w.values.length).toBe(w.times.length * 2)
      expect(sampleChannel(w, 0)[1]).toBeCloseTo(0.5, 9)
    }
    const t = trimClip(FACE, 0.5, 3)
    const w = t.channels.find((c) => c.path === 'weights')!
    expect(sampleChannel(w, 0)[0]).toBeCloseTo(1, 6) // eyes shut at 0.5 s
  })

  test('a 32k-key capture trims and loops in a moment', () => {
    const LONG: GlbClip = {
      name: 'long',
      start: 0,
      end: 1092,
      channels: [
        channel('Spine', 'rotation', 1092, (t) =>
          yaw(0.4 * Math.sin(2 * Math.PI * t))
        ),
      ],
    }
    expect(LONG.channels[0].times.length).toBeGreaterThan(32000)
    const t0 = performance.now()
    trimClip(LONG, 1, 1091)
    loopBlend(SOURCE, LONG, 1)
    // Walking the keys for every sample took a quarter of a second here.
    expect(performance.now() - t0).toBeLessThan(150)
  })
})
