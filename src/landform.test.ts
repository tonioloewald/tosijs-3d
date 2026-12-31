import { describe, test, expect } from 'bun:test'
import {
  sphereCraters,
  volcano,
  impactCrater,
  pad,
  composeLandforms,
  mergeProvinces,
  craterField,
  mountains,
} from './landform.js'

const FLAT = 5 // pretend the noise terrain is a plain at 5m

describe('volcano — the classic cone that fades in as an override', () => {
  const v = volcano({ x: 100, z: -50, radius: 60, height: 30, baseLevel: 5 })

  test('untouched at and beyond the footprint', () => {
    expect(v.landform(160, -50, FLAT)).toBe(FLAT) // d = radius
    expect(v.landform(300, 200, 17.3)).toBe(17.3)
  })

  test('the rim is the summit; the caldera floor is FLAT below it', () => {
    const vent = v.landform(100, -50, FLAT)
    const rim = v.landform(100 + 60 * 0.22, -50, FLAT) // d = craterRadius
    const flank = v.landform(130, -50, FLAT)
    expect(rim).toBeGreaterThan(vent) // caldera below the rim
    expect(rim).toBeGreaterThan(flank) // rim above the flank
    expect(rim).toBeGreaterThan(FLAT + 20) // a real edifice
    expect(vent).toBeGreaterThan(FLAT) // caldera floor still elevated
    // a basin, not a funnel: full crater depth holds across the inner floor
    const floorMid = v.landform(100 + 60 * 0.22 * 0.5, -50, FLAT)
    expect(Math.abs(floorMid - vent)).toBeLessThan(1.5)
  })

  test('flanks blend the noise toward baseLevel (edifice dominates)', () => {
    // same point, wildly different underlying noise → much closer outputs
    const a = v.landform(110, -50, 0)
    const b = v.landform(110, -50, 20)
    expect(Math.abs(a - b)).toBeLessThan(20 * 0.6)
  })

  test('province: biome, then BARE basalt, then faint seams, then the crater', () => {
    // radius 60, default crater 0.22R = 13.2 → rim at x = 113.2. The province
    // runs 0.75R past the rim; `t` is the way in from its edge (0) to the rim (1).
    const cr = 60 * 0.22
    const at = (t: number) => v.province(100 + cr + 60 * 0.75 * (1 - t), -50)
    const rimIn = v.province(100 + cr - 1e-6, -50)
    const rimOut = v.province(100 + cr + 1e-6, -50)
    expect(Math.abs(rimIn - rimOut)).toBeLessThan(1e-3) // continuous
    // The middle of the flank is bare basalt: fully rock (the shader's 0.12)
    // and below its first seams (0.14).
    for (const t of [0.25, 0.35, 0.45, 0.55]) {
      expect(at(t)).toBeGreaterThan(0.12)
      expect(at(t)).toBeLessThan(0.14)
    }
    // Seams only on the upper flank, and faint: never past the rim's value.
    expect(at(0.8)).toBeGreaterThan(0.14)
    expect(at(1)).toBeCloseTo(0.25)
    // It only ever rises on the way in.
    let last = 0
    for (let t = 0; t <= 1.0001; t += 0.05) {
      expect(at(t)).toBeGreaterThanOrEqual(last - 1e-9)
      last = at(t)
    }
    // past the apron (0.75R beyond the rim), nothing
    expect(v.province(100 + cr + 60 * 0.76, -50)).toBe(0)
  })

  test('province: molten confined to the caldera, dead by the footprint', () => {
    expect(v.province(100, -50)).toBeCloseTo(1)
    expect(v.province(160, -50)).toBe(0)
    const mid = v.province(125, -50)
    expect(mid).toBeGreaterThan(0)
    expect(mid).toBeLessThan(1)
    // pools (intensity > ~0.75 → ladder stage 2.5+) live ONLY on the flat
    // caldera floor; the wall and rim are seam-level, the flank colder
    const cr = 60 * 0.22
    expect(v.province(100 + cr * 0.5, -50)).toBeCloseTo(1) // floor
    expect(v.province(100 + cr * 0.9, -50)).toBeLessThan(0.75) // wall
    expect(v.province(100 + cr, -50)).toBeLessThanOrEqual(0.25 + 1e-9) // rim
    expect(v.province(100 + cr * 2.5, -50)).toBeLessThan(0.25)
  })
})

describe('impactCrater — the explosion aftermath', () => {
  const c = impactCrater({ x: 0, z: 0, radius: 20, depth: 8 })

  test('bowl below, rim above, untouched beyond', () => {
    expect(c.landform(0, 0, FLAT)).toBeLessThan(FLAT - 6) // deep floor
    expect(c.landform(18, 0, FLAT)).toBeGreaterThan(FLAT) // raised rim
    expect(c.landform(26, 0, FLAT)).toBe(FLAT) // beyond 1.25R
  })

  test('inherits the landscape (no flattening — the scar rides the terrain)', () => {
    const a = c.landform(5, 0, 0)
    const b = c.landform(5, 0, 30)
    expect(b - a).toBeCloseTo(30) // offset passes straight through
  })

  test('hot floor, cool rim', () => {
    expect(c.province(0, 0)).toBeCloseTo(0.8)
    expect(c.province(0, 0)).toBeGreaterThan(c.province(12, 0))
    expect(c.province(20, 0)).toBe(0)
  })
})

describe('pad — how cities claim ground', () => {
  const p = pad({ x: 0, z: 0, radius: 30, level: 12, blend: 20 })

  test('dead flat inside, untouched outside, smooth skirt between', () => {
    expect(p(0, 0, 3)).toBe(12)
    expect(p(29, 0, 40)).toBe(12) // flat regardless of noise
    expect(p(55, 0, 3)).toBe(3) // beyond radius + blend
    const skirt = p(40, 0, 3)
    expect(skirt).toBeGreaterThan(3)
    expect(skirt).toBeLessThan(12)
  })
})

describe('composition', () => {
  test('composeLandforms chains; mergeProvinces maxes', () => {
    const v = volcano({ x: 0, z: 0, radius: 40, height: 20 })
    const c = impactCrater({ x: 60, z: 0, radius: 15, depth: 6 })
    const land = composeLandforms(v.landform, c.landform)
    const prov = mergeProvinces(v.province, c.province)
    // each shape appears where it lives, the other untouched
    expect(land(0, 0, 0)).toBe(v.landform(0, 0, 0))
    expect(land(60, 0, 0)).toBe(c.landform(60, 0, 0))
    expect(prov(0, 0)).toBeCloseTo(1)
    expect(prov(60, 0)).toBeCloseTo(0.8)
    // overlap maxes, never sums past 1
    const both = mergeProvinces(
      () => 0.9,
      () => 0.7
    )
    expect(both(0, 0)).toBe(0.9)
  })
})

import { gulley } from './landform.js'

/*
The gulley exists to make a tunnel mouth TRACTABLE: a flat-floored channel
ending in a near-vertical face, so the mouth is a circle meeting a plane
rather than a tube grazing an arbitrary hillside. These pin the properties
the mating depends on.
*/
describe('gulley — a FORCING function, not a cut', () => {
  const opts = {
    x: 0,
    z: 0,
    heading: 180, // runs out toward −x (DEGREES)
    width: 60,
    length: 260,
    floorY: 70,
    cliffHeight: 45,
    faceRun: 18,
    fade: 0.35,
    wallFade: 36,
  }
  const g = gulley(opts)

  /*
  The whole point: the geometry a tunnel mouth meets must be KNOWN before the
  author places it. A `min(h, floor)` cut only lowers ground that was already
  high — on a hill you get a channel, in a hollow you get nothing — so the
  entrance ends up at the mercy of the seed. These tests run the same gulley
  over three very different landscapes and demand the same result.
  */
  const HILL = (x: number) => 140 + x * 0.3
  const HOLLOW = () => 20 // well BELOW the floor
  const FLAT = () => 70

  test('the floor is floorY at the face whatever the terrain was doing', () => {
    for (const ground of [HILL, HOLLOW, FLAT]) {
      expect(g(0, 0, ground(0))).toBeCloseTo(70, 5)
      expect(g(-100, 0, ground(-100))).toBeCloseTo(70, 5)
    }
  })

  test('the CLIFF is cliffHeight above the floor, hill or hollow', () => {
    for (const ground of [HILL, HOLLOW, FLAT]) {
      // fully into the hill, past the face run
      expect(g(18, 0, ground(18))).toBeCloseTo(70 + 45, 5)
      // halfway up the face
      const mid = g(9, 0, ground(9))
      expect(mid).toBeGreaterThan(70)
      expect(mid).toBeLessThan(70 + 45)
    }
  })

  test('a hollow is FILLED, not ignored — the failure the first version had', () => {
    expect(g(-80, 0, HOLLOW())).toBeCloseTo(70, 5) // raised 50m to the floor
  })

  test('grade lifts the floor going outward, predictably', () => {
    const sloped = gulley({ ...opts, grade: 0.1 })
    expect(sloped(-100, 0, HILL(-100))).toBeCloseTo(70 + 10, 5)
  })

  test('it fades to the natural surface sideways and at the far end', () => {
    expect(g(-100, 200, HILL(-100))).toBe(HILL(-100)) // well outside
    expect(g(-259, 0, HILL(-259))).toBeCloseTo(HILL(-259), 0) // the far end
  })

  test('past the crest fade and beyond the mouth, terrain is exactly untouched', () => {
    // the crest blends over `crestFade` (3 × faceRun = 54m) INTO the hill, so
    // "untouched" starts beyond that — checked at 100m in
    expect(g(100, 0, HILL(100))).toBe(HILL(100))
    expect(g(-300, 0, HILL(-300))).toBe(HILL(-300))
  })

  test('the transition is continuous — no step to fall off', () => {
    let maxJump = 0
    let prev = g(-300, 0, HILL(-300))
    for (let x = -300; x <= 40; x += 0.5) {
      const v = g(x, 0, HILL(x))
      maxJump = Math.max(maxJump, Math.abs(v - prev))
      prev = v
    }
    expect(maxJump).toBeLessThan(2.5) // the cliff is a RAMP over faceRun, not a wall
  })
})

import { cover } from './landform.js'

/*
`cover` is the half the first gulley missed: shaping ground in FRONT of the
face does nothing about the ground OVER the run, so the tunnel resurfaces
wherever the natural terrain dips — the glancing blow, reappearing 200m in.
*/
describe('cover — the tunnel stays buried', () => {
  const c = cover({
    x: 0,
    z: 0,
    heading: 0, // corridor runs toward +x
    width: 120,
    length: 400,
    minHeight: 140,
    fade: 60,
  })

  test('ground below the minimum is RAISED to it', () => {
    expect(c(100, 0, 20)).toBeCloseTo(140, 5)
    expect(c(100, 0, 138)).toBeCloseTo(140, 5)
  })

  test('ground already high enough is untouched — exactly', () => {
    expect(c(100, 0, 200)).toBe(200)
    expect(c(100, 0, 140)).toBe(140)
  })

  test('outside the corridor nothing is raised', () => {
    expect(c(100, 300, 20)).toBe(20) // way off to the side
    expect(c(-50, 0, 20)).toBe(20) // behind the start
    expect(c(500, 0, 20)).toBe(20) // past the end
  })

  test('it eases at the sides and the far end — a ridge, not a wall', () => {
    const middle = c(100, 0, 20)
    const edge = c(100, 90, 20) // in the lateral fade
    expect(edge).toBeLessThan(middle)
    expect(edge).toBeGreaterThan(20)
    const nearEnd = c(380, 0, 20)
    expect(nearEnd).toBeLessThan(middle)
  })

  test('composes with gulley: floor forced DOWN in front, roof forced UP over', () => {
    const g = gulley({
      x: 0,
      z: 0,
      heading: 180,
      width: 90,
      length: 300,
      floorY: 70,
      cliffHeight: 60,
    })
    const both = composeLandforms(g, c)
    expect(both(-100, 0, 200)).toBeCloseTo(70, 5) // in the gulley: cut to the floor
    expect(both(200, 0, 20)).toBeCloseTo(140, 5) // over the tunnel: raised
  })
})

import {
  circleExtent,
  corridorExtent,
  extentOf,
  touchesExtent,
  unionExtent,
  withExtent,
} from './landform.js'

/*
A PROVINCE HAS A NATURAL BOUNDARY — IT JUST SPANS MORE THAN ONE TILE.

Every factory already knew its own footprint and threw it away behind a closure,
so terrain only ever held a bare `(x, z) => number` and could not ask "does this
touch that tile". These tests pin the promise an `extent` makes: OUTSIDE IT THE
FIELD IS INERT. A caller is entitled to skip the field entirely out there, so an
extent that is too small clips its own landform with no error — which is why
each one is checked against the field's real behaviour rather than against the
number it was built from.
*/
describe('extent — where a field stops', () => {
  test('a volcano is inert outside its landform extent', () => {
    const v = volcano({ x: 45, z: -25, radius: 55, height: 24 })
    const e = extentOf(v.landform)!
    expect(e).not.toBe(null)
    // Just outside each edge, the landform must leave h alone.
    for (const [x, z] of [
      [e.minX - 0.5, -25],
      [e.maxX + 0.5, -25],
      [45, e.minZ - 0.5],
      [45, e.maxZ + 0.5],
    ]) {
      expect(v.landform(x, z, 7)).toBe(7)
    }
  })

  test('the province extent is its OWN, and a wide caldera outruns the cone', () => {
    /*
    The case a single shared box gets wrong. The glow tail reaches
    `craterRadius + radius * 0.4`; with the default crater (0.22 R) that is
    inside the edifice, but `craterRadius` is an option and a wide caldera
    pushes the tail PAST the cone's own radius. Reusing the landform's extent
    for the province would clip the glow exactly when someone authors the
    dramatic version.
    */
    const wide = volcano({
      x: 0,
      z: 0,
      radius: 100,
      height: 30,
      craterRadius: 90,
    })
    const land = extentOf(wide.landform)!
    const prov = extentOf(wide.province)!
    expect(prov.maxX).toBeGreaterThan(land.maxX)
    // And the province really is still live out where the landform has stopped.
    expect(wide.province(land.maxX + 1, 0)).toBeGreaterThan(0)
    expect(wide.landform(land.maxX + 1, 0, 3)).toBe(3)
  })

  test('a crater glows over a SMALLER area than it reshapes', () => {
    // The mirror image: the rim runs to 1.25 R, the floor glow dies at 0.85 R.
    const c = impactCrater({ x: 0, z: 0, radius: 40, depth: 8 })
    const land = extentOf(c.landform)!
    const prov = extentOf(c.province)!
    expect(prov.maxX).toBeLessThan(land.maxX)
    expect(c.province(prov.maxX + 0.5, 0)).toBe(0)
  })

  test('a pad claims its SKIRT, not just the flat interior', () => {
    const p = pad({ x: 10, z: 10, radius: 20, level: 5, blend: 15 })
    const e = extentOf(p)!
    expect(e.maxX).toBeCloseTo(45, 5)
    expect(p(e.maxX + 0.5, 10, 2)).toBe(2)
  })

  test('an oriented corridor bounds the ROTATED rectangle, not its dimensions', () => {
    /*
    `gulley`/`cover` work in (along, lateral) about a heading, so at 45° the
    world footprint is wider than the corridor is in either of its own axes. A
    box built from width/length alone would be too small — the invisible kind
    of wrong.
    */
    const g = gulley({
      x: 0,
      z: 0,
      heading: 45,
      width: 20,
      length: 100,
      floorY: 0,
    })
    const e = extentOf(g)!
    const diag = 100 * Math.cos(Math.PI / 4)
    expect(e.maxX).toBeGreaterThan(diag)
    expect(e.maxZ).toBeGreaterThan(diag)
    // Sample along the axis: inside the extent it forces, outside it does not.
    expect(g(e.maxX + 5, e.maxZ + 5, 50)).toBe(50)
  })

  test('cover is bounded too, and only forward of its mouth', () => {
    const c = cover({
      x: 0,
      z: 0,
      heading: 0,
      width: 30,
      length: 80,
      minHeight: 40,
    })
    const e = extentOf(c)!
    // `along` runs 0..length from the mouth, so nothing reaches behind it.
    expect(e.minX).toBeCloseTo(0, 5)
    expect(c(-5, 0, 1)).toBe(1)
  })

  test('touchesExtent is rectangle-vs-rectangle, inclusive on the edge', () => {
    const f = withExtent((_x: number, _z: number) => 1, circleExtent(0, 0, 10))
    expect(touchesExtent(f, 5, 5, 20, 20)).toBe(true)
    // Abutting exactly: the shared boundary belongs to both.
    expect(touchesExtent(f, 10, -5, 30, 5)).toBe(true)
    expect(touchesExtent(f, 10.001, -5, 30, 5)).toBe(false)
    // A tile that fully CONTAINS the province still touches it.
    expect(touchesExtent(f, -100, -100, 100, 100)).toBe(true)
  })

  test('an unannotated field is UNBOUNDED, so nothing changes for it', () => {
    const bare = (x: number, _z: number) => (x > 0 ? 1 : 0)
    expect(extentOf(bare)).toBe(null)
    expect(touchesExtent(bare, 1e6, 1e6, 1e6 + 1, 1e6 + 1)).toBe(true)
  })

  test('merging unions the extents', () => {
    const a = volcano({ x: -100, z: 0, radius: 10, height: 5 })
    const b = volcano({ x: 100, z: 0, radius: 10, height: 5 })
    const e = extentOf(mergeProvinces(a.province, b.province))!
    expect(e.minX).toBeLessThan(-100)
    expect(e.maxX).toBeGreaterThan(100)
  })

  test('ONE unbounded member makes the whole composition unbounded', () => {
    /*
    The asymmetry that keeps this safe. A box drawn around only the members
    that declared one is a promise nobody made, and it would clip the
    unannotated field outside it — silently. Forfeiting the optimisation is the
    honest answer.
    */
    const known = volcano({ x: 0, z: 0, radius: 10, height: 5 })
    const bare = (x: number, _z: number) => (x > 500 ? 1 : 0)
    expect(extentOf(mergeProvinces(known.province, bare))).toBe(null)
    expect(extentOf(composeLandforms(known.landform, bare2))).toBe(null)
  })

  test('unionExtent is the smallest box containing both', () => {
    const u = unionExtent(circleExtent(0, 0, 1), circleExtent(10, -4, 2))
    expect(u).toEqual({ minX: -1, minZ: -6, maxX: 12, maxZ: 1 })
  })

  test('corridorExtent at 0° is just the corridor', () => {
    const e = corridorExtent(0, 0, 0, -10, 50, 5)
    expect(e.minX).toBeCloseTo(-10, 5)
    expect(e.maxX).toBeCloseTo(50, 5)
    expect(e.minZ).toBeCloseTo(-5, 5)
    expect(e.maxZ).toBeCloseTo(5, 5)
  })
})

const bare2 = (x: number, _z: number, h: number) => (x > 500 ? 0 : h)

describe('craterField — a cratered surface (board #2442)', () => {
  const field = craterField({
    seed: 7,
    minRadius: 10,
    maxRadius: 160,
    density: 0.8,
    wear: 0,
  })
  test('deterministic: the same seed, the same ground', () => {
    const again = craterField({
      seed: 7,
      minRadius: 10,
      maxRadius: 160,
      density: 0.8,
      wear: 0,
    })
    for (const [x, z] of [
      [3, 4],
      [120, -80],
      [-900, 333],
    ])
      expect(again(x, z, FLAT)).toBe(field(x, z, FLAT))
  })
  test('density 0 leaves the ground alone', () => {
    const none = craterField({ seed: 7, density: 0 })
    expect(none(10, 20, FLAT)).toBe(FLAT)
  })
  test('it digs: over an area, bowls below the plain and rims above it', () => {
    let below = 0
    let above = 0
    for (let x = -1000; x < 1000; x += 13)
      for (let z = -1000; z < 1000; z += 13) {
        const h = field(x, z, FLAT)
        if (h < FLAT - 1) below++
        if (h > FLAT + 0.2) above++
      }
    expect(below).toBeGreaterThan(200)
    expect(above).toBeGreaterThan(50)
  })
  test('more density, more craters', () => {
    const count = (d: number) => {
      const f = craterField({
        seed: 3,
        minRadius: 10,
        maxRadius: 80,
        density: d,
      })
      let n = 0
      for (let x = -800; x < 800; x += 11)
        for (let z = -800; z < 800; z += 11) if (f(x, z, FLAT) < FLAT - 0.5) n++
      return n
    }
    expect(count(0.8)).toBeGreaterThan(count(0.2) * 2)
  })
  test('wear softens: a fully worn field is shallower than a fresh one', () => {
    const depthOf = (wear: number) => {
      const f = craterField({
        seed: 5,
        minRadius: 20,
        maxRadius: 80,
        density: 1,
        wear,
      })
      let low = 0
      for (let x = -600; x < 600; x += 9)
        for (let z = -600; z < 600; z += 9) low = Math.min(low, f(x, z, 0))
      return -low
    }
    expect(depthOf(1)).toBeLessThan(depthOf(0))
  })
})

describe('sphereCraters', () => {
  // Points spread over the sphere (a Fibonacci spiral).
  const points = (n: number) =>
    Array.from({ length: n }, (_, i) => {
      const y = 1 - (2 * (i + 0.5)) / n
      const r = Math.sqrt(1 - y * y)
      const a = i * 2.399963
      return { x: r * Math.cos(a), y, z: r * Math.sin(a) }
    })

  test('density 0 is a smooth sphere', () => {
    const f = sphereCraters({ density: 0 })
    for (const p of points(50)) expect(f(p.x, p.y, p.z)).toBe(0)
  })

  test('the same seed gives the same craters, another seed others', () => {
    const a = sphereCraters({ seed: 3 })
    const b = sphereCraters({ seed: 3 })
    const c = sphereCraters({ seed: 4 })
    const pts = points(400)
    expect(pts.map((p) => a(p.x, p.y, p.z))).toEqual(
      pts.map((p) => b(p.x, p.y, p.z))
    )
    expect(pts.map((p) => a(p.x, p.y, p.z))).not.toEqual(
      pts.map((p) => c(p.x, p.y, p.z))
    )
  })

  test('craters dig in: they remove more than their rims pile up', () => {
    const f = sphereCraters({ density: 0.8 })
    const h = points(3000)
      .map((p) => f(p.x, p.y, p.z))
      .filter((v) => v !== 0)
    expect(h.length).toBeGreaterThan(300)
    expect(h.reduce((a, b) => a + b, 0)).toBeLessThan(0)
  })

  test('asymmetry puts more craters on the facing side', () => {
    const f = sphereCraters({
      density: 0.4,
      asymmetry: 0.9,
      facing: { x: 0, y: 0, z: 1 },
    })
    let front = 0
    let back = 0
    for (const p of points(6000)) {
      if (f(p.x, p.y, p.z) === 0) continue
      if (p.z > 0) front++
      else back++
    }
    expect(front).toBeGreaterThan(back * 1.5)
  })
})

describe('a volcano says where it is active', () => {
  test('extinct by default: no vent', () => {
    expect(volcano({ x: 0, z: 0, radius: 100, height: 50 }).vents).toEqual([])
  })
  test('an active one has a vent at its crater, sized by the crater', () => {
    const v = volcano({
      x: 600,
      z: -400,
      radius: 420,
      height: 260,
      craterRadius: 55,
      activity: 0.5,
    })
    expect(v.vents).toHaveLength(1)
    const vent = v.vents![0]
    expect([vent.x, vent.z, vent.preset, vent.activity]).toEqual([
      600,
      -400,
      'volcano',
      0.5,
    ])
    expect(vent.scale).toBeCloseTo(55 / 4.5)
  })
  test('where there is no air its vent is a plume', () => {
    const v = volcano({
      x: 0,
      z: 0,
      radius: 200,
      height: 60,
      craterRadius: 90,
      activity: 0.8,
      effect: 'plume',
    })
    expect(v.vents![0]).toMatchObject({ preset: 'plume', activity: 0.8 })
    expect(v.vents![0].scale).toBeCloseTo(20)
    // Extinct, it has no vent whatever its effect.
    expect(
      volcano({ x: 0, z: 0, radius: 200, height: 60, effect: 'plume' }).vents
    ).toEqual([])
  })
})

describe('a volcano with ravines', () => {
  const opts = { x: 0, z: 0, radius: 300, height: 180, baseLevel: 0 }
  const smooth = volcano(opts).landform
  const cut = volcano({ ...opts, gullies: 9, seed: 3 }).landform
  const round = (f: (x: number, z: number, h: number) => number, r: number) =>
    Array.from({ length: 360 }, (_, i) => {
      const a = (i / 360) * Math.PI * 2
      return f(Math.cos(a) * r, Math.sin(a) * r, 0)
    })
  test('a smooth cone is the same all the way round; ravines cut it at mid-flank', () => {
    const plain = round(smooth, 150)
    expect(Math.max(...plain) - Math.min(...plain)).toBeLessThan(1e-6)
    const ravined = round(cut, 150)
    expect(Math.max(...ravined)).toBeCloseTo(plain[0], 5)
    // Cut by metres, not centimetres, and never above the plain cone.
    expect(plain[0] - Math.min(...ravined)).toBeGreaterThan(5)
    for (const h of ravined) expect(h).toBeLessThanOrEqual(plain[0] + 1e-9)
  })
  test('the crater and the edge are as they were', () => {
    for (const r of [0, 40, 299.5]) {
      const a = round(smooth, r)
      const b = round(cut, r)
      for (let i = 0; i < a.length; i++) expect(b[i]).toBeCloseTo(a[i], 6)
    }
  })
  test('another seed, other ravines', () => {
    const other = volcano({ ...opts, gullies: 9, seed: 4 }).landform
    const a = round(cut, 150)
    const b = round(other, 150)
    expect(a.some((h, i) => Math.abs(h - b[i]) > 1)).toBe(true)
  })
})

describe('mountains: a jagged range inside a footprint (board #2442)', () => {
  const opts = { x: 1000, z: -500, radius: 800, height: 350, seed: 7 }
  const range = mountains(opts)
  /** The rise over flat ground at a bearing and distance from the middle. */
  const rise = (deg: number, d: number, f = range) => {
    const a = (deg * Math.PI) / 180
    return f(opts.x + Math.sin(a) * d, opts.z + Math.cos(a) * d, 0)
  }
  const ring = (d: number, f = range) =>
    Array.from({ length: 72 }, (_, i) => rise(i * 5, d, f))
  const mean = (v: number[]) => v.reduce((a, b) => a + b, 0) / v.length

  test('deterministic by seed, and another seed is another range', () => {
    const again = mountains(opts)
    const other = mountains({ ...opts, seed: 8 })
    let differs = 0
    for (let i = 0; i < 40; i++) {
      const x = opts.x - 500 + i * 25
      const z = opts.z + 300 - i * 13
      expect(again(x, z, 12)).toBe(range(x, z, 12))
      if (Math.abs(other(x, z, 12) - range(x, z, 12)) > 1) differs++
    }
    expect(differs).toBeGreaterThan(30)
  })

  test('it only raises the ground, by no more than its height, and adds to what is there', () => {
    let top = 0
    for (let x = -1000; x <= 1000; x += 37)
      for (let z = -1000; z <= 1000; z += 41) {
        const r = range(opts.x + x, opts.z + z, 0)
        expect(r).toBeGreaterThanOrEqual(0)
        expect(r).toBeLessThanOrEqual(opts.height)
        top = Math.max(top, r)
        // The same rise on any ground.
        expect(range(opts.x + x, opts.z + z, -40)).toBeCloseTo(r - 40, 9)
      }
    // Real peaks: most of the height is reached somewhere.
    expect(top).toBeGreaterThan(opts.height * 0.7)
  })

  test('outside its extent the ground is untouched, and the extent holds every raised point', () => {
    const e = extentOf(range)!
    // The footprint may bend an eighth past the radius, and no further.
    expect(e.maxX - opts.x).toBeCloseTo(opts.radius / 0.875, 6)
    expect(e.minZ).toBeCloseTo(opts.z - opts.radius / 0.875, 6)
    for (let i = 0; i < 360; i += 3) {
      expect(rise(i, opts.radius / 0.875 + 0.01)).toBe(0)
      expect(rise(i, opts.radius * 3)).toBe(0)
    }
    // Raised points lie inside the box.
    for (let x = -1100; x <= 1100; x += 29)
      for (let z = -1100; z <= 1100; z += 31)
        if (range(opts.x + x, opts.z + z, 0) > 0) {
          expect(opts.x + x).toBeGreaterThanOrEqual(e.minX)
          expect(opts.x + x).toBeLessThanOrEqual(e.maxX)
          expect(opts.z + z).toBeGreaterThanOrEqual(e.minZ)
          expect(opts.z + z).toBeLessThanOrEqual(e.maxZ)
        }
  })

  test('it stands on a highland in the middle and fades to nothing at a ragged edge', () => {
    const core = ring(opts.radius * 0.2)
    const mid = ring(opts.radius * 0.6)
    const rim = ring(opts.radius * 0.95)
    // Valley floors in the middle are still well over the plain (base 0.3).
    expect(Math.min(...core)).toBeGreaterThan(opts.height * 0.25)
    expect(mean(core)).toBeGreaterThan(mean(mid))
    expect(mean(mid)).toBeGreaterThan(mean(rim) * 3)
    expect(mean(rim)).toBeLessThan(opts.height * 0.05)
    // Ragged: at the radius some bearings are still raised and some are flat.
    const edge = ring(opts.radius)
    expect(edge.some((v) => v > 0)).toBe(true)
    expect(edge.some((v) => v === 0)).toBe(true)
    // With no highland under it, the valleys reach the plain.
    const bare = mountains({ ...opts, base: 0 })
    expect(Math.min(...ring(opts.radius * 0.3, bare))).toBeLessThan(
      opts.height * 0.1
    )
  })

  test('jagged: a walk across it climbs and falls many times, with sharp crests', () => {
    // West to east through the middle, a sample every 10 m.
    const line: number[] = []
    for (let x = -600; x <= 600; x += 10)
      line.push(range(opts.x + x, opts.z, 0))
    let crests = 0
    let sharpest = 0
    for (let i = 1; i < line.length - 1; i++) {
      if (line[i] > line[i - 1] && line[i] > line[i + 1]) crests++
      // How much a crest stands over the line through its neighbours.
      sharpest = Math.max(sharpest, line[i] - (line[i - 1] + line[i + 1]) / 2)
    }
    expect(crests).toBeGreaterThan(8)
    // Steep faces: tens of metres of climb in ten of travel somewhere.
    let steepest = 0
    for (let i = 1; i < line.length; i++)
      steepest = Math.max(steepest, Math.abs(line[i] - line[i - 1]))
    expect(steepest).toBeGreaterThan(15)
    expect(sharpest).toBeGreaterThan(3)
    // Fewer levels of detail is a smoother range.
    const smoothRange = mountains({ ...opts, octaves: 1 })
    let smoothCrests = 0
    let prev = smoothRange(opts.x - 600, opts.z, 0)
    let rising = false
    for (let x = -590; x <= 600; x += 10) {
      const v = smoothRange(opts.x + x, opts.z, 0)
      if (rising && v < prev) smoothCrests++
      rising = v > prev
      prev = v
    }
    expect(smoothCrests).toBeLessThan(crests)
  })

  test('it composes with a crater field in either order', () => {
    const craters = craterField({ seed: 3, density: 0.8, maxRadius: 160 })
    const a = composeLandforms(range, craters)
    const b = composeLandforms(craters, range)
    for (let i = 0; i < 30; i++) {
      const x = opts.x - 400 + i * 27
      const z = opts.z - 300 + i * 19
      expect(a(x, z, 5)).toBeCloseTo(b(x, z, 5), 9)
    }
  })
})
