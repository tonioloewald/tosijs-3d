import { describe, expect, test } from 'bun:test'
import { ballisticStep } from './ballistics.js'
import { turretAim, type TurretShot } from './turret-aim.js'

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

describe('turretAim', () => {
  test('a smart turret hits at the end of its range, though its shells slow down', () => {
    // 1.85 m wide of it when only gravity was allowed for.
    expect(miss(shot(30, 1))).toBeLessThan(0.6)
    expect(miss(shot(20, 1))).toBeLessThan(0.6)
    expect(miss(shot(12, 1))).toBeLessThan(0.6)
  })

  test('a heavy drag is allowed for too', () => {
    expect(miss(shot(25, 1, { drag: 0.03, speed: 35 }))).toBeLessThan(0.8)
  })

  test('a dumb one still falls short, by as much as ever', () => {
    expect(miss(shot(30, 0))).toBeGreaterThan(8)
    const aim = turretAim(shot(30, 0, { cross: 8 }))
    // Straight at where it is now.
    expect(aim.x).toBe(0)
    expect(aim.y / aim.z).toBeCloseTo(4.45 / 30, 6)
  })

  test('every step up in skill is a closer shot', () => {
    for (const cross of [0, 8]) {
      const misses = [0, 0.25, 0.5, 0.75, 1].map((smart) =>
        miss(shot(28, smart, { cross, speed: 35 }))
      )
      for (let i = 1; i < misses.length; i++)
        expect(misses[i]).toBeLessThan(misses[i - 1])
    }
  })

  test('a slowed shell arrives late, and the lead allows for it', () => {
    // Allowing for the arc and not the lateness was 1.6 m wide here.
    expect(miss(shot(30, 1, { cross: 8, speed: 35 }))).toBeLessThan(0.8)
  })

  test('lead is full at 0.5, as without drag', () => {
    const at = (smart: number) =>
      turretAim(shot(20, smart, { cross: 8, drag: 0, gravity: 0 }))
    const bearing = (a: { x: number; z: number }) => Math.atan2(a.x, a.z)
    expect(bearing(at(0.5))).toBeCloseTo(bearing(at(1)), 6)
    expect(bearing(at(0.25))).toBeCloseTo(
      Math.atan2((8 * Math.hypot(20, 4.45)) / 24 / 2, 20),
      6
    )
  })

  test('past a slowing shell’s reach it lobs, not fires flat', () => {
    // 15 m/s carries 23 m without drag, and less with it.
    const s = shot(19, 1, { speed: 15, target: { x: 0, y: 1, z: 19 } })
    expect(turretAim(s).y).toBeGreaterThan(0.4)
  })

  test('the aim is always a direction', () => {
    const odd: Partial<TurretShot>[] = [
      { mass: 0 },
      { drag: 0 },
      { gravity: 0 },
      { smart: 4 },
      { smart: -1 },
      { speed: 0 },
      { target: { x: 0, y: 30, z: 0 } },
      { drag: 5 },
    ]
    for (const more of odd) {
      const a = turretAim(shot(20, 1, more))
      expect(Math.hypot(a.x, a.y, a.z)).toBeCloseTo(1, 6)
    }
  })
})
