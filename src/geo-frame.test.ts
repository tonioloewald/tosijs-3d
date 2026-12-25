import { describe, expect, test } from 'bun:test'
import {
  applyRigid,
  enuToRoom,
  fitFrame,
  fromEnu,
  groundDistance,
  invertRigid,
  keepPair,
  positionSigma,
  readSurvey,
  regeoSurvey,
  roomToEnu,
  roughSurvey,
  snapSurvey,
  surveyFromFit,
  surveyInRoom,
  surveyPlace,
  surveyPointSigma,
  toEnu,
  type GeoFit,
  type GeoPair,
  type GeoSurvey,
  type LatLon,
  type RoomPoint,
} from './geo-frame.js'

// A seeded normal, so a noisy walk is the same walk every run.
function gauss(seed: number) {
  let s = seed >>> 0
  const uniform = () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0
    return (s + 0.5) / 4294967296
  }
  return () =>
    Math.sqrt(-2 * Math.log(uniform())) * Math.cos(2 * Math.PI * uniform())
}

const REF: LatLon = { lat: 51.5007, lon: -0.1246 }

/** A truth: room → ground. */
const truth = (yaw: number, east: number, north: number): GeoFit => ({
  yaw,
  east,
  north,
  sigma: 0,
  yawSigma: 0,
  centre: { x: 0, y: 0, z: 0 },
  pairs: 0,
  rms: 0,
})

/** An L-shaped walk in the room: 30 m along +z, then 30 m along +x. */
function walk(step = 3): RoomPoint[] {
  const out: RoomPoint[] = []
  for (let d = 0; d <= 30; d += step) out.push({ x: 0, y: 0, z: d })
  for (let d = step; d <= 30; d += step) out.push({ x: d, y: 0, z: 30 })
  return out
}

function pairsFor(
  room: RoomPoint[],
  t: GeoFit,
  sigma: number,
  seed = 7
): GeoPair[] {
  const n = gauss(seed)
  return room.map((p) => {
    const g = roomToEnu(t, p)
    return {
      room: p,
      enu: { east: g.east + n() * sigma, north: g.north + n() * sigma },
      sigma,
    }
  })
}

describe('geodesy', () => {
  test('a thousandth of a degree is about 111 m', () => {
    const north = toEnu(REF, { lat: REF.lat + 0.001, lon: REF.lon })
    expect(north.north).toBeCloseTo(111.26, 1)
    expect(Math.abs(north.east)).toBeLessThan(0.001)
    const equator = { lat: 0, lon: 0 }
    expect(toEnu(equator, { lat: 0, lon: 0.001 }).east).toBeCloseTo(111.32, 1)
  })

  test('there and back holds to the millimetre five kilometres out', () => {
    const place = fromEnu(REF, { east: 3000, north: -4000, up: 12 })
    const back = toEnu(REF, place)
    expect(back.east).toBeCloseTo(3000, 3)
    expect(back.north).toBeCloseTo(-4000, 3)
    expect(back.up).toBeCloseTo(12, 3)
  })

  test('ground distance', () => {
    const b = fromEnu(REF, { east: 30, north: 40 })
    expect(groundDistance(REF, b)).toBeCloseTo(50, 3)
  })
})

describe('the room and the ground', () => {
  test('yaw is the bearing of the room +z, clockwise from north', () => {
    const east = truth(90, 0, 0)
    expect(roomToEnu(east, { x: 0, y: 0, z: 1 }).east).toBeCloseTo(1, 9)
    // the room's +x is right of +z: south, when +z is east
    expect(roomToEnu(east, { x: 1, y: 0, z: 0 }).north).toBeCloseTo(-1, 9)
    const back = enuToRoom(east, { east: 1, north: 0 })
    expect(back.z).toBeCloseTo(1, 9)
    expect(back.x).toBeCloseTo(0, 9)
  })

  test('two exact pairs give the exact turn and offset', () => {
    const t = truth(37, 100, -50)
    const fit = fitFrame(
      pairsFor(
        [
          { x: 0, y: 0, z: 0 },
          { x: 0, y: 0, z: 20 },
        ],
        t,
        0
      )
    )
    expect(fit).not.toBeNull()
    expect(fit!.yaw).toBeCloseTo(37, 6)
    expect(fit!.east).toBeCloseTo(100, 6)
    expect(fit!.north).toBeCloseTo(-50, 6)
  })

  test('one pair is not a fit', () => {
    expect(
      fitFrame(pairsFor([{ x: 0, y: 0, z: 0 }], truth(0, 0, 0), 3))
    ).toBeNull()
  })

  test('a 60 m walk with 3 m GPS finds north to a few degrees', () => {
    const t = truth(212, 40, 15)
    for (const seed of [1, 2, 3, 4, 5]) {
      const fit = fitFrame(pairsFor(walk(), t, 3, seed))!
      const miss = Math.abs(((fit.yaw - 212 + 540) % 360) - 180)
      expect(miss).toBeLessThan(3 * fit.yawSigma)
      expect(fit.yawSigma).toBeLessThan(10)
      expect(fit.sigma).toBeLessThan(1.5)
    }
  })

  test('standing still says the yaw is not known', () => {
    const still = Array.from({ length: 8 }, () => ({ x: 0, y: 0, z: 0 }))
    const fit = fitFrame(pairsFor(still, truth(10, 0, 0), 3))!
    expect(fit.yawSigma).toBe(180)
  })

  test('pairs that miss by more than they claim make the sigmas grow', () => {
    const t = truth(0, 0, 0)
    const honest = fitFrame(pairsFor(walk(), t, 5, 9))!
    const claimed = fitFrame(
      pairsFor(walk(), t, 5, 9).map((p) => ({ ...p, sigma: 1 }))
    )!
    expect(claimed.sigma).toBeGreaterThan(0.8 * honest.sigma)
    expect(claimed.yawSigma).toBeGreaterThan(0.8 * honest.yawSigma)
  })

  test('errors that last for metres of walking count as fewer measurements', () => {
    const pairs = pairsFor(walk(2), truth(0, 0, 0), 3)
    const independent = fitFrame(pairs)!
    const drifting = fitFrame(pairs, { correlated: 20 })!
    expect(drifting.yaw).toBe(independent.yaw)
    // 31 pairs over 60 m is about 4 measurements 20 m apart
    expect(drifting.yawSigma / independent.yawSigma).toBeCloseTo(
      Math.sqrt(31 / 4),
      1
    )
  })

  test('the position is surest at the centre and less sure away from it', () => {
    const fit = fitFrame(pairsFor(walk(), truth(0, 0, 0), 3))!
    const atCentre = positionSigma(fit, fit.centre)
    const far = positionSigma(fit, {
      x: fit.centre.x + 100,
      y: 0,
      z: fit.centre.z,
    })
    expect(atCentre).toBeCloseTo(fit.sigma, 9)
    expect(far).toBeGreaterThan(atCentre)
  })

  test('a heading gives the turn from one fix, with no walking', () => {
    const t = truth(70, 12, -4)
    const at = { x: 2, y: 1.6, z: 3 }
    const g = roomToEnu(t, at)
    // the device faces 30° right of the room's +z, so north + 70 + 30
    const fit = fitFrame([{ room: at, enu: g, sigma: 0.3 }], {
      headings: [{ room: 30, heading: 100, sigma: 2 }],
    })!
    expect(fit.yaw).toBeCloseTo(70, 6)
    expect(fit.yawSigma).toBeCloseTo(2, 3)
    const p = roomToEnu(fit, { x: 12, y: 0, z: -7 })
    const q = roomToEnu(t, { x: 12, y: 0, z: -7 })
    expect(Math.hypot(p.east - q.east, p.north - q.north)).toBeLessThan(1e-6)
    expect(fitFrame([{ room: at, enu: g, sigma: 0.3 }])).toBeNull()
  })

  test('a long walk and a poor heading: the walk wins the turn', () => {
    const t = truth(40, 0, 0)
    const pairs = pairsFor(walk(), t, 1)
    const fit = fitFrame(pairs, {
      headings: [{ room: 0, heading: 70, sigma: 30 }], // 30° wrong, and says so
    })!
    expect(Math.abs(fit.yaw - 40)).toBeLessThan(3)
  })

  test('a fix counts again after moving or waiting', () => {
    const last = { room: { x: 0, y: 0, z: 0 }, time: 0 }
    expect(keepPair(null, last)).toBe(true)
    expect(keepPair(last, { room: { x: 1, y: 0, z: 1 }, time: 1000 })).toBe(
      false
    )
    expect(keepPair(last, { room: { x: 2, y: 0, z: 0 }, time: 1000 })).toBe(
      true
    )
    expect(keepPair(last, { room: { x: 0, y: 0, z: 0 }, time: 15000 })).toBe(
      true
    )
  })
})

describe('surveys', () => {
  const markers = [
    { id: 'a', label: 'oak', at: { x: 3, y: 1.2, z: 8 } },
    { id: 'b', label: 'bench', at: { x: -6, y: 0.5, z: 20 } },
  ]

  function made(fit: GeoFit, ref: LatLon): GeoSurvey {
    return { ...surveyFromFit('s', fit, ref, 0), markers }
  }

  test('a survey lands on the same ground in another session’s room', () => {
    // Session 1 and session 2 see the same ground through different rooms,
    // and count metres from different references.
    const ref2 = fromEnu(REF, { east: 25, north: -10 })
    const s1 = truth(30, 12, 4)
    const s2 = truth(250, -7, 33)
    const survey = made(s1, REF)
    const inRoom = surveyInRoom(survey, s2, ref2)!
    for (const m of markers) {
      const was = roomToEnu(s1, m.at)
      const now = roomToEnu(s2, applyRigid(inRoom, m.at))
      // `now` counts from ref2; bring it back to REF.
      const place = fromEnu(ref2, { east: now.east, north: now.north })
      const g = toEnu(REF, place)
      expect(g.east).toBeCloseTo(was.east, 3)
      expect(g.north).toBeCloseTo(was.north, 3)
      expect(applyRigid(inRoom, m.at).y).toBeCloseTo(m.at.y, 9)
    }
  })

  test('a move and its inverse cancel', () => {
    const t = { yaw: 123, x: 4, y: -1, z: 9 }
    const p = { x: 1, y: 2, z: 3 }
    const back = applyRigid(invertRigid(t), applyRigid(t, p))
    expect(back.x).toBeCloseTo(1, 9)
    expect(back.y).toBeCloseTo(2, 9)
    expect(back.z).toBeCloseTo(3, 9)
  })

  test('one marker put back fixes where; two fix the turn too', () => {
    const real = { yaw: 40, x: 5, y: 0.3, z: -2 }
    const prior = { yaw: 47, x: 8, y: 0, z: 1 } // GPS: metres and degrees off
    const one = snapSurvey(
      [{ survey: markers[0].at, room: applyRigid(real, markers[0].at) }],
      prior
    )
    expect(one.yaw).toBe(47)
    const a = applyRigid(one, markers[0].at)
    const want = applyRigid(real, markers[0].at)
    expect(a.x).toBeCloseTo(want.x, 9)
    expect(a.y).toBeCloseTo(want.y, 9)
    expect(a.z).toBeCloseTo(want.z, 9)

    const two = snapSurvey(
      markers.map((m) => ({ survey: m.at, room: applyRigid(real, m.at) })),
      prior
    )
    expect(two.yaw).toBeCloseTo(40, 6)
    expect(two.x).toBeCloseTo(5, 6)
    expect(two.z).toBeCloseTo(-2, 6)
    expect(two.y).toBeCloseTo(0.3, 9)
  })

  test('controls too close together keep the prior turn', () => {
    const prior = { yaw: 47, x: 0, y: 0, z: 0 }
    const p = { x: 0, y: 0, z: 0 }
    const q = { x: 0.2, y: 0, z: 0 }
    expect(
      snapSurvey(
        [
          { survey: p, room: { x: 1, y: 0, z: 1 } },
          { survey: q, room: { x: 1, y: 0, z: 1.2 } },
        ],
        prior
      ).yaw
    ).toBe(47)
  })

  test('a visit that puts the survey back moves it toward the truth and makes it surer', () => {
    // Where the survey really is: the ground truth room for session 1.
    const real = truth(30, 12, 4)
    // Session 1's GPS put it 4 m east and 6° off.
    const wrong = { ...truth(36, 16, 4), sigma: 3, yawSigma: 6 }
    const survey = made(wrong, REF)
    // Session 2 knows its own room well and has put the markers back.
    const s2 = { ...truth(250, -7, 33), sigma: 3, yawSigma: 6 }
    const realInS2 = (p: RoomPoint) => {
      const g = roomToEnu(real, p)
      const r = enuToRoom(s2, g)
      return { x: r.x, y: p.y, z: r.z }
    }
    const inRoom = snapSurvey(
      markers.map((m) => ({ survey: m.at, room: realInS2(m.at) })),
      surveyInRoom(survey, s2, REF)!
    )
    const next = regeoSurvey(survey, inRoom, s2, REF)
    expect(next.visits).toBe(2)
    expect(next.sigma).toBeLessThan(survey.sigma)
    const miss = (s: GeoSurvey) => {
      const where = surveyInRoom(s, real, REF)!
      return Math.hypot(
        ...markers.map((m) => {
          const p = applyRigid(where, m.at)
          return Math.hypot(p.x - m.at.x, p.z - m.at.z)
        })
      )
    }
    expect(miss(next)).toBeLessThan(miss(survey))
  })

  test('with no location, a survey has no placement and is found by putting markers back', () => {
    const s = { ...roughSurvey('s', 0), markers }
    expect(s.origin).toBeNull()
    expect(surveyPlace(s)).toBeNull()
    expect(surveyInRoom(s, truth(0, 0, 0), REF)).toBeNull()
    // Today's room is turned and moved; two markers put back place it exactly.
    const today: { yaw: number; x: number; y: number; z: number } = {
      yaw: 130,
      x: 4,
      y: 0.1,
      z: -9,
    }
    const inRoom = snapSurvey(
      markers.map((m) => ({ survey: m.at, room: applyRigid(today, m.at) })),
      { yaw: 0, x: 0, y: 0, z: 0 }
    )
    for (const m of markers) {
      const p = applyRigid(inRoom, m.at)
      const q = applyRigid(today, m.at)
      expect(Math.hypot(p.x - q.x, p.z - q.z)).toBeLessThan(1e-9)
    }
    // A fit today places it on the globe, whole.
    const fit = { ...truth(40, 10, 5), sigma: 2, yawSigma: 3 }
    const next = regeoSurvey(s, inRoom, fit, REF)
    expect(next.origin).not.toBeNull()
    expect(next.yawSigma).toBeCloseTo(3, 6)
    expect(next.sigma).toBeCloseTo(
      positionSigma(fit, applyRigid(inRoom, s.centre)),
      6
    )
  })

  test('a rough fix places a survey where the head was, with no turn', () => {
    const place = fromEnu(REF, { east: 100, north: -40 })
    const at = { x: 6, y: 1.6, z: -3 }
    const s = roughSurvey('s', 0, { place, accuracy: 60, at })
    expect(s.yawSigma).toBe(180)
    expect(s.sigma).toBe(60)
    expect(groundDistance(surveyPlace(s)!, place)).toBeLessThan(0.01)
    expect(readSurvey(s)).not.toBeNull()
  })

  test('one marker put back moves a survey there and keeps its turn', () => {
    const s1 = { ...truth(30, 12, 4), sigma: 3, yawSigma: 6 }
    const survey = made(s1, REF)
    // Today the fit is good; the survey is put back by marker a only.
    const s2 = { ...truth(250, -7, 33), sigma: 1, yawSigma: 2 }
    const real = truth(s1.yaw, s1.east + 2, s1.north - 1) // the survey really sits here
    const a = markers[0]
    const g = roomToEnu(real, a.at)
    const r = enuToRoom(s2, g)
    const inRoom = snapSurvey(
      [{ survey: a.at, room: { x: r.x, y: a.at.y, z: r.z } }],
      surveyInRoom(survey, s2, REF)!
    )
    const next = regeoSurvey(survey, inRoom, s2, REF, { at: a.at, turn: false })
    expect(next.yaw).toBeCloseTo(survey.yaw, 6)
    expect(next.yawSigma).toBeCloseTo(survey.yawSigma, 6)
    expect(next.centre).toEqual(a.at)
    // Marker a is now nearer where it really is than the survey had it.
    const missOf = (s: GeoSurvey) => {
      const where = surveyPlace(s)!
      const want = fromEnu(REF, g)
      return groundDistance(where, want)
    }
    const before = { ...survey, centre: a.at }
    expect(missOf(next)).toBeLessThan(missOf(before))
  })

  test('a far marker of a survey is less sure than a near one', () => {
    const fit = { ...truth(0, 0, 0), sigma: 2, yawSigma: 5 }
    const survey = made(fit, REF)
    const near = surveyPointSigma(survey, fit, survey.centre, survey.centre)
    const farPoint = { x: 80, y: 0, z: 0 }
    expect(surveyPointSigma(survey, fit, farPoint, farPoint)).toBeGreaterThan(
      near
    )
  })
})

describe('reading a survey', () => {
  const good = {
    id: 's1',
    origin: { lat: 51.5, lon: -0.12 },
    yaw: 370,
    sigma: 2,
    yawSigma: 4,
    centre: { x: 0, y: 0, z: 0 },
    markers: [{ id: 'm', label: 'oak', at: { x: 1, y: 1, z: 1 } }],
    made: 0,
    visits: 1,
    extra: 'dropped',
  }

  test('keeps a survey and only its fields', () => {
    const s = readSurvey(good)!
    expect(s.yaw).toBe(10)
    expect('extra' in s).toBe(false)
    expect(s.markers[0].label).toBe('oak')
  })

  test('keeps a survey made with no location', () => {
    const s = readSurvey({ ...good, origin: null })!
    expect(s.origin).toBeNull()
    expect(readSurvey({ ...good, origin: undefined })).toBeNull()
  })

  test('refuses what is not one', () => {
    expect(readSurvey(null)).toBeNull()
    expect(readSurvey({ ...good, origin: { lat: 91, lon: 0 } })).toBeNull()
    expect(readSurvey({ ...good, sigma: 0 })).toBeNull()
    expect(
      readSurvey({
        ...good,
        markers: [{ id: 'm', label: 7, at: { x: 1, y: 1, z: 1 } }],
      })
    ).toBeNull()
    expect(readSurvey({ ...good, centre: { x: NaN, y: 0, z: 0 } })).toBeNull()
  })
})
