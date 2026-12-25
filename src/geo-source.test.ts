import { describe, expect, test } from 'bun:test'
import {
  driftingGps,
  fauxGeo,
  manualGeo,
  readGeoFix,
  readGeoPlace,
  type GeoFix,
  type TrackedPose,
} from './geo-source.js'
import { toEnu } from './geo-frame.js'

describe('geo sources', () => {
  test('a fix from untrusted data', () => {
    expect(
      readGeoFix({ lat: 1, lon: 2, accuracy: 3, time: 4, alt: 5, x: 1 })
    ).toEqual({
      lat: 1,
      lon: 2,
      accuracy: 3,
      time: 4,
      alt: 5,
    })
    expect(readGeoFix({ lat: 100, lon: 2, accuracy: 3, time: 4 })).toBeNull()
    expect(readGeoFix({ lat: 1, lon: 2, accuracy: -1, time: 4 })).toBeNull()
    expect(readGeoFix('1,2')).toBeNull()
  })

  test('a manual source sends what is pushed until stopped', () => {
    const geo = manualGeo()
    const got: number[] = []
    const stop = geo.start((f) => got.push(f.lat))
    geo.push({ lat: 1, lon: 0, accuracy: 3, time: 0 })
    stop()
    geo.push({ lat: 2, lon: 0, accuracy: 3, time: 1 })
    expect(got).toEqual([1])
  })

  test('drifting GPS has the spread asked for and wanders slowly', () => {
    const err = driftingGps(42, 3, 20)
    let sq = 0
    let step = 0
    let last = err(1)
    const n = 20000
    for (let i = 0; i < n; i++) {
      const e = err(1)
      sq += e.east * e.east + e.north * e.north
      step += Math.hypot(e.east - last.east, e.north - last.north)
      last = e
    }
    expect(Math.sqrt(sq / (2 * n))).toBeCloseTo(3, 0)
    // one second apart, a fix moves far less than the spread
    expect(step / n).toBeLessThan(1.5)
    // the same seed is the same error
    expect(driftingGps(7)(1)).toEqual(driftingGps(7)(1))
  })

  test('a stand-in reports what it was told, plus how the device moved and turned', async () => {
    let pose: TrackedPose = { x: 3, y: 1.6, z: -2, yaw: 40 }
    const geo = fauxGeo({ pose: () => pose, rate: 200, drift: 0.01 })
    const got: GeoFix[] = []
    const stop = geo.start((f) => got.push(f))
    const here = { lat: 51.5, lon: -0.12 }
    // facing 130° on the ground while facing 40° in the room: the room's +z is at 90°, east
    geo.set({ ...here, heading: 130, accuracy: 0.2, headingAccuracy: 1 })
    expect(got.length).toBe(1)
    expect(got[0].heading).toBeCloseTo(130, 6)
    expect(got[0].accuracy).toBeCloseTo(0.2, 6)
    expect(toEnu(here, got[0]).east).toBeCloseTo(0, 6)
    // two metres along the room's +z is two metres east; turning 10° turns the heading
    pose = { x: 3, y: 1.6, z: 0, yaw: 50 }
    await new Promise((ok) => setTimeout(ok, 30))
    stop()
    const last = got[got.length - 1]
    const g = toEnu(here, last)
    expect(g.east).toBeCloseTo(2, 3)
    expect(g.north).toBeCloseTo(0, 3)
    expect(last.heading).toBeCloseTo(140, 6)
    expect(last.headingAccuracy).toBe(1)
    expect(last.accuracy).toBeCloseTo(0.22, 6) // 1% drift over the 2 m
    const n = got.length
    await new Promise((ok) => setTimeout(ok, 20))
    expect(got.length).toBe(n) // stopped
  })

  test('a stand-in set by what a controller points at', () => {
    const pose: TrackedPose = { x: 0, y: 1.6, z: 0, yaw: 0 }
    const geo = fauxGeo({ pose: () => pose })
    const got: GeoFix[] = []
    const stop = geo.start((f) => got.push(f))
    // the controller points 90° right of the head at something due north
    geo.set({ lat: 0, lon: 0, heading: 0 }, { ...pose, yaw: 90 })
    stop()
    expect(got[0].heading).toBeCloseTo(270, 6) // so the head faces west
  })

  test('a kept place from untrusted data', () => {
    const good = {
      id: 'p',
      label: 'doorstep',
      lat: 1,
      lon: 2,
      heading: 370,
      made: 5,
      extra: 1,
    }
    expect(readGeoPlace(good)).toEqual({
      id: 'p',
      label: 'doorstep',
      lat: 1,
      lon: 2,
      heading: 10,
      made: 5,
    })
    expect(readGeoPlace({ ...good, lat: 91 })).toBeNull()
    expect(readGeoPlace({ ...good, heading: 'n' })).toBeNull()
    expect(
      readGeoFix({
        lat: 1,
        lon: 2,
        accuracy: 3,
        time: 4,
        heading: -90,
        headingAccuracy: 2,
      })?.heading
    ).toBe(270)
  })
})
