/*#
# geo anchors

Markers left on real things outdoors, found again on a later day. Walk up to
a tree with a headset in passthrough, touch it with a controller and pull the
trigger: a marker stays on the tree. Come back another day and it is there
again, within a few metres; put it back on the tree and every marker you left
that day snaps into place with it.

```js
import { geoFrame, driftingGps } from 'tosijs-3d'

const NS = 'http://www.w3.org/2000/svg'
const make = (tag, attrs, parent) => {
  const e = document.createElementNS(NS, tag)
  for (const k in attrs) e.setAttribute(k, attrs[k])
  if (parent) parent.append(e)
  return e
}
// The headset's own walk, in its room: these metres it knows exactly.
const corners = [[0, 0], [0, 32], [26, 32], [26, 8], [10, 8]]
const legs = corners.slice(1).map((c, i) => Math.hypot(c[0] - corners[i][0], c[1] - corners[i][1]))
const total = legs.reduce((a, b) => a + b, 0)
const along = (d) => {
  for (let i = 0; i < legs.length; i++) {
    if (d <= legs[i] || i === legs.length - 1) {
      const k = Math.min(d / legs[i], 1)
      const [ax, az] = corners[i]
      const [bx, bz] = corners[i + 1]
      return { x: ax + (bx - ax) * k, y: 0, z: az + (bz - az) * k }
    }
    d -= legs[i]
  }
}
const tree = { x: 1.2, y: 1, z: 12 } // touched on the way past

const size = 340
const tall = 250
const svg = make('svg', {
  viewBox: `${-size / 2} ${-tall / 2} ${size} ${tall}`,
  style: 'width: 100%; max-width: 420px; display: block; background: #1f2b22; border-radius: 8px',
})
const say = document.createElement('p')
const again = document.createElement('button')
again.textContent = 'Walk again'
preview.append(svg, say, again)

let timer = null
let run = 0
const walk = () => {
  clearInterval(timer)
  svg.replaceChildren()
  run += 1
  // What the headset does not know: which way its room faces.
  const truth = { yaw: (run * 137 + 50) % 360, east: 0, north: 0, sigma: 0, yawSigma: 0, centre: { x: 0, y: 0, z: 0 }, pairs: 0, rms: 0 }
  const mid = geoFrame.roomToEnu(truth, { x: 13, y: 0, z: 16 })
  const scale = 3.2
  const px = (g) => [(g.east - mid.east) * scale, -(g.north - mid.north) * scale]
  const pathOf = (points) => points.map((p) => px(p).join(',')).join(' ')
  make('text', { x: -size / 2 + 10, y: -tall / 2 + 20, fill: '#9ab0a0', 'font-size': 13 }, svg).textContent = 'map, north up'
  const [tx, ty] = px(geoFrame.roomToEnu(truth, tree))
  make('text', { x: tx, y: ty + 6, 'font-size': 18, 'text-anchor': 'middle' }, svg).textContent = '🌳'
  const real = make('polyline', { fill: 'none', stroke: '#7d9183', 'stroke-width': 2, 'stroke-dasharray': '4 4' }, svg)
  const dots = make('g', {}, svg)
  const fitted = make('polyline', { fill: 'none', stroke: '#4ce08a', 'stroke-width': 2.5 }, svg)
  const ring = make('circle', { fill: '#f0b03033', stroke: '#f0b030', 'stroke-width': 1, r: 0 }, svg)
  const marker = make('circle', { fill: '#4ce08a', r: 0 }, svg)
  const walker = make('circle', { r: 5, fill: '#fff' }, svg)
  // The compass: up is true north; the needle is where the fit thinks north is.
  const compass = make('g', { transform: `translate(${size / 2 - 40} ${-tall / 2 + 42})` }, svg)
  make('circle', { r: 28, fill: '#00000055', stroke: '#9ab0a0' }, compass)
  make('text', { y: -31, fill: '#9ab0a0', 'font-size': 11, 'text-anchor': 'middle' }, compass).textContent = 'N'
  const wedge = make('path', { fill: '#4ce08a44' }, compass)
  const needle = make('line', { x1: 0, y1: 0, x2: 0, y2: -24, stroke: '#4ce08a', 'stroke-width': 3, 'stroke-linecap': 'round' }, compass)
  const gps = driftingGps(run, 3, 20)
  const pairs = []
  const track = []
  let last = null
  let walked = 0
  timer = setInterval(() => {
    if (!svg.isConnected) return clearInterval(timer)
    walked = Math.min(walked + 1.4, total) // a second of walking, a fix a second
    const room = along(walked)
    track.push(room)
    const ground = geoFrame.roomToEnu(truth, room)
    const err = gps(1)
    const fix = { east: ground.east + err.east, north: ground.north + err.north }
    const [fx, fy] = px(fix)
    make('circle', { cx: fx, cy: fy, r: 2, fill: '#f0b030' }, dots)
    real.setAttribute('points', pathOf(track.map((r) => geoFrame.roomToEnu(truth, r))))
    const [wx, wy] = px(ground)
    walker.setAttribute('cx', wx)
    walker.setAttribute('cy', wy)
    const time = (walked / 1.4) * 1000
    if (geoFrame.keepPair(last, { room, time })) {
      last = { room, time }
      pairs.push({ room, enu: fix, sigma: 3 })
    }
    const fit = geoFrame.fitFrame(pairs, { correlated: 20 })
    if (fit == null) {
      say.textContent = 'Walking: the first fixes are in, north is not known yet.'
    } else {
      fitted.setAttribute('points', pathOf(track.map((r) => geoFrame.roomToEnu(fit, r))))
      const off = ((fit.yaw - truth.yaw + 540) % 360) - 180
      const spread = Math.min(fit.yawSigma, 179)
      const a = (deg) => [Math.sin((deg * Math.PI) / 180) * 24, -Math.cos((deg * Math.PI) / 180) * 24]
      const [lx, ly] = a(-off - spread)
      const [rx, ry] = a(-off + spread)
      wedge.setAttribute('d', `M0 0 L${lx} ${ly} A24 24 0 ${spread > 90 ? 1 : 0} 1 ${rx} ${ry} Z`)
      const [nx, ny] = a(-off)
      needle.setAttribute('x2', nx)
      needle.setAttribute('y2', ny)
      if (walked > 12) {
        const [mx, my] = px(geoFrame.roomToEnu(fit, tree))
        marker.setAttribute('cx', mx)
        marker.setAttribute('cy', my)
        marker.setAttribute('r', 4)
        ring.setAttribute('cx', mx)
        ring.setAttribute('cy', my)
        ring.setAttribute('r', geoFrame.positionSigma(fit, tree) * scale)
      }
      say.textContent = `Walked ${Math.round(walked)} m. North ±${Math.round(fit.yawSigma)}° (off by ${Math.abs(Math.round(off))}°); the marker on the tree ±${geoFrame.positionSigma(fit, tree).toFixed(1)} m.`
    }
    if (walked >= total) clearInterval(timer)
  }, 200)
}
again.addEventListener('click', walk)
walk()
```

This is the idea, simulated. The headset knows where it is to the centimetre
and has no idea where north is: WebXR has no geospatial anchors, and a Quest
has no GPS and no compass. GPS knows where you are to a few metres and
nothing about which way you face. The dashed line is the walk, the yellow
dots are GPS fixes wandering a few metres round it, and the green line is the
headset's own exact track laid on the map by the fit. Every metre walked is a
lever arm for the turn between the two, so the compass needle settles on north
as you go, its wedge narrowing; the marker left on the tree early on settles
onto the tree with it, because a day's markers are placed by the best fit of
that day ([geo-frame](?geo-frame.ts) does the sums).

**Markers keep their day.** The markers made in one session are a SURVEY: their
positions relative to each other are the headset's (exact), and only where the
set sits on the globe is GPS. Coming back, a survey is placed from that day's
GPS and today's, so it lands metres off, with an amber ring under each marker
the size of the doubt (they appear once you have walked enough for north to
be known). Put one marker back on its thing (touch the marker with the
controller, hold the trigger, touch the thing, let go) and the whole survey
moves with it; put back a second, a few metres from the first, and it turns
too. The corrected placement is kept and averaged with what was known, so the
survey lands closer on each visit. Markers you add once a survey is snapped
and turned join that survey.

## In a headset

```js
import { b3d, b3dLight, geoAnchors, deviceGeo, geoStatusLines, label3d, button3d } from 'tosijs-3d'

let geo = null
let babylon = null
let lines = ['Allow location, then enter passthrough outdoors.']
const show = () => {
  if (geo != null) lines = geoStatusLines(geo.status)
  scene.refreshScenePanel()
}
const scene = b3d({
  xrPassthrough: 'on',
  sceneCreated(el, BABYLON) {
    babylon = BABYLON
  },
  scenePanel: () => [
    ...lines.map((text) => label3d({ text })),
    button3d({
      label: 'allow location',
      handleClick: () =>
        navigator.geolocation?.getCurrentPosition(
          () => { lines = ['Location allowed. Enter passthrough.']; show() },
          (err) => { lines = [`Location: ${err.message}`]; show() }
        ),
    }),
    button3d({
      label: 'undo last marker',
      handleClick: () => {
        const last = geo?.markers.at(-1)
        if (last != null) geo.remove(last)
      },
    }),
  ],
}, b3dLight())
preview.append(scene)

// The controller's tip: a little ahead of where its ray starts.
const tipOf = (controller) => {
  const ray = new babylon.Ray(babylon.Vector3.Zero(), babylon.Vector3.Forward())
  controller.getWorldPointerRayToRef(ray)
  return ray.origin.add(ray.direction.scale(0.03))
}
const watch = (controller) => {
  controller.onMotionControllerInitObservable.add((motion) => {
    const trigger = motion.getComponent('xr-standard-trigger')
    if (trigger == null) return
    const hand = controller.inputSource.handedness
    let down = false
    let held = null
    let follow = null
    trigger.onButtonStateChangedObservable.add(() => {
      if (geo == null) return
      if (trigger.pressed && !down) {
        down = true
        // A press with its ray on a panel is the panel's: look a frame later.
        scene.scene.onAfterRenderObservable.addOnce(() => {
          if (!down || scene.uiHolds(hand)) return
          const tip = tipOf(controller)
          held = geo.nearest(tip)
          if (held == null) {
            geo.place(tip)
            return
          }
          // Carry it to where it belongs; it is put back on release.
          follow = scene.scene.onBeforeRenderObservable.add(() => {
            held.pin.node.setAbsolutePosition(tipOf(controller))
          })
        })
      } else if (!trigger.pressed && down) {
        down = false
        if (follow != null) scene.scene.onBeforeRenderObservable.remove(follow)
        follow = null
        if (held != null) geo.putBack(held, tipOf(controller))
        held = null
      }
    })
  })
}
scene.addEventListener('xrenter', () => {
  geo = geoAnchors({
    room: scene.xrFrames.room,
    head: () => scene.scene.activeCamera?.globalPosition ?? null,
    source: deviceGeo(),
    handleChange: show,
  })
  const input = scene.xrHelper.input
  input.controllers.forEach(watch)
  input.onControllerAddedObservable.add(watch)
  show()
})
scene.addEventListener('xrexit', () => {
  geo?.dispose()
  geo = null
})
```

Allow location from the owl's panel on the flat page, then enter passthrough
outdoors. Walk twenty metres or so while the panel's `north` line settles,
then touch something with a controller and pull the trigger to leave a
marker. To put a marker back, touch it, hold the trigger, carry it to its
thing and let go. The panel (the owl) says what the fit knows. Fixes come
from the headset's own location here, which on a Quest is Wi-Fi only and
often too coarse to use outdoors; a phone in your pocket would be the GPS,
sending its fixes through the dev server, and that link is not built yet.

## Using it

```javascript
import { geoAnchors, deviceGeo } from 'tosijs-3d'

scene.addEventListener('xrenter', () => {
  geo = geoAnchors({
    room: scene.xrFrames.room,
    head: () => scene.scene.activeCamera?.globalPosition ?? null,
    source: deviceGeo(),
  })
})
scene.addEventListener('xrexit', () => geo.dispose()) // saves
// a trigger pulled with a controller's tip against something:
const near = geo.nearest(tip)
if (near == null) geo.place(tip)
else geo.putBack(near, whereItBelongs)
```

`geo.status` says what it knows (fixes, accuracy, how sure north is), and
`geoStatusLines(geo.status)` puts that as lines for a panel. Surveys are kept
in the browser that made them (IndexedDB `tosijs-geo`; `memoryGeoStore()`
keeps nothing). Fixes come from a [geo source](?geo-source.ts). The browser
asks before giving a page its location, so ask from a press on the flat page
before entering a session. Nothing about where you are goes to the debug sink,
only accuracies and the fit's sigmas.

## How far off

| | |
|---|---|
| one GPS fix | 3 to 5 m in the open, worse by buildings and under trees |
| north, after walking 20 m / 40 m / 80 m | about 8° / 3° / 1° with 3 m GPS, worse where the GPS error drifts with you |
| a marker placed by GPS | its survey's doubt plus today's, more the farther it is from where you walked |
| a survey with one marker put back | each marker's distance from that one × how sure north is |
| put back twice, a few metres apart | centimetres, as far as the headset's tracking holds |

Heights are kept from the floor of the day the marker was made, so on a slope
a marker can come back above or below its thing; putting one back fixes that
for the survey.
*/
/*{ "parent": "xr-frames", "order": 30 }*/

import * as BABYLON from '@babylonjs/core'
import { wallMs } from './clock.js'
import { sendDebug } from './debug-sink.js'
import { roomLocal } from './room-anchor.js'
import {
  applyRigid,
  fitFrame,
  groundDistance,
  invertRigid,
  keepPair,
  placeSurvey,
  readSurvey,
  regeoSurvey,
  snapSurvey,
  surveyFromFit,
  surveyInRoom,
  surveyPointSigma,
  toEnu,
  type GeoFit,
  type GeoPair,
  type GeoMarker,
  type GeoSurvey,
  type LatLon,
  type RoomPoint,
  type Rigid,
} from './geo-frame.js'
import type { GeoFix, GeoSource } from './geo-source.js'

export interface GeoStore {
  put(survey: GeoSurvey): Promise<void>
  delete(id: string): Promise<void>
  all(): Promise<GeoSurvey[]>
}

/** Surveys kept in this browser (IndexedDB), read back through `readSurvey`. */
export function geoStore(name = 'tosijs-geo'): GeoStore {
  const run = async <T>(
    mode: IDBTransactionMode,
    fn: (st: IDBObjectStore) => IDBRequest | void
  ): Promise<T> => {
    const db = await new Promise<IDBDatabase>((ok, no) => {
      const r = indexedDB.open(name, 1)
      r.onupgradeneeded = () => r.result.createObjectStore('surveys')
      r.onsuccess = () => ok(r.result)
      r.onerror = () => no(r.error)
    })
    return new Promise((ok, no) => {
      const t = db.transaction('surveys', mode)
      const req = fn(t.objectStore('surveys'))
      t.oncomplete = () => ok((req as IDBRequest | undefined)?.result)
      t.onerror = () => no(t.error)
    })
  }
  return {
    put: (survey) => run('readwrite', (st) => st.put(survey, survey.id)),
    delete: (id) => run('readwrite', (st) => st.delete(id)),
    all: async () =>
      ((await run<unknown[]>('readonly', (st) => st.getAll())) ?? [])
        .map(readSurvey)
        .filter((s): s is GeoSurvey => s != null),
  }
}

/** Surveys kept only in memory: for tests, or a session that should leave nothing behind. */
export function memoryGeoStore(surveys: GeoSurvey[] = []): GeoStore {
  const held = new Map(surveys.map((s) => [s.id, structuredClone(s)]))
  return {
    put: async (s) => void held.set(s.id, structuredClone(s)),
    delete: async (id) => void held.delete(id),
    all: async () => [...held.values()].map((s) => structuredClone(s)),
  }
}

/** What a marker looks like. `show` is called whenever its doubt changes. */
export interface GeoPin {
  readonly node: BABYLON.TransformNode
  /** `sigma`: how far off it may be (metres); `sure`: placed or put back this session. */
  show(sigma: number, sure: boolean): void
  dispose(): void
}

export interface GeoAnchorsOptions {
  /** The frame markers live in: a session's `xrFrames.room` (real metres). */
  room: BABYLON.TransformNode
  /** Where the viewer's head is now, in the scene, or null. */
  head: () => BABYLON.Vector3 | null
  source: GeoSource
  /** Where surveys are kept (default: this browser's `geoStore()`). */
  store?: GeoStore
  /** Surveys made within this many metres of the first fix come back (default 2000). */
  near?: number
  /** Fixes said to be worse than this are not used, metres (default 30). */
  worstFix?: number
  /** Draws a marker (default: a dot on a stalk, and a ring the size of its doubt). */
  makePin?: (marker: GeoMarker, scene: BABYLON.Scene) => GeoPin
  /** Called whenever the status or a marker changes. */
  handleChange?: () => void
}

export interface PlacedMarker {
  readonly marker: GeoMarker
  /** The survey it belongs to. */
  readonly survey: string
  readonly pin: GeoPin
  /** How far off it may be, metres (0 when placed or put back this session). */
  readonly sigma: number
  /** Placed this session, or its survey has had a marker put back. */
  readonly sure: boolean
  /** Shown: false until this session knows where it is. */
  readonly shown: boolean
}

export interface GeoStatus {
  /** The source's name. */
  source: string
  /** Fixes heard. */
  fixes: number
  /** The last fix's accuracy, metres. */
  accuracy: number | null
  /** Fixes that became pairs. */
  pairs: number
  /** Metres walked between pairs. */
  walked: number
  /** How sure north is, degrees (null: no fit yet). */
  yawSigma: number | null
  /** How sure where you are is, metres. */
  sigma: number | null
  /** Surveys in play (made here or brought back). */
  surveys: number
  markers: number
  /** Why there are no fixes, if there are none. */
  error: string | null
  /** True once this session's markers can be saved (there is a fit). */
  saving: boolean
}

export interface GeoAnchors {
  readonly fit: GeoFit | null
  readonly status: GeoStatus
  readonly markers: readonly PlacedMarker[]
  /** A new marker at a scene point (a controller's tip, against the thing). */
  place(point: BABYLON.Vector3, label?: string): PlacedMarker
  /** `marker` put back where it belongs: its survey moves with it. */
  putBack(marker: PlacedMarker, point: BABYLON.Vector3): void
  /** Forget a marker. */
  remove(marker: PlacedMarker): void
  /** The marker nearest a scene point, within `within` metres (default 0.25). */
  nearest(point: BABYLON.Vector3, within?: number): PlacedMarker | null
  /** Write what changed to the store now. */
  save(): Promise<void>
  /** Save, stop listening and dispose the pins. */
  dispose(): Promise<void>
}

/** The status as short lines, for a panel. */
export function geoStatusLines(s: GeoStatus): string[] {
  const lines = [
    s.error != null
      ? `location: ${s.error}`
      : s.fixes === 0
        ? `location: waiting for ${s.source}`
        : `location: ±${Math.round(s.accuracy ?? 0)} m (${s.fixes} fixes)`,
  ]
  if (s.yawSigma == null) lines.push('north: walk a few metres')
  else if (s.yawSigma >= 45)
    lines.push(`north: not yet, walk on (${Math.round(s.walked)} m)`)
  else
    lines.push(
      `north: ±${Math.round(s.yawSigma)}°, here ±${s.sigma?.toFixed(1)} m`
    )
  lines.push(
    `${s.markers} marker${s.markers === 1 ? '' : 's'}, ${s.surveys} survey${s.surveys === 1 ? '' : 's'}${s.saving || s.markers === 0 ? '' : ' (not saved yet)'}`
  )
  return lines
}

/** The default marker: a dot, a stalk to the floor, and a ring of its doubt. */
export function geoPin(marker: GeoMarker, scene: BABYLON.Scene): GeoPin {
  const node = new BABYLON.TransformNode(`geo-pin-${marker.id}`, scene)
  const mat = (name: string, hex: string, alpha = 1) => {
    const m = new BABYLON.StandardMaterial(name, scene)
    m.disableLighting = true
    m.emissiveColor = BABYLON.Color3.FromHexString(hex)
    m.alpha = alpha
    return m
  }
  const sureMat = mat('geo-pin-sure', '#4ce08a')
  const guessMat = mat('geo-pin-guess', '#f0b030')
  const ringMat = mat('geo-pin-ring', '#f0b030', 0.35)
  ringMat.backFaceCulling = false
  const dot = BABYLON.MeshBuilder.CreateSphere(
    'geo-pin-dot',
    { diameter: 0.06, segments: 8 },
    scene
  )
  dot.parent = node
  const stalk = BABYLON.MeshBuilder.CreateCylinder(
    'geo-pin-stalk',
    { height: 1, diameter: 0.008, tessellation: 6 },
    scene
  )
  stalk.parent = node
  const ring = BABYLON.MeshBuilder.CreateTorus(
    'geo-pin-ring',
    { diameter: 2, thickness: 0.03, tessellation: 48 },
    scene
  )
  ring.parent = node
  ring.material = ringMat
  for (const m of [dot, stalk, ring]) {
    m.isPickable = false
    m.metadata = { ...(m.metadata ?? {}), b3dNoCollide: true }
  }
  // The stalk runs from the dot down to the floor of the room frame.
  const reach = () => {
    const h = Math.max(node.position.y, 0.01)
    stalk.scaling.y = h
    stalk.position.y = -h / 2
    ring.position.y = -node.position.y + 0.01
  }
  return {
    node,
    show(sigma, sure) {
      reach()
      dot.material = sure ? sureMat : guessMat
      stalk.material = sure ? sureMat : guessMat
      const r = Math.max(sigma, 0)
      ring.setEnabled(r > 0.3)
      ring.scaling.set(r, 1, r)
    },
    dispose() {
      node.dispose(false, true)
    },
  }
}

interface Entry {
  id: string
  own: boolean
  /** As it was loaded (null for this session's own survey). */
  base: GeoSurvey | null
  /** What will be saved (null until there is a fit, for this session's own). */
  survey: GeoSurvey | null
  /** In survey coordinates (this session's own: room coordinates). */
  markers: GeoMarker[]
  /** Survey → room (this session's own: none). */
  inRoom: Rigid | null
  controls: Map<string, { survey: RoomPoint; room: RoomPoint }>
  turnKnown: boolean
  dirty: boolean
}

interface Placed extends PlacedMarker {
  marker: GeoMarker
  survey: string
  sigma: number
  sure: boolean
  shown: boolean
}

const IDENTITY: Rigid = { yaw: 0, x: 0, y: 0, z: 0 }
/** One GPS error lasts about this many metres of walking. */
const CORRELATED = 20
/** Placed by GPS, a survey is shown once north is surer than this. */
const SHOW_YAW = 45

let counter = 0
const newId = (): string =>
  globalThis.crypto?.randomUUID?.() ??
  `${wallMs().toString(36)}-${(counter++).toString(36)}`

/**
 * Geo anchors for one session: markers on real things, kept as surveys and
 * brought back on later days. Create it once the session's room frame exists,
 * dispose it when the session ends (that saves).
 */
export function geoAnchors(options: GeoAnchorsOptions): GeoAnchors {
  const { room, head, source } = options
  const scene = room.getScene()
  const store = options.store ?? geoStore()
  const near = options.near ?? 2000
  const worstFix = options.worstFix ?? 30
  const makePin = options.makePin ?? geoPin

  let reference: LatLon | null = null
  let fit: GeoFit | null = null
  const pairs: GeoPair[] = []
  let lastKept: { room: RoomPoint; time: number } | null = null
  let walked = 0
  let fixes = 0
  let accuracy: number | null = null
  let error: string | null = null
  let disposed = false

  const own: Entry = {
    id: newId(),
    own: true,
    base: null,
    survey: null,
    markers: [],
    inRoom: IDENTITY,
    controls: new Map(),
    turnKnown: true,
    dirty: false,
  }
  const entries = new Map<string, Entry>([[own.id, own]])
  let home: Entry = own
  const placed: Placed[] = []
  let markerCount = 0

  const changed = () => options.handleChange?.()

  // Where the head was, in room metres, over the last half minute.
  const track: { t: number; p: RoomPoint }[] = []
  const recorder = scene.onBeforeRenderObservable.add(() => {
    const p = head()
    if (p == null) return
    const local = roomLocal(room, p).position
    const t = wallMs()
    const last = track[track.length - 1]
    if (last != null && t - last.t < 50) return
    track.push({ t, p: { x: local.x, y: local.y, z: local.z } })
    while (track.length > 0 && t - track[0].t > 30000) track.shift()
  })

  /** Where the head was at `time` (epoch ms): between the samples either side. */
  const headAt = (time: number): RoomPoint | null => {
    if (track.length === 0) return null
    if (time <= track[0].t) return track[0].p
    const last = track[track.length - 1]
    if (time >= last.t) return last.p
    let i = track.length - 1
    while (i > 0 && track[i - 1].t > time) i--
    const a = track[i - 1]
    const b = track[i]
    const k = (time - a.t) / Math.max(b.t - a.t, 1)
    return {
      x: a.p.x + (b.p.x - a.p.x) * k,
      y: a.p.y + (b.p.y - a.p.y) * k,
      z: a.p.z + (b.p.z - a.p.z) * k,
    }
  }

  const local = (point: BABYLON.Vector3): RoomPoint => {
    const p = roomLocal(room, point).position
    return { x: p.x, y: p.y, z: p.z }
  }

  const pinsOf = (e: Entry) => placed.filter((p) => p.survey === e.id)

  /** Put each of an entry's pins where its survey is now, with its doubt. */
  const layout = (e: Entry) => {
    const t =
      e.inRoom ??
      (fit != null && reference != null && e.base != null
        ? surveyInRoom(e.base, fit, reference)
        : null)
    const visible =
      e.own ||
      e.controls.size > 0 ||
      (fit != null && fit.yawSigma < SHOW_YAW && t != null)
    const controls = [...e.controls.values()]
    for (const p of pinsOf(e)) {
      if (t == null || !visible) {
        p.shown = false
        p.pin.node.setEnabled(false)
        continue
      }
      const at = applyRigid(t, p.marker.at)
      p.pin.node.position.set(at.x, at.y, at.z)
      if (e.own) {
        p.sigma = 0
        p.sure = true
      } else if (e.controls.size > 0) {
        p.sure = true
        // One marker put back: the turn is still the GPS's.
        const yawDeg = e.turnKnown
          ? 0
          : Math.min(e.base?.yawSigma ?? 90, fit?.yawSigma ?? 90, 90)
        const arm = Math.min(
          ...controls.map((c) =>
            Math.hypot(c.survey.x - p.marker.at.x, c.survey.z - p.marker.at.z)
          )
        )
        p.sigma = (arm * yawDeg * Math.PI) / 180
      } else if (fit != null && e.base != null) {
        p.sure = false
        p.sigma = surveyPointSigma(e.base, fit, p.marker.at, at)
      }
      p.shown = true
      p.pin.node.setEnabled(true)
      p.pin.show(p.sigma, p.sure)
    }
  }

  const addPin = (e: Entry, marker: GeoMarker): Placed => {
    const pin = makePin(marker, scene)
    pin.node.parent = room
    const p: Placed = {
      marker,
      survey: e.id,
      pin,
      sigma: 0,
      sure: e.own,
      shown: false,
    }
    placed.push(p)
    return p
  }

  /** The survey to save for an entry, as this session knows it. */
  const refresh = (e: Entry) => {
    if (fit == null || reference == null) return
    if (e.own) {
      e.survey =
        e.survey == null
          ? surveyFromFit(e.id, fit, reference, wallMs())
          : placeSurvey(e.survey, fit, reference)
      e.survey.markers = e.markers
      e.dirty = e.markers.length > 0
    } else if (e.base != null && e.inRoom != null) {
      e.survey = { ...regeoSurvey(e.base, e.inRoom, fit, reference), markers: e.markers }
      e.dirty = true
    }
  }

  let saveTimer: ReturnType<typeof setTimeout> | null = null
  const saveSoon = () => {
    if (saveTimer != null || disposed) return
    saveTimer = setTimeout(() => {
      saveTimer = null
      void save()
    }, 5000)
  }

  let lastSent = 0
  const refit = () => {
    fit = fitFrame(pairs, { correlated: CORRELATED })
    for (const e of entries.values()) {
      refresh(e)
      layout(e)
    }
    if (fit != null && wallMs() - lastSent > 5000) {
      lastSent = wallMs()
      sendDebug('geo', {
        fixes,
        accuracy,
        pairs: fit.pairs,
        walked: Math.round(walked),
        yawSigma: Math.round(fit.yawSigma * 10) / 10,
        sigma: Math.round(fit.sigma * 10) / 10,
        rms: Math.round(fit.rms * 10) / 10,
      })
    }
    saveSoon()
    changed()
  }

  const bringBack = async () => {
    if (reference == null) return
    let surveys: GeoSurvey[] = []
    try {
      surveys = await store.all()
    } catch (err) {
      sendDebug('geo', { store: 'read failed', error: String(err) })
    }
    if (disposed) return
    for (const s of surveys) {
      if (entries.has(s.id) || groundDistance(reference, s.origin) > near) continue
      const e: Entry = {
        id: s.id,
        own: false,
        base: s,
        survey: null,
        markers: s.markers.map((m) => ({ ...m, at: { ...m.at } })),
        inRoom: null,
        controls: new Map(),
        turnKnown: false,
        dirty: false,
      }
      entries.set(e.id, e)
      for (const m of e.markers) addPin(e, m)
      layout(e)
    }
    changed()
  }

  const handleFix = (fix: GeoFix) => {
    if (disposed) return
    fixes++
    accuracy = fix.accuracy
    error = null
    if (fix.accuracy > worstFix) return changed()
    if (reference == null) {
      reference = { lat: fix.lat, lon: fix.lon }
      void bringBack()
    }
    // A fix measured a moment ago belongs with where the head was then; a
    // clock that disagrees by more than ten seconds is not trusted.
    const now = wallMs()
    const when = Math.abs(now - fix.time) < 10000 ? fix.time : now
    const at = headAt(when)
    if (at == null) return changed()
    if (!keepPair(lastKept, { room: at, time: when })) return changed()
    if (lastKept != null)
      walked += Math.hypot(at.x - lastKept.room.x, at.z - lastKept.room.z)
    lastKept = { room: at, time: when }
    const g = toEnu(reference, fix)
    pairs.push({
      room: at,
      enu: { east: g.east, north: g.north },
      // the source's own doubt, at least a metre, and a phone in a pocket
      // is half a metre from the head
      sigma: Math.hypot(Math.max(fix.accuracy, 1), 0.5),
    })
    // The headset's tracking drifts over a long walk: keep the recent part.
    if (pairs.length > 300) pairs.shift()
    refit()
  }

  const stop = source.start(handleFix, (reason) => {
    error = reason
    changed()
  })

  /** This session's own markers join a survey that is now snapped and turned. */
  const merge = (into: Entry) => {
    if (home !== own || into.inRoom == null) return
    const back = invertRigid(into.inRoom)
    for (const m of own.markers) {
      m.at = applyRigid(back, m.at)
      into.markers.push(m)
    }
    for (const p of pinsOf(own)) p.survey = into.id
    own.markers = []
    if (own.survey != null) void store.delete(own.id).catch(() => {})
    own.survey = null
    own.dirty = false
    home = into
  }

  const save = async () => {
    for (const e of entries.values()) {
      if (!e.dirty || e.survey == null) continue
      e.dirty = false
      try {
        if (e.markers.length === 0) await store.delete(e.id)
        else await store.put({ ...e.survey, markers: e.markers })
      } catch (err) {
        e.dirty = true
        sendDebug('geo', { store: 'write failed', error: String(err) })
      }
    }
  }

  const status = (): GeoStatus => ({
    source: source.name,
    fixes,
    accuracy,
    pairs: pairs.length,
    walked,
    yawSigma: fit?.yawSigma ?? null,
    sigma: fit?.sigma ?? null,
    surveys: [...entries.values()].filter((e) => e.markers.length > 0).length,
    markers: placed.length,
    error,
    saving: fit != null,
  })

  return {
    get fit() {
      return fit
    },
    get status() {
      return status()
    },
    get markers() {
      return placed
    },
    place(point, label) {
      const at = local(point)
      const marker: GeoMarker = {
        id: newId(),
        label: label ?? String(++markerCount),
        at:
          home === own || home.inRoom == null
            ? at
            : applyRigid(invertRigid(home.inRoom), at),
      }
      home.markers.push(marker)
      const p = addPin(home, marker)
      if (home !== own) {
        // A marker made now is exact where it is, whatever its survey's doubt.
        home.controls.set(marker.id, { survey: marker.at, room: at })
      }
      refresh(home)
      layout(home)
      home.dirty = home.survey != null
      saveSoon()
      changed()
      return p
    },
    putBack(marker, point) {
      const e = entries.get(marker.survey)
      if (e == null) return
      const at = local(point)
      if (e.own) {
        marker.marker.at = at
      } else {
        e.controls.set(marker.marker.id, { survey: marker.marker.at, room: at })
        const prior =
          e.inRoom ??
          (fit != null && reference != null && e.base != null
            ? surveyInRoom(e.base, fit, reference)
            : IDENTITY)
        const controls = [...e.controls.values()]
        e.inRoom = snapSurvey(controls, prior)
        let spread = 0
        for (const c of controls)
          spread = Math.max(
            spread,
            Math.hypot(c.survey.x - controls[0].survey.x, c.survey.z - controls[0].survey.z)
          )
        e.turnKnown = controls.length >= 2 && spread >= 0.5
        if (e.turnKnown) merge(e)
      }
      refresh(e)
      for (const x of entries.values()) layout(x)
      e.dirty = e.survey != null
      saveSoon()
      changed()
    },
    remove(marker) {
      const e = entries.get(marker.survey)
      const i = placed.indexOf(marker as Placed)
      if (i >= 0) placed.splice(i, 1)
      marker.pin.dispose()
      if (e == null) return
      e.markers = e.markers.filter((m) => m.id !== marker.marker.id)
      e.controls.delete(marker.marker.id)
      if (e.survey != null) e.survey.markers = e.markers
      e.dirty = e.survey != null
      saveSoon()
      changed()
    },
    nearest(point, within = 0.25) {
      // In room metres: a passthrough session scales the room to the scene.
      const at = local(point)
      let best: Placed | null = null
      let d = within
      for (const p of placed) {
        if (!p.shown) continue
        const q = p.pin.node.position
        const dist = Math.hypot(q.x - at.x, q.y - at.y, q.z - at.z)
        if (dist <= d) {
          d = dist
          best = p
        }
      }
      return best
    },
    save,
    async dispose() {
      if (disposed) return
      if (saveTimer != null) clearTimeout(saveTimer)
      saveTimer = null
      disposed = true
      stop()
      scene.onBeforeRenderObservable.remove(recorder)
      await save()
      for (const p of placed) p.pin.dispose()
      placed.length = 0
    },
  }
}
