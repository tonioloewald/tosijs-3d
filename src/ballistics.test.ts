/**
 * Pure tests for ballistic flight — gravity arc, drag (mass-dependent), and the
 * predict-path bomb sight (same integrator, so prediction == simulation).
 */
import { describe, test, expect } from 'bun:test'
import {
  ballisticStep,
  predictPath,
  ballisticAim,
  flatFireAim,
  type BallisticParams,
  type BallisticState,
} from './ballistics.js'

const G: BallisticParams = {
  gravity: { x: 0, y: -10, z: 0 },
  dragCoeff: 0,
  mass: 1,
}

describe('ballisticStep', () => {
  test('no-drag horizontal shot falls under gravity, keeps horizontal speed', () => {
    const s: BallisticState = {
      pos: { x: 0, y: 100, z: 0 },
      vel: { x: 20, y: 0, z: 0 },
    }
    for (let i = 0; i < 100; i++) ballisticStep(s, G, 0.01) // 1s total
    // vy ≈ -g·t = -10; vx unchanged (no drag)
    expect(s.vel.x).toBeCloseTo(20, 6)
    expect(s.vel.y).toBeCloseTo(-10, 6)
    // fell (Euler slightly under the analytic 5m, but clearly dropped ~5m)
    expect(s.pos.y).toBeLessThan(100)
    expect(s.pos.y).toBeGreaterThan(94)
    expect(s.pos.x).toBeCloseTo(20, 1) // ~20m downrange
  })

  test('drag bleeds forward speed; no drag keeps it', () => {
    const withDrag: BallisticParams = {
      gravity: { x: 0, y: 0, z: 0 },
      dragCoeff: 0.1,
      mass: 1,
    }
    const noDrag: BallisticParams = {
      gravity: { x: 0, y: 0, z: 0 },
      dragCoeff: 0,
      mass: 1,
    }
    const a: BallisticState = {
      pos: { x: 0, y: 0, z: 0 },
      vel: { x: 50, y: 0, z: 0 },
    }
    const b: BallisticState = {
      pos: { x: 0, y: 0, z: 0 },
      vel: { x: 50, y: 0, z: 0 },
    }
    for (let i = 0; i < 100; i++) {
      ballisticStep(a, withDrag, 0.01)
      ballisticStep(b, noDrag, 0.01)
    }
    expect(a.vel.x).toBeLessThan(50) // slowed by drag
    expect(b.vel.x).toBeCloseTo(50, 6) // unaffected
  })

  test('heavier mass is slowed LESS by the same drag (flatter/further)', () => {
    const light: BallisticParams = {
      gravity: { x: 0, y: 0, z: 0 },
      dragCoeff: 0.2,
      mass: 1,
    }
    const heavy: BallisticParams = {
      gravity: { x: 0, y: 0, z: 0 },
      dragCoeff: 0.2,
      mass: 5,
    }
    const l: BallisticState = {
      pos: { x: 0, y: 0, z: 0 },
      vel: { x: 50, y: 0, z: 0 },
    }
    const h: BallisticState = {
      pos: { x: 0, y: 0, z: 0 },
      vel: { x: 50, y: 0, z: 0 },
    }
    for (let i = 0; i < 100; i++) {
      ballisticStep(l, light, 0.01)
      ballisticStep(h, heavy, 0.01)
    }
    expect(h.vel.x).toBeGreaterThan(l.vel.x) // heavier retains more speed
    expect(h.pos.x).toBeGreaterThan(l.pos.x) // heavier travels further
  })
})

describe('predictPath (bomb sight)', () => {
  test('does not mutate the input state', () => {
    const s0: BallisticState = {
      pos: { x: 0, y: 50, z: 0 },
      vel: { x: 10, y: 0, z: 0 },
    }
    predictPath(s0, G, { dt: 0.02, maxSteps: 500, hitTest: (p) => p.y <= 0 })
    expect(s0.pos.y).toBe(50) // untouched
    expect(s0.vel.x).toBe(10)
  })

  test('reports the ground impact and matches stepping forward', () => {
    const s0: BallisticState = {
      pos: { x: 0, y: 50, z: 0 },
      vel: { x: 10, y: 0, z: 0 },
    }
    const { points, impact } = predictPath(s0, G, {
      dt: 0.02,
      maxSteps: 1000,
      hitTest: (p) => p.y <= 0,
    })
    expect(points[0]).toEqual({ x: 0, y: 50, z: 0 }) // starts at launch
    expect(impact).toBeDefined()
    expect(impact!.y).toBeLessThanOrEqual(0)
    expect(impact!.x).toBeGreaterThan(0) // downrange
    // prediction == simulation: last point is the impact
    expect(points[points.length - 1]).toEqual(impact!)
  })

  test('no impact within maxSteps → no impact reported', () => {
    const s0: BallisticState = {
      pos: { x: 0, y: 1000, z: 0 },
      vel: { x: 0, y: 0, z: 0 },
    }
    const { impact } = predictPath(s0, G, {
      dt: 0.02,
      maxSteps: 5, // far too few to reach the ground
      hitTest: (p) => p.y <= 0,
    })
    expect(impact).toBeUndefined()
  })
})

describe('ballisticAim (firing-elevation solver)', () => {
  test('no gravity → aims straight at the target', () => {
    const dir = ballisticAim(
      { x: 0, y: 0, z: 0 },
      { x: 10, y: 0, z: 0 },
      30,
      0
    )!
    expect(dir.x).toBeCloseTo(1, 6)
    expect(dir.y).toBeCloseTo(0, 6)
  })

  test('with gravity, a level distant target needs positive elevation', () => {
    const dir = ballisticAim(
      { x: 0, y: 0, z: 0 },
      { x: 40, y: 0, z: 0 },
      30,
      -9.81
    )!
    expect(dir.y).toBeGreaterThan(0) // tilts up to reach
    expect(dir.x).toBeGreaterThan(0)
  })

  test('the solved shot actually lands on the target (drop compensated)', () => {
    const origin = { x: 0, y: 2, z: 0 }
    const target = { x: 45, y: 1, z: 12 }
    const speed = 35
    const dir = ballisticAim(origin, target, speed, -9.81)!
    // fly it with the same integrator
    const s: BallisticState = {
      pos: { ...origin },
      vel: { x: dir.x * speed, y: dir.y * speed, z: dir.z * speed },
    }
    const params: BallisticParams = {
      gravity: { x: 0, y: -9.81, z: 0 },
      dragCoeff: 0,
      mass: 1,
    }
    // find closest approach to the target over the flight
    let best = Infinity
    for (let i = 0; i < 2000; i++) {
      ballisticStep(s, params, 0.005)
      const d = Math.hypot(
        s.pos.x - target.x,
        s.pos.y - target.y,
        s.pos.z - target.z
      )
      best = Math.min(best, d)
      if (s.pos.y < -5) break
    }
    expect(best).toBeLessThan(0.5) // passes within half a metre
  })

  // An arrow: slow, with a lot of drag. How far it passes above the target.
  const arrow = { gravity: { x: 0, y: -9.8, z: 0 }, dragCoeff: 0.01, mass: 1 }
  const missOf = (dist: number, up: number, drag?: BallisticParams) => {
    const origin = { x: 0, y: 1.45, z: 0 }
    const target = { x: dist * 0.6, y: 1.45 + up, z: dist * 0.8 }
    const dir = ballisticAim(origin, target, 40, -9.8, drag)
    if (dir == null) return null
    const s: BallisticState = {
      pos: { ...origin },
      vel: { x: dir.x * 40, y: dir.y * 40, z: dir.z * 40 },
    }
    for (let i = 0; i < 2000; i++) {
      ballisticStep(s, arrow, 1 / 90)
      if (Math.hypot(s.pos.x, s.pos.z) >= dist) return s.pos.y - target.y
    }
    return null
  }

  test('drag allowed for: a slow, draggy shot lands on the target', () => {
    // Without it, it falls short by more the further it goes.
    expect(missOf(25, 0)!).toBeLessThan(-0.3)
    for (const [dist, up] of [
      [5, 0],
      [25, 0],
      [25, 4],
      [25, -1],
      [40, 0],
    ])
      expect(Math.abs(missOf(dist, up, arrow)!)).toBeLessThan(0.08)
  })

  test('drag allowed for: what it cannot reach is null, near its limit too', () => {
    expect(missOf(500, 0, arrow)).toBeNull()
    for (let d = 40; d < 120; d += 2) {
      const miss = missOf(d, 0, arrow)
      if (miss != null) expect(Math.abs(miss)).toBeLessThan(0.3)
    }
  })

  test('points whose x, y and z are getters (a Babylon Vector3)', () => {
    const v = (x: number, y: number, z: number) =>
      new (class {
        get x() {
          return x
        }
        get y() {
          return y
        }
        get z() {
          return z
        }
      })()
    const plain = { x: 15, y: 1.45, z: 20 }
    expect(
      ballisticAim(v(0, 1.45, 0), v(15, 1.45, 20), 40, -9.8, arrow)
    ).toEqual(ballisticAim({ x: 0, y: 1.45, z: 0 }, plain, 40, -9.8, arrow))
  })

  test('no drag given, or none to allow for: the plain answer', () => {
    const o = { x: 0, y: 0, z: 0 }
    const t = { x: 30, y: 2, z: 0 }
    expect(ballisticAim(o, t, 40, -9.8, { dragCoeff: 0, mass: 1 })).toEqual(
      ballisticAim(o, t, 40, -9.8)
    )
  })

  test('out of range at low speed → null', () => {
    expect(
      ballisticAim({ x: 0, y: 0, z: 0 }, { x: 500, y: 0, z: 0 }, 8, -9.81)
    ).toBeNull()
  })
})

describe('flatFireAim (a firing solution from a formula)', () => {
  const origin = { x: 0, y: 1, z: 0 }
  const shell = { dragCoeff: 0.01, mass: 1 }

  /** Fly a shot and say how high it is, and when, at a ground distance. */
  function flown(
    dir: { x: number; y: number; z: number },
    speed: number,
    drag: number,
    far: number
  ) {
    const s = {
      pos: { ...origin },
      vel: { x: dir.x * speed, y: dir.y * speed, z: dir.z * speed },
    }
    const params = {
      gravity: { x: 0, y: -9.81, z: 0 },
      dragCoeff: drag,
      mass: 1,
    }
    const dt = 1 / 240
    let d0 = 0
    let y0 = origin.y
    for (let i = 0; i < 2400; i++) {
      ballisticStep(s, params, dt)
      const d = Math.hypot(s.pos.x - origin.x, s.pos.z - origin.z)
      if (d >= far) {
        const f = (far - d0) / (d - d0)
        return { y: y0 + (s.pos.y - y0) * f, time: (i + f) * dt }
      }
      d0 = d
      y0 = s.pos.y
    }
    throw new Error('never got there')
  }

  test('without drag it is ballisticAim, with the time of flight', () => {
    const target = { x: 12, y: 6, z: 30 }
    const s = flatFireAim(origin, target, 30, -9.81)!
    const aim = ballisticAim(origin, target, 30, -9.81)!
    expect(s.dir.x).toBeCloseTo(aim.x, 9)
    expect(s.dir.y).toBeCloseTo(aim.y, 9)
    expect(s.dir.z).toBeCloseTo(aim.z, 9)
    const far = Math.hypot(12, 30)
    expect(s.time).toBeCloseTo(flown(s.dir, 30, 0, far).time, 2)
    expect(
      flatFireAim(origin, target, 30, -9.81, { dragCoeff: 0, mass: 1 })
    ).toEqual(s)
  })

  test('with drag it lands where a flown shot does, and when', () => {
    for (const [speed, far, up] of [
      [24, 30, 0],
      [24, 30, 4],
      [35, 40, 4],
      [40, 25, 10],
      [60, 40, 0],
    ]) {
      const s = flatFireAim(
        origin,
        { x: 0, y: origin.y + up, z: far },
        speed,
        -9.81,
        shell
      )!
      const hit = flown(s.dir, speed, shell.dragCoeff, far)
      expect(Math.abs(hit.y - (origin.y + up))).toBeLessThan(0.15)
      expect(Math.abs(s.time / hit.time - 1)).toBeLessThan(0.01)
    }
  })

  test('drag asks for a higher aim and a longer flight', () => {
    const target = { x: 0, y: 1, z: 30 }
    const plain = flatFireAim(origin, target, 24, -9.81)!
    const slowed = flatFireAim(origin, target, 24, -9.81, shell)!
    expect(slowed.dir.y).toBeGreaterThan(plain.dir.y + 0.03)
    expect(slowed.time).toBeGreaterThan(plain.time * 1.1)
  })

  test('a little drag is nearly none', () => {
    const target = { x: 0, y: 3, z: 30 }
    const plain = flatFireAim(origin, target, 24, -9.81)!
    const barely = flatFireAim(origin, target, 24, -9.81, {
      dragCoeff: 1e-7,
      mass: 1,
    })!
    expect(barely.dir.y).toBeCloseTo(plain.dir.y, 5)
    expect(barely.time).toBeCloseTo(plain.time, 5)
  })

  test('out of reach is null; straight up and no gravity are straight lines', () => {
    expect(flatFireAim(origin, { x: 0, y: 1, z: 500 }, 8, -9.81)).toBeNull()
    expect(
      flatFireAim(origin, { x: 0, y: 1, z: 60 }, 24, -9.81, shell)
    ).toBeNull()
    expect(flatFireAim(origin, origin, 24, -9.81)).toBeNull()
    expect(flatFireAim(origin, { x: 0, y: 9, z: 0 }, 24, -9.81)!.dir).toEqual({
      x: 0,
      y: 1,
      z: 0,
    })
    const level = flatFireAim(origin, { x: 0, y: 1, z: 30 }, 24, 0)!
    expect(level.dir).toEqual({ x: 0, y: 0, z: 1 })
    expect(level.time).toBeCloseTo(1.25, 9)
    // By name: a Babylon Vector3's x, y and z are getters.
    const v = (x: number, y: number, z: number) =>
      Object.create({
        get x() {
          return x
        },
        get y() {
          return y
        },
        get z() {
          return z
        },
      })
    expect(flatFireAim(v(0, 1, 0), v(0, 3, 30), 24, -9.81, shell)).toEqual(
      flatFireAim(origin, { x: 0, y: 3, z: 30 }, 24, -9.81, shell)
    )
  })
})
