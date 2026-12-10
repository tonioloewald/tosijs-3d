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
- **`manualGeo()`**: a source you `push` fixes into, for a demo, a test or a
  fix that arrives some other way.
- **`driftingGps(seed, sigma, seconds)`**: GPS-like error for a simulation,
  seeded: each fix's error is mostly the last one's, so it wanders slowly as
  real GPS does instead of jumping about.

A fix's `time` is when it was measured, in epoch milliseconds, so it can be
matched with where the headset was at that moment.
*/
/*{ "parent": "geo-anchors", "order": 20 }*/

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
  if (!finite(f.lat) || !finite(f.lon) || !finite(f.accuracy) || !finite(f.time))
    return null
  if (Math.abs(f.lat) > 90 || Math.abs(f.lon) > 180 || f.accuracy < 0) return null
  const fix: GeoFix = {
    lat: f.lat,
    lon: f.lon,
    accuracy: f.accuracy,
    time: f.time,
  }
  if (finite(f.alt)) fix.alt = f.alt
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
