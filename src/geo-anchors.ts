/*#
# geo anchors

Markers left on real things outdoors, found again on a later day. Walk up to
a tree with a headset in passthrough, touch it with a controller and pull the
trigger: a marker stays on the tree. Come back another day and it is there
again, within a few metres; put it back on the tree and every marker you left
that day snaps into place with it. With no GPS at all, pick a marker's number
and touch its tree, then a second: the whole day's set is back.

> **Experimental, and paused.** This works on a Quest 3 in passthrough, with a
> stand-in location service you set by hand, because a Quest has no GPS a web
> page can read. Expect rough edges, mostly in the headset demo's steps. The
> next steps wait for a headset to try them on that is better at this:
> satellite positioning a browser can read (the XREAL Aura lists it), a
> see-through display, and good hand tracking.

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

**Built for a better location service than browsers have.** A Quest has no
GPS: it finds itself by Wi-Fi, which outdoors is tens of metres or nothing.
Headsets with satellite positioning exist (the XREAL Aura lists it), but none
has been tried here, and GPS alone gives a few metres and no heading, so north
takes a walk. A good location service (a phone's visual positioning does
this) knows where you are to centimetres and
which way you face; given one, north is known at once and markers come back
within centimetres. Until a browser has one, [`fauxGeo`](?geo-source.ts)
stands in for it: you tell it where you are and which way you face, by hand
or from a kept place, and it reports that plus the headset's own tracking.

**No location at all works too.** Markers are kept with whatever location
there was, and a survey is found again by hand: every marker has a number,
and the panel lists the surveys near you (all of them, with no location)
with their markers. Pick one and touch its thing: the survey moves there.
Pick a second a few metres away and touch its thing: the survey turns, and
the rest appear where they belong.

## In a headset

```js
import { b3d, b3dLight, b3dPanel, geoAnchors, geoCompass, geoStore, geoPlaces, fauxGeo, trackedPose, geoStatusLines, panel3d, label3d, textBlock3d, button3d, row3d, ui } from 'tosijs-3d'

let geo = null
let compass = null // the floor compass's dispose
let standIn = null // the location service, a stand-in set by hand
let babylon = null
let armed = null // what the next trigger press does: put a marker back, or set a place
let lines = ['Enter passthrough, then set where you are from this panel.']
const kept = geoPlaces()
let places = []
kept.all().then((all) => { places = all; show() })
const typed = { lat: '', lon: '', bearing: '0' }
// The controls are a panel on the system bar that stays open while you work:
// a trigger pulled on the room goes to the room (the settings panel would
// close on it, and spend the pull doing so).
const panel = b3dPanel({ icon: 'map', title: 'Geo anchors', exclusive: 'off', open: true })
panel.screenAnchor = { left: 8, top: 66 }
// The status changes several times a second, and a panel rebuilt under a finger
// loses the press: new numbers go into the lines already there, and the panel
// is rebuilt only when what it offers, or the wording, changes.
let shown = ''
let status = null
const show = () => {
  if (geo != null) lines = geoStatusLines(geo.status)
  const wording = lines.map((text) => text.replace(/[\d.]+/g, '#'))
  const key = JSON.stringify([geo != null, wording, armed?.place?.id, armed?.fresh, armed?.marker?.marker.id, places.length, standIn?.feed != null, geo?.surveys.map((s) => s.found)])
  if (key === shown) {
    status?.update(lines)
    return
  }
  shown = key
  status = textBlock3d({ lines })
  panel.svg = panel3d({ width: 320 }, ...rows())
}
// When a survey was made, to the minute: two from one day are told apart.
const made = (ms) => new Date(ms).toLocaleString(undefined, { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })
const field = (label, key) =>
  row3d({ weights: [1, 2] },
    label3d({ text: label }),
    ui.inputField({ value: typed[key], type: 'number', handleChange: (v) => { typed[key] = v } })
  )
const newPlace = () => {
  const lat = Number(typed.lat)
  const lon = Number(typed.lon)
  if (typed.lat === '' || typed.lon === '' || !Number.isFinite(lat + lon)) return null
  const n = places.length + 1
  return { id: `place-${n}-${Math.round(lat * 1e5)}-${Math.round(lon * 1e5)}`, label: `place ${n}`, lat, lon, heading: Number(typed.bearing) || 0, made: Date.now() }
}
const locationRows = () => {
  if (armed?.place != null)
    return [
      label3d({ text: armed.fresh
        ? 'Stand on a spot you can find again, point at something far away, pull the trigger'
        : `Stand on ${armed.place.label}'s spot, point where you pointed, pull the trigger` }),
      button3d({ label: 'cancel', handleClick: () => { armed = null; show() } }),
    ]
  return [
    label3d({ text: standIn?.feed != null ? 'Location: set by hand' : 'Location: not set' }),
    ...(places.length > 0
      ? [row3d({}, ...places.slice(0, 4).map((place) =>
          button3d({ label: place.label, title: `I'm at ${place.label}`, handleClick: () => { armed = { place }; show() } })
        ))]
      : []),
    field('latitude', 'lat'),
    field('longitude', 'lon'),
    field('bearing of what you point at', 'bearing'),
    row3d({},
      button3d({
        label: 'this device',
        title: "fill in this device's location",
        handleClick: () => navigator.geolocation?.getCurrentPosition((p) => {
          typed.lat = p.coords.latitude.toFixed(6)
          typed.lon = p.coords.longitude.toFixed(6)
          shown = '' // the fields are made again with them in
          show()
        }),
      }),
      button3d({
        label: 'new place',
        handleClick: () => {
          const place = newPlace()
          if (place == null) { lines = ['Type a latitude and longitude first (or press "this device").']; shown = ''; show(); return }
          armed = { place, fresh: true }
          show()
        },
      })
    ),
  ]
}
// Surveys still to find, newest first, and their markers as numbered buttons.
const toFind = () => {
  if (geo == null) return []
  if (armed?.marker != null)
    return [
      label3d({ text: `Touch where ${armed.marker.marker.label} belongs and pull the trigger` }),
      button3d({ label: 'cancel', handleClick: () => { armed = null; show() } }),
    ]
  return geo.surveys
    .filter((s) => s.found === 'hidden' || s.found === 'turning')
    .slice(0, 3)
    .flatMap((s) => [
      label3d({ text: `${made(s.made)}${s.distance != null ? `, ${Math.round(s.distance)} m` : ''}: pick one` }),
      row3d({}, ...s.markers.slice(0, 8).map((m) =>
        button3d({ label: m.marker.label, title: `put back ${m.marker.label} (${made(s.made)})`, handleClick: () => { armed = { marker: m }; show() } })
      )),
    ])
}
const rows = () => [
  status,
  ...locationRows(),
  ...toFind(),
  button3d({
    label: 'undo last marker',
    handleClick: () => {
      const last = geo?.markers.at(-1)
      if (last != null) geo.remove(last)
    },
  }),
  // Outside a session: start again with nothing kept in this browser.
  ...(geo == null
    ? [button3d({
        label: 'forget markers and places',
        handleClick: async () => {
          const surveys = geoStore()
          for (const s of await surveys.all()) await surveys.delete(s.id)
          for (const p of await kept.all()) await kept.delete(p.id)
          places = []
          lines = ['Nothing kept. Enter passthrough, then set where you are from this panel.']
          show()
        },
      })]
    : []),
]
const scene = b3d({
  xrPassthrough: 'on',
  sceneCreated(el, BABYLON) {
    babylon = BABYLON
  },
}, b3dLight(), panel)
preview.append(scene)
show()

const camera = () => scene.scene.activeCamera
const ray = (controller) => {
  const r = new babylon.Ray(babylon.Vector3.Zero(), babylon.Vector3.Forward())
  controller.getWorldPointerRayToRef(r)
  return r
}
// The controller's tip: a little ahead of where its ray starts.
const tipOf = (controller) => {
  const r = ray(controller)
  return r.origin.add(r.direction.scale(0.03))
}
const press = (controller) => {
  const tip = tipOf(controller)
  if (armed?.marker != null) {
    geo.putBack(armed.marker, tip)
  } else if (armed?.place != null) {
    // Where you stand, and what the controller points at.
    const at = trackedPose(scene.xrFrames.room, camera().globalPosition, ray(controller).direction)
    standIn.set(armed.place, at)
    geo.resetFit()
    // Felt as well as seen: the compass at your feet now points north.
    scene.rumble?.('tick', controller.inputSource.handedness)
    if (armed.fresh) kept.put(armed.place).then(() => kept.all()).then((all) => { places = all; show() })
  } else {
    return false
  }
  armed = null
  show()
  return true
}
// Each controller once: the headset's input outlives a session, and a second
// handler on the same trigger would place a marker with the pull the first
// one spent setting a place.
const watched = new WeakSet()
let added = null
const watch = (controller) => {
  if (watched.has(controller)) return
  watched.add(controller)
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
          if (!down || scene.uiHolds(hand) || press(controller)) return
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
  const room = scene.xrFrames.room
  standIn = fauxGeo({
    pose: () => camera() && trackedPose(room, camera().globalPosition, camera().getDirection(babylon.Vector3.Forward())),
  })
  geo = geoAnchors({
    room,
    head: () => camera()?.globalPosition ?? null,
    facing: () => camera()?.getDirection(babylon.Vector3.Forward()) ?? null,
    source: standIn,
    handleChange: show,
  })
  // A compass on the floor at your feet, once north is known.
  compass = geoCompass(geo, { room, head: () => camera()?.globalPosition ?? null })
  // on the element, for the console
  scene.geo = geo
  scene.standIn = standIn
  const input = scene.xrHelper.input
  input.controllers.forEach(watch)
  added = input.onControllerAddedObservable.add(watch)
  show()
})
scene.addEventListener('xrexit', () => {
  scene.xrHelper?.input.onControllerAddedObservable.remove(added)
  compass?.()
  compass = null
  geo?.dispose()
  geo = null
  standIn = null
  armed = null
  lines = ['Enter passthrough, then set where you are from this panel.']
  show()
})
```

The location here is a stand-in for a good location service (one that knows
where you are to centimetres and which way you face), set by hand from the
Geo anchors panel (the map on the system bar; it opens with the scene and
stays open while you work, so a trigger pulled on the room goes to the room).
Type the latitude and longitude of a spot
you can find again (or press **this device** for the headset's own rough
idea) and the compass bearing of something far away you can point at (0 if
you do not know it: north is then wherever you point), press **new place**,
stand on the spot, point the controller at that thing and pull the trigger.
From then on the stand-in reports where you are from that and the headset's
own tracking, and north is known at once: the controller buzzes, a compass
appears on the floor at your feet with its needle on north, and the panel's
second line gives north's doubt in degrees. Touch something with a controller
and pull the trigger to leave a marker; each has a number. On a later day,
press the place's name in the panel, stand on its spot, point at the same
thing and pull the trigger: the markers come back, amber with rings, and
putting one back (touch it, hold the trigger, carry it to its thing, let go)
snaps the rest. With no location set, the panel lists the markers to find by
number: pick one, touch its thing, then a second. Outside a session,
**forget markers and places** starts again with nothing kept.

## Using it

```javascript
import { geoAnchors, deviceGeo } from 'tosijs-3d'

scene.addEventListener('xrenter', () => {
  const camera = scene.scene.activeCamera
  geo = geoAnchors({
    room: scene.xrFrames.room,
    head: () => camera.globalPosition,
    facing: () => camera.getDirection(BABYLON.Vector3.Forward()), // to use headings
    source: deviceGeo(), // or fauxGeo, or a better service when there is one
  })
})
scene.addEventListener('xrexit', () => geo.dispose()) // saves
// a trigger pulled with a controller's tip against something:
const near = geo.nearest(tip)
if (near == null) geo.place(tip)
else geo.putBack(near, whereItBelongs)
```

`geo.status` says what it knows (fixes, accuracy, how sure north is), and
`geoStatusLines(geo.status)` puts that as lines for a panel;
`geoCompass(geo, { room, head })` shows north in the room, a compass on the
floor at your feet once north is known. `geo.surveys`
lists the surveys in play, newest first, each with how far it is `found`
(`here`, `turning`, `gps`, `hidden`) and its markers; `geo.putBack(marker,
point)` takes any of them, shown or not. Surveys are kept
in the browser that made them (IndexedDB `tosijs-geo`; `memoryGeoStore()`
keeps nothing). Those near the first fix come back; with no fix within
`waitForFix` seconds (20), all of them. Fixes come from a
[geo source](?geo-source.ts). The browser
asks before giving a page its location, so ask from a press on the flat page
before entering a session. Nothing about where you are goes to the debug sink,
only accuracies and the fit's sigmas.

## How far off

| | |
|---|---|
| a place set by hand (the stand-in) | how well you stand on its spot (centimetres if it is marked, about 20 cm if not) and point at the same thing (about 1°, so 17 cm at 10 m) |
| one GPS fix | 3 to 5 m in the open, worse by buildings and under trees |
| north, after walking 20 m / 40 m / 80 m | about 8° / 3° / 1° with 3 m GPS, worse where the GPS error drifts with you |
| a marker placed by GPS | its survey's doubt plus today's, more the farther it is from where you walked |
| a survey with one marker put back | each marker's distance from that one × how sure north is (with no GPS the others wait for a second) |
| put back twice, a few metres apart | centimetres, as far as the headset's tracking holds |
| a survey with no location | found only by putting markers back; listed with every other survey |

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
  readSurvey,
  regeoSurvey,
  roughSurvey,
  snapSurvey,
  surveyFromFit,
  surveyInRoom,
  surveyPlace,
  surveyPointSigma,
  toEnu,
  type GeoFit,
  type GeoHeading,
  type GeoPair,
  type GeoMarker,
  type GeoSurvey,
  type LatLon,
  type RoomPoint,
  type Rigid,
} from './geo-frame.js'
import {
  readGeoPlace,
  type GeoFix,
  type GeoPlace,
  type GeoSource,
  type TrackedPose,
} from './geo-source.js'

export interface GeoStore {
  put(survey: GeoSurvey): Promise<void>
  delete(id: string): Promise<void>
  all(): Promise<GeoSurvey[]>
}

/** Kept places: spots to stand on and what to point at, to feed a stand-in location. */
export interface GeoPlaces {
  put(place: GeoPlace): Promise<void>
  delete(id: string): Promise<void>
  all(): Promise<GeoPlace[]>
}

/** Surveys kept in this browser (IndexedDB), read back through `readSurvey`. */
export function geoStore(name = 'tosijs-geo'): GeoStore {
  return keptIn(name, 'surveys', readSurvey)
}

/** Places kept in this browser (IndexedDB), newest first. */
export function geoPlaces(name = 'tosijs-geo-places'): GeoPlaces {
  const kept = keptIn(name, 'places', readGeoPlace)
  return {
    put: kept.put,
    delete: kept.delete,
    all: async () => (await kept.all()).sort((a, b) => b.made - a.made),
  }
}

/** Records by id in one IndexedDB store, read back through `read` (stored data is untrusted). */
function keptIn<T extends { id: string }>(
  name: string,
  storeName: string,
  read: (x: unknown) => T | null
) {
  const run = async <R>(
    mode: IDBTransactionMode,
    fn: (st: IDBObjectStore) => IDBRequest | void
  ): Promise<R> => {
    const db = await new Promise<IDBDatabase>((ok, no) => {
      const r = indexedDB.open(name, 1)
      r.onupgradeneeded = () => r.result.createObjectStore(storeName)
      r.onsuccess = () => ok(r.result)
      r.onerror = () => no(r.error)
    })
    return new Promise<R>((ok, no) => {
      const t = db.transaction(storeName, mode)
      const req = fn(t.objectStore(storeName))
      t.oncomplete = () => ok((req as IDBRequest | undefined)?.result)
      t.onerror = () => no(t.error)
    })
  }
  return {
    put: (record: T): Promise<void> =>
      run<void>('readwrite', (st) => st.put(record, record.id)),
    delete: (id: string): Promise<void> =>
      run<void>('readwrite', (st) => st.delete(id)),
    all: async (): Promise<T[]> =>
      ((await run<unknown[]>('readonly', (st) => st.getAll())) ?? [])
        .map(read)
        .filter((s): s is T => s != null),
  }
}

/**
 * Where a viewer is in a room frame, and which way it faces, for a stand-in
 * location source (`fauxGeo({ pose })`). `forward` is a direction in the
 * scene: the head's, or a controller's to make the heading what it points at.
 */
export function trackedPose(
  room: BABYLON.TransformNode,
  position: BABYLON.Vector3,
  forward: BABYLON.Vector3
): TrackedPose {
  const p = roomLocal(room, position).position
  const toRoom = room.computeWorldMatrix(true).clone().invert()
  const f = BABYLON.Vector3.TransformNormal(forward, toRoom)
  const yaw = (Math.atan2(f.x, f.z) * 180) / Math.PI
  return { x: p.x, y: p.y, z: p.z, yaw: (yaw + 360) % 360 }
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
  /** Its label changed (a marker renumbered as it joins another survey). */
  setLabel?(label: string): void
  dispose(): void
}

export interface GeoAnchorsOptions {
  /** The frame markers live in: a session's `xrFrames.room` (real metres). */
  room: BABYLON.TransformNode
  /** Where the viewer's head is now, in the scene, or null. */
  head: () => BABYLON.Vector3 | null
  /**
   * Which way the head faces, a direction in the scene. Needed to use a
   * source's headings (then north is known at once); without it they are
   * ignored and north comes from walking.
   */
  facing?: () => BABYLON.Vector3 | null
  source: GeoSource
  /** Where surveys are kept (default: this browser's `geoStore()`). */
  store?: GeoStore
  /** Surveys made within this many metres of the first fix come back (default 2000). */
  near?: number
  /**
   * Fixes said to be worse than this are not used to find north, metres
   * (default 30). A worse fix still says which surveys are near.
   */
  worstFix?: number
  /**
   * With no fix this many seconds after starting (or a refusal), every kept
   * survey comes back, to be found by putting its markers back (default 20).
   */
  waitForFix?: number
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

/**
 * How far a survey is found this session:
 * - `here`: made this session, or two of its markers put back; every marker
 *   is where it belongs.
 * - `turning`: one marker put back. Where the survey is, is known; which way
 *   it faces is not, so the others wait for a second (unless GPS knows the
 *   turn well enough to show them with rings).
 * - `gps`: placed by location, each marker within its ring.
 * - `hidden`: not placed: put one of its markers back by hand.
 */
export type GeoFound = 'here' | 'turning' | 'gps' | 'hidden'

/** A survey in play this session, for a panel that lists what to find. */
export interface GeoSurveyInPlay {
  readonly id: string
  /** When it was made, epoch milliseconds. */
  readonly made: number
  /** Made this session. */
  readonly own: boolean
  readonly found: GeoFound
  readonly markers: readonly PlacedMarker[]
  /** Metres from here by location, where both are known. */
  readonly distance: number | null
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
  /** Surveys brought back that wait for a marker picked and put back by hand (`hidden` or `turning`). */
  toFind: number
  markers: number
  /** There are fixes, but none good enough to find north. */
  coarse: boolean
  /** Why there are no fixes, if there are none. */
  error: string | null
}

export interface GeoAnchors {
  readonly fit: GeoFit | null
  readonly status: GeoStatus
  readonly markers: readonly PlacedMarker[]
  /** Surveys with markers, newest first. */
  readonly surveys: readonly GeoSurveyInPlay[]
  /**
   * A new marker at a scene point (a controller's tip, against the thing),
   * labelled with the next number unless given a label.
   */
  place(point: BABYLON.Vector3, label?: string): PlacedMarker
  /**
   * `marker` put back where it belongs: its survey moves with it. The marker
   * need not be shown: pick it from `surveys` and touch its thing. One put
   * back fixes where its survey is; a second, a few metres from the first,
   * fixes its turn and shows the rest.
   */
  putBack(marker: PlacedMarker, point: BABYLON.Vector3): void
  /** Forget a marker. */
  remove(marker: PlacedMarker): void
  /** The marker nearest a scene point, within `within` metres (default 0.25). */
  nearest(point: BABYLON.Vector3, within?: number): PlacedMarker | null
  /**
   * Forget the fixes so far and fit again from the next: after a stand-in
   * location was set again, so the old fixes and the new disagree.
   */
  resetFit(): void
  /** Write what changed to the store now. */
  save(): Promise<void>
  /** Save, stop listening and dispose the pins. */
  dispose(): Promise<void>
}

const metres = (m: number) => (m < 10 ? m.toFixed(1) : String(Math.round(m)))

/** The status as short lines, for a panel. */
export function geoStatusLines(s: GeoStatus): string[] {
  const lines = [
    s.error != null
      ? `location: ${s.error}`
      : s.fixes === 0
      ? `location: waiting for ${s.source}`
      : `location: ±${metres(s.accuracy ?? 0)} m (${s.fixes} fixes)`,
  ]
  if (s.yawSigma == null)
    lines.push(
      s.error != null || s.coarse
        ? 'north: no GPS, put markers back by hand'
        : 'north: walk a few metres'
    )
  else if (s.yawSigma >= 45)
    lines.push(`north: not yet, walk on (${Math.round(s.walked)} m)`)
  else
    lines.push(
      `north: ±${Math.round(s.yawSigma)}°, here ±${s.sigma?.toFixed(1)} m`
    )
  lines.push(
    `${s.markers} marker${s.markers === 1 ? '' : 's'}, ${s.surveys} survey${
      s.surveys === 1 ? '' : 's'
    }`
  )
  if (s.toFind > 0)
    lines.push(`${s.toFind} to find: pick a marker, touch its thing`)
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
  // Its number, beside the dot, facing you: what the panel's list calls it.
  const tag = BABYLON.MeshBuilder.CreatePlane(
    'geo-pin-label',
    { width: 0.1, height: 0.05 },
    scene
  )
  tag.parent = node
  tag.position.y = 0.07
  tag.billboardMode = BABYLON.Mesh.BILLBOARDMODE_ALL
  const text = new BABYLON.DynamicTexture(
    'geo-pin-label',
    { width: 128, height: 64 },
    scene
  )
  text.hasAlpha = true
  const tagMat = new BABYLON.StandardMaterial('geo-pin-label', scene)
  tagMat.disableLighting = true
  tagMat.emissiveTexture = text
  tagMat.opacityTexture = text
  tag.material = tagMat
  const write = (label: string) => {
    const ctx = text.getContext() as unknown as CanvasRenderingContext2D
    ctx.clearRect(0, 0, 128, 64)
    ctx.fillStyle = 'rgba(0, 0, 0, 0.6)'
    ctx.beginPath()
    ctx.roundRect(4, 4, 120, 56, 18)
    ctx.fill()
    ctx.fillStyle = '#ffffff'
    ctx.font = 'bold 40px sans-serif'
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillText(label.slice(0, 4), 64, 34)
    text.update()
  }
  write(marker.label)
  for (const m of [dot, stalk, ring, tag]) {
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
    setLabel: write,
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

export interface GeoCompassOptions {
  /** The room frame the anchors use (`scene.xrFrames.room`). */
  room: BABYLON.TransformNode
  /** Where the head is in the scene (the XR camera's `globalPosition`). */
  head: () => BABYLON.Vector3 | null
  /** Shown while north is known to within this many degrees (default 45). */
  within?: number
}

/**
 * A compass on the floor at your feet, its needle on true north as `geo`'s
 * fit has it: it appears once north is known (from a heading, or a walk with
 * GPS), green when sure to within 10°, amber otherwise. Returns its dispose.
 */
export function geoCompass(
  geo: GeoAnchors,
  options: GeoCompassOptions
): () => void {
  const { room, head } = options
  const within = options.within ?? 45
  const scene = room.getScene()
  const node = new BABYLON.TransformNode('geo-compass', scene)
  node.parent = room
  const mat = (hex: string) => {
    const m = new BABYLON.StandardMaterial('geo-compass', scene)
    m.disableLighting = true
    m.emissiveColor = BABYLON.Color3.FromHexString(hex)
    m.backFaceCulling = false
    return m
  }
  const sure = mat('#4ce08a')
  const guess = mat('#f0b030')
  const dim = mat('#9aa3ad')
  const ring = BABYLON.MeshBuilder.CreateTorus(
    'geo-compass-ring',
    { diameter: 0.7, thickness: 0.012, tessellation: 64 },
    scene
  )
  ring.material = dim
  // The needle: north half in colour, south half grey, flat on the floor.
  const north = BABYLON.MeshBuilder.CreateBox(
    'geo-compass-north',
    { width: 0.04, height: 0.004, depth: 0.3 },
    scene
  )
  north.position.z = 0.15
  const south = BABYLON.MeshBuilder.CreateBox(
    'geo-compass-south',
    { width: 0.04, height: 0.004, depth: 0.22 },
    scene
  )
  south.position.z = -0.11
  south.material = dim
  // N at the needle's tip, facing you. Placed each frame, not parented to
  // the turning needle: a billboard ignores its parent's turn for its offset.
  const tag = BABYLON.MeshBuilder.CreatePlane(
    'geo-compass-n',
    { width: 0.12, height: 0.12 },
    scene
  )
  tag.billboardMode = BABYLON.Mesh.BILLBOARDMODE_ALL
  const text = new BABYLON.DynamicTexture(
    'geo-compass-n',
    { width: 64, height: 64 },
    scene
  )
  text.hasAlpha = true
  const ctx = text.getContext() as unknown as CanvasRenderingContext2D
  ctx.fillStyle = 'rgba(0, 0, 0, 0.6)'
  ctx.beginPath()
  ctx.arc(32, 32, 30, 0, Math.PI * 2)
  ctx.fill()
  ctx.fillStyle = '#ffffff'
  ctx.font = 'bold 40px sans-serif'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillText('N', 32, 35)
  text.update()
  const tagMat = new BABYLON.StandardMaterial('geo-compass-n', scene)
  tagMat.disableLighting = true
  tagMat.emissiveTexture = text
  tagMat.opacityTexture = text
  tag.material = tagMat
  for (const m of [ring, north, south, tag]) {
    m.parent = m === tag ? room : node
    m.isPickable = false
    m.metadata = { ...(m.metadata ?? {}), b3dNoCollide: true }
  }
  node.setEnabled(false)
  tag.setEnabled(false)
  const follow = scene.onBeforeRenderObservable.add(() => {
    const fit = geo.fit
    const p = head()
    const known = fit != null && p != null && fit.yawSigma < within
    node.setEnabled(known)
    tag.setEnabled(known)
    if (!known) return
    const at = roomLocal(room, p).position
    node.position.set(at.x, 0.005, at.z)
    // The fit's yaw is the bearing of the room's +z, so north is at -yaw.
    const yaw = -fit.yaw * RAD
    node.rotation.y = yaw
    tag.position.set(
      at.x + Math.sin(yaw) * 0.42,
      0.07,
      at.z + Math.cos(yaw) * 0.42
    )
    north.material = fit.yawSigma < 10 ? sure : guess
  })
  return () => {
    scene.onBeforeRenderObservable.remove(follow)
    tag.dispose(false, true)
    node.dispose(false, true)
  }
}

interface Entry {
  id: string
  own: boolean
  /** As it was loaded (null for this session's own survey). */
  base: GeoSurvey | null
  /** What will be saved (null while this session's own has no markers). */
  survey: GeoSurvey | null
  /** In survey coordinates (this session's own: room coordinates). */
  markers: GeoMarker[]
  /** Survey → room once put back (this session's own: the identity). */
  inRoom: Rigid | null
  controls: Map<string, { survey: RoomPoint; room: RoomPoint }>
  turnKnown: boolean
  dirty: boolean
  /** In the store, so an emptied survey is deleted rather than left behind. */
  stored: boolean
}

interface Placed extends PlacedMarker {
  marker: GeoMarker
  survey: string
  sigma: number
  sure: boolean
  shown: boolean
}

const IDENTITY: Rigid = { yaw: 0, x: 0, y: 0, z: 0 }
const RAD = Math.PI / 180
/** One GPS error lasts about this many metres of walking. */
const CORRELATED = 20
/** A marker placed by its survey's GPS turn is shown while the turn is surer than this, degrees... */
const SHOW_YAW = 45
/** ...and, placed by GPS alone, while it is within this many metres. */
const SHOW_SIGMA = 20

let counter = 0
const newId = (): string =>
  globalThis.crypto?.randomUUID?.() ??
  `${wallMs().toString(36)}-${(counter++).toString(36)}`

/** One more than the largest number among these labels. */
const nextNumber = (markers: readonly GeoMarker[]): number =>
  markers.reduce((n, m) => {
    const k = Number(m.label)
    return Number.isInteger(k) && k >= n ? k + 1 : n
  }, 1)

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
  const waitForFix = options.waitForFix ?? 20
  const makePin = options.makePin ?? geoPin
  const made = wallMs()

  let reference: LatLon | null = null
  const headings: GeoHeading[] = []
  /** The best fix so far, however coarse, and where the head was for it. */
  let rough: { place: LatLon; accuracy: number; at: RoomPoint } | null = null
  let fit: GeoFit | null = null
  const pairs: GeoPair[] = []
  let lastKept: { room: RoomPoint; time: number } | null = null
  let walked = 0
  let fixes = 0
  let accuracy: number | null = null
  let error: string | null = null
  let disposed = false
  let broughtBack = false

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
    stored: false,
  }
  const entries = new Map<string, Entry>([[own.id, own]])
  let home: Entry = own
  const placed: Placed[] = []

  const changed = () => options.handleChange?.()

  // Where the head was, in room metres, and which way it faced, over the
  // last half minute.
  const track: { t: number; p: RoomPoint; yaw: number | null }[] = []
  const recorder = scene.onBeforeRenderObservable.add(() => {
    const p = head()
    if (p == null) return
    const t = wallMs()
    const last = track[track.length - 1]
    if (last != null && t - last.t < 50) return
    const f = options.facing?.()
    const pose = trackedPose(room, p, f ?? BABYLON.Vector3.Forward())
    track.push({
      t,
      p: { x: pose.x, y: pose.y, z: pose.z },
      yaw: f == null ? null : pose.yaw,
    })
    while (track.length > 0 && t - track[0].t > 30000) track.shift()
  })

  /** Which way the head faced at `time`: the nearest sample's. */
  const yawAt = (time: number): number | null => {
    let best: (typeof track)[number] | null = null
    for (const s of track)
      if (best == null || Math.abs(s.t - time) < Math.abs(best.t - time))
        best = s
    return best?.yaw ?? null
  }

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

  /** How sure the turn of a survey placed by GPS is, degrees (180: not at all). */
  const gpsTurn = (e: Entry): number =>
    fit != null && e.base?.origin != null
      ? Math.min(Math.hypot(e.base.yawSigma, fit.yawSigma), 180)
      : 180

  /** Survey → room: put back, else by GPS, else not known. */
  const placement = (e: Entry): Rigid | null =>
    e.inRoom ??
    (fit != null && reference != null && e.base != null
      ? surveyInRoom(e.base, fit, reference)
      : null)

  const found = (e: Entry): GeoFound =>
    e.own || e.turnKnown
      ? 'here'
      : e.controls.size > 0
      ? 'turning'
      : pinsOf(e).some((p) => p.shown)
      ? 'gps'
      : 'hidden'

  /** Put each of an entry's pins where its survey is now, with its doubt. */
  const layout = (e: Entry) => {
    const t = placement(e)
    const turnDoubt = e.own || e.turnKnown ? 0 : gpsTurn(e)
    const controls = [...e.controls.values()]
    for (const p of pinsOf(e)) {
      let show = t != null
      if (t != null && e.own) {
        p.sigma = 0
        p.sure = true
      } else if (t != null && e.controls.size > 0) {
        p.sure = true
        if (e.turnKnown || e.controls.has(p.marker.id)) {
          p.sigma = 0
        } else {
          // One marker put back: the others hang on a turn that only GPS knows.
          const arm = Math.min(
            ...controls.map((c) =>
              Math.hypot(c.survey.x - p.marker.at.x, c.survey.z - p.marker.at.z)
            )
          )
          p.sigma = arm * Math.min(turnDoubt, 90) * RAD
          show = turnDoubt < SHOW_YAW
        }
      } else if (t != null && fit != null && e.base != null) {
        p.sure = false
        p.sigma = surveyPointSigma(
          e.base,
          fit,
          p.marker.at,
          applyRigid(t, p.marker.at)
        )
        show = turnDoubt < SHOW_YAW && p.sigma < SHOW_SIGMA
      } else {
        show = false
      }
      if (!show || t == null) {
        p.shown = false
        p.pin.node.setEnabled(false)
        continue
      }
      const at = applyRigid(t, p.marker.at)
      p.pin.node.position.set(at.x, at.y, at.z)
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
    if (e.own) {
      if (e.markers.length === 0 && !e.stored) {
        e.survey = null
        return
      }
      e.survey = {
        ...(fit != null && reference != null
          ? surveyFromFit(e.id, fit, reference, made)
          : roughSurvey(e.id, made, rough ?? undefined)),
        markers: e.markers,
      }
      e.dirty = true
      return
    }
    const base = e.base
    if (base == null) return
    let s: GeoSurvey = base
    if (e.inRoom != null) {
      if (fit != null && reference != null) {
        // With the turn unknown, the marker put back is what is known.
        const control = e.turnKnown
          ? undefined
          : e.controls.values().next().value?.survey
        s = regeoSurvey(base, e.inRoom, fit, reference, {
          at: control,
          turn: e.turnKnown,
        })
      } else if (base.origin == null && rough != null) {
        const r = roughSurvey(base.id, base.made, {
          ...rough,
          at: applyRigid(invertRigid(e.inRoom), rough.at),
        })
        s = {
          ...base,
          origin: r.origin,
          yaw: r.yaw,
          sigma: r.sigma,
          yawSigma: r.yawSigma,
          centre: r.centre,
          visits: base.visits + 1,
        }
      }
      e.dirty = true
    }
    e.survey = { ...s, markers: e.markers }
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
    fit = fitFrame(pairs, { correlated: CORRELATED, headings })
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

  /** A kept survey too far from `here` (within `doubt` metres) to be in play. */
  const far = (s: GeoSurvey, here: LatLon, doubt: number) => {
    const where = surveyPlace(s)
    return where != null && groundDistance(here, where) > near + s.sigma + doubt
  }

  /**
   * Kept surveys come back once: those near the first fix, or every one if
   * there is no fix in time (to be found by putting markers back).
   */
  const bringBack = async () => {
    if (broughtBack) return
    broughtBack = true
    clearTimeout(waitTimer)
    let surveys: GeoSurvey[] = []
    try {
      surveys = await store.all()
    } catch (err) {
      sendDebug('geo', { store: 'read failed', error: String(err) })
    }
    if (disposed) return
    for (const s of surveys) {
      if (entries.has(s.id)) continue
      if (rough != null && far(s, rough.place, rough.accuracy)) continue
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
        stored: true,
      }
      entries.set(e.id, e)
      for (const m of e.markers) addPin(e, m)
      refresh(e)
      layout(e)
    }
    changed()
  }

  /** A first fix after every survey came back: drop the far ones nobody touched. */
  const prune = (here: LatLon, doubt: number) => {
    for (const e of [...entries.values()]) {
      if (e.own || e.base == null || e.controls.size > 0) continue
      if (!far(e.base, here, doubt)) continue
      for (const p of pinsOf(e)) {
        p.pin.dispose()
        placed.splice(placed.indexOf(p), 1)
      }
      entries.delete(e.id)
    }
  }

  const handleFix = (fix: GeoFix) => {
    if (disposed) return
    fixes++
    accuracy = fix.accuracy
    error = null
    // A fix measured a moment ago belongs with where the head was then; a
    // clock that disagrees by more than ten seconds is not trusted.
    const now = wallMs()
    const when = Math.abs(now - fix.time) < 10000 ? fix.time : now
    const at = headAt(when)
    const place: LatLon = { lat: fix.lat, lon: fix.lon }
    const first = rough == null
    if (at != null && (rough == null || fix.accuracy <= rough.accuracy)) {
      rough = { place, accuracy: fix.accuracy, at }
      if (fit == null) {
        refresh(own)
        saveSoon()
      }
    }
    if (reference == null) reference = place
    if (!broughtBack) void bringBack()
    else if (first && rough != null) prune(rough.place, rough.accuracy)
    if (fix.accuracy > worstFix || at == null) return changed()
    if (!keepPair(lastKept, { room: at, time: when })) return changed()
    if (lastKept != null)
      walked += Math.hypot(at.x - lastKept.room.x, at.z - lastKept.room.z)
    lastKept = { room: at, time: when }
    const g = toEnu(reference, fix)
    pairs.push({
      room: at,
      enu: { east: g.east, north: g.north },
      sigma: Math.max(fix.accuracy, 0.05),
    })
    const yaw = fix.heading == null ? null : yawAt(when)
    if (fix.heading != null && yaw != null) {
      headings.push({
        room: yaw,
        heading: fix.heading,
        sigma: fix.headingAccuracy ?? 10,
      })
      if (headings.length > 60) headings.shift()
    }
    // The headset's tracking drifts over a long walk: keep the recent part.
    if (pairs.length > 300) pairs.shift()
    refit()
  }

  const waitTimer = setTimeout(() => void bringBack(), waitForFix * 1000)
  const stop = source.start(handleFix, (reason) => {
    error = reason
    void bringBack()
    changed()
  })

  /** This session's own markers join a survey that is now snapped and turned. */
  const merge = (into: Entry) => {
    if (home !== own || into.inRoom == null) return
    const back = invertRigid(into.inRoom)
    const taken = new Set(into.markers.map((m) => m.label))
    let next = nextNumber(into.markers)
    for (const m of own.markers) {
      m.at = applyRigid(back, m.at)
      if (taken.has(m.label)) {
        m.label = String(next++)
        placed.find((p) => p.marker === m)?.pin.setLabel?.(m.label)
      }
      taken.add(m.label)
      into.markers.push(m)
    }
    for (const p of pinsOf(own)) p.survey = into.id
    own.markers = []
    if (own.stored) void store.delete(own.id).catch(() => {})
    own.stored = false
    own.survey = null
    own.dirty = false
    home = into
  }

  const save = async () => {
    for (const e of entries.values()) {
      if (!e.dirty || e.survey == null) continue
      e.dirty = false
      try {
        if (e.markers.length > 0) {
          await store.put({ ...e.survey, markers: e.markers })
          e.stored = true
        } else if (e.stored) {
          await store.delete(e.id)
          e.stored = false
        }
      } catch (err) {
        e.dirty = true
        sendDebug('geo', { store: 'write failed', error: String(err) })
      }
    }
  }

  const toFind = () =>
    [...entries.values()].filter((e) => {
      if (e.own || e.markers.length === 0) return false
      const f = found(e)
      return f === 'hidden' || f === 'turning'
    }).length

  const status = (): GeoStatus => ({
    source: source.name,
    fixes,
    accuracy,
    pairs: pairs.length,
    walked,
    yawSigma: fit?.yawSigma ?? null,
    sigma: fit?.sigma ?? null,
    surveys: [...entries.values()].filter((e) => e.markers.length > 0).length,
    toFind: toFind(),
    markers: placed.length,
    coarse: fit == null && rough != null && rough.accuracy > worstFix,
    error,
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
    get surveys() {
      const here = rough?.place ?? null
      return [...entries.values()]
        .filter((e) => e.markers.length > 0)
        .map((e): GeoSurveyInPlay => {
          const s = e.survey ?? e.base
          const where = !e.own && s != null ? surveyPlace(s) : null
          return {
            id: e.id,
            made: e.base?.made ?? made,
            own: e.own,
            found: found(e),
            markers: pinsOf(e),
            distance:
              here != null && where != null
                ? groundDistance(here, where)
                : null,
          }
        })
        .sort((a, b) => b.made - a.made)
    },
    place(point, label) {
      const at = local(point)
      const marker: GeoMarker = {
        id: newId(),
        label: label ?? String(nextNumber(placed.map((p) => p.marker))),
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
        const controls = [...e.controls.values()]
        e.inRoom = snapSurvey(controls, placement(e) ?? IDENTITY)
        let spread = 0
        for (const c of controls)
          spread = Math.max(
            spread,
            Math.hypot(
              c.survey.x - controls[0].survey.x,
              c.survey.z - controls[0].survey.z
            )
          )
        e.turnKnown = controls.length >= 2 && spread >= 0.5
        if (e.turnKnown) merge(e)
      }
      refresh(e)
      for (const x of entries.values()) layout(x)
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
      refresh(e)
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
    resetFit() {
      pairs.length = 0
      headings.length = 0
      lastKept = null
      walked = 0
      fit = null
      for (const e of entries.values()) layout(e)
      changed()
    },
    save,
    async dispose() {
      if (disposed) return
      if (saveTimer != null) clearTimeout(saveTimer)
      saveTimer = null
      clearTimeout(waitTimer)
      disposed = true
      stop()
      scene.onBeforeRenderObservable.remove(recorder)
      await save()
      for (const p of placed) p.pin.dispose()
      placed.length = 0
    },
  }
}
