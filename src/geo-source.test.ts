import { describe, expect, test } from 'bun:test'
import { driftingGps, manualGeo, readGeoFix } from './geo-source.js'

describe('geo sources', () => {
  test('a fix from untrusted data', () => {
    expect(readGeoFix({ lat: 1, lon: 2, accuracy: 3, time: 4, alt: 5, x: 1 })).toEqual({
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
})
