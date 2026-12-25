/*#
# geo-frame

The pure half of [geo anchors](?geo-anchors.ts): where a place on the globe
is in a headset's room, and back. No Babylon, no clock and no DOM, so all of
it is tested headless.

A headset tracks itself to the centimetre and has no idea where north is. A
GPS fix says where you are on the globe to a few metres and nothing about
which way you face. Put the two together while you walk and you get both:
every metre walked is a lever arm for the turn between the room and the
ground.

- **Geodesy.** `toEnu(origin, place)` gives a place as metres east, north and
  up of an origin (WGS84, through earth-centred coordinates, so it holds over
  kilometres); `fromEnu` is the way back.
- **The fit.** `fitFrame(pairs)` takes pairs (where the headset was in its
  room, where a fix put it) and gives the turn and offset between the room and
  the ground, with how sure it is. `keepPair` decides which fixes become pairs:
  one GPS error lasts for many fixes, so a fix only counts once you have moved
  or waited. A location service that also says which way the device faces
  (`headings`) gives the turn at once, from a single fix.
- **Surveys.** A survey is the markers made in one session, in their exact
  relative positions, plus where that set sits on the globe. `surveyInRoom`
  places a stored survey in this session's room from the two fits (metres
  off: each fit is as good as its GPS); `snapSurvey` places it from markers
  put back on their objects (one fixes where, two fix the turn too), and
  `regeoSurvey` folds that placement back into the survey, so it lands
  closer on the next visit.
- **No GPS needed.** A survey made with no fit is placed by the best rough
  fix there was (`roughSurvey`: Wi-Fi's tens of metres, and no turn), or not
  at all (`origin: null`). Putting its markers back finds it all the same;
  the location only says which surveys are nearby.

Conventions: room coordinates are a Babylon room frame's, in metres, `x` to
the right of `z` seen from above, `y` up. A **yaw** is the compass bearing of
the room's +z, in degrees clockwise from north: a room at yaw 90 looks east
down +z. A **sigma** is one standard deviation, in metres (or degrees for a
yaw).

```javascript
import { toEnu, fitFrame } from 'tosijs-3d/geo-frame'
const ref = { lat: 51.5007, lon: -0.1246 }
const fix = toEnu(ref, { lat: 51.5008, lon: -0.1246 }) // { east: 0, north: 11.1, up: 0 }
// walking north-east in a room whose +z is east:
const fit = fitFrame([
  { room: { x: 0, y: 0, z: 0 }, enu: { east: 0, north: 0 }, sigma: 3 },
  { room: { x: 0, y: 0, z: 40 }, enu: { east: 40, north: 0 }, sigma: 3 },
])
// fit.yaw ≈ 90, fit.yawSigma a few degrees
```
*/
/*{ "parent": "geo-anchors", "order": 10 }*/

export interface LatLon {
  /** Degrees north. */
  lat: number
  /** Degrees east. */
  lon: number
  /** Metres above the WGS84 ellipsoid, where known. */
  alt?: number
}

export interface Enu {
  east: number
  north: number
  up: number
}

/** Metres in a room frame: `x` right of `z` seen from above, `y` up. */
export interface RoomPoint {
  x: number
  y: number
  z: number
}

/** A place on the ground, metres east and north of a reference. */
export interface Ground {
  east: number
  north: number
}

export interface GeoPair {
  /** Where the headset was, in its room. */
  room: RoomPoint
  /** Where a fix put it, metres from the reference. */
  enu: Ground
  /** How far off the fix may be, metres (one sigma). */
  sigma: number
}

/**
 * A heading a fix carried: which way the device faced, by the location
 * service and by its own tracking, at the same moment.
 */
export interface GeoHeading {
  /** The device's yaw in its room, degrees clockwise from the room's +z. */
  room: number
  /** Its compass bearing, degrees clockwise from north. */
  heading: number
  /** How far off `heading` may be, degrees. */
  sigma: number
}

export interface GeoFit {
  /** The compass bearing of the room's +z, degrees clockwise from north. */
  yaw: number
  /** Where the room's origin is, metres east of the reference. */
  east: number
  /** Where the room's origin is, metres north of the reference. */
  north: number
  /** How far off a room point at `centre` may be, metres. */
  sigma: number
  /** How far off the yaw may be, degrees (180: not known yet). */
  yawSigma: number
  /** The room point the fit knows best: the pairs' weighted middle. */
  centre: RoomPoint
  /** How many pairs it was made from. */
  pairs: number
  /** The pairs' root mean square miss, metres. */
  rms: number
}

/** Moves a room point: turned by `yaw` (clockwise, degrees), then shifted. */
export interface Rigid {
  yaw: number
  x: number
  y: number
  z: number
}

export interface GeoMarker {
  id: string
  label: string
  /** In its survey's frame. */
  at: RoomPoint
}

export interface GeoSurvey {
  id: string
  /**
   * Where the survey frame's origin is on the globe; null when it was made
   * with no location at all (then `sigma` and `yawSigma` say nothing, and it
   * is found only by putting its markers back).
   */
  origin: LatLon | null
  /** The bearing of the survey frame's +z. */
  yaw: number
  /** How far off a survey point at `centre` may be, metres. */
  sigma: number
  /** How far off the yaw may be, degrees. */
  yawSigma: number
  /** The survey point its placement knows best. */
  centre: RoomPoint
  markers: GeoMarker[]
  /** When it was made, epoch milliseconds (the caller's clock). */
  made: number
  /** How many sessions have placed it on the globe. */
  visits: number
  /** A persistent anchor that brings the survey back exactly, where there is one. */
  anchor?: { handle: string; at: RoomPoint; yaw: number }
}

const A = 6378137
const F = 1 / 298.257223563
const E2 = F * (2 - F)
const RAD = Math.PI / 180
const DEG = 180 / Math.PI

function ecef(p: LatLon): [number, number, number] {
  const phi = p.lat * RAD
  const lam = p.lon * RAD
  const h = p.alt ?? 0
  const s = Math.sin(phi)
  const n = A / Math.sqrt(1 - E2 * s * s)
  return [
    (n + h) * Math.cos(phi) * Math.cos(lam),
    (n + h) * Math.cos(phi) * Math.sin(lam),
    (n * (1 - E2) + h) * s,
  ]
}

function geodetic(x: number, y: number, z: number): LatLon {
  const lon = Math.atan2(y, x)
  const p = Math.hypot(x, y)
  let lat = Math.atan2(z, p * (1 - E2))
  let h = 0
  for (let i = 0; i < 6; i++) {
    const s = Math.sin(lat)
    const n = A / Math.sqrt(1 - E2 * s * s)
    h = p / Math.cos(lat) - n
    lat = Math.atan2(z, p * (1 - (E2 * n) / (n + h)))
  }
  return { lat: lat * DEG, lon: lon * DEG, alt: h }
}

/** A place as metres east, north and up of `origin`. */
export function toEnu(origin: LatLon, place: LatLon): Enu {
  const [x0, y0, z0] = ecef(origin)
  const [x, y, z] = ecef({ ...place, alt: place.alt ?? origin.alt ?? 0 })
  const dx = x - x0
  const dy = y - y0
  const dz = z - z0
  const sp = Math.sin(origin.lat * RAD)
  const cp = Math.cos(origin.lat * RAD)
  const sl = Math.sin(origin.lon * RAD)
  const cl = Math.cos(origin.lon * RAD)
  return {
    east: -sl * dx + cl * dy,
    north: -sp * cl * dx - sp * sl * dy + cp * dz,
    up: cp * cl * dx + cp * sl * dy + sp * dz,
  }
}

/** The place `enu` metres from `origin`. */
export function fromEnu(origin: LatLon, enu: Partial<Enu>): LatLon {
  const e = enu.east ?? 0
  const n = enu.north ?? 0
  const u = enu.up ?? 0
  const [x0, y0, z0] = ecef(origin)
  const sp = Math.sin(origin.lat * RAD)
  const cp = Math.cos(origin.lat * RAD)
  const sl = Math.sin(origin.lon * RAD)
  const cl = Math.cos(origin.lon * RAD)
  const place = geodetic(
    x0 - sl * e - sp * cl * n + cp * cl * u,
    y0 + cl * e - sp * sl * n + cp * sl * u,
    z0 + cp * n + sp * u
  )
  return origin.alt == null && enu.up == null
    ? { lat: place.lat, lon: place.lon }
    : place
}

/** A yaw in [0, 360). */
export function wrapYaw(deg: number): number {
  const w = deg % 360
  return w < 0 ? w + 360 : w
}

/** (x, z) turned clockwise by `yaw` degrees, as seen from above. */
function turn(yaw: number, x: number, z: number): [number, number] {
  const c = Math.cos(yaw * RAD)
  const s = Math.sin(yaw * RAD)
  return [x * c + z * s, -x * s + z * c]
}

/** Where a room point is on the ground, by `fit`. */
export function roomToEnu(fit: GeoFit, p: RoomPoint): Ground {
  const [e, n] = turn(fit.yaw, p.x, p.z)
  return { east: e + fit.east, north: n + fit.north }
}

/** Where a place on the ground is in the room, by `fit` (y is left to the caller). */
export function enuToRoom(fit: GeoFit, g: Ground): { x: number; z: number } {
  const [x, z] = turn(-fit.yaw, g.east - fit.east, g.north - fit.north)
  return { x, z }
}

/** `p` moved by `t`. */
export function applyRigid(t: Rigid, p: RoomPoint): RoomPoint {
  const [x, z] = turn(t.yaw, p.x, p.z)
  return { x: x + t.x, y: p.y + t.y, z: z + t.z }
}

/** The move that undoes `t`. */
export function invertRigid(t: Rigid): Rigid {
  const [x, z] = turn(-t.yaw, -t.x, -t.z)
  return { yaw: wrapYaw(-t.yaw), x, y: -t.y, z }
}

interface Weighted {
  a: [number, number]
  b: [number, number]
  w: number
}

/**
 * The turn (clockwise degrees) and shift that best carry each `a` onto its
 * `b`, by weight: two-dimensional Procrustes, closed form.
 */
function procrustes(points: Weighted[]): {
  yaw: number
  shift: [number, number]
  /** The weighted middles of the `a`s and of the `b`s. */
  ca: [number, number]
  cb: [number, number]
  sw: number
  lever: number
} {
  let sw = 0
  let ax = 0
  let az = 0
  let bx = 0
  let bz = 0
  for (const p of points) {
    sw += p.w
    ax += p.w * p.a[0]
    az += p.w * p.a[1]
    bx += p.w * p.b[0]
    bz += p.w * p.b[1]
  }
  ax /= sw
  az /= sw
  bx /= sw
  bz /= sw
  let dot = 0
  let cross = 0
  let lever = 0
  for (const p of points) {
    const px = p.a[0] - ax
    const pz = p.a[1] - az
    const qx = p.b[0] - bx
    const qz = p.b[1] - bz
    dot += p.w * (px * qx + pz * qz)
    cross += p.w * (px * qz - pz * qx)
    lever += p.w * (px * px + pz * pz)
  }
  // atan2 gives the counter-clockwise turn; a yaw is clockwise.
  const yaw = wrapYaw(-Math.atan2(cross, dot) * DEG)
  const [rx, rz] = turn(yaw, ax, az)
  return {
    yaw,
    shift: [bx - rx, bz - rz],
    ca: [ax, az],
    cb: [bx, bz],
    sw,
    lever,
  }
}

/**
 * The turn and offset between a room and the ground, from pairs of (where the
 * headset was, where a fix put it), and headings where the fixes had them.
 * Null with fewer than two pairs, or with no pair, if there are headings.
 * Until the pairs are spread out, the yaw is a guess and `yawSigma` says so;
 * when the pairs miss each other by more than their sigmas claim, both sigmas
 * grow to match.
 */
export function fitFrame(
  pairs: readonly GeoPair[],
  options: {
    /**
     * How many metres of walking one GPS error lasts (default 0: every fix
     * independent). Real errors drift slowly, so neighbouring fixes share
     * most of theirs; the sigmas then count one measurement per this many
     * metres of the walk, not one per pair.
     */
    correlated?: number
    /**
     * Headings the fixes carried. One heading's error is shared by every
     * reading of it, so many readings count as the best one, not as many.
     */
    headings?: readonly GeoHeading[]
  } = {}
): GeoFit | null {
  const headings = options.headings ?? []
  if (pairs.length < (headings.length > 0 ? 1 : 2)) return null
  const points: Weighted[] = pairs.map((p) => ({
    a: [p.room.x, p.room.z],
    b: [p.enu.east, p.enu.north],
    w: 1 / Math.max(p.sigma, 0.01) ** 2,
  }))
  const walk = procrustes(points)
  const { ca, cb, sw, lever } = walk
  const residuals = (yaw: number, shift: [number, number]) => {
    let chi = 0
    let sq = 0
    for (const p of points) {
      const [x, z] = turn(yaw, p.a[0], p.a[1])
      const d2 = (x + shift[0] - p.b[0]) ** 2 + (z + shift[1] - p.b[1]) ** 2
      chi += p.w * d2
      sq += d2
    }
    return { chi, sq }
  }
  let cy = 0
  for (let i = 0; i < points.length; i++) cy += points[i].w * pairs[i].room.y
  const dof = 2 * points.length - 3
  const walkScale =
    dof > 0
      ? Math.max(1, Math.sqrt(residuals(walk.yaw, walk.shift).chi / dof))
      : 1
  // The turn: the walk's and the headings', each by how sure it is.
  const walkSigma =
    lever > 0 ? Math.min(180, (walkScale / Math.sqrt(lever)) * DEG) : 180
  let hs = 0
  let hc = 0
  let headingSigma = 180
  for (const h of headings) {
    const w = 1 / Math.max(h.sigma, 0.1) ** 2
    hs += w * Math.sin((h.heading - h.room) * RAD)
    hc += w * Math.cos((h.heading - h.room) * RAD)
    headingSigma = Math.min(headingSigma, Math.max(h.sigma, 0.1))
  }
  // A walk with no spread (a millimetre, give or take rounding) says nothing about the turn.
  const spread = lever / sw > 1e-6
  const ww = spread ? 1 / walkSigma ** 2 : 0
  const wh = headings.length > 0 ? 1 / headingSigma ** 2 : 0
  const headingYaw = Math.atan2(hs, hc) * DEG
  const yaw =
    wh > 0
      ? wrapYaw(
          Math.atan2(
            ww * Math.sin(walk.yaw * RAD) + wh * Math.sin(headingYaw * RAD),
            ww * Math.cos(walk.yaw * RAD) + wh * Math.cos(headingYaw * RAD)
          ) * DEG
        )
      : walk.yaw
  // The middles line up whatever the turn, so the shift follows from it.
  const [rx, rz] = turn(yaw, ca[0], ca[1])
  const shift: [number, number] = [cb[0] - rx, cb[1] - rz]
  const { chi, sq } = residuals(yaw, shift)
  // A heading stands in for the turn the walk would have had to find.
  const freedom = dof + (wh > 0 ? 1 : 0)
  let scale = freedom > 0 ? Math.max(1, Math.sqrt(chi / freedom)) : 1
  const metres = options.correlated ?? 0
  if (metres > 0) {
    let path = 0
    for (let i = 1; i < pairs.length; i++) {
      path += Math.hypot(
        pairs[i].room.x - pairs[i - 1].room.x,
        pairs[i].room.z - pairs[i - 1].room.z
      )
    }
    const independent = Math.min(points.length, 1 + path / metres)
    scale *= Math.sqrt(points.length / Math.max(independent, 1))
  }
  const walkOnly =
    lever > 0 ? Math.min(180, (scale / Math.sqrt(lever)) * DEG) : 180
  const yawSigma =
    wh > 0
      ? Math.min(180, 1 / Math.sqrt((spread ? 1 / walkOnly ** 2 : 0) + wh))
      : walkOnly
  return {
    yaw,
    east: shift[0],
    north: shift[1],
    sigma: scale / Math.sqrt(sw),
    yawSigma,
    centre: { x: ca[0], y: cy / sw, z: ca[1] },
    pairs: points.length,
    rms: Math.sqrt(sq / points.length),
  }
}

/** How far off a room point may be on the ground, by `fit`, metres. */
export function positionSigma(fit: GeoFit, p: RoomPoint): number {
  const arm = Math.hypot(p.x - fit.centre.x, p.z - fit.centre.z)
  const yawRad = Math.min(fit.yawSigma, 90) * RAD
  return Math.hypot(fit.sigma, arm * yawRad)
}

/**
 * Whether a fix at `room` should become a pair, given the last pair kept:
 * after moving `metres` (default 2) or waiting `seconds` (default 15). A GPS
 * error drifts slowly, so ten fixes in one spot are one measurement, not ten.
 */
export function keepPair(
  last: { room: RoomPoint; time: number } | null,
  next: { room: RoomPoint; time: number },
  metres = 2,
  seconds = 15
): boolean {
  if (last == null) return true
  const moved = Math.hypot(next.room.x - last.room.x, next.room.z - last.room.z)
  return moved >= metres || next.time - last.time >= seconds * 1000
}

/**
 * Where a stored survey sits in this session's room: the move from survey
 * coordinates to room coordinates, by the survey's placement on the globe and
 * this session's fit, or null when it has no placement. `reference` is the
 * place the fit's metres count from. Heights stay as they were made (the
 * floor then is the floor now).
 */
export function surveyInRoom(
  survey: GeoSurvey,
  fit: GeoFit,
  reference: LatLon
): Rigid | null {
  if (survey.origin == null) return null
  const o = toEnu(reference, survey.origin)
  const [x, z] = turn(-fit.yaw, o.east - fit.east, o.north - fit.north)
  return { yaw: wrapYaw(survey.yaw - fit.yaw), x, y: 0, z }
}

/**
 * How far off a survey point may be where `surveyInRoom` puts it, metres:
 * the survey's own placement and this session's fit, both.
 */
export function surveyPointSigma(
  survey: GeoSurvey,
  fit: GeoFit,
  at: RoomPoint,
  inRoom: RoomPoint
): number {
  const arm = Math.hypot(at.x - survey.centre.x, at.z - survey.centre.z)
  const own = Math.hypot(
    survey.sigma,
    arm * Math.min(survey.yawSigma, 90) * RAD
  )
  return Math.hypot(own, positionSigma(fit, inRoom))
}

/**
 * Where a survey sits in the room, from its markers put back where they
 * belong (`survey`: the marker's point in the survey, `room`: where it was put
 * in the room). One control fixes the position and keeps `prior`'s turn; two
 * or more, at least half a metre apart, fix the turn as well. Height moves by
 * the controls' mean.
 */
export function snapSurvey(
  controls: readonly { survey: RoomPoint; room: RoomPoint }[],
  prior: Rigid
): Rigid {
  if (controls.length === 0) return prior
  const dy =
    controls.reduce((s, c) => s + c.room.y - c.survey.y, 0) / controls.length
  let spread = 0
  for (const c of controls) {
    spread = Math.max(
      spread,
      Math.hypot(
        c.survey.x - controls[0].survey.x,
        c.survey.z - controls[0].survey.z
      )
    )
  }
  if (controls.length === 1 || spread < 0.5) {
    let sx = 0
    let sz = 0
    for (const c of controls) {
      const [x, z] = turn(prior.yaw, c.survey.x, c.survey.z)
      sx += c.room.x - x
      sz += c.room.z - z
    }
    return {
      yaw: prior.yaw,
      x: sx / controls.length,
      y: dy,
      z: sz / controls.length,
    }
  }
  const { yaw, shift } = procrustes(
    controls.map((c) => ({
      a: [c.survey.x, c.survey.z],
      b: [c.room.x, c.room.z],
      w: 1,
    }))
  )
  return { yaw, x: shift[0], y: dy, z: shift[1] }
}

/**
 * The survey's placement on the globe again, once this session knows where
 * it is in the room (`inRoom`, from `snapSurvey`): this session's estimate,
 * averaged with what the survey held by how sure each is, so a survey lands
 * closer with every visit.
 *
 * `at` is the survey point this session knows best (default its `centre`):
 * with one marker put back, that marker, since the others hang on a turn
 * nobody knows yet. `turn: false` (one marker put back) keeps the survey's
 * yaw, because `inRoom`'s turn then came from the survey itself and is no
 * news. A survey with no origin takes this session's placement whole.
 */
export function regeoSurvey(
  survey: GeoSurvey,
  inRoom: Rigid,
  fit: GeoFit,
  reference: LatLon,
  options: { at?: RoomPoint; turn?: boolean } = {}
): GeoSurvey {
  const at = options.at ?? survey.centre
  const turnKnown = options.turn ?? true
  const roomC = applyRigid(inRoom, at)
  const newC = roomToEnu(fit, roomC)
  const newYaw = wrapYaw(fit.yaw + inRoom.yaw)
  const newSigma = positionSigma(fit, roomC)
  // Where `at` is on the ground by the survey's own placement, and how sure.
  let oldC = newC
  let wo = 0
  let yo = 0
  if (survey.origin != null) {
    const oldOrigin = toEnu(reference, survey.origin)
    const [ocx, ocz] = turn(survey.yaw, at.x, at.z)
    oldC = { east: oldOrigin.east + ocx, north: oldOrigin.north + ocz }
    const arm = Math.hypot(at.x - survey.centre.x, at.z - survey.centre.z)
    const oldSigma = Math.hypot(
      survey.sigma,
      arm * Math.min(survey.yawSigma, 90) * RAD
    )
    wo = 1 / oldSigma ** 2
    yo = 1 / Math.max(survey.yawSigma, 0.1) ** 2
  }
  const wn = 1 / newSigma ** 2
  const yn = turnKnown ? 1 / Math.max(fit.yawSigma, 0.1) ** 2 : 0
  const c = {
    east: (oldC.east * wo + newC.east * wn) / (wo + wn),
    north: (oldC.north * wo + newC.north * wn) / (wo + wn),
  }
  const yaw = wrapYaw(
    Math.atan2(
      yo * Math.sin(survey.yaw * RAD) + yn * Math.sin(newYaw * RAD),
      yo * Math.cos(survey.yaw * RAD) + yn * Math.cos(newYaw * RAD)
    ) * DEG
  )
  const [cx, cz] = turn(yaw, at.x, at.z)
  return {
    ...survey,
    origin: fromEnu(reference, { east: c.east - cx, north: c.north - cz }),
    yaw,
    sigma: 1 / Math.sqrt(wo + wn),
    yawSigma: Math.min(1 / Math.sqrt(yo + yn), 180),
    centre: { ...at },
    visits: survey.visits + 1,
  }
}

/**
 * A survey placed with no fit: by one rough fix (`place`, within `accuracy`
 * metres, taken where the survey point `at` was), with no turn known; or,
 * with no fix at all, not placed (`origin: null`). Enough to say which
 * surveys are near; putting markers back does the rest.
 */
export function roughSurvey(
  id: string,
  made: number,
  fix?: { place: LatLon; accuracy: number; at: RoomPoint }
): GeoSurvey {
  if (fix == null) {
    return {
      id,
      origin: null,
      yaw: 0,
      sigma: 1,
      yawSigma: 180,
      centre: { x: 0, y: 0, z: 0 },
      markers: [],
      made,
      visits: 1,
    }
  }
  return {
    id,
    // yaw 0, so the survey point `at` lands on the fix
    origin: fromEnu(fix.place, { east: -fix.at.x, north: -fix.at.z }),
    yaw: 0,
    sigma: Math.max(fix.accuracy, 1),
    yawSigma: 180,
    centre: { ...fix.at },
    markers: [],
    made,
    visits: 1,
  }
}

/**
 * A new survey for this session's room: its frame is the room's, placed on
 * the globe by `fit`.
 */
export function surveyFromFit(
  id: string,
  fit: GeoFit,
  reference: LatLon,
  made: number
): GeoSurvey {
  return {
    id,
    origin: fromEnu(reference, { east: fit.east, north: fit.north }),
    yaw: fit.yaw,
    sigma: fit.sigma,
    yawSigma: fit.yawSigma,
    centre: fit.centre,
    markers: [],
    made,
    visits: 1,
  }
}

/** A survey's placement brought up to date with this session's fit (markers kept). */
export function placeSurvey(
  survey: GeoSurvey,
  fit: GeoFit,
  reference: LatLon
): GeoSurvey {
  return {
    ...survey,
    origin: fromEnu(reference, { east: fit.east, north: fit.north }),
    yaw: fit.yaw,
    sigma: fit.sigma,
    yawSigma: fit.yawSigma,
    centre: fit.centre,
  }
}

/** Where a survey's best-known point (its `centre`) is on the globe; null with no placement. */
export function surveyPlace(survey: GeoSurvey): LatLon | null {
  if (survey.origin == null) return null
  const [x, z] = turn(survey.yaw, survey.centre.x, survey.centre.z)
  return fromEnu(survey.origin, { east: x, north: z })
}

/** Metres between two places on the ground (a flat approximation, fine within kilometres). */
export function groundDistance(a: LatLon, b: LatLon): number {
  const d = toEnu(a, { lat: b.lat, lon: b.lon })
  return Math.hypot(d.east, d.north)
}

const num = (x: unknown): x is number =>
  typeof x === 'number' && Number.isFinite(x)
const text = (x: unknown, max: number): x is string =>
  typeof x === 'string' && x.length <= max

function readPoint(x: unknown): RoomPoint | null {
  const p = x as Record<string, unknown> | null
  return p != null && num(p.x) && num(p.y) && num(p.z)
    ? { x: p.x, y: p.y, z: p.z }
    : null
}

/**
 * A survey from untrusted data (a file, storage another version wrote), or
 * null if it is not one. Only the fields a survey has are kept.
 */
export function readSurvey(x: unknown): GeoSurvey | null {
  if (x == null || typeof x !== 'object') return null
  const s = x as Record<string, unknown>
  const o = s.origin as Record<string, unknown> | null
  const centre = readPoint(s.centre)
  const placed =
    o != null &&
    num(o.lat) &&
    num(o.lon) &&
    Math.abs(o.lat) <= 90 &&
    Math.abs(o.lon) <= 180
  if (
    !text(s.id, 64) ||
    (o !== null && !placed) ||
    !num(s.yaw) ||
    !num(s.sigma) ||
    s.sigma <= 0 ||
    !num(s.yawSigma) ||
    s.yawSigma <= 0 ||
    centre == null ||
    !num(s.made) ||
    !num(s.visits) ||
    !Array.isArray(s.markers) ||
    s.markers.length > 1000
  )
    return null
  const markers: GeoMarker[] = []
  for (const m of s.markers as Record<string, unknown>[]) {
    const at = readPoint(m?.at)
    if (m == null || !text(m.id, 64) || !text(m.label, 200) || at == null)
      return null
    markers.push({ id: m.id, label: m.label, at })
  }
  const survey: GeoSurvey = {
    id: s.id,
    origin:
      o == null
        ? null
        : num(o.alt)
        ? { lat: o.lat as number, lon: o.lon as number, alt: o.alt }
        : { lat: o.lat as number, lon: o.lon as number },
    yaw: wrapYaw(s.yaw),
    sigma: s.sigma,
    yawSigma: Math.min(s.yawSigma, 180),
    centre,
    markers,
    made: s.made,
    visits: Math.max(1, Math.round(s.visits)),
  }
  const a = s.anchor as Record<string, unknown> | undefined
  const anchorAt = readPoint(a?.at)
  if (a != null && text(a.handle, 128) && anchorAt != null && num(a.yaw))
    survey.anchor = { handle: a.handle, at: anchorAt, yaw: wrapYaw(a.yaw) }
  return survey
}
