import { describe, expect, test } from 'bun:test'
import {
  AgentDriver,
  bearingDeg,
  headingDeg,
  isDeliberate,
  paceSpeed,
  type WalkProfile,
} from './agent-driver.js'
import { emptyInput } from './control-input.js'
import {
  createVehicle,
  forwardSpeed,
  headingOf,
  heightGround,
  stepVehicle,
  VEHICLE_STEP,
  type VehicleState,
} from './ground-vehicle.js'
import { TRAFFIC_CAR } from './city-traffic.js'

const ground = heightGround(() => 0)

/** Drive a car with the driver until it stops running (or `seconds` pass). */
function drive(
  d: AgentDriver,
  car: VehicleState,
  seconds = 60,
  wall?: (car: VehicleState) => void
) {
  for (let t = 0; t < seconds && d.running; t += VEHICLE_STEP) {
    const pose = {
      x: car.position.x,
      z: car.position.z,
      heading: (headingOf(car) * 180) / Math.PI,
      speed: forwardSpeed(car),
    }
    const c = { ...emptyInput(), ...d.step(VEHICLE_STEP, pose) }
    stepVehicle(
      TRAFFIC_CAR,
      car,
      { throttle: c.forward, steer: c.turn, handbrake: c.jump },
      VEHICLE_STEP,
      ground
    )
    wall?.(car)
  }
}

describe('headings', () => {
  test('0 faces +z, 90 faces +x; a bearing is the turn, + right', () => {
    expect(headingDeg({ x: 0, z: 1 })).toBe(0)
    expect(headingDeg({ x: 1, z: 0 })).toBe(90)
    expect(headingDeg({ x: -1, z: 0 })).toBe(270)
    expect(bearingDeg({ x: 0, z: 0 }, 350, { x: 0, z: 5 })).toBeCloseTo(10)
    expect(bearingDeg({ x: 0, z: 0 }, 0, { x: -5, z: 0 })).toBe(-90)
  })
})

describe('go', () => {
  test('a car drives to a point behind and to its right, and stops there', () => {
    const car = createVehicle(TRAFFIC_CAR, { position: { x: 0, y: 0.8, z: 0 } })
    const d = new AgentDriver()
    d.go({ x: 30, z: -20 }, { place: 'harbour' })
    drive(d, car)
    const s = d.status
    expect(s.state).toBe('arrived')
    expect(s.place).toBe('harbour')
    expect(Math.hypot(car.position.x - 30, car.position.z + 20)).toBeLessThan(5)
    expect(Math.abs(forwardSpeed(car))).toBeLessThan(0.5)
  })

  test('a straight run keeps to its speed limit', () => {
    const car = createVehicle(TRAFFIC_CAR, { position: { x: 0, y: 0.8, z: 0 } })
    const d = new AgentDriver()
    d.go({ x: 0, z: 200 }, { speed: 8 })
    let top = 0
    for (let i = 0; i < 600; i++) {
      const pose = {
        x: car.position.x,
        z: car.position.z,
        heading: (headingOf(car) * 180) / Math.PI,
        speed: forwardSpeed(car),
      }
      const c = { ...emptyInput(), ...d.step(VEHICLE_STEP, pose) }
      stepVehicle(
        TRAFFIC_CAR,
        car,
        { throttle: c.forward, steer: c.turn },
        VEHICLE_STEP,
        ground
      )
      top = Math.max(top, forwardSpeed(car))
    }
    expect(top).toBeGreaterThan(6)
    expect(top).toBeLessThan(9)
  })

  test('blocked, it says it is stuck instead of pushing on', () => {
    const car = createVehicle(TRAFFIC_CAR, { position: { x: 0, y: 0.8, z: 0 } })
    const d = new AgentDriver()
    d.go({ x: 0, z: 100 })
    // A wall at z = 10.
    drive(d, car, 60, (c) => {
      if (c.position.z > 10) {
        c.position.z = 10
        c.velocity = { ...c.velocity, z: Math.min(0, c.velocity.z) }
      }
    })
    expect(d.status.state).toBe('stuck')
    expect(d.status.reason).toMatch(/no progress/)
  })
})

/** A person as the biped moves: the stick turns the body, forward walks along it. */
const PERSON: WalkProfile = { walk: 1.3, run: 7, sprint: 0 }
interface Walker {
  x: number
  z: number
  heading: number
  /** Metres walked, top speed, and how far it moved while facing away. */
  walked: number
  top: number
  movedFacingAway: number
}
const walker = (heading = 0): Walker => ({
  x: 0,
  z: 0,
  heading,
  walked: 0,
  top: 0,
  movedFacingAway: 0,
})
function walk(
  d: AgentDriver,
  who: Walker,
  profile = PERSON,
  { seconds = 120, dt = 1 / 60, wall = (_: Walker) => {} } = {}
) {
  let t = 0
  for (; t < seconds && d.running; t += dt) {
    const target = d.status.target
    const c = {
      ...emptyInput(),
      ...d.step(dt, { x: who.x, z: who.z, heading: who.heading, speed: 0 }),
    }
    who.heading = (who.heading + c.turn * 180 * dt + 360) % 360
    const share = Math.max(c.sprint, profile.sprint ?? 0)
    const v = c.forward * (profile.walk + share * (profile.run - profile.walk))
    const rad = (who.heading * Math.PI) / 180
    if (target != null && Math.abs(bearingDeg(who, who.heading, target)) > 90)
      who.movedFacingAway += Math.abs(v) * dt
    who.x += Math.sin(rad) * v * dt
    who.z += Math.cos(rad) * v * dt
    who.walked += Math.abs(v) * dt
    who.top = Math.max(who.top, v)
    wall(who)
  }
  return t
}

describe('go, on foot', () => {
  test('the pace is what full stick gives: walk, jog, run', () => {
    expect(paceSpeed({ walk: 1.3, run: 7 })).toBeCloseTo(1.3)
    expect(paceSpeed({ walk: 1.3, run: 7, sprint: 0.5 })).toBeCloseTo(4.15)
    expect(paceSpeed({ walk: 1.3, run: 7, sprint: 1 })).toBeCloseTo(7)
  })

  test('a person turns to face a place behind them, then walks there and stops', () => {
    const who = walker(0)
    const d = new AgentDriver()
    d.go({ x: 2, z: -8 }, { place: 'chest', walk: PERSON })
    const took = walk(d, who)
    const s = d.status
    expect(s.state).toBe('arrived')
    expect(s.place).toBe('chest')
    expect(Math.hypot(who.x - 2, who.z + 8)).toBeLessThanOrEqual(1)
    // It stood while it turned: no step taken with its back to the place.
    expect(who.movedFacingAway).toBe(0)
    // At a walk, never faster: about 7 m at 1.3 m/s plus the turn.
    expect(who.top).toBeLessThanOrEqual(1.3 + 1e-9)
    expect(took).toBeGreaterThan(5)
    expect(took).toBeLessThan(8)
    // Nearly a straight line.
    expect(who.walked).toBeLessThan(Math.hypot(2, 8) - 1 + 0.5)
  })

  test('asked for more than its pace, it runs, and still stops on the place', () => {
    const who = walker(90)
    const d = new AgentDriver()
    d.go({ x: 0, z: 40 }, { walk: PERSON, speed: 5, arrive: 0.5 })
    const took = walk(d, who)
    expect(d.status.state).toBe('arrived')
    expect(Math.hypot(who.x, who.z - 40)).toBeLessThanOrEqual(0.5)
    expect(who.top).toBeGreaterThan(4.5)
    expect(who.top).toBeLessThanOrEqual(5 + 1e-9)
    expect(took).toBeLessThan(12)
  })

  test('a speed past its run is its run; a jogger goes at a jog unasked', () => {
    const fast = walker()
    const d = new AgentDriver()
    d.go({ x: 0, z: 60 }, { walk: PERSON, speed: 30 })
    walk(d, fast)
    expect(d.status.state).toBe('arrived')
    expect(fast.top).toBeCloseTo(7)
    const jogger = walker()
    const jog = { walk: 1.3, run: 7, sprint: 0.5 }
    d.go({ x: 0, z: 30 }, { walk: jog })
    walk(d, jogger, jog)
    expect(d.status.state).toBe('arrived')
    expect(jogger.top).toBeCloseTo(4.15)
    // And slower than its pace when asked.
    const slow = walker()
    d.go({ x: 0, z: 10 }, { walk: jog, speed: 2 })
    walk(d, slow, jog)
    expect(d.status.state).toBe('arrived')
    expect(slow.top).toBeCloseTo(2)
  })

  test('a place inside its own turn is reached, not circled', () => {
    const who = walker(0)
    const d = new AgentDriver()
    // Flat out, the turn is 2.2 m across; the place is 1.5 m off to the side.
    d.go({ x: 1.5, z: -0.2 }, { walk: PERSON, speed: 7, arrive: 0.3 })
    const took = walk(d, who)
    expect(d.status.state).toBe('arrived')
    expect(took).toBeLessThan(4)
    expect(who.walked).toBeLessThan(2)
  })

  test('at ten frames a second a run still stops on a small place', () => {
    const who = walker(180)
    const d = new AgentDriver()
    d.go({ x: -3, z: 25 }, { walk: PERSON, speed: 7, arrive: 0.3 })
    walk(d, who, PERSON, { dt: 0.1 })
    expect(d.status.state).toBe('arrived')
    expect(Math.hypot(who.x + 3, who.z - 25)).toBeLessThanOrEqual(0.3)
    expect(who.walked).toBeLessThan(26)
  })

  test('at a wall it says it is stuck, within a few seconds', () => {
    const who = walker(0)
    const d = new AgentDriver()
    d.go({ x: 0, z: 20 }, { walk: PERSON })
    const took = walk(d, who, PERSON, {
      wall: (w) => {
        w.z = Math.min(w.z, 5)
      },
    })
    expect(d.status.state).toBe('stuck')
    expect(d.status.reason).toMatch(/no progress in 4 s, 15\.0 m short/)
    // 5 m at a walk, then the four seconds.
    expect(took).toBeLessThan(5 / 1.3 + 5.2)
  })

  test('already there, it arrives without a step or a jump', () => {
    const d = new AgentDriver()
    d.go({ x: 0.5, z: 0.5 }, { walk: PERSON })
    expect(d.step(1 / 60, { x: 0, z: 0, heading: 0, speed: 0 })).toEqual({
      forward: 0,
    })
    expect(d.status.state).toBe('arrived')
  })
})

describe('face', () => {
  /** Turn where it stands: the stick turns what it looks along, 180° a second. */
  function turn(d: AgentDriver, who: { look: number }, seconds = 20) {
    let t = 0
    let moved = false
    for (; t < seconds && d.running; t += 1 / 60) {
      const c = {
        ...emptyInput(),
        ...d.step(1 / 60, { x: 0, z: 0, heading: 0, speed: 0, look: who.look }),
      }
      if (c.forward !== 0 || c.jump !== 0) moved = true
      who.look = (who.look + c.turn * 180 * (1 / 60) + 360) % 360
    }
    return { took: t, moved }
  }

  test('a person turns to face a place, the short way round, without a step', () => {
    const who = { look: 0 }
    const d = new AgentDriver()
    // Behind and to the left: 225°, which is 135° to the left.
    d.face({ x: -5, z: -5 }, { place: 'door' })
    expect(d.status).toMatchObject({ command: 'face', place: 'door' })
    const first = d.step(1 / 60, { x: 0, z: 0, heading: 0, speed: 0 })
    expect(first).toEqual({ turn: -1 })
    const { took, moved } = turn(d, who)
    expect(d.status.state).toBe('done')
    expect(Math.abs(who.look - 225)).toBeLessThanOrEqual(2)
    expect(moved).toBe(false)
    // 135° at 180° a second, easing in over the last 30°.
    expect(took).toBeLessThan(1.5)
  })

  test('a heading is faced as a place is; already facing it, done at once', () => {
    const who = { look: 350 }
    const d = new AgentDriver()
    d.face({ heading: 90 })
    turn(d, who)
    expect(d.status.state).toBe('done')
    expect(Math.abs(who.look - 90)).toBeLessThanOrEqual(2)
    d.face({ heading: 91 })
    expect(
      d.step(1 / 60, { x: 0, z: 0, heading: 0, speed: 0, look: 90 })
    ).toEqual({ turn: 0 })
    expect(d.status.state).toBe('done')
  })

  test('it is what it looks along that is faced, not its feet', () => {
    const d = new AgentDriver()
    d.face({ heading: 90 })
    // The feet face 90 already, but the aim is 40° short of it.
    const c = d.step(1 / 60, { x: 0, z: 0, heading: 90, speed: 0, look: 50 })
    expect(c).toEqual({ turn: 1 })
    expect(d.status.bearing).toBe(40)
  })

  test('what will not turn is stuck, and says how far round it is', () => {
    const d = new AgentDriver()
    d.face({ heading: 120 })
    let t = 0
    for (; t < 10 && d.running; t += 1 / 60)
      d.step(1 / 60, { x: 0, z: 0, heading: 0, speed: 0 })
    expect(d.status.state).toBe('stuck')
    expect(d.status.reason).toBe('not turning: 120° round after 3 s')
    expect(t).toBeLessThan(3.2)
  })
})

describe('hold and stop', () => {
  test('a hold gives its input for its time, then is done', () => {
    const d = new AgentDriver()
    d.holdInput({ forward: 1 }, 1)
    const pose = { x: 0, z: 0, heading: 0, speed: 0 }
    expect(d.step(0.5, pose)).toEqual({ forward: 1 })
    expect(d.step(0.6, pose)).toBeNull()
    expect(d.status.state).toBe('done')
  })

  test('stop cancels with a reason; a twitch is not the player', () => {
    const d = new AgentDriver()
    d.go({ x: 10, z: 10 })
    d.stop('the player took the controls')
    expect(d.status).toMatchObject({
      state: 'cancelled',
      reason: 'the player took the controls',
    })
    expect(isDeliberate({ ...emptyInput(), turn: 0.1 })).toBe(false)
    expect(isDeliberate({ ...emptyInput(), forward: -0.5 })).toBe(true)
  })
})
