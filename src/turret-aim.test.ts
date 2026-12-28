import { describe, expect, test } from 'bun:test'
import { ballisticAim, ballisticStep } from './ballistics.js'
import {
  followTarget,
  turretAim,
  turretSkill,
  type TargetTrack,
  type TurretShot,
} from './turret-aim.js'

/*
The shells are FLOWN, not compared with a formula: what matters is how close one
passes to its target, and the turret flies its shells with the same integrator.
*/

const MOUNT = { x: 0, y: 0.55, z: 0 }

/** A target `z` metres off, 5 m up, crossing at `cross` m/s; a turret's defaults else. */
const shot = (
  z: number,
  smart: number,
  more: Partial<TurretShot> & { cross?: number } = {}
): TurretShot => {
  const { cross = 0, ...rest } = more
  return {
    mount: MOUNT,
    target: { x: 0, y: 5, z },
    velocity: { x: cross, y: 0, z: 0 },
    speed: 24,
    gravity: -9.81,
    drag: 0.01,
    mass: 1,
    smart,
    ...rest,
  }
}

/** Fire along the aim, as b3d-turret does, and say how close the shell came. */
function miss(s: TurretShot): number {
  const aim = turretAim(s)
  const shell = {
    pos: {
      x: MOUNT.x + aim.x * 0.6,
      y: MOUNT.y + aim.y * 0.6,
      z: MOUNT.z + aim.z * 0.6,
    },
    vel: { x: aim.x * s.speed, y: aim.y * s.speed, z: aim.z * s.speed },
  }
  const params = {
    gravity: { x: 0, y: s.gravity, z: 0 },
    dragCoeff: s.drag,
    mass: s.mass,
  }
  const dt = 1 / 120
  let best = Infinity
  for (let i = 0; i < 960; i++) {
    const t = i * dt
    best = Math.min(
      best,
      Math.hypot(
        s.target.x + s.velocity.x * t - shell.pos.x,
        s.target.y + s.velocity.y * t - shell.pos.y,
        s.target.z + s.velocity.z * t - shell.pos.z
      )
    )
    ballisticStep(shell, params, dt)
  }
  return best
}

const elevation = (a: { y: number }) => (Math.asin(a.y) * 180) / Math.PI

describe('turretSkill: the harder a part is to work out, the later it comes in', () => {
  test('the stages', () => {
    expect(turretSkill(0)).toEqual({ lead: 0, drop: 0, meet: 0, air: 0 })
    expect(turretSkill(0.25)).toEqual({ lead: 0.5, drop: 0, meet: 0, air: 0 })
    expect(turretSkill(0.5)).toEqual({ lead: 1, drop: 0.5, meet: 0, air: 0 })
    expect(turretSkill(0.75)).toEqual({ lead: 1, drop: 1, meet: 1, air: 0 })
    expect(turretSkill(1)).toEqual({ lead: 1, drop: 1, meet: 1, air: 1 })
    expect(turretSkill(0.625).meet).toBeCloseTo(0.5, 9)
    expect(turretSkill(0.875).air).toBeCloseTo(0.5, 9)
  })

  test('anything else is one end of the scale', () => {
    expect(turretSkill(-3)).toEqual(turretSkill(0))
    expect(turretSkill(NaN)).toEqual(turretSkill(0))
    expect(turretSkill(4)).toEqual(turretSkill(1))
  })
})

describe('turretAim', () => {
  test('at 0 it aims straight at where the target is now', () => {
    expect(miss(shot(30, 0))).toBeGreaterThan(8)
    const aim = turretAim(shot(30, 0, { cross: 8 }))
    expect(aim.x).toBe(0)
    expect(aim.y / aim.z).toBeCloseTo(4.45 / 30, 6)
  })

  test('at 0.5 it aims as it did before the later stages: rough lead, half the drop', () => {
    const s = shot(26, 0.5, { cross: 8, speed: 30 })
    const far = Math.hypot(26, 4.45)
    const point = { x: (8 * far) / 30, y: 5, z: 26 }
    const d = Math.hypot(point.x, 4.45, point.z)
    const straight = { x: point.x / d, y: 4.45 / d, z: point.z / d }
    const arc = ballisticAim(MOUNT, point, 30, -9.81)!
    const want = {
      x: (straight.x + arc.x) / 2,
      y: (straight.y + arc.y) / 2,
      z: (straight.z + arc.z) / 2,
    }
    const l = Math.hypot(want.x, want.y, want.z)
    const aim = turretAim(s)
    expect(aim.x).toBeCloseTo(want.x / l, 9)
    expect(aim.y).toBeCloseTo(want.y / l, 9)
    expect(aim.z).toBeCloseTo(want.z / l, 9)
  })

  test('the air plays no part until the last stage', () => {
    for (const smart of [0.3, 0.6, 0.75]) {
      const more = { cross: 8, speed: 35 }
      expect(turretAim(shot(25, smart, { ...more, drag: 0.03 }))).toEqual(
        turretAim(shot(25, smart, { ...more, drag: 0 }))
      )
    }
    // So a slowing shell still falls short at 0.75.
    expect(miss(shot(25, 0.75, { drag: 0.03, speed: 35 }))).toBeGreaterThan(1.2)
  })

  test('by 0.75 it leads to where shell and target meet', () => {
    // A fast shell in a vacuum: 1.84 m behind at 0.5, on it at 0.75.
    const vacuum = { cross: 8, speed: 35, drag: 0 }
    expect(miss(shot(30, 0.5, vacuum))).toBeGreaterThan(1.2)
    expect(miss(shot(30, 0.75, vacuum))).toBeLessThan(0.4)
    // One coming straight at it: the rough lead took it for further off.
    const coming = { velocity: { x: 0, y: 0, z: -10 } }
    expect(miss(shot(30, 0.75, coming))).toBeLessThan(0.6)
  })

  test('at 1 it knows its shells: a standing target at the end of its range', () => {
    // 1.8 m wide of it with gravity alone allowed for.
    expect(miss(shot(30, 1))).toBeLessThan(0.4)
    expect(miss(shot(20, 1))).toBeLessThan(0.4)
    expect(miss(shot(12, 1))).toBeLessThan(0.4)
    expect(miss(shot(25, 1, { drag: 0.03, speed: 35 }))).toBeLessThan(0.4)
  })

  test('at 1 a slowed shell arrives late, and the lead allows for it', () => {
    expect(miss(shot(30, 0.75, { cross: 8, speed: 35 }))).toBeGreaterThan(1)
    expect(miss(shot(30, 1, { cross: 8, speed: 35 }))).toBeLessThan(0.4)
    expect(miss(shot(30, 1, { cross: 8 }))).toBeLessThan(0.4)
    // A slow shell with no drag still takes longer up its arc than in a line.
    expect(miss(shot(30, 1, { cross: 8, drag: 0 }))).toBeLessThan(0.5)
  })

  test('over many shots, more skill is a closer shot, tenth by tenth', () => {
    const shots: Partial<TurretShot>[] = []
    for (const speed of [24, 35, 60])
      for (const far of [14, 26])
        for (const [x, z] of [
          [0, 0],
          [6, 0],
          [-4, 4],
          [5, -5],
          [0, -8],
        ])
          for (const drag of [0, 0.01])
            shots.push({
              speed,
              drag,
              target: { x: 0, y: 4, z: far },
              velocity: { x, y: 0, z },
            })
    const mean = (smart: number) =>
      shots.reduce((sum, more) => sum + miss(shot(0, smart, more)), 0) /
      shots.length
    const means = Array.from({ length: 11 }, (_, i) => mean(i / 10))
    // The last tenth is at the floor (0.16 m: the formula, and the shell's own
    // half-step of gravity), so it only has to hold what 0.9 reached.
    for (let i = 1; i < 10; i++) expect(means[i]).toBeLessThan(means[i - 1])
    expect(means[10]).toBeLessThan(means[9] + 0.02)
    expect(means[0]).toBeGreaterThan(2)
    expect(means[10]).toBeLessThan(0.3)
  })

  test('past its reach it lobs, and the barrel does not jump as a target leaves range', () => {
    // 24 m/s carries 58.7 m with no drag.
    const level = (z: number, smart: number, drag: number) =>
      turretAim(shot(z, smart, { drag, target: { x: 0, y: 0.55, z } }))
    for (const smart of [0.75, 1]) {
      expect(elevation(level(70, smart, 0))).toBeGreaterThan(30)
      const inside = elevation(level(58.6, smart, 0))
      const outside = elevation(level(58.8, smart, 0))
      expect(Math.abs(inside - outside)).toBeLessThan(3)
    }
    // A slowing shell falls short of 50 m: it takes the arc it would need without drag.
    expect(elevation(level(50, 1, 0.01))).toBeGreaterThan(25)
  })

  test('the aim is always a direction', () => {
    const odd: Partial<TurretShot>[] = [
      { mass: 0 },
      { drag: 0 },
      { gravity: 0 },
      { smart: 4 },
      { smart: -1 },
      { smart: NaN },
      { speed: 0 },
      { target: { x: 0, y: 30, z: 0 } },
      { drag: 5 },
      { velocity: { x: 0, y: 0, z: 40 } },
      { velocity: { x: 300, y: 0, z: 0 } },
    ]
    for (const more of odd)
      for (const smart of [0.6, 1]) {
        const a = turretAim(shot(20, smart, more))
        expect(Math.hypot(a.x, a.y, a.z)).toBeCloseTo(1, 6)
      }
  })
})

describe('followTarget', () => {
  // Uneven frames, 25 to 75 ms: what a busy page gives.
  const frames = (n: number) =>
    Array.from({ length: n }, (_, i) => 0.05 + 0.025 * Math.sin(i * 2.4))

  /** A target at a steady `v` along x, seen ONE FRAME LATE, as a mesh is. */
  function follow(v: number, n: number, seen: (t: TargetTrack) => void) {
    let track: TargetTrack | null = null
    let x = 0
    let stale = 0
    for (const dt of frames(n)) {
      track = followTarget(track, { x: stale, y: 5, z: 20 }, dt)
      seen(track)
      stale = x
      x += v * dt
    }
  }

  test('a steady target reads steady, though one frame’s reading swings by half', () => {
    const steps = frames(40)
    const raw = steps.slice(1).map((dt, i) => (5 * steps[i]) / dt)
    expect(Math.max(...raw)).toBeGreaterThan(7)
    expect(Math.min(...raw)).toBeLessThan(3.5)
    const readings: number[] = []
    follow(5, 40, (t) => readings.push(t.velocity.x))
    for (const v of readings.slice(12)) {
      expect(v).toBeGreaterThan(4.2)
      expect(v).toBeLessThan(5.8)
    }
  })

  test('it has a reading from the second sighting, not after a wait', () => {
    let track = followTarget(null, { x: 0, y: 0, z: 0 }, 1 / 60)
    expect(track.velocity).toEqual({ x: 0, y: 0, z: 0 })
    track = followTarget(track, { x: 0.1, y: 0, z: 0 }, 1 / 60)
    expect(track.velocity.x).toBeCloseTo(6, 9)
    track = followTarget(track, { x: 0.2, y: 0, z: 0 }, 1 / 60)
    expect(track.velocity.x).toBeCloseTo(6, 9)
  })

  test('a target that turns is followed within half a second', () => {
    let track: TargetTrack | null = null
    let x = 0
    const dt = 1 / 60
    for (let i = 0; i < 60; i++)
      track = followTarget(track, { x: (x += 5 * dt), y: 0, z: 0 }, dt)
    expect(track!.velocity.x).toBeCloseTo(5, 6)
    for (let i = 0; i < 6; i++)
      track = followTarget(track, { x: (x -= 5 * dt), y: 0, z: 0 }, dt)
    // A tenth of a second on, it is still led the old way.
    expect(track!.velocity.x).toBeGreaterThan(0)
    for (let i = 0; i < 30; i++)
      track = followTarget(track, { x: (x -= 5 * dt), y: 0, z: 0 }, dt)
    expect(track!.velocity.x).toBeLessThan(-4.3)
  })

  test('the floating origin moving is not the target moving', () => {
    let track: TargetTrack | null = null
    let x = 0
    const dt = 1 / 60
    for (let i = 0; i < 60; i++)
      track = followTarget(track, { x: (x += 80 * dt), y: 0, z: 0 }, dt)
    track = followTarget(track, { x: x - 4000, y: 0, z: 2500 }, dt)
    expect(track.velocity.x).toBeCloseTo(80, 6)
    expect(track.velocity.z).toBe(0)
    expect(track.at).toEqual({ x: x - 4000, y: 0, z: 2500 })
    track = followTarget(track, { x: x - 4000 + 80 * dt, y: 0, z: 2500 }, dt)
    expect(track.velocity.x).toBeCloseTo(80, 6)
  })

  test('a frame of no time changes nothing, and a getter-only vector is read', () => {
    const track = followTarget(null, { x: 1, y: 2, z: 3 }, 1 / 60)
    expect(followTarget(track, { x: 9, y: 9, z: 9 }, 0)).toBe(track)
    const v = Object.create({
      get x() {
        return 4
      },
      get y() {
        return 5
      },
      get z() {
        return 6
      },
    })
    expect(followTarget(null, v, 1 / 60).at).toEqual({ x: 4, y: 5, z: 6 })
  })
})
