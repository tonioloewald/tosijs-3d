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
