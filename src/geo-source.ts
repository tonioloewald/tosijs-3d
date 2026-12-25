/*#
# geo-source

Where [geo anchors](?geo-anchors.ts) get their fixes: a stream of positions on
the globe, each with how far off it may be.

- **`deviceGeo()`**: the page's own `navigator.geolocation`, asking for the
  best it has. A phone has GPS (a few metres outdoors). A Quest has no GPS
  and finds itself by the Wi-Fi networks it can see, which outdoors is often
  tens of metres or nothing; geo anchors uses such a fix only to say which
  surveys are near (`worstFix`). The browser asks the person first, so start
  it from a press on the flat page, before entering a session.
- **`fauxGeo({ pose })`**: a stand-in for a location service better than
  any a browser has today (one that knows where you are to centimetres and
  which way you face, as a phone's visual positioning does). You tell it where
  the device is and which way it faces (`set`), by hand or from a saved
  place; from then on it reports that, plus how far the device has moved and
  turned by its own tracking. Geo anchors is built against such a service, so
  when a real one exists it is a different source, not a different design.
- **`manualGeo()`**: a source you `push` fixes into, for a demo, a test or a
  fix that arrives some other way.
- **`driftingGps(seed, sigma, seconds)`**: GPS-like error for a simulation,
  seeded: each fix's error is mostly the last one's, so it wanders slowly as
  real GPS does instead of jumping about.

A fix's `time` is when it was measured, in epoch milliseconds, so it can be
matched with where the headset was at that moment. A fix may carry a
`heading` (which way the device faces); then geo anchors knows north at once,
with no walking.

```javascript
import { fauxGeo } from 'tosijs-3d'
const standIn = fauxGeo({ pose: () => headPose() }) // { x, y, z, yaw } in the room
// standing on the doorstep, facing the chimney (bearing 250°):
standIn.set({ lat: 51.5007, lon: -0.1246, heading: 250 })
```
*/
/*{ "parent": "geo-anchors", "order": 20 }*/

import { wallMs } from './clock.js'
import { fromEnu } from './geo-frame.js'

export interface GeoFix {
  /** Degrees north. */
  lat: number
  /** Degrees east. */
  lon: number
  /** Metres above the ellipsoid, where the source knows it. */
  alt?: number
  /** How far off the position may be, metres. */
  accuracy: number
  /** When it was measured, epoch milliseconds. */
  time: number
  /** Which way the device faced, degrees clockwise from north, where the source knows. */
  heading?: number
  /** How far off `heading` may be, degrees. */
  headingAccuracy?: number
}

export interface GeoSource {
  readonly name: string
  /**
   * Start sending fixes to `handleFix`; returns a function that stops.
   * `handleError` hears why there are none (denied, unavailable).
   */
  start(
    handleFix: (fix: GeoFix) => void,
    handleError?: (reason: string) => void
  ): () => void
}

const finite = (x: unknown): x is number =>
  typeof x === 'number' && Number.isFinite(x)

/** A fix from untrusted data, or null if it is not one. */
export function readGeoFix(x: unknown): GeoFix | null {
  if (x == null || typeof x !== 'object') return null
  const f = x as Record<string, unknown>
  if (
    !finite(f.lat) ||
    !finite(f.lon) ||
    !finite(f.accuracy) ||
    !finite(f.time)
  )
    return null
  if (Math.abs(f.lat) > 90 || Math.abs(f.lon) > 180 || f.accuracy < 0)
    return null
  const fix: GeoFix = {
    lat: f.lat,
    lon: f.lon,
    accuracy: f.accuracy,
    time: f.time,
  }
  if (finite(f.alt)) fix.alt = f.alt
  if (finite(f.heading)) {
    fix.heading = ((f.heading % 360) + 360) % 360
    if (finite(f.headingAccuracy) && f.headingAccuracy >= 0)
      fix.headingAccuracy = f.headingAccuracy
  }
  return fix
}

/** The page's own geolocation, at the best accuracy the device has. */
export function deviceGeo(): GeoSource {
  return {
    name: 'this device',
    start(handleFix, handleError) {
      const geo = globalThis.navigator?.geolocation
      if (geo == null) {
        handleError?.('this browser has no geolocation')
        return () => {}
      }
      const id = geo.watchPosition(
        (p) =>
          handleFix({
            lat: p.coords.latitude,
            lon: p.coords.longitude,
            ...(p.coords.altitude != null ? { alt: p.coords.altitude } : {}),
            accuracy: p.coords.accuracy,
            time: p.timestamp,
          }),
        (err) =>
          handleError?.(
            err.code === err.PERMISSION_DENIED
              ? 'location was not allowed'
              : err.code === err.POSITION_UNAVAILABLE
              ? 'no position available'
              : 'location timed out'
          ),
        { enableHighAccuracy: true, maximumAge: 0, timeout: 30000 }
      )
      return () => geo.clearWatch(id)
    },
  }
}

export interface ManualGeo extends GeoSource {
  /** Send a fix to whoever has started this source. */
  push(fix: GeoFix): void
}

/** A source you push fixes into. */
export function manualGeo(name = 'manual'): ManualGeo {
  const listeners = new Set<(fix: GeoFix) => void>()
  return {
    name,
    start(handleFix) {
      listeners.add(handleFix)
      return () => listeners.delete(handleFix)
    },
    push(fix) {
      for (const l of [...listeners]) l(fix)
    },
  }
}

/**
 * GPS-like error, seeded: call it with the seconds since the last fix and it
 * gives metres east and north. Each error keeps most of the last one (a
 * first-order Gauss-Markov process with a `seconds` time constant), so the
 * error wanders the way real GPS does; `sigma` is its spread, per axis.
 */
export function driftingGps(
  seed: number,
  sigma = 3,
  seconds = 20
): (dt: number) => { east: number; north: number } {
  let s = seed >>> 0 || 1
  const uniform = () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0
    return (s + 0.5) / 4294967296
  }
  const normal = () =>
    Math.sqrt(-2 * Math.log(uniform())) * Math.cos(2 * Math.PI * uniform())
  let east = normal() * sigma
  let north = normal() * sigma
  return (dt) => {
    const keep = Math.exp(-Math.max(dt, 0) / seconds)
    const fresh = Math.sqrt(1 - keep * keep) * sigma
    east = east * keep + normal() * fresh
    north = north * keep + normal() * fresh
    return { east, north }
  }
}

/** What a stand-in location service is told: where the device is, and which way it faces. */
export interface GeoFeed {
  /** Degrees north. */
  lat: number
  /** Degrees east. */
  lon: number
  /** Metres above the ellipsoid, where known. */
  alt?: number
  /** Which way the device faces, degrees clockwise from north. */
  heading: number
  /** How far off the place may be, metres (default 0.3: standing on a spot you can find again). */
  accuracy?: number
  /** How far off the heading may be, degrees (default 2: pointing at something far away). */
  headingAccuracy?: number
}

/** A feed kept to be used again: a spot you can stand on, and what you point at from it. */
export interface GeoPlace extends GeoFeed {
  id: string
  label: string
  /** When it was made, epoch milliseconds. */
  made: number
}

/** Where a tracked device is (metres in a frame that tracks it) and which way it faces. */
export interface TrackedPose {
  x: number
  y: number
  z: number
  /** Degrees clockwise from the frame's +z, seen from above. */
  yaw: number
}

export interface FauxGeoOptions {
  /** Where the device is now by its own tracking (an XR room's metres), or null. */
  pose: () => TrackedPose | null
  /** Fixes a second (default 5). */
  rate?: number
  /** How far tracking drifts, metres per metre moved (default 0.01). */
  drift?: number
  name?: string
}

export interface FauxGeo extends GeoSource {
  /**
   * The device is at `feed` now, facing its heading. `at` is the pose that
   * means (default: the device's pose now), so a heading can be the
   * direction a controller points rather than the one the head faces.
   * Fixes from now on are the feed plus how the device has moved since.
   */
  set(feed: GeoFeed, at?: TrackedPose): void
  /** Stop sending fixes until set again. */
  clear(): void
  /** What it was last set to. */
  readonly feed: GeoFeed | null
}

const RAD = Math.PI / 180

/** A stand-in for a good location service, fed by hand and moved by tracking. */
export function fauxGeo(options: FauxGeoOptions): FauxGeo {
  const rate = options.rate ?? 5
  const drift = options.drift ?? 0.01
  const listeners = new Set<(fix: GeoFix) => void>()
  let feed: GeoFeed | null = null
  let anchor: TrackedPose | null = null
  let last: TrackedPose | null = null
  let moved = 0
  let timer: ReturnType<typeof setInterval> | null = null
  const tick = () => {
    if (feed == null) return
    const p = options.pose()
    if (p == null) return
    if (anchor == null) anchor = p
    if (last != null) moved += Math.hypot(p.x - last.x, p.z - last.z)
    last = p
    // The room's +z on the ground, by what the feed said and where it was said.
    const roomYaw = feed.heading - anchor.yaw
    const c = Math.cos(roomYaw * RAD)
    const s = Math.sin(roomYaw * RAD)
    const dx = p.x - anchor.x
    const dz = p.z - anchor.z
    const place = fromEnu(
      feed,
      feed.alt == null
        ? { east: dx * c + dz * s, north: -dx * s + dz * c }
        : { east: dx * c + dz * s, north: -dx * s + dz * c, up: p.y - anchor.y }
    )
    const fix: GeoFix = {
      lat: place.lat,
      lon: place.lon,
      accuracy: (feed.accuracy ?? 0.3) + drift * moved,
      time: wallMs(),
      heading: (((roomYaw + p.yaw) % 360) + 360) % 360,
      headingAccuracy: feed.headingAccuracy ?? 2,
    }
    if (place.alt != null) fix.alt = place.alt
    for (const l of [...listeners]) l(fix)
  }
  return {
    name: options.name ?? 'a stand-in, set by hand',
    start(handleFix) {
      listeners.add(handleFix)
      timer ??= setInterval(tick, 1000 / rate)
      return () => {
        listeners.delete(handleFix)
        if (listeners.size === 0 && timer != null) {
          clearInterval(timer)
          timer = null
        }
      }
    },
    set(next, at) {
      feed = { ...next }
      anchor = at ?? options.pose()
      last = anchor
      moved = 0
      tick()
    },
    clear() {
      feed = null
      anchor = null
      last = null
    },
    get feed() {
      return feed
    },
  }
}

/** A kept place from untrusted data (storage another version wrote), or null. */
export function readGeoPlace(x: unknown): GeoPlace | null {
  if (x == null || typeof x !== 'object') return null
  const p = x as Record<string, unknown>
  if (
    typeof p.id !== 'string' ||
    p.id.length > 64 ||
    typeof p.label !== 'string' ||
    p.label.length > 200 ||
    !finite(p.lat) ||
    !finite(p.lon) ||
    Math.abs(p.lat) > 90 ||
    Math.abs(p.lon) > 180 ||
    !finite(p.heading) ||
    !finite(p.made)
  )
    return null
  const place: GeoPlace = {
    id: p.id,
    label: p.label,
    lat: p.lat,
    lon: p.lon,
    heading: ((p.heading % 360) + 360) % 360,
    made: p.made,
  }
  if (finite(p.alt)) place.alt = p.alt
  if (finite(p.accuracy) && p.accuracy > 0) place.accuracy = p.accuracy
  if (finite(p.headingAccuracy) && p.headingAccuracy > 0)
    place.headingAccuracy = p.headingAccuracy
  return place
}
