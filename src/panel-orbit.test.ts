import { describe, test, expect } from 'bun:test'
import {
  ORBIT_MAX_AZIMUTH,
  ORBIT_MAX_ELEVATION,
  ORBIT_MIN_ELEVATION,
  ORBIT_RUBBER_BAND,
  rubberBand,
  bandOrbit,
  clampOrbit,
  orbitClampedBy,
  orbitFromAim,
  orbitFromDirection,
  orbitCentre,
  orbitOf,
  orbitPosition,
  angularHeight,
  seatForCentre,
  hangUnder,
  clearOfBar,
  xrBarElevation,
  xrBottomDrop,
  xrLayoutRect,
  xrLayoutSeat,
  XR_BAR_NOTICE_DEG,
  XR_VIEW_MARGIN_DEG,
  type Orbit,
} from './panel-orbit.js'

/*
A PANEL YOU CANNOT MOVE IS ONE YOU READ BY LOOKING UP WHILE YOU EDIT SOMETHING
BELOW YOU. That was the report from a headset, and the model is Tonio's: drag it
on the surface of a sphere around its rig anchor.

Everything here is about the two properties that model buys — a distance that
cannot drift, and a facing that falls out — plus the clamps, which are not
tidiness: the Exit VR and Re-seat buttons live ON the panel, so a panel dragged
behind your shoulder is one whose recovery controls you cannot reach.
*/

const seat = (az: number, el: number, radius = 2): Orbit => ({
  azimuthDeg: az,
  elevationDeg: el,
  radius,
})

describe('a seat and a position are the same thing, two ways', () => {
  test('straight ahead is +Z, and nothing else', () => {
    const p = orbitPosition(seat(0, 0))
    expect(p.x).toBeCloseTo(0, 9)
    expect(p.y).toBeCloseTo(0, 9)
    expect(p.z).toBeCloseTo(2, 9)
  })

  test('azimuth grows to the RIGHT, elevation grows UP', () => {
    expect(orbitPosition(seat(90, 0)).x).toBeCloseTo(2, 9)
    expect(orbitPosition(seat(0, 90)).y).toBeCloseTo(2, 9)
  })

  test('round-trips', () => {
    for (const [az, el] of [
      [0, 0],
      [37, 12],
      [-80, -45],
      [100, 65],
    ]) {
      const back = orbitOf(orbitPosition(seat(az, el, 1.7)))
      expect(back.azimuthDeg).toBeCloseTo(az, 6)
      expect(back.elevationDeg).toBeCloseTo(el, 6)
      expect(back.radius).toBeCloseTo(1.7, 6)
    }
  })

  test('the origin has no direction rather than an arbitrary one', () => {
    // `atan2(0, 0)` is 0 and reporting it would be a bearing nobody chose —
    // the same rule windToPolar follows, for the same reason.
    expect(orbitOf({ x: 0, y: 0, z: 0 })).toEqual({
      azimuthDeg: 0,
      elevationDeg: 0,
      radius: 0,
    })
  })
})

describe('the drag rides the sphere', () => {
  test('the panel goes where you point', () => {
    const now = seat(0, 0, 2)
    const moved = orbitFromDirection({ x: 1, y: 0, z: 1 }, now)
    expect(moved.azimuthDeg).toBeCloseTo(45, 6)
  })

  test('and keeps the DISTANCE it had, not the one you aimed at', () => {
    /*
    The property that makes a sphere better than free placement: you cannot
    shove the panel into your face or push it out of reach, however far away the
    thing you happened to point at was.
    */
    const now = seat(0, 0, 2)
    const near = orbitFromDirection({ x: 0.01, y: 0, z: 0.01 }, now)
    const far = orbitFromDirection({ x: 900, y: 0, z: 900 }, now)
    expect(near.radius).toBeCloseTo(2, 9)
    expect(far.radius).toBeCloseTo(2, 9)
    expect(near.azimuthDeg).toBeCloseTo(far.azimuthDeg, 6)
  })

  test('a controller reporting nothing leaves the panel alone', () => {
    // A zero direction is a dropped tracking frame, not an instruction to fling
    // the panel at a corner.
    const now = seat(30, 10, 2)
    expect(orbitFromDirection({ x: 0, y: 0, z: 0 }, now)).toEqual(
      clampOrbit(now)
    )
    expect(orbitFromDirection({ x: NaN, y: 0, z: 1 }, now)).toEqual(
      clampOrbit(now)
    )
  })

  test('it reports the RAW seat — the caller decides band or clamp', () => {
    /*
    Only the caller knows which it wants: `bandOrbit` while the hand is down so
    the panel keeps following you, `clampOrbit` when it lets go so it cannot
    come to rest somewhere its own recovery buttons are hard to reach. Clamping
    here would have made the first impossible.
    */
    const behind = orbitFromDirection({ x: 0, y: 0, z: -1 }, seat(0, 0, 2))
    expect(Math.abs(behind.azimuthDeg)).toBeGreaterThan(ORBIT_MAX_AZIMUTH)
    // ...and both dispositions are one call away.
    expect(Math.abs(clampOrbit(behind).azimuthDeg)).toBe(ORBIT_MAX_AZIMUTH)
    expect(Math.abs(bandOrbit(behind).azimuthDeg)).toBeGreaterThan(
      ORBIT_MAX_AZIMUTH
    )
  })
})

describe('the rubber band — resistance, not a wider box', () => {
  /*
  A hard stop is the right RESTING behaviour and the wrong LIVE one: the panel
  simply stops following your hand, which reads as a dropped drag rather than a
  limit. In a headset the only feedback is what you can see, so there is nothing
  else to tell you which it was.

    Tonio: "It could follow you and rubber band back."
  */

  test('inside the band nothing is softened at all', () => {
    const ok = seat(40, -20, 1.4)
    expect(bandOrbit(ok)).toEqual(ok)
  })

  test('it starts 1:1, so a small overshoot feels like nothing unusual', () => {
    expect(rubberBand(0.5)).toBeCloseTo(0.5, 1)
  })

  test('it stiffens — twice the pull is less than twice the stretch', () => {
    expect(rubberBand(20)).toBeLessThan(2 * rubberBand(10))
  })

  test('and it never runs away, however hard you pull', () => {
    // Strictly under while there is still stretch left...
    expect(rubberBand(40)).toBeLessThan(ORBIT_RUBBER_BAND)
    // ...and asymptotic beyond that (far enough out it rounds to the limit in
    // floating point, which is the correct answer, not a leak).
    for (const over of [400, 4000, 1e6]) {
      expect(rubberBand(over)).toBeLessThanOrEqual(ORBIT_RUBBER_BAND)
    }
    expect(rubberBand(1e6)).toBeCloseTo(ORBIT_RUBBER_BAND, 6)
  })

  test('it is symmetric — the floor stretches like the ceiling', () => {
    expect(rubberBand(-30)).toBeCloseTo(-rubberBand(30), 9)
  })

  test('a banded seat is bounded by limit + band, on both axes', () => {
    const far = bandOrbit(seat(900, -900))
    expect(far.azimuthDeg).toBeLessThanOrEqual(
      ORBIT_MAX_AZIMUTH + ORBIT_RUBBER_BAND
    )
    expect(far.azimuthDeg).toBeGreaterThan(ORBIT_MAX_AZIMUTH)
    expect(far.elevationDeg).toBeGreaterThanOrEqual(
      ORBIT_MIN_ELEVATION - ORBIT_RUBBER_BAND
    )
    expect(far.elevationDeg).toBeLessThan(ORBIT_MIN_ELEVATION)
  })

  test('the band is NOT a resting place — clamp still holds the limit', () => {
    // The property that makes it a band rather than a bigger box. If these ever
    // agreed, a panel could be let go behind your shoulder.
    const stretched = bandOrbit(seat(900, 900))
    expect(clampOrbit(stretched).azimuthDeg).toBe(ORBIT_MAX_AZIMUTH)
    expect(clampOrbit(stretched).elevationDeg).toBe(ORBIT_MAX_ELEVATION)
  })

  test('nonsense stretches nowhere', () => {
    expect(rubberBand(NaN)).toBe(0)
    expect(rubberBand(10, 0)).toBe(0)
  })
})

describe('the clamps', () => {
  test('hold both angles inside the band', () => {
    const held = clampOrbit(seat(900, -900))
    expect(held.azimuthDeg).toBe(ORBIT_MAX_AZIMUTH)
    expect(held.elevationDeg).toBe(ORBIT_MIN_ELEVATION)
  })

  test('leave a seat inside the band untouched', () => {
    const ok = seat(40, -20, 1.4)
    expect(clampOrbit(ok)).toEqual(ok)
  })

  test('a zero radius is pushed off the anchor, not left inside your head', () => {
    // At the origin the panel is unreadable AND unpickable, and nothing
    // downstream would report why.
    expect(clampOrbit(seat(0, 0, 0)).radius).toBeGreaterThan(0)
    expect(clampOrbit(seat(0, 0, -5)).radius).toBeGreaterThan(0)
  })

  test('the floor is lower than the ceiling', () => {
    // Looking down is comfortable and looking up is not, so the band is
    // asymmetric on purpose.
    expect(ORBIT_MAX_ELEVATION).toBe(60)
    expect(ORBIT_MIN_ELEVATION).toBeLessThan(-ORBIT_MAX_ELEVATION)
    expect(orbitClampedBy(seat(0, 60))).toBe(0)
  })

  test('report HOW FAR they held it, so a caller can say so', () => {
    /*
    A panel that stops following your hand with no explanation reads as a broken
    drag rather than a limit — and the fix for that is a nudge of feedback, not
    a wider band.
    */
    expect(orbitClampedBy(seat(40, 10))).toBe(0)
    expect(orbitClampedBy(seat(ORBIT_MAX_AZIMUTH + 25, 0))).toBeCloseTo(25, 9)
  })
})

describe('a seat names the edge, not the middle', () => {
  /*
  Tonio, from the headset: "Panels below the equator should be bottom relative."

  Centre-anchoring makes a tall panel grow in BOTH directions, so half of it
  lands somewhere worse than where you put it: seated at -40° it trails down
  past -70° into the floor, and seated at the 60° ceiling it pushes its top
  above the ceiling it was just clamped to. Pinning the edge FURTHEST from the
  equator means the extra height always goes somewhere more comfortable.
  */

  test('below the equator it is bottom-relative — it grows UP', () => {
    const c = orbitCentre(seat(0, -40), 30)
    expect(c.elevationDeg).toBeCloseTo(-25, 9) // centre is 15° above the seat
    // ...so the bottom edge is exactly where you dragged it.
    expect(c.elevationDeg - 15).toBeCloseTo(-40, 9)
  })

  test('above the equator it is top-relative — it grows DOWN', () => {
    const c = orbitCentre(seat(0, 60), 30)
    expect(c.elevationDeg).toBeCloseTo(45, 9)
    expect(c.elevationDeg + 15).toBeCloseTo(60, 9)
  })

  test('a tall panel at the ceiling does not push its top past it', () => {
    // The concrete failure: 60° is the ceiling because that is as high as it
    // should ever be, and a centred 40°-tall panel would put its top at 80°.
    const tall = 40
    const c = orbitCentre(seat(0, ORBIT_MAX_ELEVATION), tall)
    expect(c.elevationDeg + tall / 2).toBeLessThanOrEqual(ORBIT_MAX_ELEVATION)
  })

  test('a tall panel at the floor does not trail below it', () => {
    const tall = 40
    const c = orbitCentre(seat(0, ORBIT_MIN_ELEVATION), tall)
    expect(c.elevationDeg - tall / 2).toBeGreaterThanOrEqual(
      ORBIT_MIN_ELEVATION
    )
  })

  test('dragging THROUGH the horizon does not jump the panel', () => {
    /*
    ⚠️ THE TEST THAT PROVED NOTHING. This asserted `< 30` on a 30° panel — where
    the jump WAS 30, and it passed on a rounding sliver of 29.998. It named the
    exact property ("must not jump the panel by its own height") and could not
    detect its violation, which is the failure I have been calling out in other
    people's tests all week.

    The real assertion is continuity: an arbitrarily small step in the seat
    produces an arbitrarily small step in the centre.
    */
    const above = orbitCentre(seat(0, 0.001), 30).elevationDeg
    const below = orbitCentre(seat(0, -0.001), 30).elevationDeg
    expect(Math.abs(above - below)).toBeLessThan(0.01)
  })

  test('and it is smooth ACROSS the whole crossing, not just at the seam', () => {
    // A blend can be continuous at one point and still lurch either side of it.
    // Walk the band and hold every step to a fraction of the panel's height.
    let prev = orbitCentre(seat(0, -20), 30).elevationDeg
    for (let e = -19.5; e <= 20; e += 0.5) {
      const now = orbitCentre(seat(0, e), 30).elevationDeg
      expect(Math.abs(now - prev), `step at ${e}°`).toBeLessThan(1)
      prev = now
    }
  })

  test('at eye level it is CENTRED, which is what eye level means', () => {
    expect(orbitCentre(seat(0, 0), 30).elevationDeg).toBeCloseTo(0, 9)
  })

  test('azimuth and radius are untouched — this is the elevation rule only', () => {
    const c = orbitCentre(seat(37, -20, 1.4), 30)
    expect(c.azimuthDeg).toBe(37)
    expect(c.radius).toBe(1.4)
  })
})

describe('angularHeight bridges metres to degrees', () => {
  test('a panel subtends less from further away', () => {
    expect(angularHeight(1, 1)).toBeGreaterThan(angularHeight(1, 4))
  })

  test('a half-metre panel at half a metre is 53°, which is a lot', () => {
    // Sanity anchor: 2·atan(0.25/0.5).
    expect(angularHeight(0.5, 0.5)).toBeCloseTo(53.13, 1)
  })

  test('nonsense is zero rather than NaN weather', () => {
    expect(angularHeight(0, 2)).toBe(0)
    expect(angularHeight(1, 0)).toBe(0)
    expect(angularHeight(1, -2)).toBe(0)
  })
})

describe('the system bar sits in view, where it is noticed', () => {
  test('at the top of the view, which is where it is noticed', () => {
    // A Quest 3's view, by default 18° under the 44° it reports.
    expect(xrBarElevation(26, 2.5, 44)).toBeCloseTo(20.5, 6)
    expect(
      Math.abs(xrBarElevation(26, 2.5, 44) - XR_BAR_NOTICE_DEG)
    ).toBeLessThan(2)
  })

  test('on narrow glasses, under the top of the view by the margin', () => {
    // About 17° up on see-through glasses with a small window.
    const e = xrBarElevation(17, 2, 17)
    expect(e + 2).toBeLessThanOrEqual(17 - XR_VIEW_MARGIN_DEG + 1e-9)
    expect(e).toBeGreaterThan(0)
  })

  test('never below the horizon', () => {
    expect(xrBarElevation(4, 2, 4)).toBe(0)
  })
})

describe('a panel hung under the bar', () => {
  test('with room, it hangs from where it is put', () => {
    expect(hangUnder(10, 10, -45, 12)).toBe(0)
  })

  test('lifted toward the bar to stay in a short view', () => {
    // 27° tall, its top 2.5° under a bar whose lower edge is at 9.3°, in a
    // view whose bottom is 17° down.
    const c = hangUnder(6.8, 13.5, -17, 9.3)
    // Lifted by the room there is, up to the bar's edge.
    expect(c).toBeGreaterThan(6.8 - 13.5)
    expect(c + 13.5).toBeCloseTo(9.3, 9)
    // With room enough, only as far as it needs.
    const d = hangUnder(6.8, 12, -17, 12)
    expect(d - 12).toBeCloseTo(-17 + 3, 9)
  })

  test('never over the bar, however short the view', () => {
    const c = hangUnder(6.8, 20, -15, 9.3)
    expect(c + 20).toBeCloseTo(9.3, 9)
  })
})

describe('a seat for where the middle should be', () => {
  test('inverts orbitCentre above, below and at the horizon', () => {
    for (const [c, tall] of [
      [12, 20],
      [-7, 30],
      [0, 25],
      [40, 10],
    ]) {
      const s = seatForCentre(c, tall)
      expect(orbitCentre(seat(0, s), tall).elevationDeg).toBeCloseTo(c, 9)
    }
  })

  test('a panel hung under the bar has its top there', () => {
    const tall = 32
    const top = 10
    const s = seatForCentre(top - tall / 2, tall)
    const c = orbitCentre(seat(0, s), tall).elevationDeg
    expect(c + tall / 2).toBeCloseTo(top, 9)
  })
})

describe('orbitFromAim — the drag, from a ray that starts at your HAND', () => {
  /*
  The bug this exists to make untestable-by-construction: the first version used
  the ray's DIRECTION as the seat direction. The direction is the controller's
  and the sphere is centred on the head, so the panel went where the arithmetic
  said rather than where the ray pointed, and hand wobble moved it by the whole
  head-to-hand offset.

    "jittery while dragging and doesn't seem to track the cursor properly (the
     cursor points towards it not away)."
  */

  /** A hand below and ahead of the eyes, which is where one actually is. */
  const HAND = { x: 0.2, y: -0.4, z: 0.1 }

  test('a ray from the ORIGIN behaves exactly like a direction', () => {
    // The degenerate case, so the difference below is attributable to the
    // offset rather than to a change in the maths.
    const now = seat(0, 0, 2)
    const dir = { x: 1, y: 0, z: 1 }
    expect(orbitFromAim({ x: 0, y: 0, z: 0 }, dir, now)).toEqual(
      orbitFromDirection(dir, now)
    )
  })

  test('an offset hand aiming straight ahead does NOT put the panel straight ahead', () => {
    /*
    The heart of it. Your hand is below your eyes; pointing horizontally forward
    from there lands BELOW eye level on a sphere centred on your head — which is
    what you see, and what using the direction alone got wrong.
    */
    const now = seat(0, 0, 2)
    const ahead = { x: 0, y: 0, z: 1 }
    expect(orbitFromDirection(ahead, now).elevationDeg).toBeCloseTo(0, 9)
    expect(orbitFromAim(HAND, ahead, now).elevationDeg).toBeLessThan(-5)
  })

  test('it tracks the ray — pointing further up seats it higher', () => {
    const now = seat(0, 0, 2)
    const low = orbitFromAim(HAND, { x: 0, y: 0, z: 1 }, now)
    const high = orbitFromAim(HAND, { x: 0, y: 0.6, z: 1 }, now)
    expect(high.elevationDeg).toBeGreaterThan(low.elevationDeg)
  })

  test('and pointing right seats it right, not left', () => {
    // "the cursor points towards it not away" — a sign error would show here.
    const now = seat(0, 0, 2)
    expect(
      orbitFromAim(HAND, { x: 1, y: 0, z: 1 }, now).azimuthDeg
    ).toBeGreaterThan(0)
  })

  test("the radius is still the sphere's, however far along the ray you aim", () => {
    const now = seat(0, 0, 2)
    const near = orbitFromAim(HAND, { x: 0, y: 0, z: 0.01 }, now)
    const far = orbitFromAim(HAND, { x: 0, y: 0, z: 900 }, now)
    expect(near.radius).toBeCloseTo(2, 9)
    expect(far.radius).toBeCloseTo(2, 9)
  })

  test('a dead ray leaves the seat alone rather than flinging it', () => {
    const now = seat(30, 10, 2)
    expect(orbitFromAim(HAND, { x: 0, y: 0, z: 0 }, now)).toEqual(now)
    expect(orbitFromAim(HAND, { x: NaN, y: 0, z: 1 }, now)).toEqual(now)
  })
})

describe('clearOfBar', () => {
  const bar = { elevationDeg: 15, halfDeg: 2, halfWideDeg: 10 }
  test('a panel well under the bar stays where you look', () => {
    expect(clearOfBar(0, -5, 15, 8, bar, -45)).toBe(-5)
  })
  test('one that would reach over the bar hangs under it instead', () => {
    const c = clearOfBar(0, 10, 15, 8, bar, -45)
    expect(c + 8).toBeLessThanOrEqual(15 - 2 - 0.5)
  })
  test('off to the side of the bar it may go as high as you look', () => {
    expect(clearOfBar(40, 14, 15, 8, bar, -45)).toBe(14)
  })
})

describe('one layout, two presentations', () => {
  // A Quest 3's numbers: bar at 15 deg, 2.4 deg half height, view bottom
  // -45, half wide 45; panels at 1.8 mm a unit, 1.4 m away.
  const UNDER = 64
  const rect = xrLayoutRect({
    barElevationDeg: 15,
    barHalfDeg: 2.4,
    viewBottomDeg: -45,
    viewHalfWideDeg: 45,
    underBar: UNDER,
    metresPerUnit: 0.0018,
    distance: 1.4,
  })
  const rad = Math.PI / 180
  /** A seated panel's top and bottom (degrees), drawn at its true size. */
  const extent = (s: { elevationDeg: number; scale: number }, h: number) => {
    const half = Math.atan((h * s.scale * 0.0018) / 2 / 1.4) / rad
    return { top: s.elevationDeg + half, bottom: s.elevationDeg - half }
  }
  // The editor's two columns, stacked as it stacks them on a screen.
  const tools = { width: 220, height: 100 }
  const ensemble = { width: 220, height: 440 }
  const scene = { width: 220, height: 200 }
  const select = { width: 220, height: 212 }
  const props = { width: 220, height: 470 }
  const left = (top: number) => ({ left: 8, top })
  const right = (top: number) => ({ right: 8, top })

  test('the line under the bar is where panels start', () => {
    const s = xrLayoutSeat(left(UNDER), tools, rect, UNDER)
    expect(extent(s, tools.height).top).toBeCloseTo(15 - 2.4 - 0.5, 0)
  })
  test('a left pin is left of centre and a right pin right of it', () => {
    expect(
      xrLayoutSeat(left(UNDER), tools, rect, UNDER).azimuthDeg
    ).toBeLessThan(-10)
    expect(
      xrLayoutSeat(right(UNDER), select, rect, UNDER).azimuthDeg
    ).toBeGreaterThan(10)
  })
  test('a column stacked without overlap on a screen does not overlap here', () => {
    const t = xrLayoutSeat(left(UNDER), tools, rect, UNDER)
    const e = xrLayoutSeat(left(UNDER + 108), ensemble, rect, UNDER)
    const c = xrLayoutSeat(left(UNDER + 108 + 448), scene, rect, UNDER)
    expect(extent(t, tools.height).bottom).toBeGreaterThan(
      extent(e, ensemble.height).top
    )
    expect(extent(e, ensemble.height).bottom).toBeGreaterThan(
      extent(c, scene.height * 1).top - 1e-9
    )
    const s = xrLayoutSeat(right(UNDER), select, rect, UNDER)
    const p = xrLayoutSeat(right(UNDER + 220), props, rect, UNDER)
    expect(extent(s, select.height).bottom).toBeGreaterThan(
      extent(p, props.height).top
    )
  })
  test('nothing runs past the bottom of the view: a tall panel is drawn smaller', () => {
    const c = xrLayoutSeat(left(UNDER + 108 + 448), scene, rect, UNDER)
    expect(c.scale).toBeLessThan(1)
    // The view's bottom at the panel's own far edge (it rises toward the
    // sides): its half width as drawn, not a guess at a column's.
    const halfWide =
      Math.atan((scene.width * c.scale * 0.0018) / 2 / 1.4) / rad
    const az = Math.abs(c.azimuthDeg) + halfWide
    const viewBottom = Math.atan(Math.tan(-45 * rad) * Math.cos(az * rad)) / rad
    expect(extent(c, scene.height).bottom).toBeGreaterThan(viewBottom + 1)
    // And a column at its full size, on the rectangle's bottom, is above the
    // view's bottom at ITS far edge too (8° from its middle).
    const full = xrLayoutSeat({ left: 8, bottom: 0 }, tools, rect, UNDER)
    expect(full.scale).toBe(1)
    const fullWide = Math.atan((tools.width * 0.0018) / 2 / 1.4) / rad
    const far = Math.abs(full.azimuthDeg) + fullWide
    expect(extent(full, tools.height).bottom).toBeGreaterThan(
      Math.atan(Math.tan(-45 * rad) * Math.cos(far * rad)) / rad
    )
  })
  test('a column keeps its pinned edge straight and inside the sides of the view', () => {
    const halfAz = (s: {
      azimuthDeg: number
      elevationDeg: number
      scale: number
    }) =>
      Math.atan(
        (220 * s.scale * 0.0018) / 2 / 1.4 / Math.cos(s.elevationDeg * rad)
      ) / rad
    const lefts = [
      xrLayoutSeat(left(UNDER), tools, rect, UNDER),
      xrLayoutSeat(left(UNDER + 108), ensemble, rect, UNDER),
      xrLayoutSeat(left(UNDER + 108 + 448), scene, rect, UNDER),
    ].map((s) => s.azimuthDeg - halfAz(s))
    for (const l of lefts) expect(l).toBeCloseTo(lefts[0], 5)
    expect(lefts[0]).toBeGreaterThan(-45 + 3)
    const r = xrLayoutSeat(right(UNDER + 220), props, rect, UNDER)
    expect(r.azimuthDeg + halfAz(r)).toBeLessThan(45 - 3)
  })
  test('unpinned, it hangs under the bar, centred', () => {
    const s = xrLayoutSeat(undefined, tools, rect, UNDER)
    expect(s.azimuthDeg).toBeCloseTo(0, 5)
    expect(extent(s, tools.height).top).toBeCloseTo(15 - 2.4 - 0.5, 0)
  })
  test('a fraction is a fraction of the rectangle', () => {
    const mid = xrLayoutSeat(
      { left: '50%', top: '50%', anchor: 'center' },
      tools,
      rect,
      UNDER
    )
    expect(mid.azimuthDeg).toBeCloseTo(0, 5)
    expect(mid.elevationDeg).toBeCloseTo(
      rect.topDeg - (rect.height / 2) * rect.unitDeg,
      5
    )
  })
  test('side by side near the horizon, an 8-unit gap stays a gap', () => {
    const a = xrLayoutSeat({ left: 8, top: UNDER }, tools, rect, UNDER)
    const b = xrLayoutSeat({ left: 236, top: UNDER }, tools, rect, UNDER)
    const halfAz =
      Math.atan((220 * 0.0018) / 2 / 1.4 / Math.cos(a.elevationDeg * rad)) / rad
    expect(b.azimuthDeg - a.azimuthDeg).toBeGreaterThan(2 * halfAz)
  })

  // PINNED TO THE BOTTOM. The rectangle's bottom is the view's at its sides
  // (40 deg across, -37.5 + 5); ahead the view goes down to -45.
  const status = { width: 180, height: 40 }
  const centred = { left: '50%', anchorX: 0.5, bottom: '2%', anchorY: 1 } as const
  const rectBottom = rect.topDeg - rect.height * rect.unitDeg
  /** The view's bottom `az` degrees across, the margin above it. */
  const floorAt = (az: number) =>
    Math.atan(Math.tan(-45 * rad) * Math.cos(az * rad)) / rad + 5
  test('a narrow panel in the middle goes lower than the rectangle', () => {
    const drop = xrBottomDrop([{ pin: centred, size: status }], rect, UNDER, -45)
    // About seven degrees on a Quest 3: from the sides' bottom to the middle's.
    expect(drop).toBeGreaterThan(6)
    expect(drop).toBeLessThan(8)
    const s = xrLayoutSeat(centred, status, rect, UNDER, drop)
    const b = extent(s, status.height).bottom
    // Below the rectangle, and still the margin above the view's bottom at
    // its own far edge.
    expect(b).toBeLessThan(rectBottom)
    expect(b).toBeGreaterThanOrEqual(floorAt(s.halfWideDeg) - 1e-6)
    expect(s.azimuthDeg).toBeCloseTo(0, 5)
  })
  test('one that reaches the side stays on the rectangle', () => {
    const corner = { left: 0, bottom: 0 }
    expect(
      xrBottomDrop([{ pin: corner, size: status }], rect, UNDER, -45)
    ).toBeCloseTo(0, 1)
  })
  test('they move together: a stack from the bottom keeps its gap', () => {
    // A wide one at the bottom, a narrow one 8 units above it.
    const wide = { width: 600, height: 60 }
    const low = { left: '50%', anchorX: 0.5, bottom: 8, anchorY: 1 } as const
    const high = {
      left: '50%',
      anchorX: 0.5,
      bottom: 8 + 60 + 8,
      anchorY: 1,
    } as const
    const all = [
      { pin: low, size: wide },
      { pin: high, size: status },
    ]
    const drop = xrBottomDrop(all, rect, UNDER, -45)
    // The wide one decides: less than the narrow one alone would take.
    expect(drop).toBeLessThan(
      xrBottomDrop([{ pin: high, size: status }], rect, UNDER, -45)
    )
    const w = xrLayoutSeat(low, wide, rect, UNDER, drop)
    const a = extent(w, wide.height)
    const b = extent(
      xrLayoutSeat(high, status, rect, UNDER, drop),
      status.height
    )
    expect(b.bottom - a.top).toBeCloseTo(8 * rect.unitDeg, 1)
    // And the wide one's far edge is still in view.
    expect(a.bottom).toBeGreaterThanOrEqual(floorAt(w.halfWideDeg) - 1e-6)
  })
  test('panels pinned by the top are left where they were', () => {
    expect(
      xrBottomDrop([{ pin: left(UNDER), size: tools }], rect, UNDER, -45)
    ).toBe(0)
    const a = xrLayoutSeat(left(UNDER), tools, rect, UNDER)
    const b = xrLayoutSeat(left(UNDER), tools, rect, UNDER, 5)
    expect(b.elevationDeg).toBe(a.elevationDeg)
  })
})

describe('the system bar follows the top of the view, inside the lens', () => {
  /*
  0.14.1 gate B1: the bar followed the person's top edge with no limit, so a
  top set past the lens (the editor allows +15°) put it at 53.6° on a Quest 3,
  where nothing is drawn. Swept over every top the setting allows, on a Quest
  3's two measured eyes.
  */
  test('for every top setting, on a Quest 3, the bar is inside the lens and follows the edge below it', async () => {
    const { comfortView, VIEW_COMFORT_RANGE, DEFAULT_VIEW_COMFORT } =
      await import('./view-comfort.js')
    const { tangentBounds } = await import('./edge-tab.js')
    const T = (d: number) => Math.tan((d * Math.PI) / 180)
    const D = (t: number) => (Math.atan(t) * 180) / Math.PI
    const eye = (l: number, r: number) => ({
      left: T(l),
      right: T(r),
      bottom: T(-55),
      top: T(44),
    })
    const lens = tangentBounds([eye(-54, 40), eye(-40, 54)])
    const half = 2.43
    for (
      let top = VIEW_COMFORT_RANGE.min;
      top <= VIEW_COMFORT_RANGE.max;
      top++
    ) {
      const view = comfortView(lens, { ...DEFAULT_VIEW_COMFORT, top })
      const bar = xrBarElevation(D(view.top), half, D(lens.top))
      expect(bar + half).toBeLessThanOrEqual(
        D(lens.top) - XR_VIEW_MARGIN_DEG + 1e-9
      )
      if (D(view.top) <= D(lens.top))
        expect(bar).toBeCloseTo(D(view.top) - half - XR_VIEW_MARGIN_DEG, 6)
    }
  })
})

describe("the headset's layout rectangle: how wide", () => {
  const base = {
    barElevationDeg: 15,
    barHalfDeg: 2.4,
    viewBottomDeg: -45,
    underBar: 64,
    metresPerUnit: 0.0018,
    distance: 1.4,
  }
  const across = (r: { width: number; unitDeg: number }) => r.width * r.unitDeg

  test('it is as wide as the view, less a margin each side', () => {
    // A Quest 3 with the default comfort: 46 either side.
    expect(across(xrLayoutRect({ ...base, viewHalfWideDeg: 46 }))).toBeCloseTo(
      82,
      6
    )
    // It was 70 whatever the view, which crowded two columns.
    expect(
      across(xrLayoutRect({ ...base, viewHalfWideDeg: 46 }))
    ).toBeGreaterThan(70)
  })

  test('a very wide view is still capped, unless the page asks', () => {
    expect(across(xrLayoutRect({ ...base, viewHalfWideDeg: 80 }))).toBeCloseTo(
      100,
      6
    )
  })

  test("a page's own width is used as given, whatever the view", () => {
    const wide = xrLayoutRect({ ...base, viewHalfWideDeg: 46, wideDeg: 120 })
    expect(across(wide)).toBeCloseTo(120, 6)
    const narrow = xrLayoutRect({ ...base, viewHalfWideDeg: 46, wideDeg: 50 })
    expect(across(narrow)).toBeCloseTo(50, 6)
    // Not all the way round, and never nothing.
    expect(
      across(xrLayoutRect({ ...base, viewHalfWideDeg: 46, wideDeg: 400 }))
    ).toBeCloseTo(160, 6)
    expect(
      across(xrLayoutRect({ ...base, viewHalfWideDeg: 46, wideDeg: 4 }))
    ).toBeCloseTo(20, 6)
    // 0 is "not set".
    expect(
      across(xrLayoutRect({ ...base, viewHalfWideDeg: 46, wideDeg: 0 }))
    ).toBeCloseTo(82, 6)
  })
})
