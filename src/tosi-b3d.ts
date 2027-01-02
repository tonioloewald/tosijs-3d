/*#
# b3d

The root 3D scene container. All other components (`b3dSun`, `b3dSkybox`, `b3dLoader`, etc.)
must be children of a `b3d` element.

## Demo

```js
import {
  b3d, b3dSun, b3dSkybox, b3dSphere, b3dLoader,
  b3dBiped, ualAnimationStates, assetUrl, b3dButton, b3dLight, b3dWater, b3dReflections, b3dCollisions,
  b3dAmbient, gameController, inputFocus, toggle3d, slider3d,
} from 'tosijs-3d'
import { demoLoadout } from 'tosijs-3d/demo-utils'
import { tosi, elements } from 'tosijs'
const { div, span } = elements

const { demo } = tosi({
  demo: {
    showColliders: false,
    time: 19,
    // Drag this UP to flood the scene and walk your biped under. The fog closes in and the
    // bubbles ramp in with the depth — neither of them switches on at the surface.
    waterLevel: -0.2,
  },
})

const scene = '/test-3.glb'
// A Quaternius UAL rig — 1.83 m, feet at the origin, 27 curated clips off the
// CDN (the full library is 120 clips and 20 MB). A person is 1.8 m here, and
// the movement constants are tuned for one.
const person = assetUrl('quaternius/UAL1_core.glb', 5)

// Your loadout: a button on the system bar opens it under the bar, with your
// bag beside it (see inventory-box).
const loadout = demoLoadout()

const formatTime = (v) => {
  const h = Math.floor(v)
  const m = Math.round((v % 1) * 60)
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`
}

preview.append(
  b3d(
    // gamepad: on-screen glass gamepad wired into the input system. XR is on by
    // default — Enter VR drives the same player biped through the unified input
    // spine (XR controllers → bipedMapping), chase-followed by the XR rig.
    {
      glowLayerIntensity: 1,
      gamepad: true,
      scenePanel: () => [
        toggle3d({ label: 'show colliders', value: demo.showColliders }),
        slider3d({ label: 'time of day', value: demo.time, min: 0, max: 24, step: 0.1 }),
        slider3d({ label: 'water level', value: demo.waterLevel, min: -1, max: 4, step: 0.1 }),
      ],
    },
    b3dSun({ shadowTextureSize: 2048, activeDistance: 20 }),
    b3dSkybox({ timeOfDay: demo.time, realtimeScale: 100, latitude: 30, moonIntensity: 1.5 }),
    b3dSphere({ meshName: 'ref-sphere', diameter: 1, y: 1, x: -3, z: -3, color: '#aaaaaa' }),
    b3dLoader({ url: scene }),
    inputFocus(
      gameController(),
      b3dBiped({ url: person, animationStates: ualAnimationStates(), x: 5, ry: 135, player: true, cameraType: 'follow', initialState: 'idle' }),
    ),
    b3dBiped({ url: person, animationStates: ualAnimationStates(), x: -4, z: 3, ry: 45, initialState: 'idle' }),
    b3dBiped({ url: person, animationStates: ualAnimationStates(), x: 3, z: -2, initialState: 'dance' }),
    b3dLight({ y: 1, z: 0.5, intensity: 0.2, diffuse: '#8080ff' }),
    b3dWater({ y: demo.waterLevel, twoSided: true, waterSize: 1024 }),
    // ABOVE the surface: leaves tumbling on the breeze — two-sided quads that flip and blow,
    // not dust. Raise the water level (scene panel) and they fade as you submerge.
    b3dAmbient({ preset: 'leaves', where: 'above', radius: 10, windX: 1.5 }),
    // BELOW it: plankton hanging in the light (motes) and bubbles rising. Both arrive AS the
    // water does — emission ramps with depth rather than switching on at the plane. The motes
    // are tinted dark green so they read as plankton and DON'T blur together with the bright
    // silvery bubbles.
    b3dAmbient({ preset: 'motes', where: 'underwater', radius: 8, color: '#3c5238' }),
    b3dAmbient({ preset: 'bubbles', where: 'underwater', radius: 8 }),
    b3dReflections(),
    b3dCollisions({ debug: demo.showColliders }),
    ...loadout.panels()
  ),
  div(
    { class: 'debug-panel' },
    span({
      class: 'time-display',
      bind: {
        value: demo.time,
        binding: (el, v) => { el.textContent = formatTime(v) },
      },
    })
  )
)

setInterval(() => {
  const skybox = document.querySelector('tosi-b3d-skybox')
  if (skybox) demo.time.value = skybox.timeOfDay
}, 1000)
```
```css
.preview { display: flex; flex-direction: column; height: 100%; }
tosi-b3d { flex: 1; min-height: 0; width: 100%; }
.debug-panel {
  display: flex;
  flex-direction: column;
  gap: 16px;
  padding: 8px 20px;
  background: rgba(0, 0, 0, 0.6);
  color: #fff;
  border-radius: 6px;
  font-size: 14px;
}
.debug-panel label {
  display: flex;
  align-items: center;
  gap: 4px;
}
.time-display {
  font-family: ui-monospace, monospace;
}
```

## Demo — pause, start screens, and the VR entry gesture

```js
import { b3d, b3dBox, b3dSphere, label3d, button3d, select3d, sceneDelta } from 'tosijs-3d'
import { demoStage } from 'tosijs-3d/demo-utils'
import { tosi } from 'tosijs'

const demo = tosi({ pauseDemo: { state: 'paused since load', spin: 'medium' } })
// DEGREES per second — `ry` is degrees (see AbstractMesh). `medium` is one
// revolution every two seconds.
const RATE = { slow: 60, medium: 180, fast: 420 }

// `glow` is self-illumination as a fraction of `color`; `glowLayerIntensity` on
// the scene is what makes it bloom past the edges. Both, or it just looks pale.
const cube = b3dBox({ meshName: 'spinner', size: 1.4, y: 0.9, color: '#a8382c', glow: 0.26 })
const moon = b3dSphere({ meshName: 'moon', diameter: 0.5, y: 1.6, color: '#f2d98a', glow: 0.7, glowColor: '#ffd34d' })

const scene = b3d(
  {
    startPaused: true,
    // Pause when the tab goes to the background (off by default): switch to
    // another tab and come back.
    pauseWhenHidden: 'on',
    frameRate: 60,
    glowLayerIntensity: 0.5,
    // Replace the built-in rows. `resume` is handed in: whatever you build has
    // to be able to let the player back in.
    pausePanel: (host, resume) => [
      label3d({ text: 'PAUSED', bold: true }),
      button3d({ label: 'Continue', handleClick: resume }),
    ],
    // The SAME control, in the settings panel — so you can change the speed while it
    // is RUNNING and watch it change, instead of only while it is frozen. Both
    // panels bind the one `demo.pauseDemo.spin` value, so they never disagree.
    scenePanel: () => [
      select3d({
        label: 'spin',
        value: demo.pauseDemo.spin,
        options: ['slow', 'medium', 'fast'],
      }),
    ],
    update: (host) => {
      // Never runs while paused — that is the point. The cube freezing IS the
      // demo, so leave the readout to the events below.
      const rate = RATE[demo.pauseDemo.spin.valueOf()] ?? RATE.medium
      // `ry`, not `mesh.rotation.y` — AbstractMesh writes a rotationQuaternion
      // from rx/ry/rz every frame, so a euler write is silently overwritten.
      cube.ry += rate * host.frameDelta
    },
    sceneCreated(el) {
      // THE HONEST TEST. The cube stops because `update` isn't called — easy,
      // and it would look identical if pause did nothing but skip that one
      // callback. The moon flies on the RENDER OBSERVABLE off `sceneDelta`,
      // which a pause also has to hold. If pause is real, BOTH freeze.
      let t = 0
      el.scene.registerBeforeRender(() => {
        t += sceneDelta(el.scene)
        moon.x = Math.cos(t) * 3.2
        moon.y = 1.6 + Math.sin(t * 2) * 0.5
        moon.z = Math.sin(t) * 3.2
      })
    },
  },
  ...demoStage({ texture: '/tosi-warhol-testgrid.svg', size: 40, timeOfDay: 11 }),
  cube,
  moon
)

// Both events carry what a game needs to react: `reason` distinguishes "the
// player asked" from "the tab went away".
scene.addEventListener('pause', (e) => {
  demo.pauseDemo.state = `paused (${e.detail.reason})`
})
scene.addEventListener('resume', () => {
  demo.pauseDemo.state = 'running'
})
// Orientation comes from the VIEWPORT, so it works where screen.orientation
// doesn't — rotate a phone, or make the window taller than it is wide.
scene.addEventListener('orientation', (e) => {
  demo.pauseDemo.state = `${e.detail.orientation} ${e.detail.width}x${e.detail.height}`
})

const readout = document.createElement('div')
readout.style.cssText = 'font: 13px ui-monospace, monospace; padding: 6px'
demo.pauseDemo.state.observe(() => {
  readout.textContent = `state: ${demo.pauseDemo.state.valueOf()}   ·   scene.paused: ${scene.paused}`
})
readout.textContent = 'state: paused since load'

const bar = document.createElement('div')
bar.style.cssText = 'display: flex; gap: 8px; padding: 6px'
for (const [label, fn] of [
  ['pause()', () => scene.pause('user')],
  ['resume()', () => scene.resume()],
  ['togglePause()', () => scene.togglePause()],
]) {
  const b = document.createElement('button')
  b.textContent = label
  b.onclick = fn
  bar.append(b)
}

preview.append(scene, readout, bar)
```

> **⚠️ EXPERIMENTAL.** The flat behaviour above is verified; the VR half — the
> Continue tap carrying a user gesture into `enterXRAsync`, and taking the
> headset off pausing — has not been through a headset yet. That's the half the
> feature is *for*, so treat these attributes as unsettled until it has.

A second, deliberately small scene. It starts paused with its own panel, so the
first thing you see is a Start screen; backgrounding the tab pauses it again.

The reason this shape matters is not tidiness. **`enterXRAsync` requires a user
gesture** — a scene cannot enter VR on load, the browser refuses. So "come up
paused, put the headset on, press Continue" is the only arrangement that
reliably enters VR. `enterXrOnResume` closes the loop: set it on the scene above
and the button changes to "Continue in VR" on a device that has it. Leaving VR
pauses every scene: entering unpauses, so leaving is its inverse.

## Usage

```javascript
import { b3d, b3dSun, b3dSkybox, b3dLoader, b3dWater } from 'tosijs-3d'

document.body.append(
  b3d(
    { glowLayerIntensity: 1 },
    b3dSun(),
    b3dSkybox({ timeOfDay: 12 }),
    b3dLoader({ url: '/scene.glb' }),
    b3dWater({ y: -0.2 })
  )
)
```

## Attributes

| Attribute | Default | Description |
|-----------|---------|-------------|
| `glowLayerIntensity` | `0` | Glow effect intensity (0 = off) |
| `clearColor` | `''` | The colour behind everything (`'#000'` for space); empty keeps Babylon's default |
| `frameRate` | `30` | Target frame rate |
| `timeScale` | `1` | How fast simulation time runs against wall time: `1` is real time, `0.25` slow motion, `0` stops the simulation while the scene keeps rendering. Everything integrating with `sceneDelta` scales, and so do Babylon's animation groups and particles (times any `animationTimeScale` or `updateSpeed` the app set); anything that must not slow (UI animation, a countdown in wall seconds) reads `realDt` from the frame package |
| `quality` | `'auto'` | Device tier. `'auto'` follows the measured or cached device profile (and probes in the background on a first visit); `'low'`, `'medium'` or `'high'` force one. Drives the `auto` defaults of shadows, reflections, terrain and render scaling. See [[b3d-quality]] |
| `pixelRatio` | `0` | Device pixels per CSS pixel, flat. `0` is auto: the display's own ratio, capped by the device tier (high 2, medium 1.5, low 1). A positive value is an explicit cap and wins: `1` renders at CSS resolution, `2` full Retina, `0.75` below CSS for speed. Ignored in a headset |
| `groundDetail` | `'auto'` | The ground shader's form: `full`, `lite` (three noise samples a pixel for eight, for a GPU that cannot afford the full one), or `auto` (from the device tier: lite on the low tier, and in a headset on the medium one) |
| `rumbleStrength` | `1` | How hard the player's pad or controllers buzz (`rumble()`); `0` is off. See [rumble](/rumble/) |
| `ssao` | `'off'` | Ambient occlusion: `'off'`, `'auto'` (follows the device tier, and stays off in a headset) or `'on'`. Off by default because it is a cost a scene should choose. See [[b3d-ssao]] |
| `ssaoMethod` | `'projected'` | `'projected'` computes occlusion once and every material looks it up by world position, so it works flat and in a headset. `'screen'` is Babylon's post-process, flat only |
| `ssaoStrength` | `1` | How dark a fully occluded crease gets |
| `ssaoRadius` | `2` | Metres a surface looks for something occluding it |
| `ssaoRate` | `30` | Projected only: redraws per second (`0` = every frame) |
| `windSpeed` | `0` | The scene's one wind, in m/s, read by clouds, water and ambient effects (see [[wind]]). `0` means no scene wind; a child's own wind attributes win where they are set |
| `windBearingDeg` | `0` | Where the wind is going, north-up and clockwise. `0` blows toward +Z |
| `windGust` | `0` | Gust size as a fraction of `windSpeed`. `0` is dead steady |
| `startPaused` | `false` | Come up paused, showing the pause panel (the "press Start" shape) |
| `pauseWhenHidden` | `'off'` | `'on'`: pause when the tab or window goes to the background. Off, a scene carries on when you come back (a hidden tab draws nothing meanwhile, and the first frame back steps at most 0.1 s), so a page of scenes does not come back to a pause panel on each |
| `enterXrOnResume` | `'off'` | `'on'`: resuming enters immersive VR where the device supports it. The Continue tap is the user gesture `enterXRAsync` requires |
| `reseatFreeze` | `'on'` | Freeze the clock while the re-seat dialog is up. Set `'off'` for a networked world, which cannot stop the other players; the dialog still gates your own input |
| `no-xr` | `false` | Suppress the automatic Enter-VR button (WebXR is offered by default when an immersive-vr session is supported) |
| `xrPassthrough` | `'off'` | `'on'`: Enter VR starts an AR session where the device has one (passthrough: your room behind the scene, no sky, no floor grid and no `b3dGround`, which is still there to stand on; a mesh with `metadata.b3dBackdrop` is left out too, and a ground given `metadata.b3dBackdrop = false` is kept; transparent clear colour); elsewhere it enters VR. `'offer'`: where the device has both, the bar's VR button is a menu (VR, Passthrough), a sub-ring in the system ring; where it has one, the button enters it. In AR you are scaled to the scene: you arrive with what the flat view showed a step ahead (`xrFrame(centre, radius)` frames something else), one grip drags the scene, both resize and turn it, and the sticks walk at your scale. `passthrough` is true during such a session, `xrSupport` says which sessions the device offers, and the scene dispatches `xrenter` (`detail.passthrough`) and `xrexit` around every session. Read on entering |
| `xrAnchors` | `'off'` | `'on'` asks the session for WebXR anchors (optional, so a browser without them still enters), for `pinInRoom(point)`: a node pinned to that place in the real room, which stays there however you are moved or scaled. Read on entering a session |
| `xrLayoutWide` | `0` | In a headset: how wide the rectangle a page's panels are laid out in is, in degrees all the way across (see [system panels](/b3d-panel/)). `0` is auto: as wide as the person's view less a margin (about 82° on a Quest 3). An editor with a column of panels each side might ask for `100` or more; wider than the view, its outer columns are reached by turning the head |
| `barMax` | `0` | The most buttons the system bar shows. `0` is auto: as many as fit (the canvas's width flat, the view's in a headset). Past it, the rest are under a **More** button as a list, bar menus as its submenus (see [system bar](/system-bar/)). `5` is a native tab bar's rule |
| `xrMultiview` | `'off'` | ⚠️ Experimental, not working: `'on'` asks for both eyes in one pass (WebXR layers). On a Quest 3 it gave a blank view, and water and sky do not handle multiview |
| `xrRenderScale` | `0` | In a headset: the fraction of each eye's width and height drawn. `0` is auto (from the device tier: 0.67 on the low tier). Engine hardware scaling does not reach a headset; this does. Read on entering a session |
| `xrFoveation` | `-1` | In a headset: fixed foveation, 0-1. `-1` is auto (low tier 1, medium 0.5, high 0). Read on entering a session |
| `xrGrid` | `'auto'` | The reference grid on the floor in an immersive session. `'auto'` shows it for the built-in free-fly rig and hides it when a player entity drives the rig or you supply your own `setupXr`; `'on'` and `'off'` force it |
| `xrReticle` | `'off'` | `'on'` shows the head-locked face crosshair (a pin target, e.g. for a tracking weapon) |
| `flatUi` | `'scene'` | Where the flat view's own controls are drawn. `'scene'`: in the scene (the system bar, settings panel and pause), the same UI a headset gets. `'dom'`: HTML corner buttons, settings panel and pause (where `::part(...)` styling of them shows). Any other value warns once and means `'scene'` |
| `scenePanelOpen` | `false` | Start with the settings panel open instead of closed behind the owl |
| `panelIcon` | `''` | The settings button's icon on the system bar (an `svgIcons` name), named by `panelTitle`; `''` is the owl. For a page whose panel is its main tool (the character builder's body) |
| `panelTitle` | `''` | The settings panel's name, drawn in its title bar beside the move and close glyphs (so it costs the panel no row) |
| `agent` | `''` | What an agent may do with this scene through its tools (`b3d_<scene>_…` on WebMCP and `window.b3dAgent`; see [agents](/b3d-agent/)). `''` follows the page (`enableSceneAgents`; closed by default), `'read'` offers the read tools, `'on'` everything, `'off'` nothing |
| `panelSections` | `'fold'` | How collapsible sections in the settings panel present: `'fold'` (headers you open and close, one open at a time: opening one closes the others), `'folds'` (several may be open) or `'tabs'` (file tabs, one section at a time). A `label3d({ collapsible: true, level: 2 })` is a sub-section that folds inside its section or tab |
| `panelPause` | `'on'` | The Pause button on the settings panel's icon bar; `'off'` leaves it out, for a page whose own play and pause (a clip's) it would be confused with. The pause panel and `pause()` still work |
| `stats` | `false` | Add a Perf Stats section to the settings panel, flat and in a headset. `#perf` or `#debug` (or `?perf`, `?debug`) in the page URL, or calling `showB3dStats()`, shows it on every scene |
| `gamepad` | absent | When present, mount the on-screen glass gamepad wired into the input system. Bare/`true` = the default layout (everything but the d-pad); a value like `"a,b,left_stick"` selects controls, and naming `view` or `menu` also puts them on the headset's system bar. A plain property, read once at setup |
| `gamepadScale` | `1` | Scale factor for the glass gamepad clusters |
| `gamepadFade` | `'on'` | `'off'` keeps the glass gamepad visible instead of fading it once a key is pressed or a hardware pad is used (the pointer never fades it) |
| `minElevation` / `maxElevation` | `5` / `70` | Default orbit-camera elevation limits (degrees above the horizon) |
| `minDistance` / `maxDistance` | `2` / `50` | Default orbit-camera zoom limits |

## Callbacks

Set these in the `b3d()` config.

| Property | Called |
|----------|--------|
| `sceneCreated(el)` | once the engine and scene exist: set up a camera here |
| `update(el)` | every frame the simulation runs (never while paused) |
| `scenePanel(el)` | returns the settings panel's widgets, drawn flat and in a headset from the same list; rebuilt each time it opens, and `refreshScenePanel()` updates an open one |
| `panelActions(el)` | returns buttons for the settings panel's icon bar (`iconBar3d` items: undo, redo…), at its right end after the diagnostics |
| `pausePanel(el, resume)` | returns the pause panel's rows in place of the default title and Continue button; `resume` lets the player back in |
| `setupXr(el)` | replaces the built-in WebXR setup and Enter-VR button with your own |

## Resizing

Panels are drawn at a size that fits the view. When the scene changes size, the
open settings panel is rebuilt once the resize settles, and the element
dispatches `resizeend`. A system panel whose height follows the view rebuilds on
it, capped by `el.panelRoom(panelEl)` (the height left under its top):

```javascript
const svg = () => panel3d({ width: 300, height: 'fit', maxHeight: Math.min(640, scene.panelRoom(panelEl)) }, ...rows)
scene.addEventListener('resizeend', () => { panelEl.svg = svg() })
```

## Loading

The spinner shows until the scene is built: its files loaded, its shaders
ready, its terrain streamed in, and every child that holds it up
(`el.holdLoading('city')` returns the release; `<tosi-b3d-city>` and
`<tosi-b3d-library>` do) finished, for at most 20 seconds. A page that loads its own
content after that (models, a body, a terrain) holds it up with
`el.setLoading('loading the body…')`, which shows the spinner with the
message below it; `setLoading(true)` is the spinner alone, `setLoading(false)`
lets it go, and `{ spin: false }` shows a message without the spinner (a load
that failed).

Nothing is heard before the scene is shown: the effect voices and Babylon's
own sounds are silent until it first appears.

When it first appears the element dispatches `shown` (and `shown`, the
property, is true from then on), so a page that kept a picture in its place
until then (a poster) knows when to let it go:

```javascript
scene.addEventListener('shown', () => poster.remove(), { once: true })
```
*/
/*{ "parent": "core", "order": 10 }*/

import { Component, elements, updates } from 'tosijs'
import * as BABYLON from '@babylonjs/core'
import { holdEffectAudio } from './effect-audio.js'
import { sharedMute } from './shared-mute.js'
import * as GUI from '@babylonjs/gui'
import { GridMaterial } from '@babylonjs/materials'
// eslint-disable-next-line @typescript-eslint/ban-ts-comment
/** @ts-ignore: an optional peer (see babylon-optional). */
import '@babylonjs/loaders'
import type { GUI3DManager } from './babylon-optional.js'
import { touchOrbit } from './touch-orbit.js'
import { xrControllers, type TosiXRControllerMap } from './gamepad.js'
import {
  pinchState,
  pinchStep,
  pressState,
  pressStep,
} from './radial-layout.js'
import { mergeGamepads, type VirtualGamepad } from './virtual-gamepad.js'
import { holdMenusOn } from './hold-menus.js'
import { barMenu, type BarMenuOption } from './bar-menu.js'
import {
  notificationCenter,
  type NotificationSpec,
  type PostedNotification,
} from './notifications.js'
import { toastLayer, type ToastLayer } from './notification-layer.js'
import { watchSceneNav, whenSessionGranted } from './scene-nav.js'
import {
  RADIAL_DWELL_MS,
  RadialHost,
  type DpadAction,
  type DpadDirection,
  type HoldAction,
  type MeshHoldAction,
  type RadialHold,
  type RadialMenuOptions,
} from './radial-host.js'
import {
  oneMotor,
  rumbleEffect,
  rumblePads,
  type RumbleEffect,
  type RumbleName,
} from './rumble.js'
import {
  activeTextField,
  keyboardShowing,
  releaseTextFocus,
  setKeyboardHeadset,
} from './keyboard.js'
import {
  fitPanel,
  panel3d,
  titled3d,
  button3d,
  iconBar3d,
  label3d,
  textBlock3d,
  foldSections,
  type Widget3d,
  type IconBarItem,
} from './widgets3d.js'
import { handlerOf } from './handler-of.js'
import {
  controlTools,
  panelTools,
  sceneTools,
  registerAgentScene,
  sceneEntities,
  syncAgents,
  type SceneAgentHost,
  type AgentExposure,
  type B3dAgentTool,
} from './b3d-agent.js'
import { controlTree, type ControlNode } from './widget-semantics.js'
import { padNavigator, type PadNavigator } from './pad-ui.js'
import { createFocusPulse } from './gamepad-focus.js'
import {
  HardwareGamepadSource,
  padMenuOwns,
  padUiOwns,
} from './hardware-gamepad.js'
import { ariaMirror, modalFocusTarget, type AriaMirror } from './aria-mirror.js'
import { describeScene } from './scene-description.js'
import { watchSceneChecklist } from './b3d-checklist.js'
import { panelFitWidth } from './widgets3d-layout.js'
import { w3dTheme } from './w3d-theme.js'
import type { Medium } from './medium.js'
import { SvgTexture, svgTextureCost } from './svg-texture.js'
import { debugSink, sendDebug } from './debug-sink.js'
import { frameProfile } from './frame-profile.js'
import { b3dSvgPlane, type B3dSvgPlane } from './b3d-svg-plane.js'
import { createMakers, type Makers } from './make-mesh.js'
import {
  openPopup,
  screenRoomOn,
  type PopupSurface,
  type PopupSurfaceOptions,
} from './popup-surface.js'
import {
  cameraIsAttached,
  isNoCollide,
  insideCarrier,
  isOff,
  markUiMesh,
  aimingPointer,
  pressWithEitherHand,
  type XrHand,
  replaceKeepingLayers,
  refuseOwnAncestor,
  refuseOwnAncestors,
} from './b3d-utils.js'
import { NO_WIND, gustAt, windFromPolar, type Wind } from './wind.js'
import {
  CALM,
  weatherAt as composeWeather,
  type WeatherCell,
  type WeatherSample,
} from './weather.js'
import { faceViewer } from './dialog-placement.js'
import { attachSceneLayer, type PopupOwner } from './panel-layer.js'
import {
  XR_LAYOUT_MARGIN_DEG,
  angularHeight,
  bandOrbit,
  clampOrbit,
  orbitCentre,
  orbitFromAim,
  seatForCentre,
  hangUnder,
  clearOfBar,
  xrBarElevation,
  xrLayoutRect,
  xrBottomDrop,
  xrLayoutSeat,
  XR_BAR_NOTICE_DEG,
  orbitPosition,
  type Orbit,
} from './panel-orbit.js'
import { iconExists, svgIcons } from './svg-icons.js'
import {
  systemBar,
  BAR_HEIGHT,
  BAR_BUTTON,
  BAR_GAP,
  BAR_PAD,
  ATTENTION_FILL,
  barShows,
  type SystemBar,
  type SystemBarOptions,
} from './system-bar.js'
import { RADIAL_SIZE, type RadialItem } from './radial-menu.js'
import { CombatWorld } from './destroyable.js'
import { b3dGamepad } from './glass-gamepad.js'
import { XrGamepadSource } from './xr-gamepad.js'
import { XrFrames, EntityFrame } from './xr-frames.js'
import {
  attachFramePanel,
  panelPresses,
  pickPanelLayers,
  pointerClaimedByPanel,
  presentationSpec,
  screenAnchorDragged,
  markScreenAnchorDragged,
  placeholderPanelSvg,
  setPanelsHidden,
  opacityWeightedGlow,
  panelLayerScene,
  type FramePanelSpec,
  type ScreenAnchor,
  type ScreenLength,
  xrPointerOptions,
} from './frame-panel.js'
import { attachEdgeTab, eyeViews, headView } from './edge-tab-babylon.js'
import { tangentBounds, type TangentBounds } from './edge-tab.js'
import { onViewComfort, viewComfort } from './view-comfort.js'
import {
  openViewComfortEditor,
  type ViewComfortEditor,
} from './view-comfort-editor.js'
import { roomAnchors, type RoomAnchors, type RoomPin } from './room-anchor.js'
import { runProbe, hydrateProfileFromCache } from './b3d-probe.js'
import {
  compositeFog,
  approachFog,
  type FogState,
  type FogLayer,
} from './atmosphere.js'
import {
  setQuality,
  qualityBudgets,
  onQualityChange,
  effectiveTier,
  renderScalingLevel,
  type QualitySetting,
} from './b3d-quality.js'
import { SsaoController, ssaoActive, type SsaoSetting } from './b3d-ssao.js'
import { ProjectedAoController } from './b3d-ssao-projected.js'
import { reticleSvg } from './dial-art.js'
import {
  costSweep,
  formatRuns,
  formatSweep,
  recordRun,
  type SweepRow,
  type SweepRun,
} from './cost-sweep.js'
import { nearFirst } from './draw-order.js'
import {
  frameViewer,
  grabOne,
  grabTwo,
  roomToWorld,
  sameViewer,
  worldToRoom,
  type XrVec,
  type XrViewer,
} from './xr-grab.js'
import {
  setBiomeLite,
  biomeLite,
  setBiomeComputedNoise,
  biomeComputedNoise,
} from './biome-plugin.js'
const SWEEP_KEY = 'tosi-b3d-cost-sweep'
import {
  allocateAmbient,
  ratchetPool,
  recoverPool,
  type AmbientEffect,
} from './ambient-budget.js'
import { realNow, wallDate, wallMs } from './clock.js'

const { canvas, div, span, slot, button } = elements

// Site-wide opt-in for the 📊 perf overlay: a host (the doc site) calls
// `showB3dStats()` once so the toggle appears on EVERY scene without a per-scene
// attribute or a URL flag. Library consumers leave it off — their scenes stay
// uncluttered unless they set `stats` or add `#perf`.
// Canvases whose context our teardown lost on purpose (`loseContextOnDispose`).
const releasedCanvases = new WeakSet<HTMLCanvasElement>()

let _statsGlobal = false
export const showB3dStats = (on = true): void => {
  _statsGlobal = on
}

// Whether the 📊 toggle should be revealed on a given scene. True when the host
// enabled it site-wide, OR `#perf` / `#debug` (or the `?perf` / `?debug` query
// form) is in the page URL — so it's reachable on a device with no console (the
// whole reason this exists). The HASH form is preferred: it survives the
// doc-browser's client-side navigation (a query string can be dropped when the
// SPA rewrites the URL between docs) and never hits the server. Guarded for
// non-browser contexts (SSR/tests).
const perfDebugEnabled = (): boolean => {
  if (_statsGlobal) return true
  if (typeof window === 'undefined' || !window.location) return false
  const { search, hash } = window.location
  return /(^|[?&])(perf|debug)\b/.test(search) || /\b(perf|debug)\b/.test(hash)
}

/**
 * A contributor to the Perf Stats panel (see `B3d.addDebugSource`). The panel is
 * dual-presence — flat overlay AND in-headset — which is the whole point: there's no
 * console in VR, and VR is where the frame budget is tightest.
 */
export type DebugPanelSource = {
  /** Short header, e.g. `'terrain'`. */
  name: string
  /** Called on every refresh — return LIVE values, not a snapshot. */
  lines: () => string[]
  /** Rendered as buttons. This is how you toggle a profiler on from inside a headset. */
  actions?: Array<{
    label: string | (() => string)
    handleClick?: () => void
  }>
  /** Icon for this source's toggle in the panel's debug icon-bar (an `iconGlyph`
   * name — see [[svg-icons]]). Defaults to `'bug'`. */
  icon?: string
  /**
   * Has this source nothing to report right now?
   *
   * Its icon is DIMMED when true, so the bar says "nothing here" without being
   * pressed. Tonio: "The errors popup should be dimmed unless it has errors to
   * report." A diagnostic you must open to discover is empty costs something
   * every time you check it — and in a headset, where that bar is the only
   * console there is, you check constantly.
   *
   * Absent means "always lit", which is right for a readout that is always
   * saying something: the crowd's figure count, the perf stats.
   */
  quiet?: () => boolean
}

/**
 * The per-frame package handed to update callbacks and published on the scene.
 *
 * One object rather than a growing argument list, so adding a field later is
 * additive for every consumer instead of a signature change.
 */
export interface FrameInfo {
  /** SIM seconds since the last frame — scaled by `timeScale`, 0 when paused.
   * This is the one to integrate motion with. */
  dt: number
  /** WALL-CLOCK seconds since the last frame. Ignores `timeScale` and pause —
   * for UI animation, spinners, anything that must not slow with the world. */
  realDt: number
  /** Sim seconds since the scene started. Does not advance while paused. */
  elapsed: number
  /** Wall-clock seconds since the scene started. Always advances. */
  realElapsed: number
  /** Current `timeScale`. */
  scale: number
  /** Is the world stopped (paused or frozen)? `dt` is 0 when true. */
  paused: boolean
  /** Frames rendered since the scene started. */
  frame: number
}

export type SceneAdditionHandler = (additions: SceneAdditions) => void

export type SceneAdditions = {
  meshes?: BABYLON.AbstractMesh[]
  lights?: BABYLON.Light[]
}

/** Radar alignment — matches the HUD's `TraceKind` so a blip's faction maps
 * straight to a radar-trace colour/template. Extend freely; these are the seed. */
export type RadarFaction = 'friendly' | 'neutral' | 'hostile' | 'waypoint'

/** Anything detectable on radar — a target, the player's own missile, a waypoint.
 * A radar platform (e.g. the aircraft HUD) enumerates `B3d.radarBlips`, gates each
 * by its `radarProfile` against the platform's range, and plots the survivors. */
export interface RadarBlip {
  /** Detectability multiplier: 1 = detectable at the platform's nominal range,
   * 2 = out to 2× range, 0.05 = very stealthy; NEGATIVE = always detectable
   * regardless of range (e.g. waypoints). */
  radarProfile: number
  faction: RadarFaction
  /** Current world position (floating-origin-corrected), or null if not yet placed
   * (mesh still loading, etc.) — the platform skips a null. */
  radarPosition(): { x: number; y: number; z: number } | null
  /** The mesh a homing weapon should chase when this blip is locked, or null (a
   * positional-only blip like a waypoint — a missile fired at it goes ballistic). */
  radarMesh(): BABYLON.AbstractMesh | null
}

// An NPC nameplate: an entity-pinned frame + a gaze-revealed panel on it.
type Nameplate = {
  ef: EntityFrame
  panel: {
    update: (ctx?: { firstPerson?: boolean }) => void
    dispose: () => void
    readonly mesh: BABYLON.Mesh
    readonly drawn: BABYLON.Mesh
    readonly debug: {
      reveal: number
      cosine: number
      distance: number
      updates: number
      camera: string
    }
  }
}

type B3dCallback =
  | ((element: B3d, BABYLON: typeof import('@babylonjs/core')) => void)
  | ((element: B3d, BABYLON: typeof import('@babylonjs/core')) => Promise<void>)

const noop = () => {}
const noopRefresh = () => {}
/** A system-bar entry that is a button, not a panel: what it does. */
const barAct = (el: Element): (() => void) | null => {
  const f = (el as { whenPressed?: unknown }).whenPressed
  return typeof f === 'function' ? (f as () => void) : null
}
// The system bar in a headset: ahead, in view (panel-orbit's xrBarElevation).
// Its panels (settings, inventory) open under it.
// Babylon's audio engine is one per page: every loading scene shares one mute.
const babylonAudio = () =>
  (BABYLON.AbstractEngine as any).audioEngine as
    | { getGlobalVolume(): number; setGlobalVolume(v: number): void }
    | null
    | undefined
const muteBabylonAudio = sharedMute(
  () => babylonAudio()?.getGlobalVolume() ?? 1,
  (v) => babylonAudio()?.setGlobalVolume(v)
)

/** How long D-pad up is held to turn the gamepad UI mode on or off (ms). */
const PAD_UI_HOLD_MS = 600
/** Flat, where a panel opened from the system bar starts: under the bar. */
const UNDER_BAR = 8 + BAR_HEIGHT + 8
/** The icons of the scene's own bar buttons, for their rows under More. */
const ROW_ICON: Record<string, string> = {
  scenePanelGear: 'tosiXr',
  enterVrButton: 'xrColor',
  fullscreenButton: 'maximize',
  Settings: 'tosiXr',
  'Exit VR': 'logOut',
  View: 'copy',
  Menu: 'menu',
}
const XR_BAR_DISTANCE = 1.4
/** The headset bar's metres per unit of its drawing. */
const XR_BAR_UNIT = 0.0022
/*
How far under the bar a bar menu's notch tip is, CSS px flat; in a headset it
touches. The list's frame is a notch lower (bar-menu's NOTCH, 6 units), so it
is closer to the bar than any panel may be: 7 px flat against a panel's 8;
in a headset about 0.35° against the 0.5° a panel is kept clear of the bar.
*/
const MENU_GAP = 1
/** A system panel's scale in a headset: metres per viewBox unit at 1.4 m. */
const XR_PANEL_K = 0.0018

/** A registered fog contributor: underwater, cloud, space… (see atmosphere.ts). */
type FogContributor = () => FogLayer | null

/** One debug source's live <text> nodes, so the panel can update without rebuilding. */
/** What `panel3d` hangs on its root for one-call popups — see widgets3d. */
type PanelPopup = (
  config: { title?: string; width?: number; handleClose?: () => void },
  ...items: Widget3d[]
) => { close: () => void }

type LiveDebugRow = {
  /** Push the source's current lines into its text block (re-wraps at the last width). */
  update: (lines: string[]) => void
  lines: () => string[]
}

// Read-only local axes reused by the per-frame XR loops (getDirectionToRef
// reads but never mutates them), so we never allocate a Vector3 per frame.
const XR_FORWARD = new BABYLON.Vector3(0, 0, 1)
const XR_RIGHT = new BABYLON.Vector3(1, 0, 0)

/*
A CONTROLLER RAY PICKS THE UI LAYERS FIRST.

Babylon's XR pointer selection picks the world and its own default utility
layer, and a nearer world hit wins: so a `ui`/`modal` panel, drawn over the
world, was out of reach in a headset (a wall in between took the ray; and our
layers were never asked at all). While Babylon's rays are being picked (from
the start of an XR frame to the scene's render), a ray that hits one of our
layers returns THAT pick, so it beats the world and the laser stops at the
panel. The pick's distance is lengthened a centimetre because Babylon cuts its
ray to the hit distance and the press re-casts it (an exact-length ray can
fall just short of the plane). Other picks (a biped's ground probe, in
onBeforeRender) are outside the window and untouched.
*/
/** The free XR rig as xr-grab's viewer. */
function rigViewer(rig: BABYLON.TransformNode, scale: number): XrViewer {
  const yaw =
    rig.rotationQuaternion != null
      ? rig.rotationQuaternion.toEulerAngles().y
      : rig.rotation.y
  return {
    position: { x: rig.position.x, y: rig.position.y, z: rig.position.z },
    yaw,
    scale,
  }
}

/** Put the free XR rig (and the session's scale) where xr-grab says. */
function applyViewer(
  rig: BABYLON.TransformNode,
  sm: BABYLON.WebXRSessionManager,
  v: XrViewer
): void {
  rig.rotationQuaternion = null
  rig.rotation.set(0, v.yaw, 0)
  rig.position.set(v.position.x, v.position.y, v.position.z)
  sm.worldScalingFactor = v.scale
}

function pickLayersFirst(
  xr: BABYLON.WebXRDefaultExperience,
  scene: BABYLON.Scene
): () => void {
  const frames = xr.baseExperience?.sessionManager.onXRFrameObservable
  if (frames == null) return () => {}
  const own = Object.prototype.hasOwnProperty.call(scene, 'pickWithRay')
  const original = scene.pickWithRay
  let picking = false
  const start = frames.add(() => (picking = true), undefined, true)
  const end = scene.onBeforeRenderObservable.add(() => (picking = false))
  scene.pickWithRay = function (ray, predicate, fastCheck, trianglePredicate) {
    if (picking) {
      const hit = pickPanelLayers(scene, ray)
      if (hit) {
        hit.distance += 0.01
        return hit
      }
    }
    return original.call(scene, ray, predicate, fastCheck, trianglePredicate)
  }
  return () => {
    frames.remove(start)
    scene.onBeforeRenderObservable.remove(end)
    if (own) scene.pickWithRay = original
    else delete (scene as any).pickWithRay
  }
}

/*
A REBUILT PANEL KEEPS ITS PLACE. The settings panel is rebuilt on every icon
press and refresh (a new element: its rows' closures cannot be reused), and
each rebuild started back at the top, so pressing a toggle at the bottom of a
long panel threw you to the top of it. The new panel is scrolled to where the
old one was (clamped, if it is shorter).
*/
function carryScroll(from: Element | null, to: SVGSVGElement): void {
  const top = (from as { scrollTop?: number } | null)?.scrollTop ?? 0
  if (top > 0 && 'scrollTop' in to)
    (to as { scrollTop: number }).scrollTop = top
}

export class B3d extends Component {
  static preferredTagName = 'tosi-b3d'

  static initAttributes = {
    glowLayerIntensity: 0,
    /*
    THE COLOUR BEHIND EVERYTHING. Empty keeps Babylon's default.

    It is here because three shipped demos already pass it — `b3d-star`,
    `b3d-star-system` and `b3d-black-hole` all set `clearColor` in their `b3d()`
    config — and NOTHING READ IT. The element creator turned each into a
    `clear-color` attribute that no code consulted, so every one of them has
    been quietly rendering against the default blue-grey while its source says
    black. Found while baking a skybox, where a purple-grey void is rather hard
    to miss.
    */
    clearColor: '',
    /*
    WHERE THE FLAT VIEW'S OWN CONTROLS ARE DRAWN. 'scene' (default): in the
    scene, in its `ui` layer, the same UI a headset gets (the corner toolbar
    first; #3307). 'dom': the HTML overlay, kept working and tested.
    */
    flatUi: 'scene' as 'scene' | 'dom',
    frameRate: 30,
    // Default orbit-camera limits (only used when no camera is supplied). They
    // stop the two constant annoyances: zooming out into orbit / in through the
    // scene, and dropping the camera under the ground. Override by providing your
    // own camera in `sceneCreated`, or tune these attributes.
    minElevation: 5, // degrees above the horizon (keeps the camera above ground)
    maxElevation: 70, // degrees (keeps it from going straight overhead)
    minDistance: 2, // closest zoom
    maxDistance: 50, // farthest zoom
    // WebXR is offered by default whenever the device/browser supports an
    // immersive-vr session: a floating "Enter VR" button appears over the
    // scene. Set the `no-xr` attribute to suppress it (e.g. demos that drive
    // XR themselves through a controllable's `cameraType: 'xr'`).
    noXr: false,
    // The subtle reference grid on the floor during an immersive session (a
    // locomotion/motion cue). `"auto"` (default) shows it for the built-in
    // free-fly XR rig, but hides it when a player entity drives the rig (a
    // focused biped/car/aircraft — its own "non-default rig") or when you supply
    // your own `setupXr` (this grid only exists in the default experience).
    // `"on"` always shows it; `"off"` always hides it.
    xrGrid: 'auto' as 'on' | 'off' | 'auto',
    // Show the head-locked face crosshair (a pin target for aim-tracking UX). Opt-in:
    // 'off' (default) keeps it out of the way; 'on' shows it (e.g. a tracking weapon).
    xrReticle: 'off' as 'on' | 'off',
    // Start with the settings panel open (instead of closed behind the owl).
    scenePanelOpen: false,
    // The settings panel's name, drawn in its title bar beside move and close.
    panelTitle: '',
    // The settings button's icon (an svgIcons name): '' is the owl.
    panelIcon: '',
    /** How collapsible sections present: 'fold' (headers you open and close,
     * one open at a time), 'folds' (several open) or 'tabs' (file tabs). */
    panelSections: 'fold' as 'fold' | 'folds' | 'tabs',
    /** The Pause button on the settings panel's icon bar: 'off' leaves it
     * out (a tool page whose own play and pause would be confused with it). */
    panelPause: 'on' as 'on' | 'off',
    /** What an agent may do with this scene (see [agents](/b3d-agent/)):
     * '' follows the page (`enableSceneAgents`, closed by default), 'read'
     * offers the read tools, 'on' everything, 'off' nothing. */
    agent: '' as '' | 'off' | 'read' | 'on',
    /** The page's places on the system bar (`setSceneNavigation`, see
     * [scene-nav](/scene-nav/)): 'off' leaves them off this scene's bar. */
    navigation: 'on' as 'on' | 'off',
    // Scale factor for the glass gamepad clusters. Touch-target pixel sizes vary
    // wildly across devices, so this is exposed for tuning per scene/device.
    gamepadScale: 1,
    /** `'off'` stops the glass gamepad fading when a mouse/keyboard/pad is
     * used (see b3d-gamepad's `fade`). */
    gamepadFade: 'on' as 'on' | 'off',
    // Device quality: 'auto' follows the measured/cached device profile (and, if
    // none exists, runs the probe in the background for next time); 'low' |
    // 'medium' | 'high' force a tier. Drives the `auto` defaults of shadows,
    // reflections, terrain, and the engine render scaling. See b3d-quality.
    quality: 'auto' as QualitySetting,
    /*
    Ambient occlusion (see b3d-ssao). 'off' | 'auto' | 'on'. `auto` follows
    the device tier, and stays off in a headset; `on` runs there too with the
    default `projected` method (the `screen` method is flat only: a post-process
    on a WebXR camera draws one image across both eyes). Off by default: it redraws the opaque
    scene and samples it per pixel, which is a cost a scene should choose.
    */
    ssao: 'off' as SsaoSetting,
    /** How hard `rumble()` buzzes: 0 off, 1 as the effect says. */
    rumbleStrength: 1,
    // How dark a fully occluded crease gets.
    ssaoStrength: 1,
    // Metres a surface looks for something occluding it.
    ssaoRadius: 2,
    /*
    'projected' (default) computes occlusion once from between the eyes and
    has every material look it up by world position: flat and in a headset,
    see b3d-ssao-projected. 'screen' is Babylon's post-process, flat only.
    */
    ssaoMethod: 'projected' as 'screen' | 'projected',
    // Projected only: redraws per second (0 = every frame). The lookup is by
    // world position, so a stale drawing stays put while the view moves.
    ssaoRate: 30,
    /*
    IN A HEADSET, resolution is the XR layer's, not the engine's: hardware
    scaling does not reach it. These two do.
    `xrRenderScale` is the fraction of each eye's width and height drawn
    (`0` is AUTO: 1 / the tier's hardware scaling, so 0.67 on the low tier).
    `xrFoveation` is fixed foveation, 0-1 (`-1` is AUTO: the tier's).
    Both apply on entering a session and can be changed during one.
    */
    xrRenderScale: 0,
    xrFoveation: -1,
    /*
    MULTIVIEW draws both eyes in ONE pass (WebXR layers + OVR_multiview2).
    EXPERIMENTAL and not working: on a Quest 3's browser the layers feature
    attached but multiview was not offered, and the layer Babylon fell back to
    drew a blank grey-blue view. Babylon's WaterMaterial and SkyMaterial (and
    our sky fork, cloud deck and light shafts) do not handle multiview either.
    Read on entering a session.
    */
    xrMultiview: 'off' as 'on' | 'off',
    /*
    ROOM ANCHORS. 'on' asks the session for WebXR anchors (optional), so
    `pinInRoom(point)` can pin a node to that place in the real room. Read on
    entering a session.
    */
    xrAnchors: 'off' as 'on' | 'off',
    /*
    PASSTHROUGH. 'on' makes Enter VR start an immersive-ar session where the
    device offers one (a Quest's passthrough): the room shows behind the
    scene, the sky, the floor grid and a b3dGround are left out (a mesh with
    `metadata.b3dBackdrop` is too; a ground is still there to stand on) and
    the clear colour is transparent. Elsewhere it enters VR as before. 'offer' lets the person
    choose: where the device has both, the bar's VR button is a menu (VR,
    Passthrough); where it has one, the button enters it. Read on entering.
    */
    xrPassthrough: 'off' as 'on' | 'off' | 'offer',
    // In a headset: how wide the panels' layout rectangle is, degrees all
    // the way across. 0 is auto: the person's view, less a margin.
    xrLayoutWide: 0,
    // The most buttons the system bar shows; the rest go under More. 0 is
    // auto: as many as fit.
    barMax: 0,
    // The ground (biome) shader's form. `auto` is the device tier's: the
    // cheap one on the low tier, and in a headset on the medium tier.
    groundDetail: 'auto' as 'auto' | 'full' | 'lite',
    /*
    Device pixels per CSS pixel to render at, flat. `0` is AUTO: the display's
    own ratio, capped by the device tier (high 2, medium 1.5, low 1 — see
    `PerfBudgets.pixelRatioCap`). A positive value is an explicit cap and wins:
    `1` renders at CSS resolution, `2` full Retina, `0.75` below CSS for speed.
    Rendering at CSS resolution on a 1.25× display upscaled the whole scene and
    softened every star (seen 2026-09-25). XR ignores it — a headset has its
    own framebuffer resolution.
    */
    pixelRatio: 0,
    // Add a "Perf stats" section to the scene panel (flat AND the
    // in-VR panel — so it's reachable in a headset). Opt-in per scene; a global
    // `#perf` / `#debug` (or `?perf` / `?debug`) in the page URL, or a host calling
    // `showB3dStats()`, reveals it on every scene (handy on mobile, no console
    // needed). Shows `debugState` plus a one-tap hardware-scaling probe. Default off.
    stats: false,

    /*
    PAUSE.

    Pausing is something you ask for: `pause()`, the panel's button, a pause
    key, or `startPaused`. `pauseWhenHidden` (a string enum, like the other
    toggles) is off by default: a page with five scenes came back from another
    tab with five pause panels to dismiss one by one (Tonio: the automatic
    pause is a pain point).
    */
    /** `'on'`: pause automatically when the tab/window goes to the background. */
    pauseWhenHidden: 'off' as 'on' | 'off',
    /** Come up paused, showing the pause panel — the "press Start" shape. */
    startPaused: false,
    /**
     * Freeze the clock while the **re-seat** dialog is up (`'on'` default).
     *
     * Re-seating is a comfort action, and being shot while you do it is unfair.
     * But freezing is a decision only a LOCAL world can make — a networked one
     * cannot stop the other players — so set `'off'` for multiplayer and the
     * dialog still gates YOUR input, which is the half that always works.
     *
     * A string enum rather than a boolean because an HTML boolean attribute
     * cannot default to true (absent ⇒ false), and this one wants to.
     */
    reseatFreeze: 'on' as 'on' | 'off',
    /**
     * How fast SIM time runs against wall time. `1` is real time, `0.25` is
     * slow motion, `0` stops the simulation while the scene keeps rendering.
     *
     * The gap this closes: a consumer could scale its own effect timing but not
     * craft motion, because velocity comes from integrating the engine delta —
     * so a "slow motion" control was a lie by omission, the explosions slowing
     * and the aircraft not (tosijs-3d-ensemble, #41).
     *
     * Everything already integrating with `sceneDelta` scales for free, since
     * that is now the SIM delta. Anything that must not slow — UI animation, a
     * spinner, a countdown in wall seconds — reads `realDt` from the frame
     * package instead.
     */
    timeScale: 1,
    /*
    ONE WIND FOR THE SCENE — see [[wind]].

    Clouds, water and ambient each carried their own, in three spellings, so an
    author set it three times and they could silently disagree: clouds streaming
    north-east over water whose waves ran south.

    `0` means "no scene wind", and a child's own wind attributes still win where
    they are set — absence is what starts meaning "take the scene's". So this is
    additive: nothing that worked stops working.
    */
    windSpeed: 0,
    /** Where the wind is GOING, north-up and clockwise. `0` blows toward +Z. */
    windBearingDeg: 0,
    /** Gust size as a fraction of `windSpeed`. `0` is dead steady. */
    windGust: 0,
    /**
     * On resume, enter immersive VR if the device supports it. This is why
     * starting paused matters: `enterXRAsync` REQUIRES a user gesture, and the
     * Continue tap is one. A scene that tried to enter XR on load would be
     * refused by the browser.
     *
     * Leaving VR puts back only a pause the scene had when you entered.
     */
    enterXrOnResume: 'off' as 'on' | 'off',
  }

  static shadowStyleSpec = {
    ':host': {
      display: 'block',
      position: 'relative',
      overflow: 'hidden',
      background: '#000',
      height: '100%',
      maxHeight: '100vh',
      // No page zoom from inside the scene: a double-tap on the system bar
      // zoomed an iPhone's page, and the scene (which takes every touch)
      // left no way to pinch it back.
      touchAction: 'none',
      /*
      A PRESS AND HOLD IS THE SCENE'S (a ring, a drag), never the system's.
      On an iPhone a long press on the canvas also began selecting the page's
      text: a tinted selection with its handles over the scene, and the
      magnifier bubble over the slice under the finger, which the drag then
      moved as well as the ring. Seen only in real Mobile Safari (the iOS
      simulator); Chrome's phone emulation has none of it.
      */
      userSelect: 'none',
      WebkitUserSelect: 'none',
      WebkitTouchCallout: 'none',
    },
    // Full screen where the browser has no Fullscreen API (iPhone Safari):
    // the scene fills what is visible. dvh follows Safari's toolbars.
    // In the top layer as a popover where it can be (iOS 17+), so no
    // ancestor's containment or overflow traps it; these undo the popover's
    // default margin, border and padding.
    ':host([data-maximized])': {
      position: 'fixed',
      inset: '0',
      width: '100%',
      height: '100dvh',
      maxWidth: 'none',
      maxHeight: 'none',
      margin: '0',
      border: '0',
      padding: '0',
      zIndex: '2147483000',
    },
    ':host .spinner': {
      position: 'absolute',
      top: '50%',
      left: '50%',
      width: '48px',
      height: '48px',
      marginTop: '-24px',
      marginLeft: '-24px',
      border: '4px solid rgba(255,255,255,0.15)',
      borderTopColor: '#fff',
      borderRadius: '50%',
      animation: 'tosi-spin 0.8s linear infinite',
      transition: 'opacity 0.3s ease-out',
      // Above the canvas, so `setLoading` can show it over a running scene.
      zIndex: '3',
      pointerEvents: 'none',
    },
    ':host .spinner.hidden': {
      opacity: '0',
      pointerEvents: 'none',
    },
    // What is loading, below the spinner (`setLoading('…')`).
    ':host .loading-caption': {
      position: 'absolute',
      top: 'calc(50% + 36px)',
      left: '0',
      right: '0',
      textAlign: 'center',
      color: '#fff',
      font: '13px system-ui, sans-serif',
      textShadow: '0 1px 3px rgba(0,0,0,0.8)',
      zIndex: '3',
      pointerEvents: 'none',
      transition: 'opacity 0.3s ease-out',
    },
    ':host .loading-caption.hidden': {
      opacity: '0',
    },
    '@keyframes tosi-spin': {
      to: { transform: 'rotate(360deg)' },
    },
    ':host canvas': {
      position: 'absolute',
      top: '0',
      left: '0',
      width: '100%',
      height: '100%',
      opacity: '0',
      transition: 'opacity 0.5s ease-in',
    },
    ':host canvas.ready': {
      opacity: '1',
    },
    ':host .babylonVRicon': {
      height: 50,
      width: 80,
      backgroundColor: 'transparent',
      filter: 'drop-shadow(0 0 4px #000c)',
      backgroundPosition: 'center',
      backgroundRepeat: 'no-repeat',
      border: 'none',
      borderRadius: 5,
      borderStyle: 'none',
      outline: 'none',
      transition: 'transform 0.125s ease-out',
    },
    ':host .babylonVRicon:hover': {
      transform: 'scale(1.1)',
    },
    // The lozenge, centred at the top: one rounded pill holding the bar's icon
    // buttons side by side, where the drawn bar is. Hidden until at least one button is relevant
    // (`:has`) so it never flashes as an empty pill while the scene loads. Icon
    // size is themed via the shared --tosi-icon-size var.
    ':host .scene-lozenge': {
      position: 'absolute',
      top: '12px',
      left: '50%',
      transform: 'translateX(-50%)',
      zIndex: '20',
      // Visible by default so the toolbar works everywhere (a browser without
      // :has() — e.g. older Firefox — must NOT lose it).
      display: 'inline-flex',
      alignItems: 'stretch',
      background: 'rgba(0,0,0,0.55)',
      border: '1px solid rgba(255,255,255,0.3)',
      borderRadius: '20px',
      overflow: 'hidden',
      '--tosi-icon-size': '20px',
    },
    // Progressive enhancement: where :has() is supported, hide the pill entirely
    // while it holds no visible button (no empty-pill flash on load). Where it
    // isn't, this selector is invalid and dropped — the lozenge stays visible.
    ':host .scene-lozenge:not(:has(.lozenge-button:not([hidden])))': {
      display: 'none',
    },
    // Height-uniform, width sizes to content (with a square floor + side padding)
    // so a non-square icon like the 40×24 xrColor mark gets horizontal room
    // instead of being cramped in a fixed square.
    ':host .lozenge-button': {
      minWidth: '40px',
      height: '40px',
      boxSizing: 'border-box',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      padding: '0 10px',
      background: 'transparent',
      border: 'none',
      color: '#fff',
      cursor: 'pointer',
      transition: 'background 0.15s',
    },
    ':host .lozenge-button:hover': {
      background: 'rgba(255,255,255,0.15)',
    },
    // Its panel is showing.
    ':host .lozenge-button[aria-pressed="true"]': {
      background: 'rgba(74,158,255,0.35)',
    },
    // Over the scene, never under a finger: screen readers' copies of the
    // panels sit here, each over the control it stands for.
    ':host .aria-mirror-host': {
      position: 'absolute',
      inset: '0',
      pointerEvents: 'none',
      zIndex: '25',
    },
    // The copies are unpainted (aria-mirror's UNPAINTED); a range input's
    // thumb is a pseudo-element an inline style cannot reach.
    ':host .aria-mirror-host input[type=range]::-webkit-slider-thumb': {
      appearance: 'none',
      webkitAppearance: 'none',
      opacity: '0',
    },
    ':host .aria-mirror-host input[type=range]::-moz-range-thumb': {
      opacity: '0',
    },
    // Everything inside a placed copy is unpainted too (a heading's fold
    // button drew as a white box over the drawn section title).
    ':host .aria-mirror-host [data-placed] *': {
      background: 'transparent',
      color: 'transparent',
      borderColor: 'transparent',
      boxShadow: 'none',
      appearance: 'none',
      webkitAppearance: 'none',
    },
    // A keyboard user sees which drawn control has focus.
    ':host .aria-mirror-host [data-key]:focus-visible': {
      outline: `2px solid ${w3dTheme.accent}`,
      outlineOffset: '1px',
      borderRadius: '6px',
    },
    ':host .sr-only, :host .describe-button:not(:focus)': {
      position: 'absolute',
      width: '1px',
      height: '1px',
      overflow: 'hidden',
      clipPath: 'inset(50%)',
      whiteSpace: 'nowrap',
    },
    // Shown while it has keyboard focus, so a sighted keyboard user sees it.
    ':host .describe-button:focus': {
      position: 'absolute',
      left: '12px',
      bottom: '12px',
      zIndex: '20',
      padding: '8px 12px',
      color: '#fff',
      background: 'rgba(0,0,0,0.7)',
      border: '1px solid rgba(255,255,255,0.4)',
      borderRadius: '8px',
    },
    /*
    MIRRORING THE DRAWN BAR: the real buttons sit exactly over the drawn ones
    (the bar's own measurements, at its spot), transparent and untouchable, so
    a screen reader's finger finds each where it is drawn. Shown while one has
    keyboard focus.
    */
    ':host .scene-lozenge[data-mirror]': {
      top: '8px',
      left: '50%',
      padding: `${BAR_PAD}px`,
      gap: `${BAR_GAP}px`,
      border: '0',
      background: 'transparent',
    },
    ':host .scene-lozenge[data-mirror]:not(:focus-within)': {
      opacity: '0',
      pointerEvents: 'none',
    },
    ':host .scene-lozenge[data-mirror] .lozenge-button:not([hidden])': {
      width: `${BAR_BUTTON}px`,
      minWidth: `${BAR_BUTTON}px`,
      height: `${BAR_BUTTON}px`,
      padding: '0',
      borderLeft: '0',
    },
    /*
    In use by a screen reader (\`assistive\`), the bar's real buttons are touch
    targets over the drawn ones, unpainted: VoiceOver finds what a finger is
    on by hit-testing, and skipped them while they were transparent. A mouse
    never lands on them, as it never does on the panels' copies
    (\`aria-mirror\`): its presses are the drawn bar's.
    */
    ':host([data-assistive]) .scene-lozenge[data-mirror]': {
      opacity: '1',
    },
    '@media (pointer: coarse)': {
      ':host([data-assistive]) .scene-lozenge[data-mirror]': {
        pointerEvents: 'auto',
      },
    },
    '@media (pointer: fine)': {
      ':host([data-assistive]) .scene-lozenge[data-mirror]': {
        pointerEvents: 'none',
      },
    },
    ':host([data-assistive]) .scene-lozenge[data-mirror] .lozenge-button': {
      background: 'transparent',
      color: 'transparent',
    },
    ':host([data-assistive]) .scene-lozenge[data-mirror] .lozenge-button > *': {
      opacity: '0',
    },
    ':host .lozenge-button[hidden]': {
      display: 'none',
    },
    // A system panel asking to be looked at (`panel.attention()`), blinking.
    ':host .lozenge-button[data-attention]': {
      background: ATTENTION_FILL,
    },
    // A hairline divider only between two VISIBLE buttons (so a lone button reads
    // as a clean single-icon pill). Not over the drawn bar, which has none.
    ':host .scene-lozenge:not([data-mirror]) .lozenge-button:not([hidden]) + .lozenge-button:not([hidden])':
      {
        borderLeft: '1px solid rgba(255,255,255,0.2)',
      },
    // Buttons are disabled (dimmed, inert) until the scene has loaded.
    ':host .lozenge-button:disabled': {
      opacity: '0.4',
      cursor: 'default',
      pointerEvents: 'none',
    },
    /*
    TOP-LEFT, inset equally — not hanging below the gear.

    It sat at `top: 60px` to clear the button that opens it, which meant the
    panel started a lozenge-height down the viewport and pushed its own content
    off the bottom on a short scene. Tonio: "since the scene panel has its own
    close box we might as well just place the panel top-left ... it just pushes
    stuff out of view."

    Covering the gear is fine precisely because the panel closes itself: the
    control that dismisses it is IN it, so the one underneath is not needed
    while it is open. Equal inset top and left so it reads as anchored to the
    corner rather than parked under something.
    */
    ':host .scene-panel-overlay': {
      position: 'absolute',
      top: '12px',
      left: '12px',
      zIndex: '20',
      filter: 'drop-shadow(0 6px 16px rgba(0,0,0,0.5))',
    },
    ':host .scene-panel-overlay[hidden]': {
      display: 'none',
    },
    // Centred, above everything, and it dims the world behind it — a modal
    // should read as one. `pointer-events` on the backdrop so a stray click
    // lands on the scrim rather than steering the camera underneath.
    ':host .pause-overlay': {
      position: 'absolute',
      inset: '0',
      zIndex: '30',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      background: 'rgba(0,0,0,0.35)',
    },
    ':host .pause-overlay[hidden]': {
      display: 'none',
    },
    ':host .pause-overlay > svg': {
      maxWidth: 'min(90%, 420px)',
      height: 'auto',
      filter: 'drop-shadow(0 8px 24px rgba(0,0,0,0.6))',
    },
    /*
    The panel's HEADER: a right-aligned row of equal, close-sized buttons —
    the icon-bar toggles, then close. Everything that is CHROME lives here, so
    the panel body is entirely the author's controls.
    */
    ':host .scene-panel-head': {
      position: 'absolute',
      top: '4px',
      right: '4px',
      // Across the top, so `panelTitle` sits at the left and the buttons stay
      // right-aligned (the title takes the slack).
      left: '12px',
      zIndex: '1',
      display: 'flex',
      alignItems: 'center',
      gap: '4px',
    },
    ':host .scene-panel-title': {
      // Centred, as the scene's title bar centres it (one UI).
      flex: '1',
      textAlign: 'center',
      minWidth: '0',
      overflow: 'hidden',
      textOverflow: 'ellipsis',
      whiteSpace: 'nowrap',
      color: '#e8eef8',
      fontWeight: '600',
      fontSize: '14px',
    },
    ':host .scene-panel-btn': {
      width: '26px',
      height: '26px',
      border: 'none',
      borderRadius: '50%',
      background: 'rgba(0,0,0,0.55)',
      color: '#fff',
      cursor: 'pointer',
      fontSize: '17px',
      lineHeight: '1',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      padding: '0',
      flex: '0 0 auto',
    },
    ':host .scene-panel-btn svg': {
      width: '15px',
      height: '15px',
      fill: 'none',
      stroke: 'currentColor',
      strokeWidth: '2',
      strokeLinecap: 'round',
      strokeLinejoin: 'round',
    },
    ':host .scene-panel-btn:hover': {
      background: 'rgba(0,0,0,0.85)',
    },
    // A toggle that is ON reads as filled rather than as merely hovered —
    // hover and active must not compete for the same intensity.
    ':host .scene-panel-btn.active': {
      background: 'var(--xr-color, #4a9eff)',
      color: '#fff',
    },
  }

  content = [
    div({ class: 'spinner', part: 'spinner' }),
    div({ class: 'loading-caption hidden', part: 'loadingCaption' }),
    /*
    THE SCENE FOR A SCREEN READER (scene-description). The canvas is an image
    named after the scene; its description is built only when asked for (the
    canvas taking focus, or the describe button), never on a timer: reading
    every named thing is not free, and nobody may be listening.
    */
    canvas({
      part: 'canvas',
      role: 'img',
      tabindex: '0',
      'aria-label': '3D scene',
      'aria-describedby': 'b3d-scene-description',
    }),
    div({
      part: 'sceneDescription',
      id: 'b3d-scene-description',
      class: 'sr-only',
    }),
    div({
      part: 'sceneAnnouncer',
      class: 'sr-only',
      role: 'status',
      'aria-live': 'polite',
    }),
    button(
      { part: 'describeButton', type: 'button', class: 'describe-button' },
      'Describe the scene'
    ),
    // Top-left lozenge holding two icon buttons side by side: scene settings
    // (opens the panel) and Enter VR (the purpose-built xrColor mark) — so VR
    // availability is obvious and Enter VR is never a panel row that could
    // scroll/clip. Each button reveals itself when relevant; the lozenge stays
    // hidden until then. (Both live in the template — appending to the shadow
    // root later doesn't persist.)
    div(
      { class: 'scene-lozenge', part: 'sceneToolbar' },
      button(
        {
          class: 'lozenge-button',
          part: 'scenePanelGear',
          type: 'button',
          title: 'Scene settings',
          'aria-expanded': 'false',
          hidden: true,
          // Disabled until the scene finishes loading (reveal() enables it).
          disabled: true,
        },
        // The tosijs-3d owl (goggles, no cube) rather than a gear: this is the
        // button that opens OUR panel, so it should look like us. The cube-less
        // mark reads at 20px where the full logo does not.
        //
        // The `scenePanelGear` part name stays — a consumer may be styling
        // `::part(scenePanelGear)`, and renaming it to match the artwork would
        // break that for nothing.
        svgIcons.tosiXr()
      ),
      button(
        {
          class: 'lozenge-button',
          part: 'enterVrButton',
          type: 'button',
          hidden: true,
          // Disabled until the scene finishes loading (reveal() enables it).
          disabled: true,
          title: 'Enter VR',
        },
        svgIcons.xrColor()
      ),
      // Full screen, where the browser has it (not iPhone Safari): the scene
      // element, not the page. Toggles; the icon says which way.
      button(
        {
          class: 'lozenge-button',
          part: 'fullscreenButton',
          type: 'button',
          hidden: true,
          title: 'Full screen',
        },
        svgIcons.maximize()
      )
    ),
    // The settings panel as real HTML controls for a screen reader (`aria-mirror`),
    // after the system bar's buttons so Tab goes from the owl into it.
    div({ part: 'ariaMirrorHost', class: 'aria-mirror-host' }),
    div({ class: 'scene-panel-overlay', part: 'scenePanelHost', hidden: true }),
    /*
    THE PAUSE PANEL, ON A FLAT SCREEN, IS DOM.

    It used to be an in-scene plane in both presentations. That is right in a
    headset — there is no DOM to put it on — and wrong on a monitor, where it
    inherits every problem of being a thing in the world: it has to find a spot
    with clear line of sight, it can be occluded, it has to be raycast to be
    clicked, and it lands wherever the geometry allows rather than where you are
    looking. Tonio: "in flat 3d the continue should be presented in the dom like
    the scene panel."

    Same rule the scene panel already follows — ONE widget list, two
    presentations — and the same reason: the flat one is a DOM overlay because
    flat HAS one.
    */
    div({ class: 'pause-overlay', part: 'pauseHost', hidden: true }),
    slot(),
  ]

  engine!: BABYLON.Engine
  scene!: BABYLON.Scene
  camera?: BABYLON.Camera
  gui?: GUI3DManager
  glowLayer?: BABYLON.GlowLayer
  private static _warnedSsaoAlways = false
  private _ssao?: SsaoController
  /** Whether occlusion is actually being drawn (the setting can say `on` where it cannot run). */
  private _ssaoRunning = false
  private _projectedAo?: ProjectedAoController
  private _ssaoCamObs?: BABYLON.Observer<BABYLON.Scene> | null
  xrHelper?: BABYLON.WebXRDefaultExperience
  private _unpickLayers: (() => void) | null = null
  /** May a press by this controller take the pointer? Set for a session. */
  private _xrMayTakePointer: ((c: BABYLON.WebXRInputSource) => boolean) | null =
    null
  xrActive = false
  /** True during an immersive-ar (passthrough) session. */
  passthrough = false
  private _arSupported = false
  private _vrSupported = false
  /** Which immersive sessions this device offers (known once XR is set up). */
  get xrSupport(): { vr: boolean; ar: boolean } {
    return { vr: this._vrSupported, ar: this._arSupported }
  }
  private _xrFrameObs: BABYLON.Observer<XRFrame> | null = null
  /** The free viewer has yet to be turned to face what the flat view showed. */
  private _xrYawNeeded = true
  /** What `xrFrame` framed this session, and where it left the viewer. */
  private _xrFramed: {
    show: Parameters<B3d['xrFrame']>
    left: XrViewer | null
  } | null = null
  /** True from ENTERING_XR to the end of EXITING_XR: wider than `xrActive`. */
  private _xrPresenting = false

  /** Whether a page is holding the spinner up (`setLoading`). */
  private _loadingHeld = false

  /** What is still building before the scene is first shown (`holdLoading`). */
  private _loadingHolds = new Set<string>()
  private _holdCount = 0

  /**
   * Keep the scene hidden behind its spinner while something builds itself
   * after its files have loaded (a city laying out its blocks, a body being
   * rigged), so the scene is never shown half made. Returns the release; call
   * it when built, or if the build fails. Only the first showing waits, and
   * for at most 20 s.
   */
  holdLoading(label = 'loading'): () => void {
    const key = `${label}#${++this._holdCount}`
    this._loadingHolds.add(key)
    return () => {
      this._loadingHolds.delete(key)
    }
  }

  private _terrainBusy(): boolean {
    for (const t of this.querySelectorAll('tosi-b3d-terrain')) {
      if ((t as unknown as { busy?: boolean }).busy) return true
    }
    return false
  }

  private _terrains?: HTMLCollectionOf<Element>
  /**
   * Is ground still to come at this point? True while a terrain is building
   * and has no tile there yet: something that would fall (a biped) waits
   * instead, or it falls through the world before the ground arrives. False
   * with no terrain, and once the terrain has built what it will.
   */
  groundPending(x: number, z: number): boolean {
    this._terrains ??= this.getElementsByTagName('tosi-b3d-terrain')
    for (const t of Array.from(this._terrains)) {
      const terrain = t as unknown as {
        busy?: boolean
        covers?: (x: number, z: number) => boolean
      }
      if (terrain.busy && terrain.covers?.(x, z) === false) return true
    }
    return false
  }

  /**
   * The loading spinner, for a page that loads its own content after the
   * scene is up: `true` shows it, a string shows it with that message below,
   * `false` hides it. Until it is called the spinner is the scene's own and
   * goes when the scene first renders; once a page holds it, that page lets
   * it go. `{ spin: false }` shows the message alone (a load that failed).
   */
  setLoading(
    message: string | boolean,
    options: { spin?: boolean } = {}
  ): void {
    const spinner = this.parts.spinner as HTMLElement | undefined
    const caption = this.parts.loadingCaption as HTMLElement | undefined
    this._loadingHeld = message !== false
    spinner?.classList.toggle(
      'hidden',
      message === false || options.spin === false
    )
    if (caption) {
      caption.textContent = typeof message === 'string' ? message : ''
      caption.classList.toggle('hidden', typeof message !== 'string')
    }
  }

  // The scene the pointer last entered / pressed — so that when a page hosts several
  // live demos, global keyboard/gamepad input only drives the one you're interacting
  // with (see `hasInputFocus`). Null until the first interaction (then everything is
  // "focused", i.e. a lone demo just works).
  private static _active: B3d | null = null
  /** True when this scene should consume shared keyboard/gamepad input — it's the
   * active (last hovered/clicked) scene, or none has been touched yet. Controllables
   * gate their input on this so one gamepad doesn't drive every demo on a page. */
  get hasInputFocus(): boolean {
    return B3d._active === null || B3d._active === this
  }
  /**
   * Flat, where the system bar is drawn over the view, in CSS pixels from the
   * canvas's top left: centred at the top (null with no bar, and in a headset). Something kept in
   * view on screen keeps out from under it, as a conversation's balloon does.
   */
  get barRect(): {
    left: number
    top: number
    right: number
    bottom: number
  } | null {
    const bar = this._sceneBar
    if (this.xrActive || bar == null || bar.count === 0) return null
    const w = bar.svg.viewBox?.baseVal?.width ?? 0
    const left = this._flatBarLeft(w)
    return { left, top: 8, right: left + w, bottom: 8 + BAR_HEIGHT }
  }
  /*
  WHERE A SYSTEM PANEL OPENS when it names no spot: centred under the bar, as
  in a headset (panel-orbit's xrLayoutSeat). A BAR MENU drops from its own
  button instead, close under the bar: a list that opened at the other end of
  the bar, or further from it than a panel, was easy to miss (Tonio).
  */
  private _isBarMenu(key: Element): boolean {
    return typeof (key as { radialItems?: unknown }).radialItems === 'function'
  }
  private _flatDefaultSpot(
    key: Element,
    vb?: { width: number; height: number }
  ): ScreenAnchor & { distance: number } {
    const left = this._flatMenuLeft(key, vb)
    if (left != null)
      return { left, top: 8 + BAR_HEIGHT + MENU_GAP, distance: 0.9 }
    return { left: '50%', anchorX: 0.5, top: UNDER_BAR, distance: 0.9 }
  }
  /** A bar menu's left edge flat (CSS px): centred under its button, on the canvas. */
  private _flatMenuLeft(
    key: Element,
    vb?: { width: number; height: number }
  ): number | null {
    if (!this._isBarMenu(key)) return null
    const bar = this._sceneBar
    const button = this._systemButtonOf.get(key)
    const x = bar != null && button != null ? bar.buttonCentre(button) : null
    if (bar == null || x == null) return null
    const w = vb?.width || this._sysPanels.get(key)?.shownBox().width || 0
    const W = (this.parts?.canvas as HTMLElement | undefined)?.clientWidth ?? 0
    const barW = bar.svg.viewBox?.baseVal?.width ?? 0
    const menu = key as { maxWidth?: number; firstWidth?: number }
    // The room it has across: past it, it shows only the lists that fit.
    if (W > 0) menu.maxWidth = W - 16
    // Its FIRST list is what sits under the button: a submenu opens beside
    // it without moving it, unless the canvas's edge is in the way.
    const first = Math.min(w, menu.firstWidth ?? w) || w
    const left = Math.round(
      Math.max(8, Math.min(W - w - 8, this._flatBarLeft(barW) + x - first / 2))
    )
    // Its notch at the button, wherever the list had to go.
    ;(key as { pointFrom?: (x: number | null) => void }).pointFrom?.(
      this._flatBarLeft(barW) + x - left
    )
    return left
  }
  /** A bar menu's seat in a headset: under its button, its top just under the bar. */
  private _xrMenuSeat(
    key: Element,
    vb: { width: number; height: number },
    scale: number
  ): { azimuthDeg: number; elevationDeg: number } | null {
    if (!this._isBarMenu(key)) return null
    const bar = this._xrBar
    const button = this._systemButtonOf.get(key)
    const x = bar != null && button != null ? bar.buttonCentre(button) : null
    if (bar == null || x == null) return null
    const barW = bar.svg.viewBox?.baseVal?.width ?? 0
    const deg = (m: number) => (Math.atan2(m, XR_BAR_DISTANCE) * 180) / Math.PI
    const tall = angularHeight(
      (vb.height || 200) * XR_PANEL_K * scale,
      XR_BAR_DISTANCE
    )
    // The notch's tip just meets the bar's lower edge (the bar is drawn over
    // it), so the list hangs from the bar; measured, its frame then sits
    // nearer the bar than a panel may.
    const top = this._xrBarElev - this._xrBarHalfDeg + 0.2
    const centre = hangUnder(top, tall / 2, this._xrViewBottomDeg, top)
    // Centred under its button, so its notch is in the middle.
    ;(key as { pointFrom?: (x: number | null) => void }).pointFrom?.(null)
    return {
      azimuthDeg: deg(XR_BAR_UNIT * (x - barW / 2)),
      // A frame panel's anchor is its middle (as xrLayoutSeat's is).
      elevationDeg: centre,
    }
  }
  /** The flat bar's left edge, CSS pixels: centred on the canvas. */
  private _flatBarLeft(width: number): number {
    const W = (this.parts?.canvas as HTMLElement | undefined)?.clientWidth ?? 0
    return Math.round((W - width) / 2)
  }
  /** True only once the pointer has entered or pressed this scene (and no
   * other since). Keys it uses are kept from the page only then: before that,
   * an arrow key still scrolls the page past a demo. */
  get isActiveScene(): boolean {
    return B3d._active === this
  }
  /** Make this the input-focused scene (also happens on pointerenter/pointerdown). */
  takeInputFocus(): void {
    B3d._active = this
  }
  /*
  A TOUCH THAT ENDS OFF THE CANVAS GIVES ITS SLOT BACK.

  Babylon's canvas input keeps a slot per touch (`navigator.maxTouchPoints`,
  else 2), and a touch pointer it sees MOVE without a press takes one
  retroactively. If that pointer's release lands elsewhere (the glass pad
  captures its own), the canvas never hears it, the slot is never freed, and
  once they are all held Babylon ignores every new press ("Max number of
  touches exceeded"): the system bar went dead after two pad drags in the
  headset's flat browser, until a DOM click blurred the canvas (Tonio). So a
  touch or pen released anywhere else is cancelled on the canvas too; one
  Babylon is not tracking is ignored there.
  */
  private _freeTouchSlot = (e: PointerEvent): void => {
    if (e.pointerType === 'mouse') return
    const canvas = this.engine?.getRenderingCanvas()
    if (canvas == null || e.target === canvas) return
    canvas.dispatchEvent(
      new PointerEvent('pointercancel', {
        pointerId: e.pointerId,
        pointerType: e.pointerType,
      })
    )
  }
  /** Reference frames (world/rig/body/neck/face) for spatial UI, live only while
   * an XR session is running. Parent in-scene UI to `xrFrames.body` etc. */
  xrFrames: XrFrames | null = null
  /*
  THE ENGINE, REACHABLE FROM THE FRAMEWORK.

  Babylon is a PEER dependency: the consumer supplies it, and a second copy in
  the tree is a real bug (two `Vector3` classes that fail `instanceof` against
  each other, two engine registries). So the safest way to get a `MeshBuilder`
  is to ask the library that is already holding one, rather than to import a
  second specifier and hope the bundler dedupes it.

  Static because it is a property of the FRAMEWORK, not of any one scene —
  `B3d.BABYLON` works before a scene exists. The instance field stays as a
  convenience for the common case, where you have an `el` in hand.

  It is also re-exported from the barrel (`import { BABYLON } from 'tosijs-3d'`),
  which is the form to reach for in a doc example. Before this, examples used a
  bare `BABYLON` global that DOES NOT EXIST — `typeof BABYLON` is `undefined` on
  the page — so every one of them was one line from a ReferenceError.
  */
  static BABYLON = BABYLON
  BABYLON = BABYLON

  /*
  XR SESSION ACCOUNTING — so a headset can answer "is it us or the browser?"

  The Quest does not reliably release WebXR GPU resources between sessions, so
  after a dozen enter/exits everything degrades — including back in the flat
  view, and only a reload clears it. That is browser-level and not ours to fix,
  but it is indistinguishable IN THE HEADSET from a leak of our own, and there is
  no console in VR to check with.

  So: snapshot the scene's resource counts at the FIRST XR entry and report the
  delta in the Perf panel. Flat deltas across many sessions means our teardown is
  clean and the degradation is the browser's; growing deltas means it is ours.
  Tonio hit exactly this after ~20 sessions in one pass and had no way to tell.
  */
  private _xrSessions = 0
  private _xrBaseline: { mesh: number; mat: number; tex: number } | null = null

  private _makers?: Makers
  /**
   * Babylon primitives with the easy-to-forget parts done: material from
   * `color`/`glow`, `register()` so the sun and reflections see it, and
   * `computeWorldMatrix` so a ray this frame doesn't find it at the origin.
   *
   * `el.make.box({ y: 1, color: '#c33' })`. Same shape as a library's
   * `lib.make.scout({ y: 1 })` — one vocabulary whether you're making a
   * primitive or a model. See `make-mesh`.
   */
  get make(): Makers {
    return (this._makers ??= createMakers(this))
  }

  /**
   * Open a popup as its own SURFACE — another plane, floating above the opener,
   * rather than more rows crammed into the panel you already have.
   *
   * See `popup-surface`: it can be owned (travels and dies with its opener) or
   * torn off (promoted to world space, preserving pose, and draggable).
   */
  openPopup(opts: PopupSurfaceOptions): PopupSurface {
    return openPopup(this, opts)
  }

  /** Where the screen is on a plane facing it, as fractions of the plane; null in a headset (`popup-surface`). */
  screenRoomOn(mesh: unknown): ReturnType<typeof screenRoomOn> {
    return mesh instanceof BABYLON.AbstractMesh ? screenRoomOn(mesh) : null
  }

  declare minElevation: number
  declare maxElevation: number
  declare minDistance: number
  declare maxDistance: number
  declare noXr: boolean
  declare xrMultiview: 'on' | 'off'
  declare xrAnchors: 'on' | 'off'
  declare xrPassthrough: 'on' | 'off' | 'offer'
  declare xrLayoutWide: number
  declare barMax: number
  declare xrGrid: 'on' | 'off' | 'auto'
  declare xrReticle: 'on' | 'off'
  declare scenePanelOpen: boolean
  declare panelTitle: string
  declare panelIcon: string
  declare panelSections: 'fold' | 'folds' | 'tabs'
  declare panelPause: 'on' | 'off'
  /**
   * The on-screen "glass" gamepad. Absent/`false` = none; `true` or an empty
   * string = the full default layout; any other string selects and positions
   * controls (`'a,b,right_stick(40,0),menu'`). Markup: `gamepad` or
   * `gamepad="…"`.
   *
   * A PLAIN property, deliberately not in `initAttributes`: it is read once,
   * at setup (property or attribute), and it is genuinely `boolean | string`.
   * As an attribute tosijs typed it by its `false` default and warned on
   * every string layout: one console error per demo, of the kind that means
   * a call site was left behind by a type change. That trains people to
   * ignore that warning.
   */
  gamepad: boolean | string = false
  declare stats: boolean
  declare pauseWhenHidden: 'on' | 'off'
  declare startPaused: boolean
  declare reseatFreeze: 'on' | 'off'
  declare enterXrOnResume: 'on' | 'off'

  // ─── Pause ────────────────────────────────────────────────────────────────
  private _paused = false
  // Flat, in-scene pause (flatUi 'scene'): a modal frame panel, its own frames,
  // and the observer that poses them.
  private _pauseModal: (() => void) | null = null
  // Every modal open now (pause, a death's respawn panel…), with what it
  // shows, so it can move between the flat and headset presentations.
  private _modals = new Set<{
    svg: SVGSVGElement
    height: number
    fallback?: () => (() => void) | null
    close: (() => void) | null
    /** Its screen reader's copy, once anyone is using one. */
    unmirror?: (() => void) | null
  }>()
  private _pauseWatch: (() => void) | null = null
  private _cameraWasAttached = false
  // Snapshot of the flat ORBIT camera taken on XR entry, restored on exit. An
  // ArcRotateCamera orbits a target, so Babylon's default "carry the XR pose
  // back" copies your walked-to headset position into it and recomputes a low
  // orbit angle — you exit VR looking at the scene from the floor (Tonio, VR
  // pass 2). Free/walkable cameras CAN adopt an arbitrary pose, so they keep the
  // carry-back (which is the symmetric behaviour that was liked); only orbit
  // cameras, for which it's meaningless, are restored.
  private _flatOrbitState: {
    alpha: number
    beta: number
    radius: number
    target: BABYLON.Vector3
  } | null = null

  /** Is the simulation held? Rendering continues — the panel has to be drawn. */
  get paused(): boolean {
    return this._paused
  }

  /**
   * HOLD THE SIMULATION. Rendering keeps going (a frozen frame plus a panel is
   * the point; stopping the render loop would leave the panel invisible and the
   * canvas stale), but time does not advance: no combat tick, no fog, no
   * `update` hook, and `B3dControllable` sees an empty input so nothing drifts
   * while you are away.
   *
   * `reason` is carried on the `pause` event so a game can tell "the player
   * asked" from "the tab went away" — a settings menu and an interruption
   * deserve different handling.
   */
  /**
   * Modal input gate — the controls go dead, the world does NOT stop.
   *
   * For a dialog that borrows a control you also play with: the re-seat prompt
   * asks for a trigger pull, and without this that same pull fires the gun.
   * Deliberately not `pause()`: a pause raises the pause panel, can enter XR on
   * resume, and clobbers an existing pause when it lifts. Read by
   * `B3dControllable._update`.
   */
  private _inputSuppressed = false
  get inputSuppressed(): boolean {
    return this._inputSuppressed
  }
  suppressInput(on: boolean): void {
    this._inputSuppressed = on
  }

  /**
   * Stop the CLOCK for a transient modal — no pause panel, no resume semantics.
   *
   * `pause()` is a user-facing state: it raises the panel, can enter XR on
   * resume, and lifting it would clobber a pause the user set themselves. A
   * dialog that lasts two seconds wants none of that; it just wants the world
   * to hold still. This publishes `b3dFrameDelta = 0` exactly as a pause does,
   * so everything on `sceneDelta` stops, and lifts without touching pause state
   * (a scene paused underneath STAYS paused).
   *
   * **Local only, by definition.** Freezing is a decision your machine can make
   * and a networked world cannot honour — you cannot stop other players'
   * clocks. So `suppressInput` is the floor (your controls go dead, the world
   * carries on) and this is policy on top, which is why the re-seat dialog
   * always gates input and only optionally freezes (`reseatFreeze`).
   */
  private _frozen = false
  get frozen(): boolean {
    return this._frozen
  }
  freeze(on: boolean): void {
    if (on === this._frozen) return
    this._frozen = on
    // Don't hand the held time back as one giant step on the first live frame.
    if (!on) this.lastRender = realNow()
  }

  /**
   * Stop BABYLON'S OWN clocks too, not just ours.
   *
   * Publishing `b3dFrameDelta = 0` pauses everything that simulates on
   * `sceneDelta` — which is every component in this library. It does nothing
   * whatever to the engine's own time: `AnimationGroup`s keep playing and the
   * physics engine keeps stepping. So a paused scene held its projectiles and
   * its water still while every character carried on walking, every door kept
   * opening and anything with a rigid body kept falling. Tonio: "There are a
   * LOT of examples where pause doesn't seem to pause anything."
   *
   * That is most of what a demo actually shows moving, which is why the pause
   * read as doing nothing rather than as doing half.
   *
   * The previous values are REMEMBERED rather than assumed: a scene may have
   * turned either of these off for its own reasons, and resuming must not hand
   * it back something it never had. Only transitions write, so an app that
   * disables animations mid-pause keeps its own choice on resume.
   */
  /** Was the scene paused when the session began (leaving puts it back)? */
  private _pausedBeforeXr = false
  private _engineTimeStopped = false
  private _animationsWere = true
  private _physicsWere = true
  private _stopEngineTime(stopped: boolean): void {
    if (stopped === this._engineTimeStopped) return
    const scene = this.scene
    if (scene == null) return
    this._engineTimeStopped = stopped
    if (stopped) {
      this._animationsWere = scene.animationsEnabled
      this._physicsWere = scene.physicsEnabled
      scene.animationsEnabled = false
      scene.physicsEnabled = false
    } else {
      scene.animationsEnabled = this._animationsWere
      scene.physicsEnabled = this._physicsWere
    }
  }

  /**
   * SLOW MOTION REACHES BABYLON'S CLOCKS TOO: animation groups
   * (`scene.animationTimeScale`) and particle ageing (each system's
   * `updateSpeed`). Physics already steps on `sceneDelta`.
   *
   * Each is the app's own value TIMES `timeScale`. What was written last is
   * remembered with the value it came from, so a value that differs from it
   * is the app's new choice, and becomes the base: an app's own speed-up
   * still works, and resuming hands back what it set.
   */
  private _animationScale: { base: number; written: number } | null = null
  private _particleScale = new WeakMap<
    BABYLON.IParticleSystem,
    { base: number; written: number }
  >()
  private _scaleEngineTime(scale: number): void {
    const scene = this.scene
    if (scene == null) return
    const scaled = (
      was: { base: number; written: number } | undefined | null,
      now: number
    ) => {
      const base = was == null || now !== was.written ? now : was.base
      return { base, written: base * scale }
    }
    const a = scaled(this._animationScale, scene.animationTimeScale)
    scene.animationTimeScale = a.written
    this._animationScale = a
    for (const ps of scene.particleSystems) {
      const p = scaled(this._particleScale.get(ps), ps.updateSpeed)
      ps.updateSpeed = p.written
      this._particleScale.set(ps, p)
    }
  }

  pause(reason: 'user' | 'hidden' | 'xr' | 'start' | string = 'user'): void {
    if (this._paused) return
    this._paused = true
    this._suppressGamepad('pause', true)
    this._showPausePanel()
    // The transport row reads `paused` to choose its label and icon, so the
    // panel has to be told the state moved — see `resume` for the report.
    this._repaintPanels()
    this.dispatchEvent(
      new CustomEvent('pause', { detail: { reason }, bubbles: true })
    )
  }

  /** Let time run again, and (if `enterXrOnResume`) take the user into VR —
   * this call is expected to be inside a user gesture, which is what makes
   * entering XR legal at all. */
  resume(): void {
    if (!this._paused) return
    this._paused = false
    this._suppressGamepad('pause', false)
    this._hidePausePanel()
    /*
    REPAINT THE PANEL — the state it displays has changed underneath it.

    The `__pause` row picks its label and icon from `this.paused`, but nothing
    repainted the panel when that flipped, so resuming from the pause DIALOG
    left the panel still offering Play. Tonio: "If you click continue, the PLAY
    button remains visible on the panel (it doesn't update)."

    It only looked right before because the common path was pressing the panel's
    own button, which reopens the panel afterwards. A second route to the same
    state — the dialog — had no reason to.
    */
    this._repaintPanels()
    // A resume must not deliver the whole absence as one frame. `frameDelta` is
    // already clamped to 0.1s, but resetting the baseline keeps even that away.
    this.lastRender = realNow()
    this.dispatchEvent(new CustomEvent('resume', { bubbles: true }))
    if (this.enterXrOnResume === 'on' && !this.xrActive) {
      const base = this.xrHelper?.baseExperience
      if (base != null) {
        // Flush rAF-batched work BEFORE handing the frame clock to the
        // compositor — a render queued at the moment of entry is stranded for
        // the whole session (see _installXrRafPump).
        this._applyXrAnchors()
        void updates()
          .then(() => base.enterXRAsync(this._xrSessionMode(), 'local-floor'))
          .catch(() => {
            /* no headset, or the user declined — staying flat is fine */
          })
      }
    }
  }

  /**
   * The default pause panel: a title and a Continue button, centred in front of
   * the camera. Camera-relative so it works flat AND in a headset without a
   * second implementation — the same choice `b3d-death` makes.
   */
  /** Ask the glass gamepad to step aside for a menu, or come back. Named
   * reasons, so the pause panel and a death panel do not undo each other. */
  /** Every glass pad that serves this scene: inside it (`gamepad: true` mounts
   * it there) or mounted beside it, which is how the gamepad page's own demo
   * does it. */
  private _gamepads(): Array<{
    suppress?: (reason: string) => void
    release?: (reason: string) => void
    requested?: (part: string) => boolean
    pulse?: (part: 'view' | 'menu') => void
    poll?: (raw?: boolean) => VirtualGamepad
  }> {
    return [
      ...this.querySelectorAll('tosi-b3d-gamepad'),
      ...(this.parentElement?.querySelectorAll(':scope > tosi-b3d-gamepad') ??
        []),
    ] as unknown as ReturnType<B3d['_gamepads']>
  }
  _suppressGamepad(reason: string, on: boolean): void {
    for (const pad of this._gamepads()) {
      if (on) pad.suppress?.(reason)
      else pad.release?.(reason)
    }
  }

  private _showPausePanel(): void {
    if (this._pauseModal != null || this.scene == null) return
    /*
    TAKE THE CAMERA'S HANDS OFF THE POINTER FIRST.

    The panel is IN THE SCENE, so a tap on it is also a tap on the canvas — and
    the camera's own input gets it too. Reported from a phone: the first attempt
    to press Continue was read as a pinch-zoom, which moved the camera through
    the panel and hid it, so the button had to be un-zoomed back into reach
    before it could be pressed. A pause panel you have to fight the camera to
    reach is worse than no pause panel.

    Freezing the camera is also just what "paused" means. Restored on resume,
    and only if we were the ones who detached it.
    */
    /*
    Record whether the camera was REALLY attached, not merely that one exists.

    This flag used to be set to `true` whenever `this.camera != null`, which
    made the comment above it vacuous — it claimed "only if we were the ones who
    detached it" and then recorded nothing of the sort. Every gameplay camera in
    this library is installed unattached (`setActiveCamera(cam, {attach: false})`
    in b3d-biped and b3d-input-focus, and the death rig's orbit camera), so
    resuming HANDED THE CANVAS to a follow camera that was deliberately never
    given it: Babylon's FollowCamera wires arrows/wheel/drag by default, and the
    arrows are also KeyboardGamepad's right stick, so the player's own look keys
    would drive Babylon's rig at the same time. Reachable by pausing and
    pressing Continue, then dragging.

    Asking Babylon is better than remembering what we did, because several
    components attach or detach the camera directly without going through
    `setActiveCamera` (b3d-galaxy, b3d-svg-plane, the XR restore) and a
    remembered flag goes stale behind them.
    */
    this._cameraWasAttached = cameraIsAttached(this.camera)
    if (this._cameraWasAttached) this.camera?.detachControl()
    const rows = this.pausePanel(this, () => this.resume()) ?? [
      label3d({ text: 'Paused', bold: true }),
      button3d({
        // Only where there is a headset to enter: the helper is built only
        // when immersive-vr is supported (#3431, an iPhone said "in VR").
        label:
          this.enterXrOnResume === 'on' && this.xrHelper != null
            ? 'Continue in VR'
            : 'Continue',
        // The tap IS the user gesture that makes entering XR legal.
        handleClick: () => this.resume(),
      }),
    ]
    // Sized to its CONTENT — `rows` comes from the consumer's `pausePanel`
    // hook, so a guessed height is a guess about someone else's widgets.
    const { svg, height: svgH } = fitPanel(rows, { width: 320, maxHeight: 560 })

    /*
    (FLAT with `flat-ui="dom"`: the DOM. The default flat presentation is now
    the modal in the scene, above; what follows is why the DOM was chosen
    before the modal layer and screen pins existed.)

    FLAT: the DOM. IMMERSIVE: a plane in the scene.

    ONE widget list, two presentations — the scene panel's rule, applied to the
    modal that most needed it. On a monitor a DOM overlay is simply better on
    every axis that has bitten this panel: it cannot be occluded, it cannot be
    placed somewhere odd by a line-of-sight cast, it needs no raycast to be
    clicked, and it is exactly where you are already looking. All of that
    machinery exists because a HEADSET has no DOM, which is the only place it
    earns its cost.

    `panel3d` hangs `handlePointer` off the SVG for the in-scene path, but as a
    DOM node the widgets' own listeners work natively — the same element,
    unmodified, in both.
    */
    /*
    FLAT, IN THE SCENE (flatUi 'scene', the default; #3307): the same SVG as a
    MODAL panel, over the world and over the ui layer, drawn and picked first,
    pinned to the middle of the screen square to it. The reasons it once
    moved to the DOM (occlusion, a line-of-sight placement, a raycast to
    press it, landing somewhere odd) are each answered by the modal layer
    and the screen pins. Its own head-locked frame, because a scene with no
    other flat panels has none.
    */
    this._pauseModal = this.showModal(svg, svgH, () =>
      this._pauseOwn(svg, svgH)
    )
  }

  /** The pause where the scene's modal is not available: the DOM flat
   * (`flat-ui="dom"`), else a plane in the world. Returns its dispose. */
  private _pauseOwn(svg: SVGSVGElement, svgH: number): () => void {
    if (!this.xrActive) {
      const host = this.parts.pauseHost as HTMLElement | undefined
      if (host != null) {
        host.replaceChildren(svg)
        host.removeAttribute('hidden')
        return () => {
          host.replaceChildren()
          host.setAttribute('hidden', '')
        }
      }
    }

    /*
    FIT THE VIEWPORT, don't assume a desktop one.

    A fixed 1.1-wide panel at z=2.2 is comfortable on a 16:9 monitor and TOO
    WIDE on a phone held upright: at the default ~0.8 rad vertical FOV the
    visible width there is about 0.86 world units, so the panel's edges — and
    with them the button — sit off-screen. Reported from a phone: the button had
    to be un-zoomed back into reach.

    So derive the size from the camera's actual FOV and aspect, and take the
    smaller of "as wide as it wants" and "80% of what's visible".
    */
    const z = 2.2
    const cam = this.scene!.activeCamera
    const fov = (cam as BABYLON.FreeCamera)?.fov ?? 0.8
    const aspect = this.engine.getAspectRatio(cam as BABYLON.Camera) || 1.6
    const width = panelFitWidth(fov, aspect, z, 1.1)
    const plane = b3dSvgPlane({
      cameraRelative: true,
      // World-placed, like the respawn panel: a thing you read and then press
      // should not follow every glance, but must still be findable — so it
      // comes to you if you look away for ~2s. See dialog-placement.
      placement: 'world',
      width,
      height: width * (svgH / 320),
      z,
      y: 0,
      resolution: 512,
      pointerEvents: 'on',
    }) as B3dSvgPlane
    plane.svgElement = svg
    this.appendChild(plane)
    return () => plane.remove()
  }

  /**
   * Show `svg` (a `fitPanel`, `height` its viewBox height) as the scene's
   * MODAL: over the world and over the ui layer, drawn and picked first.
   * Flat it is centred on the screen and square to it; in a headset it hangs
   * in front of you at a comfortable distance, a little below eye level, and
   * follows your body round. Where the scene has no modal to give
   * (`flat-ui="dom"` on a monitor, a custom `setupXr` with no frames) it calls
   * `fallback`, the caller's own presentation, which returns its dispose; and
   * again whenever entering or leaving a headset leaves no modal to give.
   * Returns its close, or `null` if there was neither.
   *
   * The pause and a death's respawn panel both come through here, so they are
   * one thing in one place. One that is open when you enter or leave a
   * headset moves across with you.
   */
  showModal(
    svg: SVGSVGElement,
    height: number,
    fallback?: () => (() => void) | null
  ): (() => void) | null {
    const m = {
      svg,
      height,
      fallback,
      close: null as (() => void) | null,
      unmirror: null as (() => void) | null,
    }
    m.close =
      this._presentModal(svg, height, this._modals.size) ?? fallback?.() ?? null
    if (m.close == null) return null
    this._modals.add(m)
    this._syncGamepadCover()
    this._syncModalInert()
    // Always, not only once assistive: a modal blocks the scene, so one a
    // screen reader cannot reach holds the page. It costs only while open.
    m.unmirror = this._mirrorModal(svg)
    return () => {
      if (!this._modals.delete(m)) return
      m.close?.()
      m.unmirror?.()
      this._syncGamepadCover()
      this._syncModalInert()
    }
  }

  /*
  A MODAL FOR A SCREEN READER: its controls as a hidden dialog that takes
  focus (the first control, Continue on a pause), and gives it back on close.
  A modal drawn in the scene is otherwise unreachable without a pointer, and
  a pause you cannot dismiss holds the whole page.
  */
  private _mirrorModal(svg: SVGSVGElement): () => void {
    const host = this.parts?.ariaMirrorHost as HTMLElement | undefined
    const read = (svg as unknown as { controls?: () => ControlNode[] }).controls
    if (host == null || read == null || this.xrActive) return () => {}
    const root = this.getRootNode() as Document | ShadowRoot
    const before = (this.shadowRoot?.activeElement ??
      root.activeElement) as HTMLElement | null
    // Named after its first line when that is a label ("Paused", "You died").
    let first = ''
    const mirror = ariaMirror(host, () => read.call(svg), {
      role: 'dialog',
      label: () => first,
      place: (box) => this._panelToHost(svg, box),
      touchable: () => this._assistive,
    })
    this._modalMirrors.add(mirror)
    mirror.update()
    first = mirror.root.querySelector('p')?.textContent ?? ''
    if (first) {
      mirror.update()
      // Said aloud too: moving focus is not always announced (iOS).
      const say = this.parts?.sceneAnnouncer as HTMLElement | undefined
      if (say != null) {
        say.textContent = ''
        setTimeout(() => (say.textContent = first), 50)
      }
    }
    // Our own focus moves are not someone using a screen reader: they must
    // not wake the scene (every sighted pause would).
    this._quietFocus(modalFocusTarget(mirror.root))
    return () => {
      this._modalMirrors.delete(mirror)
      mirror.dispose()
      // Back where it was, or to the scene when that is gone (a panel closed).
      this._quietFocus(
        before?.isConnected
          ? before
          : (this.parts?.canvas as HTMLElement | undefined)
      )
    }
  }
  /** Open modals' mirrors: placed again (now touchable) when the scene goes assistive. */
  private _modalMirrors = new Set<AriaMirror>()
  private _focusQuiet = false
  private _quietFocus(el: HTMLElement | null | undefined): void {
    if (el == null) return
    /*
    A SCENE NOBODY IS LOOKING AT NEVER TAKES THE FOCUS. A scene in a hidden
    frame (a doc site's test runs) pauses as 'hidden' and shows its pause
    panel; focusing it took the focus from the page around it, and the blur
    released a press held on another scene there. Only while its document
    has the focus, or the focus is already in this scene.
    */
    const doc = this.ownerDocument
    const inScene =
      this.shadowRoot?.activeElement != null || this.matches(':focus-within')
    if (!inScene && (doc.visibilityState === 'hidden' || !doc.hasFocus()))
      return
    this._focusQuiet = true
    try {
      el.focus()
    } finally {
      this._focusQuiet = false
    }
  }

  /*
  WHILE A MODAL IS UP, NOTHING ELSE IN THE SCENE'S HTML IS REACHABLE: the
  system bar's real buttons, the settings panel's copies and the describe
  button are inert (not the canvas: a pointer presses the drawn modal there). The drawn scene is covered by the modal;
  without this a screen reader could still open the settings panel from
  behind a pause.
  */
  private _syncModalInert(): void {
    const on = this._modals.size > 0
    for (const e of [
      this.parts?.sceneToolbar,
      this.parts?.describeButton,
      this._ariaMirror?.root,
    ] as Array<HTMLElement | undefined>)
      if (e != null && e.inert !== on) e.inert = on
  }

  /** Put each open modal in the presentation now running (flat or headset). */
  private _representModals(): void {
    let i = 0
    for (const m of this._modals) {
      m.close?.()
      // Where the scene has no modal to give now (flat-ui="dom" back on the
      // monitor), the owner's own presentation, never nothing: a respawn
      // panel that vanished would leave you dead with no way back.
      m.close =
        this._presentModal(m.svg, m.height, i++) ?? m.fallback?.() ?? null
    }
  }

  /** One modal, in the presentation now running; returns its dispose. */
  private _presentModal(
    svg: SVGSVGElement,
    height: number,
    stack: number,
    at: { x: number; y: number } | null = null,
    /** `at` and `height` are final: the caller fitted it to the canvas. */
    exact = false
  ): (() => void) | null {
    // A later modal sits a little nearer than the one before, so two open
    // at once (dead, then the tab hidden) do not share a plane: the newer is
    // drawn over the older and is what a press reaches.
    const nearer = Math.max(0.5, 1 - 0.06 * stack)
    const scene = this.scene
    if (scene == null) return null
    const xrFrames = this.xrFrames
    const xrCam = this.xrHelper?.baseExperience?.camera
    if (this.xrActive) {
      if (xrFrames == null || xrCam == null) return null
      // A panel you read and then press: in front, at arm's length and a
      // touch low, riding the body frame so a glance away does not take it
      // with you but turning round brings it along.
      // Measured from the eye: the body frame's origin is the rig's floor, and
      // the eye is the head's height above it, which is yours, not a standing
      // 1.6 m. Seated, a fixed 1.6 put the panel over your head, tilted to
      // face a point above it.
      const eyeY = xrCam.position.y > 0.3 ? xrCam.position.y : 1.6
      const panel = attachFramePanel(scene, xrCam, xrFrames.get('body'), {
        frame: 'body',
        anchor: {
          azimuthDeg: 0,
          elevationDeg: -10,
          distance: 1.1 * nearer,
          focus: [0, eyeY, 0],
        },
        presence: 'both',
        reveal: 'always',
        layer: 'modal',
        svg,
        width: 0.6,
        resolution: 1024,
      })
      const obs = scene.onBeforeRenderObservable.add(() => panel.update())
      return () => {
        scene.onBeforeRenderObservable.remove(obs)
        panel.dispose()
      }
    }
    const cam = scene.activeCamera
    if (cam == null || this._flatDom()) return null
    // Its own head-locked frame, because a scene with no other flat panels
    // has none.
    const frames = XrFrames.flat(scene, cam)
    const cnv = this.parts.canvas as HTMLCanvasElement
    // No taller than most of the canvas, and no WIDER than it: a phone held
    // upright is narrower than a panel made for a monitor is wide.
    const vb = svg.viewBox?.baseVal
    const aspect = vb != null && vb.height > 0 ? vb.width / vb.height : 1
    const tall = exact
      ? height
      : Math.min(
          height,
          (cnv.clientHeight || 600) * 0.8,
          ((cnv.clientWidth || 800) * 0.94) / aspect
        )
    // Centred on `at` (client x, y) when given, kept wholly on the canvas.
    let left: ScreenLength = '50%'
    let top: ScreenLength = '50%'
    if (at != null) {
      const r = cnv.getBoundingClientRect()
      const keep = (v: number, size: number, half: number) =>
        exact ? v : Math.max(half, Math.min(size - half, v))
      left = keep(at.x - r.left, r.width, (tall * aspect) / 2)
      top = keep(at.y - r.top, r.height, tall / 2)
    }
    const panel = attachFramePanel(
      scene,
      cam as BABYLON.TargetCamera,
      frames.get('face'),
      {
        frame: 'face',
        anchor: { position: [0, 0, 1] },
        presence: 'both',
        reveal: 'always',
        layer: 'modal',
        svg,
        width: 0.3,
        resolution: 1024,
        screenAnchor: {
          left,
          top,
          anchor: 'center',
          height: tall,
          distance: nearer,
        },
      }
    )
    const obs = scene.onBeforeCameraRenderObservable.add((rendering) => {
      if (rendering !== cam) return
      frames.update(0)
      panel.update()
    })
    return () => {
      scene.onBeforeCameraRenderObservable.remove(obs)
      panel.dispose()
      frames.dispose()
    }
  }

  private _hidePausePanel(): void {
    this._pauseModal?.()
    this._pauseModal = null
    if (this._cameraWasAttached && this.camera != null) {
      this.camera.attachControl(this.parts.canvas as HTMLCanvasElement, false)
    }
    this._cameraWasAttached = false
  }

  /**
   * Watch the things that should pause a scene without being asked.
   *
   * BACKGROUNDING: a hidden tab's rAF is throttled to nothing anyway, so the
   * value here isn't saving work — it's that the player comes back to a held
   * frame and a panel rather than to a world that carried on without them.
   *
   * ORIENTATION: reported, not acted on. A phone rotating is sometimes a pause
   * ("I put it down") and sometimes nothing at all, and only the game knows
   * which — so this dispatches `orientation` with the new value and lets the
   * game decide. Note that TILT (deviceorientation) is a different, permissioned
   * API on iOS and deliberately not touched here.
   */
  private _watchPause(): void {
    if (this._pauseWatch != null) return
    const onVisibility = () => {
      if (isOff(this.pauseWhenHidden)) return
      // NOT while immersive: some browsers report the page hidden during an XR
      // session, and pausing there would fight the headset for no reason.
      if (document.hidden && !this.xrActive) this.pause('hidden')
    }
    /*
    ORIENTATION FROM THE VIEWPORT, not from `screen.orientation`.

    The Orientation API is the obvious source and the wrong one to DEPEND on —
    it is patchy on iOS, and a scene that only listens to it hears nothing on
    the devices that rotate most. But the viewport always tells the truth: when
    the device turns, `innerWidth`/`innerHeight` swap, and that is observable
    everywhere. `screen.orientation` is still read when present, for the finer
    `type`/`angle` a game may want — as extra detail, never as the trigger.

    Deliberately the VIEWPORT and not this element's own box: an embedded scene
    in a doc page is a small rectangle whose aspect says nothing about which way
    the phone is being held. Both are reported so a game can use either.
    */
    const orientationOf = () =>
      window.innerHeight >= window.innerWidth ? 'portrait' : 'landscape'
    let last = orientationOf()
    const onResize = () => {
      const now = orientationOf()
      if (now === last) return // a resize is not a rotation
      last = now
      this.dispatchEvent(
        new CustomEvent('orientation', {
          detail: {
            orientation: now,
            width: window.innerWidth,
            height: window.innerHeight,
            // Present on most platforms, absent on some iOS versions — which is
            // exactly why it isn't the trigger.
            type: screen.orientation?.type,
            angle: screen.orientation?.angle,
          },
          bubbles: true,
        })
      )
    }
    document.addEventListener('visibilitychange', onVisibility)
    window.addEventListener('resize', onResize)
    // orientationchange fires before the viewport settles on some browsers, so
    // it's a second nudge into the same debounced check, not a separate path.
    window.addEventListener('orientationchange', onResize)
    this._pauseWatch = () => {
      document.removeEventListener('visibilitychange', onVisibility)
      window.removeEventListener('resize', onResize)
      window.removeEventListener('orientationchange', onResize)
    }
  }

  /** Flip it. What the default panel's button and a pause key both want. */
  togglePause(): void {
    if (this._paused) this.resume()
    else this.pause('user')
  }

  sceneCreated: B3dCallback = noop
  update: B3dCallback = noop
  // Override the default WebXR setup entirely. When set (not noop) it runs
  // instead of the built-in Enter-VR button — call it to wire your own XR
  // experience (e.g. custom features, teleportation, controller models).
  setupXr: B3dCallback = noop
  /**
   * A dual-presence settings panel. Return the widgets to show; the SAME
   * definitions are drawn flat (in the scene, opened by the owl on the system
   * bar; `flat-ui="dom"` makes it an HTML overlay) AND in a headset (under the
   * system bar, which carries Exit VR). Both bind to the same reactive values,
   * so they stay in sync. Rebuilt each time it opens, so a hook that reads
   * async state is current; `refreshScenePanel()` updates an open one.
   */
  // Defaults to a function (not undefined) so the element creator recognises
  // it as a settable callback prop, like sceneCreated/update.
  scenePanel: (host: B3d) => Widget3d[] = () => []

  /**
   * Buttons of your own on the settings panel's icon bar (undo, redo…), at its
   * right end after the scene's diagnostics. Each is an `iconBar3d` item
   * (`icon`, `title`, `dim`, `active`, `handleClick`); rebuilt with the panel,
   * so `refreshScenePanel()` brings a changed `dim` up to date.
   */
  panelActions: (host: B3d) => IconBarItem[] = () => []

  /**
   * The centred in-scene panel shown while paused. Return your own rows to
   * replace the default (a title and a Continue button) — a title screen, a
   * settings menu, a "you were away" summary.
   *
   * `resume` is passed in rather than left to be found: whatever you build must
   * be able to let the player back in, and a pause panel with no way out is the
   * failure mode this whole feature exists to avoid.
   *
   * Defaults to a function (not undefined) so the element creator treats it as
   * a settable prop, like `scenePanel`.
   */
  pausePanel: (host: B3d, resume: () => void) => Widget3d[] | null = () => null

  /*
  Body-anchored XR panels: pinned to a reference frame (default `body`) and
  revealed by looking toward them. The named PINS (`waist`, `left-shoulder`,
  `right-shoulder`, `overhead`, `wrist`; see b3d-panel) are places for a
  game's own panels; none ship filled. The placeholder Inventory, Journal,
  Quick Access and Menu that used to sit on them went when the inventory
  moved to the system bar (Tonio: "They are pin locations"). Declared
  `<tosi-b3d-panel>` children are the set; ones with an `icon` go on
  the system bar instead. Like scenePanel, a function so the element creator
  treats it as a prop.
  */
  bodyPanels: (host: B3d) => FramePanelSpec[] = (host) => {
    const panels: FramePanelSpec[] = Array.from(
      host.querySelectorAll('tosi-b3d-panel')
    )
      .map((el) =>
        (el as unknown as { toSpec?: () => FramePanelSpec }).toSpec?.()
      )
      .filter((s): s is FramePanelSpec => s != null)
    // The face crosshair is a PIN TARGET for aim-tracking UX — not something that
    // belongs on screen everywhere (no more than the quick-access bar does). Opt in
    // with `xr-reticle="on"` (e.g. when a weapon tracks it); default hides it.
    if (this.xrReticle === 'on') {
      panels.push({
        frame: 'face',
        anchor: { position: [0, 0, 2], focus: [0, 0, 0] },
        reveal: 'always',
        blend: 'add',
        view: 'first', // crosshair only when looking through your own eyes
        // Built in: a `/reticle.svg` url 404'd on any site but ours.
        svg: new DOMParser().parseFromString(reticleSvg, 'image/svg+xml')
          .documentElement as unknown as SVGSVGElement,
        width: 0.24,
      })
    }
    return panels
  }

  private lastRender = 0

  /** Seconds of wall clock since the previous rendered frame (clamped to

   * 100ms so a backgrounded tab can't teleport the sim). Use this — NOT

   * `engine.getDeltaTime()` — for anything advancing state inside a scene

   * observer; see the note in `_update`. */

  /** SIM seconds since the last rendered frame — scaled, and 0 while paused. */
  frameDelta = 1 / 60
  private _realDelta = 1 / 60
  private _simElapsed = 0
  private _realElapsed = 0
  private _frameCount = 0

  /**
   * Everything a per-frame callback should need, in one object.
   *
   * Tonio's framing: *"make it easy to do the right thing."* A bare `dt` makes
   * you go and find the rest — which clock am I on, is the world paused, how
   * long has this actually been running — and each caller answers it slightly
   * differently. Handing over the package means the correct choice is the one
   * already in your hand.
   *
   * Reach for `dt` unless you know why not; `realDt` is for the things that
   * must not slow down when the world does.
   */
  /**
   * The scene's wind right now, gusts included. See [[wind]].
   *
   * Zero speed means "no scene wind", and children fall back to their own
   * attributes — which is what makes this additive rather than a migration.
   */
  get wind(): Wind {
    const speed = Number((this as any).windSpeed ?? 0) || 0
    if (speed === 0) return { ...NO_WIND }
    const base = windFromPolar(
      speed,
      Number((this as any).windBearingDeg ?? 0) || 0
    )
    const gust = Number((this as any).windGust ?? 0) || 0
    return gust > 0
      ? gustAt(base, this.frameInfo().elapsed, { amount: gust })
      : base
  }

  private _weatherCells: WeatherCell[] = []
  private _weatherDebugOff: (() => void) | null = null

  /**
   * **The weather at (x, z), now** — the scene's base (its wind, gusts
   * included) plus every weather cell that reaches the point. The one
   * question every weather consumer asks; see [[weather]] and
   * WEATHER-DESIGN.md. Consumers read it at THEIR position, which is what
   * makes a lee calm and a storm local.
   */
  weatherAt(x: number, z: number): WeatherSample {
    return composeWeather(
      { ...CALM, wind: this.wind },
      this._weatherCells,
      x,
      z
    )
  }

  /** The weather cells in force (read-only; add with `addWeatherCell`). */
  get weatherCells(): readonly WeatherCell[] {
    return this._weatherCells
  }

  /** The weather where the viewer is (the active camera). */
  weatherHere(): WeatherSample {
    const c = this.scene?.activeCamera?.globalPosition
    return c ? this.weatherAt(c.x, c.z) : { ...CALM, wind: this.wind }
  }

  /** A region whose weather differs (`<tosi-b3d-weather-cell>` uses this).
   * The cell is read live, so moving it moves its weather. Returns a remover. */
  addWeatherCell(cell: WeatherCell): () => void {
    this._weatherCells.push(cell)
    if (this._weatherDebugOff == null) {
      this._weatherDebugOff = this.addDebugSource({
        name: 'Weather',
        lines: () => {
          const w = this.weatherHere()
          return [
            `wind ${Math.hypot(w.wind.x, w.wind.z).toFixed(1)}m/s cover=${
              w.coverage == null ? '-' : w.coverage.toFixed(2)
            } rain=${w.precipitation.toFixed(2)} storm=${w.storminess.toFixed(
              2
            )} cells=${this._weatherCells.length}`,
          ]
        },
      })
    }
    return () => {
      const i = this._weatherCells.indexOf(cell)
      if (i >= 0) this._weatherCells.splice(i, 1)
    }
  }

  frameInfo(): FrameInfo {
    return {
      dt: this.frameDelta,
      realDt: this._realDelta,
      elapsed: this._simElapsed,
      realElapsed: this._realElapsed,
      scale: Math.max(0, Number((this as any).timeScale ?? 1) || 0),
      paused: this._paused || this._frozen,
      frame: this._frameCount,
    }
  }
  private sceneListeners: SceneAdditionHandler[] = []
  private pastAdditions: SceneAdditions[] = []
  private _sceneReady = false
  // Pull-model readiness: B3dChild components call whenReady() from their own
  // connectedCallback to insert themselves once the scene is up. Runs the callback
  // immediately if the scene is already ready, else queues it for the flush below.
  private _readyQueue: Array<() => void> = []
  // Durable — see whenDisposed. NOT cleared by teardown, so a handler
  // registered once still fires for the scene after next.
  private _disposeHandlers: Array<() => void> = []
  private _libraries = new Map<string, Set<any>>()

  /**
   * Run `cb` when the scene is ready — now if it already is, else on scene-ready.
   *
   * **It is a promise, not a hope.** A queued callback survives a teardown and
   * fires against the NEXT scene, because the alternative is the failure this
   * whole area specialises in: register, have the scene torn down before it was
   * ready, and your callback is dropped with no error and nothing to observe.
   * If the element is never re-added the callback is simply garbage along with
   * it, which costs nothing.
   */
  whenReady(cb: () => void): void {
    if (this._sceneReady) cb()
    else this._readyQueue.push(cb)
  }

  /**
   * Run `cb` when the scene is torn down — the other half of `whenReady`, and
   * the half that did not exist. Returns an unsubscribe.
   *
   * Anything holding a reference INTO the scene (a mesh, a material, an
   * observer, a timer closing over one) needs this: after teardown those
   * references are to a disposed scene, and Babylon's failure mode there is a
   * black material that still reports `isReady()` — silent, not loud.
   *
   * Subscriptions are durable across a rebuild; scene STATE is not. So a
   * handler registered once keeps working for every subsequent scene, and does
   * not need re-registering.
   */
  whenDisposed(cb: () => void): () => void {
    this._disposeHandlers.push(cb)
    return () => {
      const i = this._disposeHandlers.indexOf(cb)
      if (i > -1) this._disposeHandlers.splice(i, 1)
    }
  }

  addSceneListener(callback: SceneAdditionHandler): void {
    this.sceneListeners.push(callback)
    for (const additions of this.pastAdditions) {
      callback(additions)
    }
  }

  removeSceneListener(callback: SceneAdditionHandler): void {
    const idx = this.sceneListeners.indexOf(callback)
    if (idx > -1) {
      this.sceneListeners.splice(idx, 1)
    }
  }

  register(additions: SceneAdditions): void {
    this.pastAdditions.push(additions)
    for (const callback of this.sceneListeners) {
      callback(additions)
    }
  }

  // --- Floating origin: keeping the whole world shiftable, not just the player ---
  //
  // When the terrain rebases (see B3dTerrain.resetOrigin) the world is moved so the
  // viewpoint returns near the origin. EVERYTHING that carries a world position must
  // move by the same amount or it drifts relative to the terrain. Two ways in:
  //
  //  - registerWorldRoot(node): the entity's world position lives ENTIRELY on the
  //    node (inert targets, props, other vehicles). We move the node.
  //  - addOriginListener(cb): the entity also holds world coordinates in JS (a
  //    projectile integrating its own position, remembered target positions, AI
  //    memory). It gets (dx, dz) and fixes ITSELF — node AND JS state. Such an
  //    entity must NOT also registerWorldRoot (that would shift its node twice).
  private _worldRoots = new Set<BABYLON.TransformNode>()
  private _originShiftListeners: Array<(dx: number, dz: number) => void> = []
  private _originOffset = { x: 0, z: 0 }
  /**
   * How far the floating origin has moved in all: a scene point plus this is
   * where it is in the world, which a rebase does not change.
   */
  get originOffset(): { x: number; z: number } {
    return { ...this._originOffset }
  }

  // Everything detectable on radar this scene (targets, the player's own missiles,
  // waypoints). A radar platform — the aircraft HUD — enumerates these each frame.
  // Blips self-register (b3d-radar-blip on connect; spawnProjectile for a missile)
  // and unregister on dispose. Position is pulled live, so movers just work.
  private _radarBlips = new Set<RadarBlip>()

  // The scene's combat state (pure, deterministic; see destroyable.ts). Combat
  // components (b3d-destroyable/warhead/launcher) find it via findB3dOwner and
  // share it; the render loop advances it (regen + chain reactions) each frame.
  readonly combat = new CombatWorld()

  // Whether the flat gear panel's click handler is wired (idempotent setup).
  private _scenePanelWired = false

  // NPC nameplates, live in flat AND XR. Keyed by biped element; a cached list is
  // iterated per frame (no per-frame allocation), and a throttled scan adds/removes
  // as bipeds' GLBs load or leave.
  private _nameplates = new Map<Element, Nameplate>()
  private _nameplateList: Nameplate[] = []
  private _nameplateScan = 0

  /**
   * CAVITIES — open air that lives INSIDE the ground (a bore, a cavern).
   *
   * Anything that navigates by "terrain is a heightfield below me" needs to
   * know when that stopped being true: a flat ground-plane floor, a downward
   * ray, a landing gate. A cavity predicate is how a volumetric patch tells
   * the rest of the engine "here, the rule is suspended" without either side
   * knowing about the other — the same shape as the origin listeners above,
   * and for the same reason.
   */
  addCavity(predicate: (x: number, y: number, z: number) => boolean): void {
    this._cavities.push(predicate)
  }

  removeCavity(predicate: (x: number, y: number, z: number) => boolean): void {
    const i = this._cavities.indexOf(predicate)
    if (i >= 0) this._cavities.splice(i, 1)
  }

  /** Is this world point inside open air within the ground? False when no
   * patch has claimed it — so a scene with no cavities pays one array-length
   * check and behaves exactly as it always did. */
  insideCavity(x: number, y: number, z: number): boolean {
    for (let i = 0; i < this._cavities.length; i++) {
      if (this._cavities[i](x, y, z)) return true
    }
    return false
  }

  private _cavities: ((x: number, y: number, z: number) => boolean)[] = []

  registerWorldRoot(node: BABYLON.TransformNode): void {
    this._worldRoots.add(node)
  }

  unregisterWorldRoot(node: BABYLON.TransformNode): void {
    this._worldRoots.delete(node)
  }

  addOriginListener(callback: (dx: number, dz: number) => void): void {
    this._originShiftListeners.push(callback)
  }

  removeOriginListener(callback: (dx: number, dz: number) => void): void {
    const idx = this._originShiftListeners.indexOf(callback)
    if (idx > -1) this._originShiftListeners.splice(idx, 1)
  }

  registerRadarBlip(blip: RadarBlip): void {
    this._radarBlips.add(blip)
  }

  unregisterRadarBlip(blip: RadarBlip): void {
    this._radarBlips.delete(blip)
  }

  /** Every radar-detectable blip in the scene (targets, own missiles, waypoints). */
  get radarBlips(): ReadonlySet<RadarBlip> {
    return this._radarBlips
  }

  /**
   * Move every world-space thing by (-dx, -dz) so the viewpoint returns near the
   * origin with no visible motion. Called by the terrain AFTER it has rebased its
   * own tiles by (dx, dz). Shifts: the camera CARRIER (the piloted entity if one is
   * driven — the chase rig re-derives from it each frame, so shifting the rig would
   * be overwritten; else the camera's parent; else the camera), every registered
   * world root, and every addOriginListener listener (which fixes its own node + JS).
   * Skybox/water are viewer/origin-centred and intentionally NOT shifted.
   */
  shiftOrigin(dx: number, dz: number): void {
    if (dx === 0 && dz === 0) return
    this._originOffset.x += dx
    this._originOffset.z += dz
    const shifted = new Set<any>()
    const move = (node: any) => {
      if (node == null || shifted.has(node)) return
      node.position.x -= dx
      node.position.z -= dz
      shifted.add(node)
    }
    const camera = this.scene?.activeCamera
    const focused = (this.querySelector('tosi-b3d-input-focus') as any)?.focused
    const piloted =
      (focused?.getCameraTarget?.() as BABYLON.TransformNode | null) ?? null
    const carrier = piloted ?? (camera?.parent as any) ?? camera
    move(carrier)
    for (const root of this._worldRoots) move(root)
    for (const cb of this._originShiftListeners) cb(dx, dz)
    // Instrument the floating-origin desync hypothesis (VR pass 2, 'origin'
    // tag): the phantom "collide with terrain nowhere near you" fits the piloted
    // aircraft NOT being what shiftOrigin moves — in chase view the carrier can
    // be the chase rig, leaving the plane at pre-shift coords while the tiles
    // jump. Record exactly what was moved so the next pass reads the truth
    // instead of us guessing. `carrierIsPiloted:false` while flying = confirmed.
    if (this._debugCapture.has('origin')) {
      this.logDebug('origin', {
        kind: 'shiftOrigin',
        dx,
        dz,
        carrier: (carrier as any)?.name ?? null,
        piloted: (piloted as any)?.name ?? null,
        carrierIsPiloted: carrier === piloted && piloted != null,
        carrierY: (carrier as any)?.position?.y ?? null,
        worldRoots: this._worldRoots.size,
        view: focused?.cameraView ?? null,
      })
    }
  }

  registerLibrary(type: string, library: any): void {
    if (!this._libraries.has(type)) {
      this._libraries.set(type, new Set())
    }
    this._libraries.get(type)!.add(library)
    this.dispatchEvent(
      new CustomEvent('library-changed', { detail: { type, library } })
    )
  }

  unregisterLibrary(type: string, library: any): void {
    const set = this._libraries.get(type)
    if (set) {
      set.delete(library)
      if (set.size === 0) this._libraries.delete(type)
    }
    this.dispatchEvent(
      new CustomEvent('library-changed', { detail: { type, library } })
    )
  }

  getLibrary(type: string): any | null {
    const set = this._libraries.get(type)
    if (!set || set.size === 0) return null
    return set.values().next().value
  }

  getLibraries(type: string): any[] {
    const set = this._libraries.get(type)
    return set ? [...set] : []
  }

  setActiveCamera(
    camera: BABYLON.Camera,
    options: { attach?: boolean; preventDefault?: boolean } = {}
  ): void {
    const { attach = true, preventDefault = false } = options
    const cnv = this.parts.canvas as HTMLCanvasElement
    if (this.camera != null) {
      this.camera.detachControl()
    }
    this.camera = camera
    this.scene.activeCamera = camera
    if (attach) {
      camera.attachControl(cnv, preventDefault)
    }
    // Every orbit camera gets the house view controls (shift-drag and a
    // trackpad's two-finger drag pan): a demo that built its own camera was
    // left with Babylon's, and could not pan on a laptop.
    if (camera instanceof BABYLON.ArcRotateCamera) touchOrbit(camera)
  }

  /**
   * Switch the **gameplay viewpoint** — chase↔cockpit, a death spectator orbit, climbing into a
   * vehicle. This is the ONE sanctioned way to change what the player looks through, and the ONE
   * place that knows the XR rule:
   *
   * > **In an XR session the WebXR camera OWNS the view. Never swap `scene.activeCamera` — that
   * > steals it from the headset and blanks the display.** Instead the piloted entity moves the
   * > XR *rig* (it parents the rig to itself), so the head rides along.
   *
   * So: flat → swap to `camera` (returns `true`); XR → **no-op on the camera** (returns `false`,
   * so the caller can skip building a flat-only camera and let the rig handle the view). Every
   * gameplay camera change must route through here rather than `setActiveCamera` /
   * `scene.activeCamera` directly — that's what stops "it breaks in VR" from recurring
   * (it bit the chase camera, then the death orbit; centralising the rule is the fix).
   */
  setGameplayCamera(
    camera: BABYLON.Camera,
    options: { attach?: boolean; preventDefault?: boolean } = {}
  ): boolean {
    if (this.xrActive) return false
    this.setActiveCamera(camera, options)
    return true
  }

  /*
  VIEWER-RELATIVE PANELS IN THE FLAT VIEW (tosijs-3d#81).

  `<tosi-b3d-panel presence="both">` gets the same frame vocabulary flat as in a
  headset — the frames just follow the flat camera (`XrFrames.flat`). ONE panel
  in both, rather than a flat overlay and a VR panel to keep in step.

  Rebuilt when the declared panels or the active camera change (checked every
  30 ticks — a panel is not something that changes per frame), and dropped the
  moment XR builds its own frames, so the two sets never coexist.
  */
  private _flatFrames: XrFrames | null = null
  private _flatPanels: Array<{
    update: (ctx?: { firstPerson?: boolean }) => void
    dispose: () => void
    setSvg: (next: SVGSVGElement) => void
    /** What it was built from, less its SVG; equal means keep it. */
    key: string
    svg: SVGSVGElement | undefined
  }> = []
  /** The camera the flat panels' frames follow (a new one rebuilds them all). */
  private _flatCam = -1
  private _flatSig = ''
  private _flatCheckIn = 0
  private _flatHandWarned = new Set<string>()
  private _flatPoseObs: BABYLON.Nullable<BABYLON.Observer<BABYLON.Camera>> =
    null

  /*
  THE CORNER TOOLBAR, IN THE SCENE (#3307). It mirrors the HTML pair (now
  three: settings, Enter VR, full screen) rather than redoing them: what shows,
  what is enabled, and a press is that button's own click, so VR entry and full
  screen keep one definition and still run inside the user's press. The HTML
  lozenge is hidden while this is up; `flat-ui="dom"` keeps it instead.
  */
  private _sceneBar: SystemBar | null = null

  /*
  NOTIFICATIONS (notifications.ts). What is posted is kept by the centre;
  each is drawn in flight by the toast layer (a little above the eyeline,
  then up into the system bar), and while any is active the bar has a bell
  whose list shows them and dismisses one or all. Nothing is built until the
  first is posted.
  */
  private _notes = notificationCenter()
  private _toasts: ToastLayer | null = null
  private _bell: ReturnType<typeof barMenu> | null = null
  private _notesOff: (() => void) | null = null

  /**
   * Tell the player something: a message, or what tosijs-ui's
   * `postNotification` takes (`message`, `type`, `icon`, `duration` in
   * seconds, `progress`, `close`, `color`). It appears a little above their
   * eyeline, then rises into the system bar, whose bell lists what is still
   * active. Returns what dismisses it.
   */
  postNotification(spec: NotificationSpec | string): () => void {
    this._notesOff ??= this._notes.subscribe(() => this._syncBell())
    // A screen reader hears it: the scene's status region says it.
    const said = this.parts?.sceneAnnouncer as HTMLElement | undefined
    if (said != null)
      said.textContent = typeof spec === 'string' ? spec : spec.message
    return this._notes.post(spec, realNow() / 1000)
  }
  /** The active notifications, oldest first. */
  get notifications(): PostedNotification[] {
    return this._notes.active
  }
  /** Dismiss every active notification. */
  dismissNotifications(): void {
    this._notes.dismissAll()
  }

  /*
  MORE: the buttons a bar has no room for (system-bar's `barOverflow`), as a
  list under a three-dots button. Each row is the button it stands for: its
  icon and name, ticked while its panel shows, and a press is that button's
  own click; a bar menu's row opens its choices beside the list, as a
  submenu. Made the first time a bar is too full, so a scene whose buttons
  fit never has it.
  */
  private _more: ReturnType<typeof barMenu> | null = null
  /** The buttons the bar on show left out (More's rows). */
  private _barOverflow: readonly HTMLButtonElement[] = []
  private _moreButton(): HTMLButtonElement | null {
    if (this._more == null) {
      this._more = barMenu({
        icon: 'moreHorizontal',
        title: 'More',
        layout: 'list',
        options: () => this._moreOptions(),
      })
      this.append(this._more)
    }
    // Minted with the other system buttons (and seated in the lozenge).
    let b = this._systemButtonOf.get(this._more)
    if (b == null) {
      this._systemButtons()
      b = this._systemButtonOf.get(this._more)
    }
    return b ?? null
  }
  /** Where `b` is on `bar`: its own place, or More's when it is under More. */
  private _barCentre(bar: SystemBar, b: HTMLButtonElement): number | null {
    const own = bar.buttonCentre(b)
    if (own != null || !bar.overflow.includes(b)) return own
    const more = this._more ? this._systemButtonOf.get(this._more) : null
    return more != null ? bar.buttonCentre(more) : null
  }
  /** What a bar is built with: how many fit, and More for the rest. */
  private _barOptions(fit: () => number): SystemBarOptions {
    return {
      fit: () => {
        const max = Number(this.barMax) || 0
        return Math.max(1, max > 0 ? Math.min(max, fit()) : fit())
      },
      more: () => this._moreButton(),
      handleOverflow: (rest) => {
        this._barOverflow = rest
        const b = this._more ? this._systemButtonOf.get(this._more) : null
        if (b != null && b.hidden !== (rest.length === 0))
          b.hidden = rest.length === 0
        // Nothing left in it: a list that is open closes.
        if (rest.length === 0 && this._more && this._sysPanels.has(this._more))
          this._closeSystemPanel(this._more)
      },
    }
  }
  /** The flat bar's room: the canvas's width, less a margin each side. */
  private _flatBarFit(): number {
    const W = (this.parts?.canvas as HTMLElement | undefined)?.clientWidth ?? 0
    if (!(W > 0)) return Infinity
    return Math.floor((W - 16 - 2 * BAR_PAD + BAR_GAP) / (BAR_BUTTON + BAR_GAP))
  }
  /** The headset bar's room: the person's view across, less a margin each side. */
  private _xrBarFit(): number {
    const half =
      XR_BAR_DISTANCE *
      Math.tan(
        (Math.max(10, this._xrViewHalfWideDeg - XR_LAYOUT_MARGIN_DEG) *
          Math.PI) /
          180
      )
    const units = (2 * half) / XR_BAR_UNIT
    return Math.floor((units - 2 * BAR_PAD + BAR_GAP) / (BAR_BUTTON + BAR_GAP))
  }
  /** More's rows: one for each button the bar left out. */
  private _moreOptions(): BarMenuOption[] {
    const panelOf = this._panelOfButton()
    const option = (it: RadialItem): BarMenuOption => ({
      label: it.label,
      ...(typeof it.icon === 'string' ? { icon: it.icon } : {}),
      ...(it.disabled ? { disabled: true } : {}),
      ...(it.checked ? { checked: true } : {}),
      ...(it.items != null
        ? {
            items: () =>
              (typeof it.items === 'function' ? it.items() : it.items ?? [])
                .filter((sub) => !sub.spacer)
                .map(option),
          }
        : { handleSelect: () => it.handleSelect?.() }),
    })
    return this._barOverflow.map((b) => {
      const item = this._barItem(b, panelOf)
      // A row wears the button's icon by name (a list draws names): a system
      // panel's button says which, and the scene's own are known.
      const named =
        b.dataset.icon ||
        ROW_ICON[b.getAttribute('part') ?? ''] ||
        ROW_ICON[b.title]
      return option({
        ...item,
        icon: named && iconExists(named) ? named : undefined,
      })
    })
  }
  /** Each system panel's button, back to its panel. */
  private _panelOfButton(): Map<HTMLButtonElement, Element> {
    const panelOf = new Map<HTMLButtonElement, Element>()
    for (const { el } of this._systemEntries()) {
      const b = this._systemButtonOf.get(el)
      if (b != null) panelOf.set(b, el)
    }
    return panelOf
  }
  /**
   * A bar button as a choice (a ring's slice, a row of More): its name and
   * icon, ticked while its panel shows; picking it is its click, and a bar
   * menu's is its own choices.
   */
  private _barItem(
    b: HTMLButtonElement,
    panelOf: Map<HTMLButtonElement, Element>
  ): RadialItem {
    const menu = panelOf.get(b) as
      | { radialItems?: () => RadialItem[] }
      | undefined
    const icon = b.querySelector('svg') as SVGElement | null
    return {
      label: b.title || b.getAttribute('aria-label') || '',
      ...(icon != null ? { icon } : {}),
      disabled: b.disabled,
      // Its panel showing: ticked, and picking it closes it (its click toggles).
      checked:
        b.getAttribute('aria-pressed') === 'true' ||
        b.getAttribute('aria-expanded') === 'true',
      ...(menu?.radialItems != null
        ? { items: () => menu.radialItems!() }
        : { handleSelect: () => b.click() }),
    }
  }

  /** The bell is on the bar while anything is active. */
  private _syncBell(): void {
    const any = this._notes.active.length > 0
    if (any && this._bell == null) {
      // A row holds about this many characters: a longer message is cut
      // short there and read in full beside it.
      const ROW = 32
      const lines = (m: string) => {
        const out: string[] = []
        let line = ''
        for (const word of m.split(/\s+/)) {
          if (line && (line + ' ' + word).length > ROW) {
            out.push(line)
            line = word
          } else line = line ? line + ' ' + word : word
        }
        if (line) out.push(line)
        return out
      }
      this._bell = barMenu({
        icon: 'bell',
        title: 'Notifications',
        layout: 'list',
        // Newest first; a row dismisses its own, and the last row all.
        options: () => {
          const notes = this._notes.active.slice().reverse()
          return [
            ...notes.map((n) => {
              const said =
                n.progress != null
                  ? `${n.message} ${Math.round(n.progress)}%`
                  : n.message
              const dismiss = () => this._notes.dismiss(n.id)
              if (said.length <= ROW)
                return { label: said, icon: 'close', handleSelect: dismiss }
              return {
                label: said.slice(0, ROW - 1).trimEnd() + '…',
                items: [
                  ...lines(said).map((label) => ({ label, disabled: true })),
                  { separator: true },
                  { label: 'dismiss', icon: 'close', handleSelect: dismiss },
                ],
              }
            }),
            ...(notes.length > 1
              ? [
                  { separator: true },
                  {
                    label: 'dismiss all',
                    icon: 'trash',
                    handleSelect: () => this._notes.dismissAll(),
                  },
                ]
              : []),
          ]
        },
      })
    }
    const bell = this._bell
    if (bell == null) return
    if (any && !bell.isConnected) this.append(bell)
    else if (!any && bell.isConnected) bell.remove()
  }

  /** Each frame, where the panels are posed: time passes and what is in flight is drawn. */
  private _toastFrame(): void {
    if (this._notesOff == null) return
    const now = realNow() / 1000
    this._notes.step(now)
    const scene = this.scene
    if (scene == null) return
    this._toasts ??= toastLayer(this._notes, {
      scene,
      flat: () => {
        const cam = scene.activeCamera as BABYLON.TargetCamera | null
        return !this.xrActive && this._flatFrames != null && cam != null
          ? { frame: this._flatFrames.get('face'), camera: cam }
          : null
      },
      xr: () => {
        const cam = this.xrHelper?.baseExperience?.camera
        return this.xrActive && this.xrFrames != null && cam != null
          ? {
              frame: this.xrFrames.get('eye'),
              camera: cam,
              distance: XR_BAR_DISTANCE,
              unit: XR_BAR_UNIT,
            }
          : null
      },
      flatTarget: () => {
        const bar = this._sceneBar
        const b = this._bell ? this._systemButtonOf.get(this._bell) : null
        const c = bar != null && b != null ? this._barCentre(bar, b) : null
        if (bar == null || c == null) return null
        return {
          x: this._flatBarLeft(bar.svg.viewBox.baseVal.width) + c,
          y: 8 + BAR_HEIGHT / 2,
        }
      },
      xrTarget: () => {
        const bar = this._xrBar
        const b = this._bell ? this._systemButtonOf.get(this._bell) : null
        const c = bar != null && b != null ? this._barCentre(bar, b) : null
        const across =
          bar == null || c == null
            ? 0
            : (c - bar.svg.viewBox.baseVal.width / 2) * XR_BAR_UNIT
        return {
          azimuthDeg: (Math.atan2(across, XR_BAR_DISTANCE) * 180) / Math.PI,
          elevationDeg: this._xrBarElev,
        }
      },
      // It has arrived: the bell says so.
      handleArrive: () => this._bell?.attention?.(),
    })
    this._toasts.frame(now)
  }
  /*
  FOCUS IN PANELS, for a gamepad and the keyboard. When a panel opens, its
  default control takes the focus (`button3d({ default: true })`, else the
  first). Up and down (Tab and shift-Tab) step through its controls and
  cycle; left and right move a slider, a choice or a caret (`pad-ui`). The
  ring shows only for a pad or the keyboard: a mouse press hides it.

  GAMEPAD UI MODE. A pad has no pointer. Holding D-pad up opens the system
  bar as a ring (`openSystemRing`): point a stick, let go to press. Open
  panels stay open: their slices are ticked and picking one closes it, and
  `close all` (at the bottom) closes them all. `setPadUi(true)` still puts
  the focus on the bar itself: left and right step, B presses, down goes into
  the open panel.
  A panel that pops up while the pad is what you last used (a chest you
  opened with B) takes the pad straight away, and gives it back when it
  closes. While the mode is on the UI owns the D-pad and B (`padUiOwns`), so
  a press that moves the focus does not also reload or use. Flat only: a
  headset points.
  */
  private _padUi: {
    zone: 'bar' | 'panel'
    /** Turned on by a panel popping up: off again when it closes. */
    auto: boolean
  } | null = null
  /** The open panel's focus, by a key that survives its rebuilds. */
  private _panelNav: {
    key: unknown
    root: SVGSVGElement
    nav: PadNavigator
  } | null = null
  private _padSrc: HardwareGamepadSource | null = null
  private _padPulse = createFocusPulse({
    activate: ['buttonB'],
    back: [],
    // Up and down cycle, so they need no repeat (and up is held to leave).
    repeat: ['dpadLeft', 'dpadRight'],
  })
  private _padUpSince = -1
  private _padUpFired = false
  /** Both bumpers down (L1 and R1): since when, and whether it opened the ring. */
  private _padChordSince = -1
  private _padChordFired = false
  private _padBumpersDown = false
  /**
   * Does the game have the bumpers (a driven player, or a hold given to one)?
   * Then both held together are the game's, not the system ring's.
   */
  private _gameHasBumpers(): boolean {
    const focus = this.querySelector('tosi-b3d-input-focus') as {
      focused?: unknown
    } | null
    return (
      focus?.focused != null ||
      this._radial?.claims('leftBumper') === true ||
      this._radial?.claims('rightBumper') === true
    )
  }
  /** B's tap or hold, on a control that has a menu. */
  private _padHold = pressState()
  /** The control (its path) B went down on: its release acts only there. */
  private _padPressOn: string | null = null
  private _padRing: SVGRectElement | null = null
  /** The pad, not the mouse or keys, was the last thing used. */
  private _padLastUsed = false
  /** Tab moved the focus (the ring shows until the mouse is used). */
  private _keyNav = false
  private _offPadKeys: (() => void) | null = null
  /** Is the gamepad UI mode on (D-pad and B drive the bar and panels)? */
  get padUiActive(): boolean {
    return this._padUi != null
  }
  /** Turn the gamepad UI mode on (focus on the bar) or off. */
  setPadUi(on: boolean): void {
    if (on === (this._padUi != null)) return
    const owned = [
      'dpadUp',
      'dpadDown',
      'dpadLeft',
      'dpadRight',
      'buttonB',
    ] as const
    if (on) {
      this._padUi = { zone: 'bar', auto: false }
      for (const k of owned) padUiOwns.add(k)
      this._sceneBar?.setPadFocus(0)
    } else {
      this._padUi = null
      for (const k of owned) padUiOwns.delete(k)
      this._sceneBar?.setPadFocus(-1)
    }
  }
  /** The panel focus can go into: a stable key, where to draw, its controls. */
  private _padPanel(): {
    key: unknown
    root: SVGSVGElement
    controls: () => ControlNode[]
  } | null {
    // A modal (the pause, a respawn) blocks everything behind it: the
    // newest one has the focus, or B presses what it covers.
    const modal = [...this._modals].pop()?.svg as
      | (SVGSVGElement & { controls?: () => ControlNode[] })
      | undefined
    if (modal?.controls != null)
      return {
        key: modal,
        root: modal,
        controls: () => modal.controls!(),
      }
    const live = this._livePanel() as
      | (SVGSVGElement & { controls?: () => ControlNode[] })
      | null
    /*
    THE PANEL LAST PRESSED (or opened) HAS THE FOCUS, while it is open:
    with the settings panel or a tool beside the inventory, Tab and the pad
    go to the one you touched, as in any windowed UI.
    */
    const focus = this._panelFocus
    const focused =
      focus === 'settings' || focus == null
        ? undefined
        : (this._sysPanels.get(focus as Element)?.content as
            | (SVGSVGElement & { controls?: () => ControlNode[] })
            | undefined)
    if (focus !== 'settings' && focused?.controls != null)
      return {
        key: focus,
        root: focused,
        controls: () =>
          (
            this._sysPanels.get(focus as Element)?.content as unknown as {
              controls?: () => ControlNode[]
            }
          )?.controls?.() ?? [],
      }
    // The settings panel is rebuilt as its sections open: one key for it.
    if (live?.controls != null)
      return {
        key: 'settings',
        root: live,
        controls: () =>
          (
            this._livePanel() as unknown as {
              controls?: () => ControlNode[]
            } | null
          )?.controls?.() ?? [],
      }
    for (const [key, p] of this._sysPanels) {
      const c = p.content as SVGSVGElement & {
        controls?: () => ControlNode[]
      }
      if (c.controls != null)
        return {
          key,
          root: c,
          controls: () =>
            (
              this._sysPanels.get(key)?.content as unknown as {
                controls?: () => ControlNode[]
              }
            )?.controls?.() ?? [],
        }
    }
    return null
  }
  /**
   * Where the pad's focused control is on the page (client x, y of its
   * middle), when its panel is a system panel shown flat; else null.
   */
  /**
   * Where a focused control is on screen (its middle, client pixels), and how
   * big `size` of its own units is there. A control in a popup has its box in
   * the popup's units, so it is mapped through the popup's own plane: through
   * the panel, a key's ring opened far from the key.
   */
  private _padFocusPlace(
    node: {
      box?: { x: number; y: number; w: number; h: number }
      surface?: Element
    },
    size?: number,
    at?: { x: number; y: number }
  ): { x: number; y: number; size?: number } | null {
    const box = node.box
    if (box == null) return null
    let map:
      | ((x: number, y: number) => { x: number; y: number } | null)
      | null = null
    if (node.surface != null) {
      const plane = Array.from(
        this.querySelectorAll('tosi-b3d-svg-plane')
      ).find(
        (p) => (p as unknown as B3dSvgPlane).svgElement === node.surface
      ) as unknown as B3dSvgPlane | undefined
      if (plane != null) map = (x, y) => plane.toClient(x, y)
    } else {
      const key = this._panelNav?.key
      if (key instanceof Element)
        map = (x, y) => this._systemContentToClient(key, x, y)
    }
    if (map == null) return null
    const c = at
      ? map(box.x + at.x, box.y + at.y)
      : map(box.x + box.w / 2, box.y + box.h / 2)
    if (c == null) return null
    if (!(size != null && size > 0)) return c
    // Pixels per unit, measured across the box.
    const a = map(box.x, box.y)
    const b = map(box.x + box.w, box.y + box.h)
    const units = Math.hypot(box.w, box.h)
    if (a == null || b == null || units <= 0) return c
    return { ...c, size: (size * Math.hypot(b.x - a.x, b.y - a.y)) / units }
  }
  /** Draw the focus ring round `box` in `root` (null: none). */
  private _padRingAt(
    root: SVGSVGElement | null,
    box: { x: number; y: number; w: number; h: number } | null | undefined
  ): void {
    if (root == null || box == null) {
      this._padRing?.remove()
      this._padRing = null
      return
    }
    let ring = this._padRing
    if (ring == null) {
      ring = document.createElementNS('http://www.w3.org/2000/svg', 'rect')
      ring.setAttribute('fill', 'none')
      ring.setAttribute('stroke', '#ffd25a')
      ring.setAttribute('stroke-width', '3')
      ring.setAttribute('rx', '6')
      ring.setAttribute('pointer-events', 'none')
      this._padRing = ring
    }
    // A panel that rebuilt itself dropped it: put it back on top.
    if (ring.parentNode !== root || root.lastChild !== ring) root.append(ring)
    const set = (k: string, v: number) => {
      const t = String(Math.round(v * 10) / 10)
      if (ring!.getAttribute(k) !== t) ring!.setAttribute(k, t)
    }
    set('x', box.x - 2)
    set('y', box.y - 2)
    set('width', box.w + 4)
    set('height', box.h + 4)
  }
  /** Tab, shift-Tab and Enter on an open panel; a mouse press hides the ring. */
  private _listenPadKeys(): void {
    if (this._offPadKeys != null || typeof window === 'undefined') return
    const onKey = (e: KeyboardEvent) => {
      this._padLastUsed = false
      const pn = this._panelNav
      // Only the scene being used, and never under a screen reader (Tab is
      // how it walks the mirrored controls).
      if (pn == null || !this.isActiveScene || this.assistive) return
      const field = pn.nav.focused?.role === 'textbox'
      if (e.key === 'Tab') {
        pn.nav.tab(e.shiftKey ? -1 : 1)
        this._keyNav = true
        e.preventDefault()
      } else if (!this._keyNav) return
      else if ((e.key === 'Enter' || e.key === ' ') && !field) {
        pn.nav.activate()
        e.preventDefault()
      } else if ((e.key === 'ArrowLeft' || e.key === 'ArrowRight') && !field) {
        pn.nav.move(e.key === 'ArrowLeft' ? -1 : 1, 0, 'key')
        e.preventDefault()
      } else if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
        pn.nav.move(0, e.key === 'ArrowUp' ? -1 : 1, 'key')
        e.preventDefault()
      } else if (e.key === 'Escape') this._keyNav = false
    }
    const onDown = () => {
      this._padLastUsed = false
      this._keyNav = false
    }
    window.addEventListener('keydown', onKey, true)
    window.addEventListener('pointerdown', onDown, true)
    this._offPadKeys = () => {
      window.removeEventListener('keydown', onKey, true)
      window.removeEventListener('pointerdown', onDown, true)
    }
  }
  /** Once a frame: which panel has the focus, the pad's hold, its moves. */
  private _padUiTick(): void {
    if (this.xrActive || typeof window === 'undefined') return
    this._listenPadKeys()
    const bar = this._sceneBar
    // A panel opened: its default control takes the focus.
    const target = this._padPanel()
    if (target?.key !== this._panelNav?.key) {
      // The old panel's focused control hears it lost the focus.
      this._panelNav?.nav.clear()
      this._panelNav =
        target == null
          ? null
          : {
              key: target.key,
              root: target.root,
              nav: padNavigator(target.controls),
            }
      this._panelNav?.nav.focusDefault()
      const ui = this._padUi
      if (target != null && ui == null && this._padLastUsed && bar != null) {
        this.setPadUi(true)
        this._padUi!.auto = true
      }
      if (this._padUi != null && bar != null) {
        if (target != null) {
          this._padUi.zone = 'panel'
          // Where to come back to on the bar when it closes.
          if (bar.padFocus >= 0) this._padBarFrom = bar.padFocus
          bar.setPadFocus(-1)
        } else if (this._padUi.auto) this.setPadUi(false)
        else {
          this._padUi.zone = 'bar'
          if (bar.padFocus < 0) bar.setPadFocus(0)
        }
      }
    }
    if (target != null && this._panelNav != null)
      this._panelNav.root = target.root
    this._panelNav?.nav.sync()
    this._padTick(bar)
    const ui = this._padUi
    const pn = this._panelNav
    // A control in a popup (the keyboard) is on its own surface and shows
    // its own focus: a ring at its box drew a keyboard-sized frame on the panel.
    const ringed =
      pn != null &&
      (ui?.zone === 'panel' || this._keyNav) &&
      pn.nav.focused?.inPopup !== true
    this._padRingAt(
      ringed ? pn.root : null,
      ringed ? pn.nav.focused?.box : null
    )
  }
  /** The pad's part: the hold on up, then its moves in the mode. */
  /** The bar button focus left to go into a panel (-1: none). */
  private _padBarFrom = -1
  private _padTick(bar: SystemBar | null): void {
    if (typeof navigator === 'undefined') return
    if (typeof navigator.getGamepads !== 'function') return
    if (!this.hasInputFocus) return
    const src = (this._padSrc ??= new HardwareGamepadSource())
    const pad = src.poll(true)
    const now = realNow()
    const touched = Object.values(pad).some(
      (v) => typeof v === 'number' && Math.abs(v) > 0.5
    )
    if (touched) this._padLastUsed = true
    // Always run (it keeps the edges), apply only in the mode.
    const pulse = this._padPulse(pad, now)
    if (pad.dpadUp) {
      if (this._padUpSince < 0) {
        this._padUpSince = now
        // A ring already open has this press (it holds a waiting sub-ring).
        if (this._radial?.isOpen === true) this._padUpFired = true
      } else if (
        !this._padUpFired &&
        now - this._padUpSince >= PAD_UI_HOLD_MS
      ) {
        this._padUpFired = true
        // The system bar as a RING, held by up: point a stick, let go to
        // pick. Open panels stay open (the ring ticks them and closes them,
        // one by one or all). A modal stays until answered.
        if (this._modals.size > 0) return
        this.openSystemRing({ button: 'dpadUp' })
        return
      }
    } else {
      this._padUpSince = -1
      this._padUpFired = false
    }
    /*
    BOTH BUMPERS HELD (L1 and R1) for half a second open the system ring too,
    held by them (a stick points, letting go picks), when the game does not
    have the bumpers: the chord a headset makes with its grips.
    */
    this._padBumpersDown = pad.leftBumper > 0.5 && pad.rightBumper > 0.5
    if (this._padBumpersDown && !this.xrActive) {
      if (this._padChordSince < 0) {
        this._padChordSince = now
        this._padChordFired = this._radial?.isOpen === true
      } else if (
        !this._padChordFired &&
        now - this._padChordSince >= RADIAL_DWELL_MS
      ) {
        this._padChordFired = true
        if (this._modals.size === 0 && !this._gameHasBumpers()) {
          this.openSystemRing({ test: () => this._padBumpersDown })
          return
        }
      }
    } else {
      this._padChordSince = -1
      this._padChordFired = false
    }
    const ui = this._padUi
    if (ui == null) return
    if (bar == null) return this.setPadUi(false)
    const nav = this._panelNav?.nav
    // An open ring has the pad: the panel behind it does not move or press.
    const ringOpen = this._radial?.isOpen === true
    for (const m of ringOpen ? [] : pulse.moves) {
      if (ui.zone === 'bar') {
        if (m.dx !== 0) bar.padMove(m.dx)
        else if (m.dy > 0 && nav != null) {
          ui.zone = 'panel'
          this._padBarFrom = bar.padFocus
          if (nav.focused == null) nav.focusDefault()
          bar.setPadFocus(-1)
        }
      } else nav?.move(m.dx, m.dy)
    }
    // A small tick in the hands for each step the focus takes.
    if (pulse.moves.length > 0) this.rumble('tick')
    /*
    B PRESSES, AND HOLDING IT ON A CONTROL WITH A MENU OPENS THE RING (a
    thing's places to go): either stick points, letting go picks. On such
    a control a quick press acts on release, since a press cannot know yet
    whether it is a hold; everywhere else it acts at once.
    */
    const focused = ui.zone === 'panel' ? nav?.focused : null
    // A press while a ring is open is the ring's (it may hold a waiting
    // sub-ring): forgotten here, so its release presses nothing.
    if (ringOpen) {
      this._padHold = pressState()
      return
    }
    const startedNow = this._padHold.since < 0 && pad.buttonB > 0.5
    const ev = pressStep(this._padHold, pad.buttonB > 0.5, now)
    if (startedNow) this._padPressOn = focused?.path ?? null
    /*
    A RELEASE ACTS ONLY WHERE ITS PRESS BEGAN. The keyboard's hide key acts
    on the press and the focus falls back to the field, which acts on
    release: the same press put the keyboard away and opened it again.
    */
    const sameControl = focused != null && focused.path === this._padPressOn
    if (pulse.activate && focused?.menu == null) {
      if (ui.zone === 'bar') bar.padActivate()
      else nav?.activate()
    } else if (focused?.menu != null && (ev == null || sameControl)) {
      if (ev === 'tap') nav?.activate()
      else if (ev === 'hold') {
        const m = focused.menu()
        if (m == null || m.items.length === 0) nav?.activate()
        else {
          // Centred on the control it is for (the slot, the key), flat, and
          // as big as its menu says in its own units.
          const at = this._padFocusPlace(focused, m.size, m.at)
          this._radialHost().openMenu(
            {
              title: m.title,
              look: m.look,
              size: at?.size,
              // A control's menu is a ring's items (with no colours or spacers).
              items: m.items as RadialItem[],
              handleSelect: (_item, i) => m.handleSelect(i),
            },
            { button: 'buttonB' },
            at
          )
        }
      }
    }
  }
  private _sceneBarButtons: HTMLButtonElement[] = []
  private _sceneBarVersion = 0

  /*
  SYSTEM PANELS: a `<tosi-b3d-panel>` with an `icon` (or `preset="system-bar"`) is not pinned to
  the rig. It gets a button on the system bar (its `icon`) and opens UNDER
  the bar, flat and in a headset: the inventory is one. One is open at a
  time, the settings panel included, unless it says `exclusive="off"`: an
  app's main chrome (a tool palette, a properties panel) is several panels
  used together, which stay open beside each other and beside whichever
  exclusive panel is up. `open` opens one when the scene starts, and one
  that is open when a headset session starts or ends opens again on the
  other side. Tonio: "it should be able to extend the
  system bar in flat 3d and VR so it's just one UI with slightly different
  arrangement."

  The content is asked with a cancelable `panelopen` before it is shown and
  when it is put away: content that opens and closes itself (the
  inventory's dock) does, and a `panelfocus` with `focus: false` from it
  (its own ×) puts the panel away.

  A PRESS ON NOTHING puts the one-at-a-time panels away, and the settings
  panel with them, the same flat (a click on the scene) and in a headset (a
  trigger with its ray on nothing). That press is not the game's: no jump,
  no shot. Panels beside others (`exclusive="off"`) stay. A PRESS ON A PANEL
  brings it to the front and gives it the keyboard and pad focus (Tab, the
  D-pad), as a window does; a panel that opens takes the focus too.
  */
  /*
  KEYED BY THE ELEMENT, not by its content (tosijs-3d#111). A host whose rows
  change rebuilds its `panel3d` and gets a new svg; keyed by the svg, that
  was a new button, a lost spot and a stale open panel. The element is what
  the host declared, so its button, spot and open state stay its own while
  `el.svg = next` swaps what it shows.
  */
  private _systemEntries(): { el: Element; spec: FramePanelSpec }[] {
    const out: { el: Element; spec: FramePanelSpec }[] = []
    for (const el of Array.from(this.querySelectorAll('tosi-b3d-panel'))) {
      const s = (el as unknown as { toSpec?: () => FramePanelSpec }).toSpec?.()
      if (s == null || s.anchor !== 'system-bar') continue
      // Markup alone (no JS `svg`) gets the title card a pinned panel gets,
      // one per element so its button stays the same button.
      let svg = s.svg ?? this._systemCards.get(el)
      if (svg == null) {
        svg = placeholderPanelSvg(s.title || s.icon || 'Panel')
        this._systemCards.set(el, svg)
      }
      out.push({ el, spec: { ...s, svg } })
    }
    return out
  }
  private _systemCards = new WeakMap<Element, SVGSVGElement>()
  private _systemButtonOf = new WeakMap<Element, HTMLButtonElement>()
  /** One HTML button per system panel, mirrored by both system bars. */
  private _systemButtons(): HTMLButtonElement[] {
    const icons = svgIcons as unknown as Record<string, () => Element>
    return this._systemEntries().map(({ el: svg, spec }) => {
      let b = this._systemButtonOf.get(svg)
      if (b == null) {
        b = button(
          { type: 'button', title: spec.title || spec.icon || 'Panel' },
          icons[spec.icon ?? '']?.() ?? svgIcons.square()
        ) as HTMLButtonElement
        // A button that is not a panel (a tool, an action) does its thing.
        b.addEventListener('click', () => {
          const act = barAct(svg)
          if (act != null) act()
          else this._toggleSystemPanel(svg, true)
        })
        // Held on the system bar: back where it started, and open. A bar
        // menu that fronts a panel brings that panel home (its list has no
        // place worth keeping). A button with no panel has nothing to bring.
        b.addEventListener('systemhold', () => {
          if (barAct(svg) != null) return
          const fronts = (svg as { homePanel?: Element | null }).homePanel
          this._homeSystemPanel(fronts?.isConnected ? fronts : svg)
        })
        this._systemButtonOf.set(svg, b)
      }
      // Its picture follows the panel's icon (a bar menu wears its choice).
      const name = spec.icon ?? ''
      if (b.dataset.icon !== name) {
        if (b.dataset.icon != null)
          b.replaceChildren(icons[name]?.() ?? svgIcons.square())
        b.dataset.icon = name
      }
      // A tool is lit while it is the one in use.
      if (barAct(svg) != null) this._systemPressed(svg)
      // A panel something else opens has no button of its own; the bars
      // leave out a hidden one.
      // More, too, while every button fits: its list would be empty.
      const away =
        (svg as { barButton?: string }).barButton === 'off' ||
        (svg === this._more && this._barOverflow.length === 0)
      if (b.hidden !== away) b.hidden = away
      return b
    })
  }
  /** The open system panels, by their `<tosi-b3d-panel>`. */
  private _sysPanels = new Map<
    Element,
    {
      content: SVGSVGElement
      panel: {
        update: () => void
        dispose: () => void
        toClient?: (x: number, y: number) => { x: number; y: number } | null
        setSvg: (next: SVGSVGElement) => void
        setAnchor?: (
          next: { azimuthDeg?: number; elevationDeg?: number },
          size?: number
        ) => void
      }
      /** In a headset, the scale it was opened at (its layout's). */
      xrScale?: number
      /** The size of what it shows (title bar and content), viewBox units. */
      shownBox: () => { width: number; height: number }
      frames: XrFrames | null
      /** Its anchor changed (flat): whether the new one fixes the height. */
      reanchored?: (fixedHeight: boolean) => void
      /** New content under the same title bar, in place (framed only). */
      swap: (next: SVGSVGElement) => void
      obs: BABYLON.Nullable<BABYLON.Observer<BABYLON.Camera>>
      off: () => void
      exclusive: boolean
      /** Opened by its button, not by code. */
      byUser: boolean
    }
  >()
  /** System panels already opened by their `open` attribute (once each). */
  private _sysOpened = new WeakSet<Element>()
  /** The headset's settings panel closer, while a session has one. */
  private _closeXrSettings: () => void = noop
  /** Open or close the headset's settings panel, while a session has one. */
  private _toggleXrSettings: () => void = noop
  /** The headset's controllers as a pad (a button's ring reads it in a session). */
  private _xrPadSource: XrGamepadSource | null = null
  /** The headset bar's buttons, in order, while a session shows it (the ring is built from them). */
  private _xrBarButtons: HTMLButtonElement[] | null = null
  private _toggleSystemPanel(el: Element, byUser = false): void {
    if (this._sysPanels.has(el)) this._closeSystemPanel(el)
    else this._openSystemPanel(el, byUser)
  }
  /*
  FROM CODE (#3436, Manta's objectives list): `panel.show()`, `hide()`,
  `toggle()` and `attention()` on the `<tosi-b3d-panel>` come here. Before
  the scene is up, `show()` is the `open` attribute (it opens at start).
  */
  /** Is this system panel open? (`panel.isOpen`) */
  _systemPanelOpen(el: Element): boolean {
    return this._sysPanels.has(el)
  }
  /** A tool's lit state changed (`panel.pressed`): its button on both bars. */
  _systemPressed(el: Element): void {
    const b = this._systemButtonOf.get(el)
    const pressed = String((el as { pressed?: boolean }).pressed === true)
    if (b != null && b.getAttribute('aria-pressed') !== pressed)
      b.setAttribute('aria-pressed', pressed)
  }
  /** Back where it first opened, and open (`panel.home()`, a hold on its button). */
  _homeSystemPanel(el: Element): void {
    this._systemSpots.delete(el)
    this._systemXrSpots.delete(el)
    this._storeSpot(el, 'flat', null)
    this._storeSpot(el, 'xr', null)
    if (this.scene == null) {
      ;(el as unknown as { open: boolean }).open = true
      return
    }
    this._sysOpened.add(el)
    this._closeSystemPanel(el)
    this._openSystemPanel(el, true)
  }
  /** Open or close a system panel (`panel.show()` / `hide()`). */
  _setSystemPanel(el: Element, open: boolean): void {
    if (this.scene == null || !this._sysOpened.has(el)) {
      // Not started yet: what it does at start.
      ;(el as unknown as { open: boolean }).open = open
      if (this.scene == null) return
      this._sysOpened.add(el)
    }
    if (open) this._openSystemPanel(el)
    else this._closeSystemPanel(el)
  }
  /**
   * Blink a system panel's button on both bars, for `ms` (`panel.attention()`):
   * something in it changed (an objective met) while it was closed.
   */
  _systemAttention(el: Element, ms = 1600): void {
    const b = this._systemButtonOf.get(el)
    if (b == null) return
    const prev = this._attention.get(b)
    if (prev != null) clearInterval(prev)
    const BLINK = 200
    let left = Math.max(1, Math.round(ms / BLINK))
    b.setAttribute('data-attention', '')
    const t = setInterval(() => {
      if (--left <= 0) {
        clearInterval(t)
        this._attention.delete(b)
        b.removeAttribute('data-attention')
      } else b.toggleAttribute('data-attention')
    }, BLINK)
    this._attention.set(b, t)
  }
  private _attention = new Map<
    HTMLButtonElement,
    ReturnType<typeof setInterval>
  >()
  /*
  EVERY OPEN AND CLOSE IS REPORTED (#3436): `paneltoggle` on the panel, and
  `systempanels` on the scene with the whole picture, so the game decides
  what it means (pause while one the person opened is up:
  `detail.open.some((p) => p.byUser)`). A headset session starting or ending
  closes and reopens the shared ones; that is reported once, when it is over.
  */
  private _panelToggled(
    el: Element | null,
    open: boolean,
    byUser = false
  ): void {
    // A system panel's button is lit while its panel shows, on both bars;
    // a tool's while it is the one in use.
    for (const { el: key } of this._systemEntries()) {
      const b = this._systemButtonOf.get(key)
      const pressed = String(
        barAct(key) != null
          ? (key as { pressed?: boolean }).pressed === true
          : this._sysPanels.has(key)
      )
      if (b != null && b.getAttribute('aria-pressed') !== pressed)
        b.setAttribute('aria-pressed', pressed)
    }
    if (this._holdPanelEvents) return
    if (el != null)
      el.dispatchEvent(
        new CustomEvent('paneltoggle', { detail: { open, byUser } })
      )
    this.dispatchEvent(
      new CustomEvent('systempanels', {
        detail: {
          panel: el,
          shown: open,
          byUser,
          open: [...this._sysPanels].map(([panel, p]) => ({
            panel,
            byUser: p.byUser,
          })),
        },
        bubbles: true,
        composed: true,
      })
    )
  }
  /**
   * New content on a system panel's element: if it is open, show the new
   * content in the same place, IN PLACE: under its title bar, or (with
   * `chrome="none"`) on the same plane. Never closed and reopened, so a press
   * mid-swap is not lost and nothing blinks.
   */
  private _swapSystemContent = (e: Event): void => {
    const el = e.target as Element
    const open = this._sysPanels.get(el)
    if (open == null) return
    const next = this._systemEntries().find((x) => x.el === el)?.spec.svg
    if (next == null || next === open.content) return
    open.swap(next)
    /*
    A BAR MENU THAT GREW (a submenu opened beside its list) STAYS ON THE
    CANVAS: it is placed again for its new width. With room beside it
    nothing moves; against the edge of a phone the list slides over to make
    room. It used to keep its place, and the submenu opened off screen.
    */
    if (this.xrActive || !this._isBarMenu(el)) return
    const spot = this._systemSpots.get(el)
    if (spot == null || screenAnchorDragged(spot)) return
    const vb = next.viewBox.baseVal
    const left = this._flatMenuLeft(el, { width: vb.width, height: vb.height })
    if (left != null && spot.left !== left) {
      spot.left = left
      open.reanchored?.(false)
    }
  }
  /**
   * A new `screenAnchor` on a system panel's element: an open one that no one
   * has dragged moves there now (a host re-stacking its panels as they grow);
   * a dragged one stays where it was put, until its button is held.
   */
  private _reanchorSystemPanel = (e: Event): void => {
    const el = e.target as Element
    if (this.xrActive) return this._reseatXrSystemPanels(el)
    const open = this._sysPanels.get(el)
    const spot = this._systemSpots.get(el)
    if (open == null || spot == null || screenAnchorDragged(spot)) return
    const next = this._systemEntries().find((x) => x.el === el)?.spec
      .screenAnchor
    for (const k of Object.keys(spot)) delete (spot as any)[k]
    Object.assign(
      spot,
      next
        ? { distance: 0.9, ...next }
        : (this._flatDefaultSpot(el) as ScreenAnchor & { distance: number })
    )
    open.reanchored?.(next?.height != null)
  }
  /**
   * Where a point of a system panel's content (its own viewBox units, what
   * its `handlePointer` takes) is on the page, flat; null when closed or in a
   * headset (#113).
   */
  _systemContentToClient(
    el: Element,
    x: number,
    y: number
  ): { x: number; y: number } | null {
    const p = this._sysPanels.get(el)
    if (p?.panel.toClient == null) return null
    // Inside the title-bar frame the content sits below the bar (titled3d
    // places it with x/y); framed or not, this is where it is.
    const dx = Number(p.content.getAttribute('x')) || 0
    const dy = Number(p.content.getAttribute('y')) || 0
    return p.panel.toClient(x + dx, y + dy)
  }
  /**
   * `byUser`: opened by its button (the person asked to look at it), not by
   * code. That decides whether the glass pad stands aside and whether
   * `systempanels` counts it (#3436).
   */
  private _openSystemPanel(key: Element, byUser = false): void {
    // A button that is not a panel opens nothing.
    if (barAct(key) != null) return
    const scene = this.scene
    if (scene == null) return
    if (this._sysPanels.has(key)) return
    const spec = this._systemEntries().find((x) => x.el === key)?.spec
    if (spec?.svg == null) return
    const content = spec.svg
    const exclusive = spec?.exclusive !== false
    // One at a time: the settings panel and the other exclusive ones go.
    if (exclusive) {
      this._closeScenePanel()
      this._closeXrSettings()
      this._closeSystemPanels(true)
    }
    /*
    THE SETTINGS PANEL'S TITLE BAR, by default: move, its title, ×. Tonio:
    "I think the way the scene panel works should just be the default unless
    overridden" (`chrome="none"` on the panel). `framed` tells content that
    draws its own close and outline (the dock) to leave them to the frame.
    */
    const framed = spec?.chrome !== 'none'
    // In a headset, a press and hold on a control with a menu() opens its
    // ring (a mouse drags the thing instead).
    holdMenusOn(
      content,
      (menu) => {
        this._radialPointer()
        this._radialHost().openAtPointer({
          title: menu.title,
          look: menu.look,
          items: menu.items as RadialItem[],
          handleSelect: (_item, i) => menu.handleSelect(i),
        })
      },
      () => this.xrActive,
      // A trigger click lasts longer than a tap: only a real hold is a ring.
      500
    )
    // Open the content FIRST, so it is placed at the size it will be.
    content.dispatchEvent(
      new CustomEvent('panelopen', {
        detail: { open: true, framed },
        cancelable: true,
      })
    )
    const titled = framed
      ? titled3d(content, {
          title: spec?.title,
          handleClose: () => this._closeSystemPanel(key),
        })
      : null
    const svg = titled ?? content
    const vb = svg.viewBox.baseVal
    // What is on the plane now: an untitled panel's content is swapped
    // whole (a bar menu's submenu), so its size is the new SVG's.
    let shown: SVGSVGElement = svg
    let panel: {
      update: () => void
      dispose: () => void
      toClient?: (x: number, y: number) => { x: number; y: number } | null
      setSvg: (next: SVGSVGElement) => void
      setAnchor?: (
        next: { azimuthDeg?: number; elevationDeg?: number },
        size?: number
      ) => void
    }
    let xrScale: number | undefined
    let reanchored: ((fixed: boolean) => void) | undefined
    let offCamera = noop
    let frames: XrFrames | null = null
    let obs: BABYLON.Nullable<BABYLON.Observer<BABYLON.Camera>> = null
    const xrCam = this.xrHelper?.baseExperience?.camera
    if (this.xrActive && this.xrFrames != null && xrCam != null) {
      // About the settings panel's scale, laid out in the headset's
      // rectangle as the page lays it out on a screen.
      const K = XR_PANEL_K
      const laid = this._xrLayoutSeat(spec?.screenAnchor, vb)
      xrScale = laid.scale
      // A bar menu drops from its button.
      const at =
        (spec?.screenAnchor == null
          ? this._xrMenuSeat(key, vb, laid.scale)
          : null) ?? laid
      // Where a person put it, if they did: a drag by its title bar is kept,
      // so it reopens there (holding its button puts it back).
      const kept = this._storedSpots()[key.id]?.xr
      const seat =
        this._systemXrSpots.get(key) ??
        (kept != null
          ? { ...kept, distance: XR_BAR_DISTANCE }
          : {
              azimuthDeg: at.azimuthDeg,
              elevationDeg: at.elevationDeg,
              distance: XR_BAR_DISTANCE,
            })
      if (kept != null) this._systemXrSpots.set(key, seat)
      panel = attachFramePanel(scene, xrCam, this.xrFrames.get('eye'), {
        frame: 'eye',
        anchor: seat,
        reveal: 'always',
        layer: 'ui',
        // One order for both eyes, the last pressed in front (frame-panel's
        // "SEATS TOO"), under the bar.
        stack: 'rank',
        svg,
        width: (vb.width || 400) * K * laid.scale,
        resolution: 1024,
        focusable: false,
        // Content that grows (the rig tool once a body is rigged) grows
        // down, not up over the bar.
        keepTop: true,
        handleMoved: () => {
          this._systemXrSpots.set(key, seat)
          this._storeSpot(key, 'xr', {
            azimuthDeg: seat.azimuthDeg,
            elevationDeg: seat.elevationDeg,
          })
        },
        // Out of view, its header at the edge of the view (edge-tab).
        edgeTab: { title: spec?.title, icon: spec?.icon },
        // Brought to your gaze, but never up behind the bar.
        gazeSeat: (a) => {
          const now = shown.viewBox.baseVal
          const deg = (m: number) =>
            (Math.atan2(m, XR_BAR_DISTANCE) * 180) / Math.PI
          return {
            azimuthDeg: a.azimuthDeg,
            elevationDeg: this._clearOfXrBar(
              a.azimuthDeg,
              a.elevationDeg,
              deg(((now.width || 400) * K) / 2),
              deg(((now.height || 400) * K) / 2)
            ),
          }
        },
        handlePress: () => {
          this._panelFocus = key
        },
      })
    } else {
      const cam = scene.activeCamera
      if (cam == null) return
      const f = XrFrames.flat(scene, cam)
      frames = f
      // Under the bar, one viewBox unit per CSS pixel, and no taller
      // than the screen (the content grows and shrinks, so every frame).
      // Where you dragged it last time, as the settings panel does (holding
      // its button on the bar puts it back).
      // The first time, its own `screenAnchor` if it declares one.
      let spot = this._systemSpots.get(key)
      // Until a person drags it, its spot is its CURRENT anchor (a host that
      // re-stacks its panels moves this one too); once dragged, theirs.
      if (spot != null && !screenAnchorDragged(spot)) spot = undefined
      // Moved on an earlier visit: there again, kept on the canvas.
      const kept = spot == null ? this._storedSpots()[key.id]?.flat : null
      if (kept != null) {
        const W = this.parts.canvas?.clientWidth ?? 800
        const H = this.parts.canvas?.clientHeight ?? 600
        spot = {
          distance: 0.9,
          left: Math.round(
            Math.max(48 - (vb.width || 400), Math.min(W - 48, kept.left))
          ),
          top: Math.round(Math.max(0, Math.min(H - 32, kept.top))),
        }
        markScreenAnchorDragged(spot)
        this._systemSpots.set(key, spot)
      }
      if (spot == null) {
        spot = spec?.screenAnchor
          ? { distance: 0.9, ...spec.screenAnchor }
          : this._flatDefaultSpot(key, vb)
        this._systemSpots.set(key, spot)
      }
      let fixedHeight = spec?.screenAnchor?.height != null
      reanchored = (fixed) => {
        fixedHeight = fixed
      }
      const fitHeight = () => {
        if (fixedHeight) return
        const top = typeof spot!.top === 'number' ? spot!.top : UNDER_BAR
        const room = (this.parts.canvas?.clientHeight ?? 600) - top - 8
        spot!.height = Math.max(
          80,
          Math.min(shown.viewBox.baseVal.height || 400, room)
        )
      }
      fitHeight()
      const p = attachFramePanel(
        scene,
        cam as BABYLON.TargetCamera,
        f.get('face'),
        {
          frame: 'face',
          anchor: { position: [0, 0, 1] },
          presence: 'both',
          reveal: 'always',
          layer: 'ui',
          svg,
          width: 0.3,
          resolution: 1024,
          focusable: false,
          screenAnchor: spot,
          handlePress: () => {
            this._panelFocus = key
          },
          handleMoved: () => {
            const at = this._systemSpots.get(key)
            if (typeof at?.left === 'number' && typeof at.top === 'number')
              this._storeSpot(key, 'flat', { left: at.left, top: at.top })
          },
        }
      )
      panel = p
      obs = scene.onBeforeCameraRenderObservable.add((rendering) => {
        if (rendering !== cam) return
        fitHeight()
        f.update(0)
        p.update()
      })
      // The panel rides this camera's frames. When another flat camera
      // takes over (a biped's follow camera arriving after an early open,
      // a death camera), open it again on that one, quietly: to the page
      // nothing opened or closed.
      const recam = scene.onBeforeRenderObservable.add(() => {
        const now = scene.activeCamera
        const open = this._sysPanels.get(key)
        if (now == null || now === cam || this.xrActive || open == null) return
        const held = this._holdPanelEvents
        this._holdPanelEvents = true
        this._closeSystemPanel(key)
        this._openSystemPanel(key, open.byUser)
        this._holdPanelEvents = held
      })
      offCamera = () => scene.onBeforeRenderObservable.remove(recam)
    }
    /*
    POPUPS ARE POPUPS here too: a select in a system panel (the builder's
    playback speed) opens on its own surface in front of the panel, not
    cropped inside it. Under a title bar the plane shows the frame, so
    anchors are measured in it.
    */
    /*
    TAKEN OFF AGAIN WHEN IT CLOSES. The content is the panel's own SVG, kept
    from one opening to the next, and a layer left on it from an earlier
    opening (or from the other side of a headset session) still pointed at
    that opening's plane, long disposed: a field's keyboard then opened once
    per layer, and so did a key's ring, and the copies with no plane never
    went away.
    */
    const layerOffs: Array<() => void> = []
    const dropLayers = () => {
      for (const off of layerOffs.splice(0)) off()
    }
    // As the plane was built: it stretches from here as its content changes.
    const builtVb = svg.viewBox.baseVal
    const planeW = this.xrActive ? (builtVb.width || 400) * 0.0018 : 0.3
    const planeH = planeW * ((builtVb.height || 1) / (builtVb.width || 1))
    const layerFor = (c: SVGSVGElement) => {
      attachSceneLayer({
        svg: c,
        owner: this as unknown as PopupOwner,
        openerMesh: (panel as { drawn?: unknown }).drawn,
        detach: (off) => layerOffs.push(off),
        planeW,
        planeH,
        // titled3d nests the content at its bar's height (its `y`).
        inFrame:
          titled != null
            ? () => ({ svg: titled, top: Number(c.getAttribute('y')) || 0 })
            : undefined,
        screenRoom: this.xrActive
          ? undefined
          : () => {
              const h = this.parts.canvas?.clientHeight ?? 0
              const spot = this._systemSpots.get(key)
              const top = Number(spot?.top) || 0
              return h > 0 ? { top: -top, bottom: h - top } : null
            },
      })
    }
    layerFor(content)
    const onFocus = (e: Event) => {
      if ((e as CustomEvent<{ focus?: boolean }>).detail?.focus === false)
        this._closeSystemPanel(key)
    }
    content.addEventListener('panelfocus', onFocus)
    const entry = {
      content,
      panel,
      xrScale,
      shownBox: () => {
        const v = shown.viewBox.baseVal
        return { width: v.width || 400, height: v.height || 400 }
      },
      reanchored,
      frames,
      obs,
      exclusive,
      byUser,
      swap: (next: SVGSVGElement) => {
        // The same open/close a reopen would send, around the swap.
        const was = entry.content
        was.removeEventListener('panelfocus', onFocus)
        // Its open select list goes with it (see frame-panel's swapSvg).
        const menu = was as unknown as { __anchored?: { close: () => void } }
        menu.__anchored?.close()
        menu.__anchored = undefined
        was.dispatchEvent(
          new CustomEvent('panelopen', {
            detail: { open: false },
            cancelable: true,
          })
        )
        next.dispatchEvent(
          new CustomEvent('panelopen', {
            detail: { open: true, framed },
            cancelable: true,
          })
        )
        if (titled != null) titled.setContent(next)
        else {
          shown = next
          panel.setSvg(next)
        }
        next.addEventListener('panelfocus', onFocus)
        entry.content = next
        dropLayers()
        layerFor(next)
      },
      off: () => {
        dropLayers()
        entry.content.removeEventListener('panelfocus', onFocus)
        titled?.dispose()
        offCamera()
      },
    }
    this._sysPanels.set(key, entry)
    // What just opened is what you are about to use (not a quiet reopen).
    if (!this._holdPanelEvents) this._panelFocus = key
    this._syncGamepadCover()
    this._panelToggled(key, true, byUser)
  }
  /*
  REMEMBERED ACROSS VISITS: a system panel with an `id` that a person moved
  opens where they left it next time on this page, flat and in a headset
  (each its own spot), until its button is held (or `panel.home()`). Kept in
  this browser (localStorage, per page), so a page that makes its panel
  elements anew gets the spots back. A panel without an `id` keeps its spot
  for as long as the page is open.
  */
  private _spotStoreKey(): string {
    return `tosi-b3d:panel-spots:${location.pathname}`
  }
  private _storedSpots(): Record<
    string,
    {
      flat?: { left: number; top: number }
      xr?: { azimuthDeg: number; elevationDeg: number }
    }
  > {
    try {
      const v = JSON.parse(localStorage.getItem(this._spotStoreKey()) ?? '{}')
      return v != null && typeof v === 'object' ? v : {}
    } catch {
      return {}
    }
  }
  private _storeSpot(
    el: Element,
    kind: 'flat' | 'xr',
    spot: object | null
  ): void {
    if (!el.id) return
    try {
      const all = this._storedSpots() as Record<string, Record<string, object>>
      const one = all[el.id] ?? {}
      if (spot != null) one[kind] = spot
      else delete one[kind]
      if (Object.keys(one).length > 0) all[el.id] = one
      else delete all[el.id]
      localStorage.setItem(this._spotStoreKey(), JSON.stringify(all))
    } catch {
      /* no storage here (a private window, blocked site data) */
    }
  }
  /** Where each system panel was dragged to, flat. */
  private _systemSpots = new WeakMap<Element, ScreenAnchor>()
  /** …and in a headset. */
  private _systemXrSpots = new WeakMap<
    Element,
    { azimuthDeg: number; elevationDeg: number; distance: number }
  >()
  /** `flat-ui="dom"`; anything but 'scene' or 'dom' warns once and is 'scene'. */
  private _flatDom(): boolean {
    const v = (this as any).flatUi
    if (v !== 'scene' && v !== 'dom' && !this._flatUiWarned) {
      this._flatUiWarned = true
      console.warn(
        `tosi-b3d: flat-ui="${v}" is not 'scene' or 'dom'; drawing it in the scene`
      )
    }
    return v === 'dom'
  }
  private _flatUiWarned = false
  /** Close every system panel, or only the exclusive ones. */
  private _closeSystemPanels(exclusiveOnly = false): void {
    for (const [svg, p] of [...this._sysPanels])
      if (!exclusiveOnly || p.exclusive) this._closeSystemPanel(svg)
  }
  /**
   * Close them all for a change of presentation (a headset session starting
   * or ending), and open the non-exclusive ones again once the other side is
   * up: an app's chrome follows you into the headset and back.
   */
  private _carrySystemPanels(toXr: boolean): void {
    const shared = [...this._sysPanels]
      .filter(([, p]) => !p.exclusive)
      .map(([svg, p]) => [svg, p.byUser] as const)
    // Not a close and an open to the game: one change, once it is over.
    this._holdPanelEvents = true
    this._closeSystemPanels()
    const scene = this.scene
    const settle = () => {
      this._holdPanelEvents = false
      this._syncGamepadCover()
      this._panelToggled(null, false)
    }
    if (scene == null || shared.length === 0) return settle()
    const obs = scene.onBeforeRenderObservable.add(() => {
      // Wait for the other side: the headset's frames, or the flat camera.
      const xr = this.xrActive && this.xrFrames != null
      const flat = !this.xrActive && this.xrFrames == null
      if ((toXr ? !xr : !flat) || scene.activeCamera == null) return
      scene.onBeforeRenderObservable.remove(obs)
      for (const [svg, byUser] of shared) this._openSystemPanel(svg, byUser)
      settle()
    })
  }
  private _closeSystemPanel(key: Element): void {
    const p = this._sysPanels.get(key)
    if (p == null) return
    this._sysPanels.delete(key)
    // A field in it gives the keys back (they typed into a closed panel).
    releaseTextFocus(p.content)
    p.content.dispatchEvent(
      new CustomEvent('panelopen', {
        detail: { open: false },
        cancelable: true,
      })
    )
    if (p.obs != null) this.scene?.onBeforeCameraRenderObservable.remove(p.obs)
    p.panel.dispose()
    p.frames?.dispose()
    // Last: the frame gives the content back once its plane is gone.
    p.off()
    this._syncGamepadCover()
    this._panelToggled(key, false, p.byUser)
  }
  /** The system panels' buttons last put in the HTML bar. */
  private _seatedButtons: HTMLButtonElement[] = []
  private _sceneToolbarSpec(): FramePanelSpec | null {
    const lozenge = this.parts.sceneToolbar as HTMLElement | undefined
    /*
    The system panels' buttons sit in the HTML lozenge too, after the owl, so
    `flat-ui="dom"` reaches them as well (they open the same in-scene panel;
    an inventory has no HTML presentation). Re-seated here because a button
    added to the shadow root later does not survive a re-render.
    */
    const gearEl = this.parts.scenePanelGear as HTMLElement | undefined
    let after: Element | undefined = gearEl
    const system = this._systemButtons()
    // A panel taken out of the scene takes its button with it: one left here
    // pushed the rest out of line with the drawn bar, and Tab still found it.
    for (const b of this._seatedButtons) if (!system.includes(b)) b.remove()
    this._seatedButtons = system
    for (const b of system) {
      if (
        lozenge != null &&
        after != null &&
        b.previousElementSibling !== after
      )
        after.after(b)
      // Guarded: even a no-op class write is a mutation, and the bar
      // watches its buttons for those (a rebuild twice a second).
      if (!b.classList.contains('lozenge-button'))
        b.classList.add('lozenge-button')
      after = b
    }
    if (this._flatDom() || lozenge == null) {
      if (lozenge) delete lozenge.dataset.mirror
      return null
    }
    const part = (p: string) => this.parts[p] as HTMLButtonElement | undefined
    // More is the bar's to place (system-bar: only while some do not fit).
    const more = this._more ? this._systemButtonOf.get(this._more) : null
    // The ways into the scene's settings and into VR stay on a full bar
    // (Enter VR is a menu where there is more than one way in).
    for (const keep of [
      part('scenePanelGear'),
      part('enterVrButton'),
      this._xrModeMenu ? this._systemButtonOf.get(this._xrModeMenu) : null,
    ])
      if (keep != null && keep.dataset.barKeep == null) keep.dataset.barKeep = ''
    const buttons = [
      part('scenePanelGear'),
      ...system.filter((b) => b !== more),
      part('enterVrButton'),
      part('fullscreenButton'),
    ].filter((b): b is HTMLButtonElement => b != null)
    // Rebuilt when the system panels change (one arriving late, say).
    const same =
      buttons.length === this._sceneBarButtons.length &&
      buttons.every((b, i) => b === this._sceneBarButtons[i])
    if (!same || this._sceneBar == null) {
      this._sceneBar?.dispose()
      this._sceneBar = systemBar(
        buttons,
        this._barOptions(() => this._flatBarFit())
      )
      this._sceneBarButtons = buttons
      this._sceneBarVersion++
    }
    const bar = this._sceneBar!
    // The canvas may have changed width (or `bar-max`): what fits now.
    bar.refit()
    if (bar.count === 0) return null
    /*
    MIRRORED, NOT HIDDEN. The SVG bar draws these buttons; the HTML ones stay
    in the accessibility tree (a screen reader and Tab reach them) and show
    while one has keyboard focus. `visibility: hidden` took them out of both.
    */
    lozenge.dataset.mirror = ''
    return {
      frame: 'face',
      anchor: { position: [0, 0, 1] },
      presence: 'both',
      reveal: 'always',
      layer: 'ui',
      svg: bar.svg,
      width: 0.1,
      resolution: 512,
      // Centred at the top, as it is ahead of you in a headset.
      screenAnchor: { left: '50%', anchorX: 0.5, top: 8, height: BAR_HEIGHT },
      // Over every panel, and pressed first where one is dragged over it.
      stack: 'top',
    }
  }

  private _disposeFlatPanels(): void {
    if (this._flatPoseObs != null) {
      this.scene?.onBeforeCameraRenderObservable.remove(this._flatPoseObs)
      this._flatPoseObs = null
    }
    for (const p of this._flatPanels) p.dispose()
    this._flatPanels = []
    this._toasts?.dispose()
    this._flatFrames?.dispose()
    this._flatFrames = null
    this._flatCam = -1
    this._flatSig = ''
    this._flatCheckIn = 0
  }

  private _updateFlatPanels(): void {
    const scene = this.scene
    const cam = scene?.activeCamera
    if (scene == null || cam == null || this.xrFrames != null) {
      if (this._flatFrames != null) this._disposeFlatPanels()
      return
    }
    if (--this._flatCheckIn <= 0) {
      this._flatCheckIn = 30
      const specs = Array.from(this.querySelectorAll('tosi-b3d-panel'))
        .map((el) =>
          (el as unknown as { toSpec?: () => FramePanelSpec }).toSpec?.()
        )
        .filter(
          (s): s is FramePanelSpec =>
            s != null && s.presence === 'both' && s.anchor !== 'system-bar'
        )
      const bar = this._sceneToolbarSpec()
      if (bar) specs.unshift(bar)
      // System panels that say `open`, once each, when the scene starts.
      for (const { el, spec } of this._systemEntries())
        if (spec.open && !this._sysOpened.has(el)) {
          this._sysOpened.add(el)
          this._openSystemPanel(el)
        }
      const sig = specs.length
        ? `${cam.uniqueId}|${
            bar ? `bar${this._sceneBarVersion}` : ''
          }|${JSON.stringify(specs)}`
        : ''
      if (sig !== this._flatSig) {
        /*
        RECONCILED, not rebuilt. Any change to the set (a system button
        arriving, one panel's attribute) used to dispose EVERY flat panel,
        the system bar included, and build them again: each new plane is
        blank until its texture is drawn, so the bar and every pinned panel
        blinked. A panel whose spec is unchanged keeps its plane; the bar,
        whose spec is the same but whose SVG is new (another button), takes
        the new SVG on the same plane. Only a new camera rebuilds them all,
        because the frames follow it.
        */
        if (specs.length === 0 || cam.uniqueId !== this._flatCam)
          this._disposeFlatPanels()
        this._flatSig = sig
        this._flatCheckIn = 30
        if (specs.length > 0 && this._flatFrames == null) {
          const frames = XrFrames.flat(scene, cam)
          this._flatFrames = frames
          this._flatCam = cam.uniqueId
          /*
          POSE THE FRAMES WHEN THE CAMERA IS FINAL, not when this loop runs.
          This used to happen here, before `scene.render()`, and anything that
          moves the camera during the render (b3d-aircraft's follow camera
          writes its position in its own before-render update) had not run
          yet. So every flat eye-anchored panel trailed the view by exactly
          one frame, measured by manta-recon at 2.151 m at speed (board #767).
          `computeWorldMatrix()` in `updateFlat` refreshed a stale MATRIX; it
          could not see a position nobody had written yet.
          `onBeforeCameraRenderObservable` fires after every before-render
          observer, once per camera, so the pose is whatever the frame
          actually renders.
          */
          this._flatPoseObs = scene.onBeforeCameraRenderObservable.add(
            (rendering) => {
              if (rendering !== cam || this._flatFrames == null) return
              this._flatFrames.update(0)
              for (const p of this._flatPanels) p.update()
              this._toastFrame()
            }
          )
        }
        const frames = this._flatFrames
        const old = [...this._flatPanels]
        const next: typeof this._flatPanels = []
        for (const spec of specs) {
          // `flatFrame` wins whenever it is given (the hands need it; a
          // pitched flat camera wants 'face'), and is required for a hand.
          let frame = spec.frame ?? 'body'
          // A screen-pinned panel lives in the head-locked frame.
          if (spec.screenAnchor != null) frame = 'face'
          else if (spec.flatFrame != null) frame = spec.flatFrame
          else if (frame === 'left-hand' || frame === 'right-hand') {
            const key = spec.title ?? spec.url ?? frame
            if (!this._flatHandWarned.has(key)) {
              this._flatHandWarned.add(key)
              console.warn(
                `b3d-panel "${key}": frame "${frame}" has no flat analogue ` +
                  '(a monitor has no hands), so it is VR-only. Give it a ' +
                  '`flatFrame` to say where it goes flat.'
              )
            }
            continue
          }
          if (frames == null) continue
          const svg = spec.svg ?? undefined
          const key = JSON.stringify({ ...spec, svg: undefined, frame })
          // The same panel: same spec and same SVG, or (the bar) a new SVG.
          const i = old.findIndex(
            (p) => p.key === key && (p.svg === svg || spec === bar)
          )
          if (i >= 0) {
            const kept = old.splice(i, 1)[0]
            if (svg != null && kept.svg !== svg) {
              kept.setSvg(svg)
              kept.svg = svg
            }
            next.push(kept)
            continue
          }
          const panel = attachFramePanel(
            scene,
            cam as BABYLON.TargetCamera,
            frames.get(frame),
            presentationSpec(spec, true)
          )
          // Assigned, not spread: a spread would freeze its `el` getter.
          next.push(Object.assign(panel, { key, svg }))
        }
        for (const p of old) p.dispose()
        this._flatPanels = next
      }
    }
    // Posed in onBeforeCameraRenderObservable (above), when the view is final.
  }

  private _update = () => {
    this._debugFrame++
    // `_frozen` stops the clock exactly like a pause, but WITHOUT the pause
    // panel or any of pause()'s resume semantics — see `freeze()`.
    if (this._paused || this._frozen) {
      /*
      Keep RENDERING — the panel has to be visible and pickable — but stop the
      CLOCK. Publishing a frame delta of zero is what actually pauses the world:
      everything that simulates does so on the render observable via
      `sceneDelta`, so gating only this method left projectiles flying, water
      moving and aircraft coasting at cruise speed with the stick disconnected.
      Measured at 66 m of travel over a 3-second pause (#30).
      */
      // The WALL clock keeps running, which is the one state `realDt` exists
      // for (a spinner on the pause panel). It used to publish 0 here and hold
      // `realElapsed`/`frame` still, contradicting FrameInfo's own doc.
      const nowPaused = realNow()
      const realPaused =
        this.lastRender > 0
          ? Math.min((nowPaused - this.lastRender) / 1000, 0.1)
          : 0
      this.lastRender = nowPaused
      // Babylon's own clocks as well — see `_stopEngineTime`. Ours is the
      // smaller half of a pause.
      this._stopEngineTime(true)
      this._scaleEngineTime(0)
      if (this.scene != null) {
        if (this.scene.metadata == null) this.scene.metadata = {}
        this.scene.metadata.b3dFrameDelta = 0
        this.frameDelta = 0
        // A paused frame still RENDERS, so the package must be present and
        // honest rather than stale: sim stopped, wall clock still running.
        this._realDelta = realPaused
        this._realElapsed += realPaused
        this._frameCount++
        this.scene.metadata.b3dFrame = this.frameInfo()
        /*
        FOG STILL HAS TO BE RIGHT WHILE STOPPED (adopter issue #31).

        A paused frame RENDERS — that is the whole point, the panel must be
        visible — so everything the render reads must be correct, and fog is
        read by the render. `_updateFog` lives past this early return, and
        `startPaused` pauses inside the same synchronous setup block, so a scene
        that BOOTS paused had never run it once: you saw Babylon's default fog,
        not the scene's.

        `dt = 0` because the clock is stopped: this APPLIES the current fog
        state without advancing any transition. Stopping time must not mean
        rendering something the scene never asked for.
        */
        this._updateFog(0)
        /*
        THE SCENE'S CHROME TOO (board #3342). The system bar and the
        flat panels are built here, and a stopped clock is no reason to
        withhold them: Manta freezes the scene on every menu, so its bar
        never appeared and a system panel got no button. Building chrome
        advances nothing.
        */
        this._updateFlatPanels()
        this._padUiTick()
        this._radial?.tick()
        if (this.scene.activeCamera != null) this.scene.render()
      }
      return
    }
    if (this.scene != null && !this.hidden) {
      // Advance combat with real elapsed time (regen + scheduled chain reactions),
      // frame-rate independent and separate from the render throttle below.
      const dt = this.engine.getDeltaTime() / 1000
      if (dt > 0) this.combat.tick(dt)
      if (dt > 0) this._updateFog(dt)
      this._ambientWatchdog()
      this._updateFlatPanels()
      this._padUiTick()
      this._radial?.tick()
      if (this.update !== noop) {
        this.update(this, BABYLON)
      }
      const now = realNow()
      if (
        this.xrActive ||
        now - this.lastRender >= 1000 / (this as any).frameRate
      ) {
        // THE authoritative frame delta — wall clock between actual renders.
        // Babylon's getDeltaTime() measures the engine's rAF TICK, not the
        // gap between scene.render() calls, so anything ticking in a scene
        // observer (which only fires on render) that trusts it advances too
        // little time whenever the render throttle bites: at frameRate 60 on
        // a 120Hz display everything runs at HALF speed, at the default 30 a
        // QUARTER (measured 2026-08-11 — dropped bombs inherited half the
        // aircraft's velocity and sagged behind). jolt-plugin hit this and
        // worked around it locally; this is the shared fix.
        const realDt =
          this.lastRender > 0
            ? Math.min((now - this.lastRender) / 1000, 0.1)
            : 1 / ((this as any).frameRate || 60)
        /*
        TWO CLOCKS, and the DEFAULT one is the scalable one.

        `frameDelta` / `sceneDelta` are SIM seconds, so everything already
        integrating with them honours `timeScale` and pause without changing a
        line. That direction is deliberate: the common case is motion that
        should slow down when the world slows down, so the obvious name gives
        the right clock and the exceptions have to ask.

        `realDt` is the wall-clock escape hatch, for the things that must NOT
        slow — a spinner, a UI tween, a countdown in real seconds.
        */
        const scale = Math.max(0, Number((this as any).timeScale ?? 1) || 0)
        this._stopEngineTime(false)
        this._scaleEngineTime(scale)
        this.frameDelta = realDt * scale
        this._realDelta = realDt
        this._simElapsed += this.frameDelta
        this._realElapsed += realDt
        this._frameCount++
        // Also published on the scene so owner-less helpers (explosionFx,
        // spawnProjectile, the exploder) can read it via `sceneDelta`.
        if (this.scene.metadata == null) this.scene.metadata = {}
        this.scene.metadata.b3dFrameDelta = this.frameDelta
        this.scene.metadata.b3dFrame = this.frameInfo()
        this.lastRender = now
        if (this.scene.activeCamera !== undefined) {
          this.scene.render()
        }
      }
    }
  }

  private _resizing = false
  // How many times handleResize has driven engine.resize(). A steady climb every
  // frame (rather than a couple of firings that settle) is the fingerprint of a
  // resize→reflow→resize feedback loop — surfaced in `debugState` / the 📊 overlay.
  _resizeCount = 0
  // `handleResize`, not `onResize`: tosijs reserves the `on<Event>` prefix for the
  // elements factory's event sugar (`creator({ onResize })` would attach a 'resize'
  // LISTENER), so a component callback named that way collides with it. tosijs warns
  // and points here — the same footgun as tosijs#22, now with a migration path.
  handleResize() {
    /*
    PANELS ARE REDRAWN ONCE THE RESIZE SETTLES. A panel is drawn to fit the
    view it opened in; meanwhile a screen panel is only scaled to fit, which
    squashes its text. Once the size has held for a moment the settings panel
    (either presentation) rebuilds at the new height, and `resizeend` tells
    anyone drawing system panels to do the same.
    */
    if (this._panelResizeTimer != null) clearTimeout(this._panelResizeTimer)
    this._panelResizeTimer = setTimeout(() => {
      this._panelResizeTimer = null
      const size = `${this.clientWidth}x${this.clientHeight}`
      if (size === this._settledSize) return
      this._settledSize = size
      if (this.clientHeight !== this._panelHeightKey) this.refreshScenePanel()
      this.dispatchEvent(new CustomEvent('resizeend'))
    }, 200)
    if (this.engine && !this._resizing) {
      this._resizing = true
      this.engine.resize()
      this._resizeCount++
      this._resizing = false
    }
  }

  // A cheap, allocation-light snapshot of the render pipeline's live state —
  // handy from the console, haltija, or the 📊 stats overlay (no devtools needed
  // on mobile). Reports the actual backbuffer vs CSS size (is DPR inflating it?),
  // the current hardware-scaling level and quality tier, live FPS, and the resize
  // count (loop detector). Returns nulls before the engine exists.
  get debugState() {
    const e = this.engine
    return {
      renderWidth: e ? e.getRenderWidth() : null,
      renderHeight: e ? e.getRenderHeight() : null,
      cssWidth: this.clientWidth,
      cssHeight: this.clientHeight,
      devicePixelRatio:
        typeof window !== 'undefined' ? window.devicePixelRatio : null,
      hardwareScaling: e ? e.getHardwareScalingLevel() : null,
      tier: effectiveTier({ xr: this.xrActive }),
      fps: e ? Math.round(e.getFps()) : null,
      resizeCount: this._resizeCount,
      xrActive: this.xrActive,
    }
  }

  loadScene = async (
    path: string,
    file: string,
    processCallback?: (scene: BABYLON.Scene) => void
  ): Promise<void> => {
    BABYLON.SceneLoader.Append(path, file, this.scene, processCallback)
  }

  // (Component insert/dispose is pull-model: each B3dChild self-registers via
  // whenReady() on connect and self-disposes on disconnect — b3d no longer pushes
  // sceneReady/sceneDispose or watches the subtree.)

  private _qualityOff: (() => void) | null = null
  private static _probeStarted = false

  // Seed the device quality profile and apply render scaling. Explicit `quality`
  // wins; otherwise hydrate a cached profile synchronously so children build with
  // the right budgets, and — if there's no cache and no probe on the page — run one
  // in the background (this scene uses the safe default until it caches for next
  // time). Render scaling (hardware scaling) is the one lever cheap to re-apply
  // live, so it tracks quality/XR changes.
  private _setupQuality(): void {
    const q = (this as any).quality as QualitySetting
    if (q && q !== 'auto') setQuality(q)

    // Seed synchronously from cache so children build with the right budgets now.
    const hydrated = q !== 'auto' || hydrateProfileFromCache()

    // If there's nothing cached, measure — DOM-free (runProbe mounts no element,
    // so it can't trip live-reload/doc observers) and DEFERRED (its throwaway
    // engine shouldn't share this scene's setup frame). This scene uses the safe
    // default until the probe caches for next time.
    if (q === 'auto' && !hydrated && !B3d._probeStarted) {
      B3d._probeStarted = true
      this._probeWhenIdle()
    }

    this._applyHardwareScaling(this.xrActive)
    this._applyGroundDetail(this.xrActive)
    this._qualityOff = onQualityChange(() => {
      this._applyHardwareScaling(this.xrActive)
      this._applyGroundDetail(this.xrActive)
      this._reallocAmbient() // a new tier is a new pool
      this._applySsao()
    })
  }

  /**
   * Run the device probe once the scene has actually settled.
   *
   * It used to go out on `setTimeout(…, 0)`, described as "deferred" — but a 0 ms
   * timeout defers by ONE TASK, so the benchmark ran inside the host scene's
   * heaviest moment: terrain building, shaders compiling, GLBs parsing. The probe
   * times GPU and CPU work against a fixed reference, so contention inflates every
   * measurement, and `classify()` puts anything scoring below 0.6 — under ~1.67×
   * the medium baseline — in the LOW tier. The result is then cached for 30 days.
   *
   * So the machine most able to show the engine off got the most conservative
   * budgets, because it loads the biggest scene and therefore contends the most,
   * and it stayed that way for a month. (tosijs-3d#11, reported on an M5 Max
   * holding 120fps.) Measuring an idle machine is the entire point of measuring.
   *
   * A spin-up sequence would let us measure a KNOWN workload during load instead
   * of waiting for quiet — see DECISIONS.md. This is the fix that doesn't need one.
   */
  private _probeWhenIdle(): void {
    const start = realNow()
    let quietFrames = 0
    const tick = () => {
      if (this.engine == null || this.scene == null) return // scene went away
      // Give up waiting after 30s and measure anyway: a scene that streams
      // forever (an endless world) would otherwise never probe at all, and a
      // stale default is worse than a slightly noisy measurement.
      const timedOut = realNow() - start > 30000
      quietFrames = this.sceneBusy ? 0 : quietFrames + 1
      // ~1s of consecutive settled frames — one quiet frame mid-load proves nothing.
      if (quietFrames < 60 && !timedOut) {
        requestAnimationFrame(tick)
        return
      }
      runProbe({ measuredWhileBusy: timedOut }).catch(() => {
        /* probing is best-effort — never let it break the host scene */
      })
    }
    requestAnimationFrame(tick)
  }

  private _xrViewportOff: (() => void) | null = null
  /** What a session is drawn at right now: `{ scale, foveation }`. */
  xrResolution = { scale: 1, foveation: 0 }

  /*
  THE HEADSET'S RESOLUTION LEVERS. The XR layer owns the framebuffer, so the
  engine's hardware scaling (above) changes nothing in a session: the tier's
  "XR-biased scaling" was a number nobody read, and every tier drew both eyes
  at full size. Measured on a Quest in Land and Sky (90 ms a frame): half the
  pixels saved 19 ms, full foveation 12 ms.

  The viewport is asked for per frame because that is the only form WebXR
  offers after a session starts (`XRView.requestViewportScale`); a browser
  without it draws at full size and nothing is lost.
  */
  private _applyXrResolution(): void {
    const session = this.xrHelper?.baseExperience?.sessionManager
    if (session == null || !this.xrActive) return
    const b = qualityBudgets({ xr: true })
    const askedScale = Number((this as any).xrRenderScale) || 0
    const scale = Math.min(
      1,
      Math.max(0.3, askedScale > 0 ? askedScale : 1 / b.hardwareScaling)
    )
    const askedFov = Number((this as any).xrFoveation)
    const foveation = Math.min(
      1,
      Math.max(0, askedFov >= 0 ? askedFov : b.xrFoveation)
    )
    this.xrResolution = { scale, foveation }
    try {
      session.fixedFoveation = foveation
    } catch {
      /* not offered by this browser */
    }
    this._xrViewportOff?.()
    this._xrViewportOff = null
    const ask = (frame: XRFrame) => {
      const pose = frame.getViewerPose(session.referenceSpace)
      for (const v of pose?.views ?? [])
        (
          v as unknown as { requestViewportScale?: (s: number) => void }
        ).requestViewportScale?.(scale)
    }
    if (scale >= 1) {
      // Once: a smaller viewport asked for earlier stays until it is undone.
      session.onXRFrameObservable.addOnce(ask)
      return
    }
    const obs = session.onXRFrameObservable.add(ask)
    this._xrViewportOff = () => session.onXRFrameObservable.remove(obs)
  }

  // What each headset lever is saving: put it back to full and measure.
  private _xrLeverExperiments(): Array<{
    name: string
    apply: () => () => void
  }> {
    if (!this.xrActive) return []
    const lever = (name: string, attr: string, full: number) => ({
      name,
      apply: () => {
        const was = (this as any)[attr]
        ;(this as any)[attr] = full
        this._applyXrResolution()
        return () => {
          ;(this as any)[attr] = was
          this._applyXrResolution()
        }
      },
    })
    const out = []
    if (this.xrResolution.scale < 1)
      out.push(lever('+ full resolution', 'xrRenderScale', 1))
    if (this.xrResolution.foveation > 0)
      out.push(lever('+ no foveation', 'xrFoveation', 0))
    return out
  }

  private _applyGroundDetail(xr: boolean): void {
    if (this.scene == null) return
    const asked = (this as any).groundDetail as string
    const lite =
      asked === 'lite' ||
      (asked !== 'full' && qualityBudgets({ xr }).groundDetail < 0.5)
    setBiomeLite(this.scene, lite)
  }

  private _applyHardwareScaling(xr: boolean): void {
    if (this.engine == null) return
    const b = qualityBudgets({ xr })
    this.engine.setHardwareScalingLevel(
      renderScalingLevel(
        b.hardwareScaling,
        xr,
        (this as any).pixelRatio,
        b.pixelRatioCap,
        globalThis.window?.devicePixelRatio ?? 1
      )
    )
    this._watchPixelRatio(xr)
  }

  /*
  THE DISPLAY'S RATIO CAN CHANGE UNDER US — dragging a window from a Retina
  screen to an external monitor, or browser zoom. A resolution media query
  that matches the CURRENT ratio fires once when it stops matching; re-arm it
  at the new one each time.
  */
  private _appliedPixelRatio: unknown = undefined
  private _pixelRatioQuery: MediaQueryList | null = null
  private _pixelRatioListener: (() => void) | null = null
  private _watchPixelRatio(xr: boolean): void {
    this._unwatchPixelRatio()
    const w = globalThis.window
    if (xr || w?.matchMedia == null) return
    const q = w.matchMedia(`(resolution: ${w.devicePixelRatio ?? 1}dppx)`)
    const listener = () => this._applyHardwareScaling(this.xrActive)
    q.addEventListener?.('change', listener)
    this._pixelRatioQuery = q
    this._pixelRatioListener = listener
  }
  private _unwatchPixelRatio(): void {
    if (this._pixelRatioQuery != null && this._pixelRatioListener != null)
      this._pixelRatioQuery.removeEventListener?.(
        'change',
        this._pixelRatioListener
      )
    this._pixelRatioQuery = null
    this._pixelRatioListener = null
  }

  // ─── Ambient budget ───────────────────────────────────────────────────────
  // Ambient effects (rain, motes, bubbles — and one day footprints and bullet holes) are
  // GARNISH: they compete for one shared pool, and an effect that can't be given its honest
  // minimum switches OFF rather than thinning into a lie. The maths is pure and lives in
  // `ambient-budget.ts`; B3d just owns the registry, the pool, and the watchdog.

  private _ambient: AmbientEffect[] = []
  /** Rationed by the watchdog: shed fast (`ratchetPool`), recovered slowly
   * (`recoverPool`) once the machine has held a good frame rate for 20 settled
   * seconds. The asymmetry is the damping — a transient must not cost the
   * session its weather, and a rebound must not cost it its frame rate. */
  private _ambientPoolScale = 1
  private _ambientSampleMs = 0
  private _ambientBadSamples = 0
  /** Sustained GOOD seconds, for the recovery path — see `_ambientWatchdog`. */
  private _ambientGoodSamples = 0
  private _ambientCooldownMs = 0
  /** Don't judge the frame rate until the scene has settled — see `_ambientWatchdog`.
   * A FLOOR, not the whole rule: `sceneBusy` holds the countdown while assets are
   * still landing, so this is the quiet time required AFTER loading finishes. */
  private _ambientWarmupMs = 4000

  /**
   * Is the scene still building itself? Any frame-rate judgement taken while this
   * is true says nothing about the hardware.
   *
   * A fixed timer can't answer this: a streaming world loads for longer than any
   * number you'd pick, and a trivial scene settles sooner. `getWaitingItemsCount`
   * is what `reveal()` already trusts for exactly this question, and terrain
   * publishes its own settle state, so this asks THEM rather than the clock.
   * (tosijs-3d#11, manta-recon: ambient was shed during the loading screen and
   * ratcheted to zero for the session, on hardware that then ran fine.)
   */
  get sceneBusy(): boolean {
    if (this.scene == null) return true
    if (this.scene.getWaitingItemsCount() > 0) return true
    // Terrain streams in AFTER the asset loader has gone quiet, so
    // getWaitingItemsCount alone would call a half-built world "settled".
    for (const t of this.querySelectorAll('tosi-b3d-terrain')) {
      if ((t as unknown as { busy?: boolean }).busy) return true
    }
    return false
  }

  /**
   * The ambient pool multiplier the watchdog has ratcheted down (1 = untouched,
   * 0 = garnish shed for the session).
   *
   * Settable because the watchdog's verdict is one-way by design, and a game may
   * legitimately know better — "that was the loading screen, try again". Manta
   * was reaching into two privates to say exactly that (#11).
   */
  get ambientPoolScale(): number {
    return this._ambientPoolScale
  }

  set ambientPoolScale(scale: number) {
    const next = Math.max(0, Math.min(1, scale))
    if (next === this._ambientPoolScale) return
    this._ambientPoolScale = next
    this._ambientBadSamples = 0
    this._reallocAmbient()
  }

  /** An ambient effect joins the scene's pool. Returns its unregister. */
  registerAmbient(effect: AmbientEffect): () => void {
    if (this._ambient.length === 0) {
      // Readable IN the headset — the only place the watchdog's damage is visible. `pool` < 1
      // means the ratchet has fired and garnish has been permanently shed this session.
      this.addDebugSource({
        name: 'Ambient',
        lines: () => [
          `pool=${this._ambientPoolScale.toFixed(2)} warmup=${Math.max(
            0,
            Math.round(this._ambientWarmupMs / 1000)
          )}s bad=${this._ambientBadSamples}`,
          ...this._ambient.map((a) => {
            const r = a.budgetRequest()
            const s = a as unknown as {
              preset: string
              granted: number
              active: number
              intensity: number
            }
            // got but live=0 ⇒ built, not rendering. live>0 but you see nothing ⇒ a LOOK
            // problem (too small/sparse/faint), not a plumbing one.
            return `${s.preset} got=${s.granted}/${r.desired} live=${
              s.active
            } i=${s.intensity.toFixed(2)}`
          }),
        ],
      })
    }
    this._ambient.push(effect)
    this._reallocAmbient()
    return () => {
      const i = this._ambient.indexOf(effect)
      if (i < 0) return
      this._ambient.splice(i, 1)
      this._reallocAmbient() // its budget goes back to the survivors
    }
  }

  /** Divide the pool and tell everyone what they got (0 = switch off). */
  private _reallocAmbient(): void {
    if (this._ambient.length === 0) return
    const xr = this.xrActive
    const pool =
      qualityBudgets({ xr }).ambientParticles * this._ambientPoolScale
    const alloc = allocateAmbient(
      this._ambient.map((a) => a.budgetRequest()),
      { pool, tier: effectiveTier({ xr }) }
    )
    for (const a of this._ambient) {
      a.applyAllocation(alloc[a.budgetRequest().id] ?? 0)
    }
  }

  /**
   * Garnish is the first thing to go. If the frame stays under target we shrink the ambient
   * pool — effects that fall below their honest minimum switch themselves off.
   *
   * This needs NO cost attribution, which is the point: we can't measure what the rain costs
   * (Babylon has no per-system counter, and the real cost is GPU fill), but we don't have to.
   * We only need to know that ambient is the cheapest thing in the scene to give up.
   */
  private _ambientWatchdog(): void {
    /*
    A pool at ZERO still has to be watched — that is the whole recovery case.

    This used to bail on `_ambientPoolScale <= 0`, which made the recovery path
    below unreachable from exactly the state it was written for:
    `recoverPool(0)` returns 0.25 by design ("Zero is not a special case… a pool
    ratcheted to nothing recovers from a floor rather than staying dead"), and
    `ambient-budget.test.ts` pins it with "a pool shed to ZERO comes back — the
    reported bug". The model was right, the test was green, and the caller
    returned one line before it could ever run — so a scene that shed to nothing
    stayed dead for the session, which is precisely the reported symptom (no
    leaves, no bubbles, no motes, on hardware that had been drawing them a
    second earlier).

    Only the "no ambient effects at all" case is a real early-out.
    */
    if (this._ambient.length === 0) return
    if (this.engine == null) return
    const dt = this.engine.getDeltaTime()

    // WARM UP before judging. The frame rate right after load — and right after XR entry — is
    // garbage for reasons that have nothing to do with ambient: shaders compiling, textures
    // uploading, GLBs landing. Judged during that, a ONE-WAY ratchet would shed the garnish
    // for the whole session over a hitch that was already over. Grace period first.
    // Still building? Then the frame rate is about the LOADING, not the hardware,
    // and a one-way ratchet must not act on it. The clock only runs once the
    // scene is quiet — so `_ambientWarmupMs` means "settled for this long".
    if (this.sceneBusy) {
      this._ambientBadSamples = 0
      return
    }
    if (this._ambientWarmupMs > 0) {
      this._ambientWarmupMs -= dt
      this._ambientBadSamples = 0
      return
    }
    if (this._ambientCooldownMs > 0) {
      this._ambientCooldownMs -= dt
      return
    }
    this._ambientSampleMs += dt
    if (this._ambientSampleMs < 1000) return
    this._ambientSampleMs = 0

    // 0.75, not 0.85: shedding is IRREVERSIBLE, so the bar to do it has to be a frame rate
    // that's actually bad, not one that's merely short of ideal. A headset running 68 of a
    // nominal 72 is fine; it is not a reason to delete the weather for the rest of the session.
    const target = this.xrActive ? 72 : 60
    const fps = this.engine.getFps()
    if (Number.isFinite(fps) && fps > 0 && fps < target * 0.75) {
      this._ambientBadSamples++
      this._ambientGoodSamples = 0
    } else {
      this._ambientBadSamples = 0 // it must be SUSTAINED — one bad second is a hitch, not a trend
      // Comfortably above the shed bar, not merely above it — recovering at the
      // same threshold that sheds is how you build an oscillator.
      if (Number.isFinite(fps) && fps > target * 0.9) this._ambientGoodSamples++
      else this._ambientGoodSamples = 0
    }

    /*
    GIVE IT BACK, GRUDGINGLY.

    The ratchet is one-way by design and that is right on weak hardware. Its
    failure mode shows up in ordinary play instead: **a transient costs you the
    weather for the whole session.** Reported from a headset — falling into the
    water shed the pool to zero, and there were no leaves, bubbles or motes for
    the rest of the run on a device that had been rendering them a second
    earlier. Entering water fires fog, bubbles and a surface transition at once;
    the hitch ends long before you surface, and the punishment did not.

    Recovery is deliberately harder to earn than shedding: 20 good seconds
    against 6 bad ones, a higher bar than the shed threshold, and a smaller step
    (×1.35 up vs ×0.6 down). A wrong shed heals in a few intervals; a wrong
    recovery is re-shed cheaply. The asymmetry IS the damping the old TODO asked
    for — "a damped, deliberate thing, not a rebound".
    */
    if (this._ambientGoodSamples >= 20 && this._ambientPoolScale < 1) {
      this._ambientGoodSamples = 0
      this._ambientCooldownMs = 5000
      this._ambientPoolScale = recoverPool(this._ambientPoolScale)
      this._reallocAmbient()
      return
    }

    if (this._ambientBadSamples < 6) return // ~6s of genuinely bad frames, not 3

    this._ambientBadSamples = 0
    this._ambientGoodSamples = 0
    this._ambientCooldownMs = 5000 // let the frame settle before judging again
    this._ambientPoolScale = ratchetPool(this._ambientPoolScale)
    this._reallocAmbient()
  }

  private _statsBaseScale: number | null = null
  // The last few sweeps, kept across page loads: one that hung the device
  // left its journal, naming the experiment it stopped at.
  private _sweepRuns: SweepRun[] = (() => {
    try {
      const j = JSON.parse(localStorage.getItem(SWEEP_KEY) ?? 'null')
      // Only what has the shape of a run: this is storage, and a bad entry
      // would stop Perf Stats building until it was cleared by hand.
      if (Array.isArray(j?.runs))
        return j.runs.filter(
          (r: unknown) =>
            r != null &&
            typeof (r as SweepRun).n === 'number' &&
            Array.isArray((r as SweepRun).lines)
        )
      // The journal before runs were numbered.
      if (Array.isArray(j?.lines))
        return [{ n: 0, began: 0, lines: j.lines, starting: j.starting }]
    } catch {
      /* unreadable: start clean */
    }
    return []
  })()
  private _sweepRun: number | null = null
  private get _sweepLines(): string[] {
    return formatRuns(this._sweepRuns, this._sweepRun)
  }
  private _sweepNow: string | null = null
  private _sweepStep = 'sweep: not running'
  /** The rows of the last {@link costSweep}, for reading over a debug bridge. */
  lastCostSweep: SweepRow[] = []

  /**
   * Where this scene's frame goes, measured here: see [[cost-sweep]]. Also the
   * **Cost sweep** button in Perf Stats, so it runs inside a headset session.
   */
  async costSweep(
    seconds = 2,
    what: 'scene' | 'shaders' = 'scene'
  ): Promise<SweepRow[]> {
    if (this.scene == null) return []
    const rate = (this as any).frameRate
    const run: SweepRun = {
      n: this._sweepRuns.reduce((m, r) => Math.max(m, r.n), 0) + 1,
      began: wallMs(),
      lines: [],
      starting: 'baseline',
      kind: what,
    }
    this._sweepRun = run.n
    const keep = () => {
      this._sweepRuns = recordRun(this._sweepRuns, { ...run })
      try {
        localStorage.setItem(
          SWEEP_KEY,
          JSON.stringify({ runs: this._sweepRuns })
        )
      } catch {
        /* private mode: the sweep still runs, it just leaves no trace */
      }
    }
    // Before the first repaint, so the panel shows this run and not the last.
    keep()
    let rows: SweepRow[]
    try {
      rows = await costSweep(this.scene, {
        seconds,
        xr: this.xrHelper,
        // The render throttle would be what is measured, not the scene.
        unthrottle: (on) => {
          ;(this as any).frameRate = on ? 1000 : rate
        },
        // The panel the sweep is run from, the hands and their rays stay.
        skip: (m) =>
          m.renderingGroupId > 0 ||
          /^xr-|panel|controller|laser|pointer|teleport|hand/i.test(m.name) ||
          /^controller/i.test(m.material?.name ?? ''),
        /*
      TWO repaints, not one per experiment. Repainting rebuilds the panel and
      redraws its texture, and doing that eighteen times inside a session on a
      device already at its limit is its own load (a panel rebuild has hung a
      Quest before, #3135).
      */
        progress: (name, done, total) => {
          // A LIVE line (rewritten in place, no rebuild): the step it is on.
          this._sweepStep =
            name == null
              ? `sweep: run ${run.n} finished`
              : `sweep: run ${run.n}, ${done + 1} of ${total}: ${name}`
          const was = this._sweepNow
          this._sweepNow = name == null ? null : 'Sweeping, about a minute'
          if (name == null || (was == null && done === 0)) this._repaintPanels()
        },
        /*
        The ground shader's other form, whichever is not in use: its cost (or
        its saving) on this device. Asked for separately (**Shader sweep**):
        each one recompiles every ground and decoration shader twice, and the
        sweeps that included them hung a Quest.
        */
        only: what === 'shaders' ? 'extra' : undefined,
        extra:
          what !== 'shaders'
            ? this._xrLeverExperiments()
            : [
                {
                  name: biomeLite(this.scene)
                    ? '+ full ground shader'
                    : '- ground detail',
                  apply: () => {
                    const scene = this.scene!
                    const was = biomeLite(scene)
                    setBiomeLite(scene, !was)
                    return () => setBiomeLite(scene, was)
                  },
                },
                {
                  name: biomeComputedNoise(this.scene)
                    ? '- computed noise (texture)'
                    : '+ computed ground noise',
                  apply: () => {
                    const scene = this.scene!
                    const was = biomeComputedNoise(scene)
                    setBiomeComputedNoise(scene, !was)
                    return () => setBiomeComputedNoise(scene, was)
                  },
                },
              ],
        journal: (soFar, starting, phase) => {
          run.lines = formatSweep(soFar)
          run.starting = starting
          run.phase = phase
          keep()
          sendDebug('sweep', {
            run: run.n,
            kind: what,
            phase,
            starting,
            last: run.lines[run.lines.length - 1] ?? null,
          })
        },
      })
    } finally {
      this._sweepRun = null
    }
    this.lastCostSweep = rows
    sendDebug('sweep', { run: run.n, kind: what, finished: true, rows })
    console.log('cost sweep\n' + this._sweepLines.join('\n'))
    this._repaintPanels()
    return rows
  }
  private _perfMeter: BABYLON.SceneInstrumentation | null = null
  // SVG texture repaints (the HUD, panels) over the last second or so, on the
  // main thread: the counters are page-wide, so this is every scene's.
  private _svgCostAt = { t: 0, checks: 0, repaints: 0, ms: 0 }
  private _svgCostText = 'svg textures: measuring'
  private _svgCostLine(): string {
    const now = realNow()
    const was = this._svgCostAt
    const dt = (now - was.t) / 1000
    if (dt >= 1) {
      if (was.t > 0) {
        const repaints = (svgTextureCost.repaints - was.repaints) / dt
        const ms = (svgTextureCost.ms - was.ms) / dt
        // One decimal below 10: a popup redrawn every 2 s read as "0".
        this._svgCostText = `svg textures: ${repaints.toFixed(
          repaints < 10 ? 1 : 0
        )} repaints/s  ${ms.toFixed(0)}ms/s on this thread`
      }
      this._svgCostAt = { t: now, ...svgTextureCost }
    }
    return this._svgCostText
  }
  /**
   * JS heap now and against the first reading, with the redraw count: a number
   * that climbs while the scene sits still is a leak on this side. GPU memory
   * is not in it (no browser reports that to a page).
   */
  private _heapWas: number | null = null
  private _heapLine(): string {
    const used = (performance as any).memory?.usedJSHeapSize as
      | number
      | undefined
    if (used == null) return `heap ?  redraws ${svgTextureCost.repaints}`
    const mb = used / 1048576
    this._heapWas ??= mb
    const d = mb - this._heapWas
    return `heap ${mb.toFixed(0)}MB (${d >= 0 ? '+' : ''}${d.toFixed(
      0
    )})  redraws ${svgTextureCost.repaints}`
  }
  // Which debug tools (Perf Stats + registered sources) are expanded, by id. Empty
  // by default — the panel opens with the debug data collapsed to its icon bar, so
  // a demo's own controls aren't buried under diagnostics you didn't ask to see.
  private _debugOpen = new Set<string>()
  private _debugSources: DebugPanelSource[] = []
  private _liveDebug: { flat: LiveDebugRow[]; xr: LiveDebugRow[] } = {
    flat: [],
    xr: [],
  }
  private _liveDebugTimer: ReturnType<typeof setInterval> | null = null
  /** Set while an XR panel exists; rewrites its contents in place so debug numbers stay
   * live in the headset. No-op flat (the flat panel rebuilds on open). */
  /**
   * Where the in-XR panel was last dragged to — kept on the ELEMENT so it
   * survives the dispose-and-re-attach a structural refresh does.
   */
  private _xrPanelSeat: Orbit | null = null

  private _refreshXrPanel: () => void = noopRefresh

  /**
   * Write into the **Perf Stats panel** — the only debug readout that exists BOTH as a
   * flat overlay and as a floating panel inside a headset. There is no console in VR, so
   * without this a profiler's numbers are unreadable on the one device whose budget is
   * tightest.
   *
   * Any code can contribute: a scene child, a demo, an ad-hoc investigation. `lines()` is
   * re-called on every panel refresh, so return live values, not a snapshot. `actions`
   * become buttons — which is how you turn a profiler ON from inside a headset.
   *
   * Returns an unregister function.
   *
   * ```js
   * const off = b3d.addDebugSource({
   *   name: 'terrain',
   *   lines: () => [`worst ${t.debugState.worstFrameMs.toFixed(1)}ms`],
   *   actions: [{ label: () => (t.profiling ? 'Profiling ON' : 'Profile'), handleClick: () => t.setProfiling(!t.profiling) }],
   * })
   * ```
   */
  // --- Atmosphere: fog is ALWAYS ON, and systems lean on it (see atmosphere.ts) ---
  //
  // Nothing may switch `fogMode` at runtime: it's a shader DEFINE, so toggling it recompiles
  // every material — that hitch is most of the "thunk" you feel crossing the water's surface.
  // The mode is set once; contributors modulate only the UNIFORMS (colour, density, start,
  // end), their weights ramp over a band rather than flipping at a boundary, and the result
  // is temporally smoothed.
  private _fogLayers: FogContributor[] = []
  private _fogVeil = 0
  private _fogBase: FogState | null = null
  private _fogNow: FogState | null = null
  /**
   * **Paint the fog a colour nothing else is** (`'#ff00ff'`), to see what is
   * fog and what is surface. Composited fog in a murky scene is the same hue
   * as half the things in it, so "I can't see X" cannot be told apart from
   * "X is fogged out", "X is not drawn" or "that's the sky". Tonio suggested
   * it mid-hunt for a missing water underside, and it answered the question
   * in one screenshot. Also a toggle in the Perf Stats panel's Fog row, for
   * a headset. Empty = the real fog.
   */
  debugFogColor = ''
  private _fogDebugOff: (() => void) | null = null

  /**
   * Contribute a fog layer — underwater, inside a cloud, out in space. Return `null` (or
   * `weight: 0`) when you're not contributing. Returns an unregister function.
   *
   * `b3d-fog` sets the BASE (and the mode, once). Everyone else leans on it.
   */
  /**
   * THE MEDIA IN THIS SCENE — what things are moving through.
   *
   * A live list, not a snapshot: a water element registers itself here and
   * anything that cares (projectiles wanting drag, a vehicle wanting a regime,
   * a shader wanting depth) asks the scene rather than re-deriving the surface
   * from a mesh it had to go and find. Two subsystems deriving "am I under
   * water" separately is how they end up disagreeing at the boundary — the
   * failure that produced the fogged-sky/transparent-window conflict.
   *
   * See [[medium]] for the geometry (plane or sphere: a sea, or a planet's
   * ocean and atmosphere) and the queries.
   */
  readonly media: Medium[] = []

  /** Register a medium. Returns its unregister, like `addFogLayer`. */
  addMedium(m: Medium): () => void {
    this.media.push(m)
    return () => {
      const i = this.media.indexOf(m)
      if (i >= 0) this.media.splice(i, 1)
    }
  }

  /**
   * How much a MEDIUM is between you and everything, `0…1` — and therefore how
   * much of the SKY it should hide.
   *
   * Distance fog and a medium are not the same thing and must not be summed.
   * Haze thickens with distance, so it is right that it never erases the sky —
   * the sky IS the far distance and Babylon's fog already handles it. Being
   * INSIDE cloud, water or a dust storm is the other case: there is white a
   * metre from your face, and a blue sky above it is simply wrong. That was
   * the "the cloud whiteout is not whiting out the skybox" report, and the
   * reason it could not be fixed by turning fog on for the sky mesh is exactly
   * this distinction — the base fog would then eat the sky too.
   *
   * So this is the composited weight of the LAYERS only, never the base, and
   * the colour to pair it with is `scene.fogColor` (already composited and
   * smoothed by the same pass).
   */
  get fogVeil(): number {
    return this._fogVeil
  }

  addFogLayer(layer: FogContributor): () => void {
    this._fogLayers.push(layer)
    return () => {
      const i = this._fogLayers.indexOf(layer)
      if (i >= 0) this._fogLayers.splice(i, 1)
    }
  }

  /** The fog everything else blends FROM. `b3d-fog` owns this; without one we still keep a
   * whisper of fog on, so a layer can ramp up without ever switching the mode. */
  setFogBase(base: FogState | null): void {
    this._fogBase = base
    // Clearing the base (the <tosi-b3d-fog> was removed) must also drop the cached current fog,
    // or `_updateFog`'s "no base + live layers → auto-enable" branch can never re-fire and
    // underwater/cloud fog stays dead for the rest of the scene's life.
    if (base == null) {
      this._fogNow = null
      return
    }
    if (this._fogNow == null) {
      this._fogNow = {
        color: { ...base.color },
        density: base.density,
        start: base.start,
        end: base.end,
      }
    }
  }

  /**
   * Apply `clearColor` if the author gave one.
   *
   * Empty means "leave Babylon's default alone" rather than "black", because a
   * scene that never mentions the attribute should not change appearance for
   * having gained one.
   */
  private _applyClearColor(): void {
    const hex = (this as any).clearColor as string
    if (this.scene == null || !hex) return
    const c = BABYLON.Color3.FromHexString(hex)
    this.scene.clearColor = new BABYLON.Color4(c.r, c.g, c.b, 1)
  }

  private _updateFog(dt: number): void {
    const scene = this.scene
    if (scene == null) return
    // No <tosi-b3d-fog> in the scene? Fog is STILL on, at a whisper — because a layer
    // (underwater, cloud) must be able to ramp up without ever switching fogMode, which
    // would recompile every shader. "Always on to some extent" is the whole trick.
    if (this._fogBase == null && this._fogLayers.length > 0) {
      scene.fogMode = BABYLON.Scene.FOGMODE_EXP2
      this.setFogBase({
        color: {
          r: scene.fogColor.r,
          g: scene.fogColor.g,
          b: scene.fogColor.b,
        },
        density: 0.00001,
        start: scene.fogStart,
        end: scene.fogEnd,
      })
    }
    const base = this._fogBase
    if (base == null || this._fogNow == null) return
    const layers: FogLayer[] = []
    for (const fn of this._fogLayers) {
      const l = fn()
      if (l != null && l.weight > 0) layers.push(l)
    }
    /*
    OVER, not summed: each layer covers what is left of the sky rather than
    adding to it, so two half-weight media read as three-quarters hidden and
    nothing can push past total.
    */
    let veil = 0
    for (const l of layers) {
      const v = l.veil ?? l.weight
      veil += (1 - veil) * Math.min(1, Math.max(0, v))
    }
    const target = compositeFog(base, layers)
    // A SHORT time constant. This exists to stop a hard pop (and to absorb a layer whose
    // weight jumps — a cloud recycling behind you, a camera teleporting), NOT to make
    // transitions leisurely. Crossing the water's surface should read as instant-but-smooth:
    // a few frames, not a fade.
    this._fogNow = approachFog(this._fogNow, target, dt, 0.07)
    // Same time constant as the fog itself, so the sky and the air in front of
    // it cannot arrive at a transition a few frames apart.
    const k = 1 - Math.exp(-dt / 0.07)
    this._fogVeil += (veil - this._fogVeil) * k
    const f = this._fogNow
    if (this._fogDebugOff == null) {
      this._fogDebugOff = this.addDebugSource({
        name: 'Fog',
        lines: () => {
          const n = this._fogNow
          return n == null
            ? ['off']
            : [
                `density=${n.density.toFixed(3)} end=${n.end.toFixed(
                  0
                )}m veil=${this._fogVeil.toFixed(2)}`,
              ]
        },
        actions: [
          {
            label: () =>
              this.debugFogColor ? 'Debug colour ON' : 'Debug colour',
            handleClick: () => {
              this.debugFogColor = this.debugFogColor ? '' : '#ff00ff'
            },
          },
        ],
      })
    }
    if (this.debugFogColor) {
      try {
        scene.fogColor.copyFrom(
          BABYLON.Color3.FromHexString(this.debugFogColor)
        )
      } catch {
        scene.fogColor.set(1, 0, 1)
      }
    } else scene.fogColor.set(f.color.r, f.color.g, f.color.b)
    scene.fogDensity = f.density
    scene.fogStart = f.start
    scene.fogEnd = f.end
  }

  private _recenterXr: () => void = noop

  /**
   * Re-seat the head: take your CURRENT head yaw as "facing forward". The same thing the
   * headset's own recentre (holding the Meta button) asks for — we listen for that too, so
   * it now works; this is the manual door, e.g. a panel button.
   */
  recenterXr(): void {
    this._recenterXr()
  }

  /**
   * Capture the current view as a PNG **data URL**. Resolution-independent — it
   * renders through an offscreen render target at the requested size (default: the
   * canvas size), so you can grab a large still from a small canvas, and it never
   * depends on the drawing buffer being preserved. Works in the flat view,
   * including **in-scene 3D panels** — which is how you eyeball the SVG-texture UI
   * (the same raster path the VR panels use) without a headset.
   *
   * Returns a `data:image/png;base64,…` string (handy from the console or a dev
   * channel); for a Blob, `await (await fetch(url)).blob()`.
   */
  async snapshot(
    opts: { width?: number; height?: number } = {}
  ): Promise<string> {
    const cam = this.scene.activeCamera
    if (cam == null) throw new Error('snapshot: the scene has no active camera')
    const canvas = this.engine.getRenderingCanvas()
    const width = opts.width ?? canvas?.width ?? 1280
    const height = opts.height ?? canvas?.height ?? 720
    return BABYLON.Tools.CreateScreenshotUsingRenderTargetAsync(
      this.engine,
      cam,
      { width, height }
    )
  }

  /**
   * SAVE THE VIEW AS A PNG: what the canvas shows, `ui` true with the panels
   * and the system bar, false without them (the `ui` and `modal` layers and
   * world-layer panels are hidden for the frame and put back). Read straight
   * after a frame ends, so it needs no preserved drawing buffer. Downloads
   * `name` (default: the panel title, or "scene", and the time).
   */
  async saveScreenshot(
    opts: { ui?: boolean; name?: string } = {}
  ): Promise<Blob | null> {
    const canvas = this.engine?.getRenderingCanvas()
    if (canvas == null) return null
    const restore = opts.ui === false ? setPanelsHidden(this.scene) : noop
    let blob: Blob | null
    try {
      // A frame for the change to land, then read the next as it ends.
      const endOfFrame = () =>
        new Promise<void>((done) =>
          this.engine.onEndFrameObservable.addOnce(() => done())
        )
      await endOfFrame()
      blob = await new Promise<Blob | null>((done) =>
        this.engine.onEndFrameObservable.addOnce(() =>
          canvas.toBlob(done, 'image/png')
        )
      )
    } finally {
      restore()
    }
    if (blob == null) return null
    const stamp = wallDate().toISOString().replace(/[:.]/g, '-').slice(0, 19)
    const base =
      String((this as any).panelTitle || 'scene')
        .trim()
        .replace(/[^\w-]+/g, '-') || 'scene'
    const a = document.createElement('a')
    a.href = URL.createObjectURL(blob)
    a.download = opts.name ?? `${base}-${stamp}.png`
    a.click()
    setTimeout(() => URL.revokeObjectURL(a.href), 10_000)
    return blob
  }

  /** The panel's screenshot buttons: close their own popup first, so "with
   * panels" does not photograph the button you pressed. */
  private async _screenshotFromPanel(ui: boolean): Promise<void> {
    this._debugOpen.delete('Screenshot')
    this._repaintPanels()
    await this.saveScreenshot({ ui })
  }

  /** Repaint BOTH presentations of the panel. The flat one rebuilds; the XR one rewrites
   * its contents in place. Unified on purpose — see `_panelWidgets`. */
  private _repaintPanels(): void {
    // Flat and XR both (refreshScenePanel covers the headset's too).
    this.refreshScenePanel()
    /*
    AND RECONCILE THE POPUPS, here rather than at the call sites.

    Every caller that changes `_debugOpen` needs this, and the one that did it
    explicitly was the icon bar — so an action button inside a popup repainted,
    the popup was not reconciled, and the set and the screen disagreed: the
    popup was gone while `_debugOpen` still held its id, which is why bringing
    it back took two clicks (the first one only turned the flag off again).
    */
    this._syncDebugPopups()
  }

  /**
   * A buzz in a headset's controller (`hand`: 'right', 'left' or 'both'):
   * `strength` 0…1 for `ms`. Nothing in a flat view, or where the controller
   * has no haptics.
   */
  haptic(
    strength = 0.5,
    ms = 40,
    hand: 'left' | 'right' | 'both' = 'right'
  ): void {
    for (const c of this.xrHelper?.input?.controllers ?? []) {
      const side = c.inputSource.handedness
      if (hand !== 'both' && side !== hand) continue
      void c.motionController?.pulse(strength, ms).catch(() => false)
    }
  }

  /**
   * A buzz in the player's hands: a named effect (`'hit'`, `'shot'`, …) or
   * `{ strong, weak, ms }`, on every gamepad that can and on the headset's
   * controllers (`hand`). Scaled by `rumbleStrength`; a scene another demo
   * has the input focus of stays still.
   */
  rumble(
    effect: RumbleName | RumbleEffect,
    hand: 'left' | 'right' | 'both' = 'both'
  ): void {
    if (!this.hasInputFocus) return
    const e = rumbleEffect(effect, (this as any).rumbleStrength ?? 1)
    if (e == null) return
    rumblePads(e)
    if (this.xrHelper) this.haptic(oneMotor(e), e.ms, hand)
  }

  /*
  IS A TRIGGER DOWN, for the rings. A controller's trigger is read as it is.
  A HAND's pinch is held through a short loss (`pinchStep`): hand tracking
  drops a fingertip for a frame or two, which read as the pinch let go, so a
  hold started over and a ring closed under a hand that never opened.
  */
  private _pinch = pinchState()
  /** Was the latest press a hand's pinch (not a controller's trigger)? */
  private _xrByHand = false
  private _xrSelectHeld(): boolean {
    let trigger = false
    let pinched = false
    for (const c of (this.xrHelper?.input?.controllers ?? []) as any[]) {
      if (c.inputSource?.gamepad?.buttons?.[0]?.pressed !== true) continue
      if (c.inputSource.hand != null) pinched = true
      else trigger = true
    }
    if (trigger) this._xrByHand = false
    else if (pinched) this._xrByHand = true
    const pinch = pinchStep(this._pinch, pinched, realNow())
    return trigger || (this._xrByHand && pinch)
  }

  private _radial: RadialHost | null = null
  private _radialHost(): RadialHost {
    // eslint-disable-next-line @typescript-eslint/no-this-alias
    const self = this
    return (this._radial ??= new RadialHost({
      get hasInputFocus() {
        return self.hasInputFocus
      },
      get xrActive() {
        return self.xrActive
      },
      // Gamepad UI mode owns the D-pad and B: a hold on one waits.
      uiOwns: (button) => self._padUi != null && padUiOwns.has(button),
      // Flat, the host has fitted the ring to the canvas: drawn exactly
      // there, so what it measures the pointer from is what is on screen.
      present: (svg, height, at, xrAt) =>
        this.xrActive && xrAt instanceof BABYLON.Vector3
          ? this._presentRingAt(svg, xrAt)
          : this._presentModal(svg, height, 0, at, at != null),
      xrPressPoint: () => this._xrPressPoint(),
      xrGazePoint: () => this._xrGazePoint(),
      xrPointer: () => this._xrRingPointer(),
      xrTriggerHeld: () => this._xrSelectHeld(),
      xrByHand: () => this._xrByHand,
      canvas: () => (this.parts?.canvas as HTMLCanvasElement) ?? null,
      xrGamepads: () =>
        (this.xrHelper?.input?.controllers ?? [])
          .map((c: any) => c.inputSource?.gamepad as Gamepad | undefined)
          .filter((g): g is Gamepad => g != null),
      xrPad: () =>
        this.xrActive ? this._xrPadSource?.poll(true) ?? null : null,
      // The glass pad: a D-pad direction or a button given a tap and a ring
      // works from it as from a hardware pad (a phone has no other).
      touchPad: () => {
        let pad: VirtualGamepad | null = null
        for (const g of this._gamepads()) {
          const p = g.poll?.(true)
          if (p != null) pad = pad == null ? p : mergeGamepads(pad, p)
        }
        return pad
      },
      rumble: (name) => this.rumble(name),
    }))
  }

  /*
  THE SYSTEM BAR AS A RING: every button the bar shows, as a slice (its icon,
  its name; a panel showing is ticked). A bar menu (`barMenu`) is a sub-ring,
  and so are its submenus. Picking a button is its own click, as on the bar.
  */
  private _systemRingItems(): RadialItem[] {
    const part = (p: string) => this.parts[p] as HTMLButtonElement | undefined
    const panelOf = this._panelOfButton()
    // More is the bar's own shorthand: the ring has every button already.
    const more = this._more ? this._systemButtonOf.get(this._more) : null
    // The bar you can see: in a headset its own buttons (the owl that opens
    // the headset's panel, Exit VR), not the page's.
    const buttons = (
      this.xrActive && this._xrBarButtons != null
        ? this._xrBarButtons
        : [
            part('scenePanelGear'),
            ...this._systemButtons(),
            part('enterVrButton'),
            part('fullscreenButton'),
          ]
    ).filter(
      (b): b is HTMLButtonElement => b != null && b !== more && barShows(b)
    )
    const items: RadialItem[] = buttons.map((b) => this._barItem(b, panelOf))
    /*
    One more: close them all (set apart, at the bottom). Always there, dimmed
    with nothing open: a ring is learned by the hand, so nothing in it comes
    and goes.
    */
    const open = [...this._sysPanels.keys()]
    const settingsOpen =
      this._scenePanelOpen() || (this.xrActive && this._xrPanelEl != null)
    items.push({
      label: 'close all',
      icon: 'close',
      apart: true,
      disabled: open.length === 0 && !settingsOpen,
      handleSelect: () => {
        if (this._scenePanelOpen()) this._closeScenePanel()
        if (this.xrActive) this._closeXrSettings()
        for (const el of open) this._closeSystemPanel(el)
      },
    })
    return items
  }

  /**
   * Open the system bar as a ring: its buttons as slices, a bar menu as a
   * sub-ring. Held by D-pad up on a gamepad; `heldBy` is what holds it open
   * (let go to pick), else it stays open to click. `opener`, when nothing
   * holds it, is what pressed again holds it. Returns its close.
   */
  openSystemRing(
    heldBy: RadialHold | null = null,
    opener: RadialHold | null = heldBy
  ): () => void {
    const items = this._systemRingItems()
    if (items.length === 0) return () => {}
    return this._radialHost().openMenu({ items }, heldBy, null, opener)
  }

  /**
   * Give a D-pad direction (`'down'`, `'left'` or `'right'`) a quick press
   * (`tap`) and a ring of choices on a hold (`menu`, read each time it opens,
   * picked by pointing a stick or the mouse and letting go). While set, the
   * game reads that button as up. Returns its undo. See [radial menu](/radial-menu/).
   */
  setDpad(direction: DpadDirection, action: DpadAction): () => void {
    return this._radialHost().setDpad(direction, action)
  }

  /**
   * Give any pad button a tap and a ring of choices on a hold, as `setDpad`
   * does for the D-pad (`key`: a keyboard key that does the same; `mouse`: a
   * mouse button, 1 the middle one). GTA V's weapon wheel is
   * `holdMenu('leftBumper', …)`. The on-screen pad counts. In a headset the
   * controllers are the pad (A and B on the right, X and Y on the left, the
   * grips as bumpers; there is no D-pad, so `setDpad` holds wait there).
   * Returns its undo.
   */
  holdMenu(button: keyof VirtualGamepad, action: HoldAction): () => void {
    return this._radialHost().setHold(button, action)
  }

  /**
   * Open a radial menu now: point a stick (a thumbstick in a headset) or the
   * mouse, and a click or A picks. Given `pointer` (a press's client x, y),
   * it is held by that press instead: drag toward a slice and let go. Returns
   * its close.
   */
  openRadialMenu(options: RadialMenuOptions): () => void {
    return this._radialHost().openMenu(options)
  }

  /**
   * A press and hold on `target` (a mesh, which counts its children, or a
   * test on the mesh pressed) opens a ring held by the press: drag toward a
   * slice and let go (in a headset, the right thumbstick points). A quick
   * press is `tap`; a press that moves first turns the view as usual.
   * `tap`, `menu`, `handleSelect` and a `title` function are told the mesh
   * pressed. The sky is a mesh (the skybox), in a headset as flat.
   * Returns its undo.
   */
  meshMenu(
    target: BABYLON.Node | ((mesh: BABYLON.AbstractMesh) => boolean),
    action: MeshHoldAction<BABYLON.AbstractMesh>
  ): () => void {
    const test =
      typeof target === 'function'
        ? (m: unknown) => target(m as BABYLON.AbstractMesh)
        : (m: unknown) => {
            for (let n = m as BABYLON.Node | null; n; n = n.parent)
              if (n === target) return true
            return false
          }
    this._radialPointer()
    return this._radialHost().setMeshHold(test, action as MeshHoldAction)
  }

  /*
  WHOSE PRESS WAS IT? A host with its own pointer handling (an editor that
  selects on release) asks the scene before acting, so a press the UI took
  does not also select what lies behind it. Three questions, one per case:
  a press on a panel (`pointerClaimedByPanel(e)`, flat, at pointerdown), a
  press a ring took (`ringTookPress`, at the release: the ring opens after
  the hold, when the press is already the host's), and a headset's trigger
  (`uiHolds(hand)`, decided at the press and held until it is let go).
  */

  /** Is a radial menu open (a held ring, a `meshMenu`, the system ring)? */
  get radialOpen(): boolean {
    return this._radial?.isOpen === true
  }

  /**
   * Did a radial menu take the latest press? True when it opened one (a hold
   * on a `meshMenu` target or a panel control) or landed on one already open,
   * until the next press. Read it in a pointerup handler and stand down. A
   * quick press on a `meshMenu` target is its `tap`, and is not taken.
   */
  get ringTookPress(): boolean {
    return this._radial?.pressTaken === true
  }

  /**
   * In a headset: is `hand`'s trigger the UI's? True from a press with its ray
   * on a panel or an open ring, or once its hold opened a ring, until it is
   * let go (and always, for a trigger given to `holdMenu`). The game reads
   * that trigger as up meanwhile; a host's own XR pointer should stand down.
   */
  uiHolds(hand: 'left' | 'right'): boolean {
    return padMenuOwns.has(hand === 'left' ? 'leftTrigger' : 'rightTrigger')
  }

  /*
  A RING IN A HEADSET is drawn where the press landed (a thing in the
  loadout, the box), a hand-span wide and turned to you, and the pressing
  controller's ray points at it. Hung a metre ahead, as a modal is, it was
  too big, far from what it was for, and only the thumbsticks reached it.
  */
  private _xrPress: { point: BABYLON.Vector3; frame: number } | null = null
  private _ringPanel: ReturnType<typeof attachFramePanel> | null = null
  private _xrPressPoint(): BABYLON.Vector3 | null {
    const scene = this.scene
    if (scene == null) return null
    // The most recent press: on a panel (its own pick), or in the scene.
    const panel = panelPresses.get(scene)
    const press =
      panel != null &&
      (this._xrPress == null || panel.frame >= this._xrPress.frame)
        ? panel
        : this._xrPress
    if (press == null) return null
    const cam = this.xrHelper?.baseExperience?.camera
    if (cam == null) return press.point.clone()
    /*
    A little in front of what was pressed (6 cm of the room: world units are
    the session's scale of a metre), BACK ALONG THE PRESSING RAY, so the ray
    meets the ring at its middle. Moved toward the eye instead, it met it a
    few centimetres low (the hand is below the eye): on the bottom slice,
    which armed the gated drop, and a move toward swap then confirmed drop.
    */
    const k =
      this.xrHelper?.baseExperience?.sessionManager.worldScalingFactor ?? 1
    const toward = cam.globalPosition.subtract(press.point)
    const d = toward.length()
    const step = Math.min(0.06 * k, d * 0.2)
    const presser = ((this.xrHelper?.input?.controllers ?? []) as any[]).find(
      (c) => c.inputSource?.gamepad?.buttons?.[0]?.pressed
    )
    if (presser?.getWorldPointerRayToRef != null) {
      const ray = new BABYLON.Ray(
        BABYLON.Vector3.Zero(),
        BABYLON.Vector3.Forward(),
        1
      )
      presser.getWorldPointerRayToRef(ray)
      const dir = ray.direction.normalize()
      // No further than 2 m of the room along the ray: a press on something
      // far off draws its ring within reach, still where the ray points.
      const along = Math.min(
        BABYLON.Vector3.Distance(ray.origin, press.point) - step,
        2 * k
      )
      return ray.origin.add(dir.scale(Math.max(0, along)))
    }
    return press.point.add(toward.scale(step / (d || 1)))
  }
  /**
   * Where a ring no press opened goes: 75 cm of the room straight ahead of
   * the eyes, centred in view however the rig is turned (a reseat that left
   * the rig askew put one under the system bar, off to the side).
   */
  private _xrGazePoint(): BABYLON.Vector3 | null {
    const cam = this.xrHelper?.baseExperience?.camera
    if (cam == null) return null
    const k =
      this.xrHelper?.baseExperience?.sessionManager.worldScalingFactor ?? 1
    const ahead = cam.getDirection(
      new BABYLON.Vector3(0, 0, this.scene?.useRightHandedSystem ? -1 : 1)
    )
    return cam.globalPosition.add(ahead.scale(0.75 * k))
  }
  private _presentRingAt(
    svg: SVGSVGElement,
    at: BABYLON.Vector3
  ): (() => void) | null {
    const scene = this.scene
    const xrFrames = this.xrFrames
    const cam = this.xrHelper?.baseExperience?.camera
    if (scene == null || xrFrames == null || cam == null) return null
    const eye = cam.globalPosition
    const panel = attachFramePanel(scene, cam, xrFrames.get('world'), {
      frame: 'world',
      anchor: {
        position: [at.x, at.y, at.z],
        focus: [eye.x, eye.y, eye.z],
      },
      presence: 'both',
      reveal: 'always',
      layer: 'modal',
      svg,
      /*
      UI SIZE: the same size in view wherever it is drawn, about 23° across
      (0.4 of its distance; 30 cm at arm's length). A fixed 30 cm was tiny on
      a box a few metres off. Distance is in world units, so a passthrough
      miniature scales with the room.
      */
      width: 0.4 * BABYLON.Vector3.Distance(eye, at),
      viewSize: { widthDeg: 22.6 },
      resolution: 512,
    })
    this._ringPanel = panel
    const obs = scene.onBeforeRenderObservable.add(() => panel.update())
    return () => {
      scene.onBeforeRenderObservable.remove(obs)
      if (this._ringPanel === panel) this._ringPanel = null
      panel.dispose()
    }
  }
  private _xrRingPointer(): { x: number; y: number } | null {
    const panel = this._ringPanel
    if (panel == null) return null
    const controllers = (this.xrHelper?.input?.controllers ?? []) as any[]
    // The controller whose trigger is down, else any whose ray meets it.
    const pressed = controllers.filter(
      (c) => c.inputSource?.gamepad?.buttons?.[0]?.pressed
    )
    const mesh = panel.drawn
    mesh.computeWorldMatrix(true)
    const reach =
      10 *
      (this.xrHelper?.baseExperience?.sessionManager.worldScalingFactor ?? 1)
    const ray = new BABYLON.Ray(
      BABYLON.Vector3.Zero(),
      BABYLON.Vector3.Forward(),
      reach
    )
    for (const c of pressed.length ? pressed : controllers) {
      c.getWorldPointerRayToRef?.(ray)
      ray.length = reach
      const hit = ray.intersectsMesh(mesh as BABYLON.AbstractMesh, false)
      const uv = hit.hit ? hit.getTextureCoordinates() : null
      if (uv)
        return {
          x: (uv.x - 0.5) * RADIAL_SIZE,
          y: (0.5 - uv.y) * RADIAL_SIZE,
        }
    }
    return null
  }
  private _radialPointerOn = false
  /** The scene's presses and releases, to the radial host (flat and headset alike). */
  private _radialPointer(): void {
    if (this._radialPointerOn) return
    this._radialPointerOn = true
    this.whenReady(() => {
      const scene = this.scene
      if (scene == null) return
      scene.onPointerObservable.add((info) => {
        const host = this._radial
        if (host == null) return
        if (info.type === BABYLON.PointerEventTypes.POINTERDOWN) {
          if (this.xrActive) {
            const p = info.pickInfo
            const point =
              p?.hit && p.pickedPoint
                ? p.pickedPoint.clone()
                : p?.ray
                ? p.ray.origin.add(p.ray.direction.scale(0.75))
                : null
            if (point) this._xrPress = { point, frame: scene.getFrameId() }
          }
          const e = info.event as PointerEvent
          host.scenePointer(
            'down',
            info.pickInfo?.pickedMesh ??
              (this.xrActive ? this._skyMesh() : null),
            !this.xrActive && typeof e?.clientX === 'number'
              ? { x: e.clientX, y: e.clientY }
              : null
          )
        } else if (info.type === BABYLON.PointerEventTypes.POINTERUP)
          host.scenePointer('up')
      })
    })
  }

  /*
  A PRESS ON THE SKY IS A PRESS ON THE SKYBOX, in a headset as flat. Flat,
  the pick reaches it; a controller's ray stops short of a box at infinite
  distance, so a press that hit nothing there is given the sky (when the
  scene has one) and a `meshMenu` on it opens as it does flat.
  */
  private _skyMesh(): BABYLON.AbstractMesh | null {
    return (
      this.scene?.meshes.find(
        (m) => m.infiniteDistance && m.isPickable && m.isEnabled()
      ) ?? null
    )
  }

  addDebugSource(source: DebugPanelSource): () => void {
    this._debugSources.push(source)
    this.refreshScenePanel()
    return () => {
      const i = this._debugSources.indexOf(source)
      if (i >= 0) this._debugSources.splice(i, 1)
      this.refreshScenePanel()
    }
  }

  /*
  A tiny diagnostic ring buffer, for VR bugs you can only catch in a headset.

  There is no console in a headset and window.rAF is suspended, so the two
  normal readback paths are gone. This records structured events IN the page:
  read them back afterward at the desk with
  `document.querySelector('tosi-b3d').debugLog` (over haltija when the tab is
  reachable, or straight from DevTools). `frameNow` is a monotone counter, not a
  clock — Date.now is banned in the deterministic layer and useless for ordering
  frames anyway. Off by default; `b3d.debugCapture('origin')` arms a tag.
  Mirror-to-console is opt-in per tag because a VR frame budget can't afford a
  log line every reset.
  */
  /*
  THE CONSOLE THAT EXISTS IN A HEADSET.

  A VR-only crash is the worst shape of bug we have: there is no console, and
  the one person who can see it is wearing the thing. The guided-missile demo
  crashes on a hit in VR and NOT flat (Tonio), which is exactly the case where
  "read me the error" is impossible.

  So capture errors into the ring and surface the latest on the Perf panel. A
  PASSIVE listener — never `preventDefault()` — so behaviour is unchanged and
  this can ship on by default; an error that reaches `window` was already
  uncaught, and recording it costs nothing until one happens.

  Installed once per element, torn down with it.
  */
  private _errors: Array<{ f: number; msg: string; at: string }> = []
  private _errorCaptureOff: (() => void) | null = null
  /**
   * A node that is its own ancestor, if the scene has one: the names round the
   * loop. Babylon does not refuse such a parent, and the next `setEnabled` or
   * `dispose` anywhere on the loop recurses until the stack runs out (#3135).
   */
  private _parentCycle(): string[] | null {
    const scene = this.scene
    if (scene == null) return null
    const nodes: BABYLON.Node[] = [
      ...scene.meshes,
      ...scene.transformNodes,
      ...scene.cameras,
      ...scene.lights,
    ]
    const clear = new Set<BABYLON.Node>()
    for (const start of nodes) {
      const path: BABYLON.Node[] = []
      const seen = new Set<BABYLON.Node>()
      let n: BABYLON.Node | null = start
      while (n != null && !clear.has(n)) {
        if (seen.has(n)) {
          return path
            .slice(path.indexOf(n))
            .map((x) => `${x.name || '(unnamed)'} [${x.getClassName()}]`)
        }
        seen.add(n)
        path.push(n)
        n = n.parent
      }
      for (const x of path) clear.add(x)
    }
    return null
  }
  private _cycleReported = false
  private _reportParentCycle(when: string): void {
    if (this._cycleReported) return
    const cycle = this._parentCycle()
    if (cycle == null) return
    this._cycleReported = true
    console.warn('tosi-b3d: a node is its own ancestor:', cycle.join(' <- '))
    sendDebug('parent-cycle', { when, cycle })
  }
  private _installErrorCapture(): () => void {
    const onError = (e: ErrorEvent) => {
      const where = e.filename
        ? `${String(e.filename).split('/').pop()}:${e.lineno}`
        : 'unknown'
      this._errors.push({
        f: this._debugFrame,
        msg: String(e.message ?? e.error ?? 'error').slice(0, 120),
        at: where,
      })
      if (this._errors.length > 8) this._errors.shift()
      /*
      With the stack, top and bottom: a stack overflow's top is the function
      that recurses and its bottom is what started it, and the middle is the
      same frame a thousand times.
      */
      const stack = String((e.error as Error | undefined)?.stack ?? '')
      if (/call stack/i.test(String(e.message)))
        this._reportParentCycle('error')
      this.logDebug('error', {
        msg: String(e.message),
        at: `${where}:${e.colno}`,
        stack:
          stack.length > 5000
            ? `${stack.slice(0, 2500)}\n…\n${stack.slice(-2500)}`
            : stack,
      })
    }
    const onRejection = (e: PromiseRejectionEvent) => {
      this._errors.push({
        f: this._debugFrame,
        msg: `unhandled: ${String(e.reason)}`.slice(0, 120),
        at: 'promise',
      })
      if (this._errors.length > 8) this._errors.shift()
      this.logDebug('rejection', {
        msg: String(e.reason),
        stack: String((e.reason as Error | undefined)?.stack ?? '').slice(
          0,
          4000
        ),
      })
    }
    window.addEventListener('error', onError)
    window.addEventListener('unhandledrejection', onRejection)
    return () => {
      window.removeEventListener('error', onError)
      window.removeEventListener('unhandledrejection', onRejection)
    }
  }

  private _debugRing: Array<Record<string, unknown>> = []
  private _debugCapture = new Set<string>()
  private _debugFrame = 0
  /** Monotone frame counter for ordering diagnostic events (NOT a clock). */
  get debugFrame(): number {
    return this._debugFrame
  }
  /** The captured diagnostic events, oldest first. Read over haltija/DevTools. */
  get debugLog(): ReadonlyArray<Record<string, unknown>> {
    return this._debugRing
  }
  /** Arm (or, with on=false, disarm) diagnostic capture for a tag. */
  debugCapture(tag: string, on = true): void {
    if (on) this._debugCapture.add(tag)
    else this._debugCapture.delete(tag)
  }
  /** Record a diagnostic event if its tag is armed. Cheap no-op otherwise. */
  logDebug(tag: string, event: Record<string, unknown>): void {
    sendDebug(tag, event)
    if (!this._debugCapture.has(tag)) return
    this._debugRing.push({ f: this._debugFrame, tag, ...event })
    if (this._debugRing.length > 512) this._debugRing.shift()
  }

  // Rows contributed by registered debug sources. Kept generic on purpose: the core
  // knows nothing about terrain (or whatever else) — each source decides what's worth
  // three lines on a panel you're reading through a headset.
  //
  // The lines UPDATE IN PLACE (see `_startLiveDebug`): we keep their <text> nodes and
  // rewrite the content on a timer, rather than rebuilding the panel. Rebuilding would
  // fight with interaction (a slider drag torn out from under you), and — the bug that
  // prompted this — a readout that only refreshes when you REOPEN the panel is useless:
  // you switch a profiler on, the panel rebuilds instantly with the fresh (all-zero)
  // counters, and then you sit there watching frozen zeros while you fly.
  private _sourceRows(
    src: DebugPanelSource,
    bucket: LiveDebugRow[]
  ): Widget3d[] {
    let lines: string[]
    try {
      lines = src.lines()
    } catch (err) {
      lines = [`(threw: ${(err as Error)?.message ?? err})`]
    }
    // Name as a compact heading, then ONE wrapping block for the body — instead of a
    // 40px row per line that both wasted vertical space and clipped long lines.
    const block = textBlock3d({ lines, muted: true })
    const rows: Widget3d[] = [
      label3d({ text: src.name, bold: true, compact: true }),
      block,
    ]
    bucket.push({
      update: (next) => block.update(next),
      lines: () => src.lines(),
    })
    for (const action of src.actions ?? []) {
      rows.push(
        button3d({
          label:
            typeof action.label === 'function' ? action.label() : action.label,
          // A button's own label can change ('Profile tiles' → 'Profiling ON'), and a
          // button label isn't live text — so this one case does want a rebuild.
          handleClick: () => {
            handlerOf<() => void>(action, 'handleClick', 'onClick')?.()
            this._repaintPanels()
          },
        })
      )
    }
    return rows
  }

  // The debug tools the panel's icon bar offers: Perf Stats (when opted in) plus every
  // registered source, each with the icon its toggle shows. Perf Stats is core, not a
  // registered source, so it carries a fixed id + icon here; a source picks its own via
  // `DebugPanelSource.icon` (default `bug`). The icon bar toggles membership in
  // `_debugOpen`; only open tools render their rows below the bar (see `_panelWidgets`).
  /**
   * ICON-BAR GADGETS — items that FLIP something rather than expanding a
   * readout. Same bar as the debug tools (one row of small icons, one UI in
   * both presentations), different job.
   *
   * The glass gamepad's fade is production-correct and development-hostile: as
   * soon as a mouse or trackpad is present it goes away and doesn't come back,
   * so checking it on a laptop meant switching Chrome into responsive mode.
   * This is the one-tap way back, and it works in a headset too.
   */
  private _panelGadgets(): Array<{
    id: string
    name: string
    icon: string
    active: boolean
    handleClick: () => void
  }> {
    const out: Array<{
      id: string
      name: string
      icon: string
      active: boolean
      handleClick: () => void
    }> = []
    /*
    PAUSE WAS A ONE-WAY DOOR.

    The pause panel offers Continue, so pause was a state you could LEAVE and
    never ENTER: nothing in the standard panel paused a running scene (Tonio).
    `pause()`/`resume()` existed and were reachable only from JS or from
    `startPaused`, which is not a control, it is an initial condition.

    A gadget rather than a scenePanel row, so it lands in the flat panel AND the
    in-VR panel from one definition — and in a headset it is the only way to
    stop the world at all.

    `pauseWhenHidden` is deliberately untouched: that is an automatic policy,
    this is a manual act, and conflating them would make backgrounding the tab
    look like the user pressed something.
    */
    if (!isOff(this.panelPause))
      out.push({
        id: '__pause',
        name: this.paused ? 'Resume' : 'Pause',
        /*
      `play` when paused (what pressing it DOES), `pause` when running — a
      transport control shows its action, not its state.

      The BARE glyphs, not `playCircle`/`pauseCircle`: Tonio's call once both
      existed. (The solid-white-box bug was never about which variant — the
      names simply weren't in our generated icon set; see icon-names.test.ts.)
      */
        icon: this.paused ? 'play' : 'pause',
        active: this.paused,
        handleClick: () => {
          if (this.paused) this.resume()
          else this.pause('user')
          this._repaintPanels()
        },
      })
    const pad = this.querySelector('tosi-b3d-gamepad') as unknown as {
      hidden?: boolean
      setFade?: (on: boolean) => void
      fade?: string
    } | null
    if (pad?.setFade != null) {
      const forced = String(pad.fade) === 'off'
      out.push({
        id: '__gamepad',
        name: forced ? 'Gamepad: always shown' : 'Gamepad: auto-hides',
        icon: 'game',
        active: forced,
        handleClick: () => {
          pad.setFade?.(forced)
          this._repaintPanels()
        },
      })
    }
    return out
  }

  /** Popups currently open, by tool id — see `_syncDebugPopups`. */
  private _debugPopups = new Map<string, { close: () => void }>()
  private _rebuildingXrPanel = false
  /** The live rows each open popup registered, so closing can retire them. */
  private _popupLive = new Map<string, LiveDebugRow[]>()

  /**
   * The live flat panel's SVG, if the panel is open.
   *
   * Not held on a field, because the panel is REBUILT on every structural
   * change — a stored reference would be a handle to a detached element, which
   * is the same class of bug as the orphaned observers in `B3dChild`. Asking
   * the host each time cannot go stale.
   */
  /** The in-scene panel, while a session is running. See `_attachXrPanel`. */
  private _xrPanelEl: { popup?: PanelPopup } | null = null
  /** The XR rig node: the camera's parent, and what a vehicle carries. */
  private _xrRig: BABYLON.TransformNode | null = null

  private _livePanelEl(): { popup?: PanelPopup } | null {
    // In a session the in-scene panel IS the panel — the flat overlay is not
    // visible, so a popup opened against it would be opened into nothing.
    if (this.xrActive && this._xrPanelEl != null) return this._xrPanelEl
    if (this._flatScenePanel != null)
      return this._flatScenePanel.el as unknown as { popup?: PanelPopup }
    const host = this.parts?.scenePanelHost as HTMLElement | undefined
    if (host == null || host.hasAttribute('hidden')) return null
    /*
    `:scope > svg`, not `svg`. The panel host also contains the header BUTTONS,
    each of which is an svg icon, so a plain descendant query returns the first
    icon — an element with no `popup` on it and a 24-unit viewBox, which is
    exactly what it looked like: a panel that reported being 24 tall and
    silently refused to open anything.
    */
    return host.querySelector(':scope > svg') as unknown as {
      popup?: PanelPopup
    } | null
  }

  /**
   * Open and close debug popups so they match `_debugOpen`.
   *
   * Driven from the SET rather than from the click, so the icon's active state
   * and the popup cannot drift apart — including when a popup is dismissed from
   * outside, which clears the flag on its way out.
   *
   * There used to be an `afterRebuild` flag that dropped every handle on the
   * floor, because a repaint replaced the panel's SVG and took the popup layers
   * with it. It does not any more — `_openScenePanel` re-appends the holders —
   * so this is now purely a reconciliation and can run after any repaint.
   */
  private _syncDebugPopups(): void {
    for (const [id, handle] of [...this._debugPopups]) {
      if (this._debugOpen.has(id)) continue
      handle.close()
      this._retirePopup(id)
    }
    const panel = this._livePanelEl()
    if (panel?.popup == null) return
    for (const t of this._debugTools()) {
      if (!this._debugOpen.has(t.id) || this._debugPopups.has(t.id)) continue
      const bucket: LiveDebugRow[] = []
      let rows: Widget3d[] = []
      if (t.id === '__perf') rows = this._perfReadoutRows(bucket)
      else {
        const src = this._debugSources.find((x) => x.name === t.id)
        if (src) rows = this._sourceRows(src, bucket)
      }
      /*
      REGISTER THE LIVE BUCKET or the readout freezes the moment it opens —
      which is the failure the inline version's own comment already named: "a
      readout that only refreshes on reopen is useless — you'd switch a profiler
      on and then watch frozen zeros".
      */
      this._liveDebug.flat = [...this._liveDebug.flat, ...bucket]
      this._popupLive.set(t.id, bucket)
      this._startLiveDebug()
      this._debugPopups.set(
        t.id,
        panel.popup(
          {
            /*
            NO TITLE HERE. Both row builders already emit their own heading —
            `_sourceRows` opens with the source's name and `_perfReadoutRows`
            with its own labels — so passing one produced "Crowd" twice, one
            above the other, which is what it looked like.
            */
            handleClose: () => {
              // The panel being rebuilt under it is not a dismissal.
              if (this._rebuildingXrPanel) return
              // Dismissed from outside: clear the flag so the icon un-lights.
              this._debugOpen.delete(t.id)
              this._retirePopup(t.id)
              this._repaintPanels()
            },
          },
          ...rows
        )
      )
    }
  }

  /**
   * Forget a popup: its handle, and the live rows it registered.
   *
   * The rows matter — without this the ticker keeps rewriting text nodes that
   * are no longer on screen, and the list grows by a block every time the popup
   * is reopened.
   */
  private _retirePopup(id: string): void {
    this._debugPopups.delete(id)
    const gone = this._popupLive.get(id)
    if (gone == null) return
    this._liveDebug.flat = this._liveDebug.flat.filter((r) => !gone.includes(r))
    this._popupLive.delete(id)
  }

  private _debugTools(): Array<{
    id: string
    name: string
    icon: string
    quiet: boolean
  }> {
    type Tool = { id: string; name: string; icon: string; quiet: boolean }
    const tools: Tool[] = []
    if (perfDebugEnabled() || this.stats) {
      tools.push({
        id: '__perf',
        name: 'Perf Stats',
        icon: 'barChart2',
        quiet: false,
      })
    }
    for (const src of this._debugSources) {
      /*
      A source that THROWS while deciding whether it is quiet is not quiet:
      something is wrong and the icon should say so rather than going dark. Same
      reasoning as `_sourceRows`, which renders the throw as its content.
      */
      let quiet: boolean
      try {
        quiet = src.quiet?.() ?? false
      } catch {
        quiet = false
      }
      tools.push({
        id: src.name,
        name: src.name,
        icon: src.icon ?? 'bug',
        quiet,
      })
    }
    return tools
  }

  // Rewrite the debug lines' text in place. The flat panel is live DOM, so it just shows
  // the new text; the XR panel is rasterised by an SvgTexture that re-renders on its own
  // cadence (200ms), so it picks the change up for free. Cheap — a few string compares.
  private _startLiveDebug(): void {
    if (this._liveDebugTimer != null) return
    let last = 0
    this._liveDebugTimer = setInterval(() => {
      /*
      In a headset, once every two seconds. Each change redraws the popup's
      texture (SVG to image to canvas to GPU), and a Quest that hung within a
      minute or two with Perf Stats open ran indefinitely with it closed
      (#3135). The cause inside that path is not known; this only does it less.
      */
      const now = realNow()
      if (this.xrActive && now - last < 2000) return
      last = now
      // While a readout is up, so the loop is named when it forms and not
      // when something trips over it.
      this._reportParentCycle('tick')
      const rows = [...this._liveDebug.flat, ...this._liveDebug.xr]
      if (rows.length === 0) {
        clearInterval(this._liveDebugTimer as ReturnType<typeof setInterval>)
        this._liveDebugTimer = null
        return
      }
      for (const row of rows) {
        let lines: string[]
        try {
          lines = row.lines()
        } catch {
          continue
        }
        // The block re-wraps in place. A source that changes its LINE COUNT still needs a
        // rebuild to reflow the rows below it; the block itself stays live regardless.
        row.update(lines)
        // Sent before the redraw it causes: if that hangs, this is the last line.
        if (this.xrActive) sendDebug('live', { lines })
      }
    }, 400)
  }

  // Perf-stats readout for the scene panel (dual-presence: flat overlay AND the in-VR
  // panel), so it's reachable in a headset too — the reason it lives here and not in the
  // flat toolbar. Rendered only when its icon-bar toggle is on; the icon owns the
  // expand/collapse, so there's no header button here (there used to be, back when the
  // section was toggled by tapping its own header).
  //
  // IDENTICAL flat and in XR. `_refreshXrPanel` rewrites the XR panel in place, so a
  // control that exists in one presentation works in both — the panel is ONE ui with two
  // presentations.
  private _perfReadoutRows(bucket?: LiveDebugRow[]): Widget3d[] {
    const scaled = this._statsBaseScale != null
    /*
    LIVE, and with a frame TIME. These were three labels built once, so the fps
    shown was the fps at the instant the popup opened, and there was no time
    figure at all: reported from a headset as "no frame rate or rendering time
    numbers", which for a frozen number is fair.

    `cpu` is the time this thread spends in `scene.render()`, averaged over the
    last second. It is NOT the whole frame: the GPU's share is not measurable
    on a headset (no timer queries), so read it against `frame`, which is the
    interval between frames.
    */
    if (this._perfMeter == null || this._perfMeter.scene !== this.scene) {
      this._perfMeter?.dispose()
      this._perfMeter = new BABYLON.SceneInstrumentation(this.scene)
      this._perfMeter.captureFrameTime = true
    }
    const lines = (): string[] => {
      const d = this.debugState
      const meter = this._perfMeter
      const fps = this.engine?.getFps() ?? 0
      const frame = fps > 0 ? (1000 / fps).toFixed(1) : '?'
      const cpu = meter?.frameTimeCounter.lastSecAverage.toFixed(1) ?? '?'
      // `current`, read between frames, is the frame just finished. (The
      // per-second average stays 0: nothing feeds it for this counter.)
      const draws = meter?.drawCallsCounter.current ?? '?'
      return [
        `fps ${d.fps}  frame ${frame}ms  cpu ${cpu}ms${
          d.xrActive ? '  [XR]' : ''
        }`,
        this._sweepStep,
        `draws ${draws}  meshes ${this.scene.getActiveMeshes().length}`,
        `render ${d.renderWidth}×${d.renderHeight}  (css ${d.cssWidth}×${d.cssHeight})`,
        `dpr ${d.devicePixelRatio}  scale ${d.hardwareScaling?.toFixed(2)}  ${
          d.tier
        }  resizes ${d.resizeCount}`,
        this._svgCostLine(),
        this._heapLine(),
        ...(d.xrActive
          ? [
              `xr scale ${this.xrResolution.scale.toFixed(
                2
              )}  foveation ${this.xrResolution.foveation.toFixed(2)}`,
            ]
          : []),
      ]
    }
    const block = textBlock3d({ lines: lines(), muted: true })
    bucket?.push({ update: (next) => block.update(next), lines })
    return [
      label3d({ text: 'Perf Stats', bold: true, compact: true }),
      block,
      // Only once XR has been entered — meaningless before, and a row that says
      // nothing is a row that costs panel space in the place with least of it.
      ...(this._xrBaseline != null
        ? [
            label3d({
              text: (() => {
                const b = this._xrBaseline!
                const d = (now: number, was: number) => {
                  const n = now - was
                  return n === 0 ? '0' : n > 0 ? `+${n}` : String(n)
                }
                return `xr ${this._xrSessions}x  since 1st: mesh ${d(
                  this.scene.meshes.length,
                  b.mesh
                )} mat ${d(this.scene.materials.length, b.mat)} tex ${d(
                  this.scene.textures.length,
                  b.tex
                )}`
              })(),
              muted: true,
            }),
          ]
        : []),
      // Occlusion on or off, from inside any demo and any headset: what it
      // costs is a question about THIS scene on THIS device, and most demos
      // have no control for it. The label is what is RUNNING, not what was
      // asked for: `on` with the flat-only method does nothing in a headset,
      // and a button that said "on" there measured nothing.
      button3d({
        label: `Occlusion: ${
          this._ssaoRunning
            ? 'on'
            : isOff((this as any).ssao)
            ? 'off'
            : 'on, not running here'
        }`,
        handleClick: () => {
          ;(this as any).ssao = isOff((this as any).ssao) ? 'on' : 'off'
          this._applySsao()
          this._repaintPanels()
        },
      }),
      button3d({
        label: this._sweepNow ?? 'Cost sweep',
        handleClick: () => {
          if (this._sweepNow == null) void this.costSweep().catch(() => {})
        },
      }),
      button3d({
        label: this._sweepNow ?? 'Shader sweep',
        handleClick: () => {
          if (this._sweepNow == null)
            void this.costSweep(2, 'shaders').catch(() => {})
        },
      }),
      ...(this._sweepLines.length > 0
        ? [textBlock3d({ lines: this._sweepLines, muted: true })]
        : []),
      // One-tap discriminator: swap between the engine's real hardware scaling and
      // a coarse ×3 (≈1/9th the pixels). FPS recovers → fill/RTT is the bottleneck;
      // FPS unmoved → the resize machinery is. Fable's mobile-Safari test, in-panel.
      button3d({
        label: scaled ? 'Reset scale' : 'Force scale ×3',
        handleClick: () => {
          if (this.engine == null) return
          if (this._statsBaseScale == null) {
            this._statsBaseScale = this.engine.getHardwareScalingLevel()
            this.engine.setHardwareScalingLevel(3)
          } else {
            this.engine.setHardwareScalingLevel(this._statsBaseScale)
            this._statsBaseScale = null
          }
          this._repaintPanels()
        },
      }),
    ]
  }

  // The scene panel's widgets: a debug icon-bar (Perf Stats + each registered source,
  // one icon apiece), the expanded content of whichever debug tools are on, then the
  // author's `scenePanel` hook. Both the flat overlay and the XR panel build from THIS
  // one list — that's the "one UI, two presentations" contract, so the icon bar and its
  // expansion behave identically flat and in a headset. Toggling an icon mutates
  // `_debugOpen` and rebuilds both panels (a structural change — see `_repaintPanels`).
  //
  // The bar comes FIRST: a demo's own controls shouldn't be buried under diagnostics, but
  // the diagnostics must be one tap away (there's no console in VR). Collapsed by default,
  // so the panel opens clean; an expanded tool's status still sits ABOVE the author rows.
  /**
   * The icon-bar items — diagnostics first, then gadgets.
   *
   * ONE list, two presentations, which is the panel's standing contract. Flat,
   * these render as small round buttons in the panel's header beside the close
   * button; in XR they render as an `iconBar3d` row, because a headset has no
   * DOM header to put them in. Same items, same handlers, different layout —
   * that is presentation, not divergence. What must never happen is the LIST
   * differing between the two.
   *
   * They moved out of the flat panel BODY because a full-width row per toggle
   * is a lot of panel for a thing you press once: "the graph button in the
   * standard panel is a waste of space" (Tonio).
   */
  private _barItems(): IconBarItem[] {
    const actions = this.panelActions(this)
    return [
      ...this._debugTools().map((t) => ({
        icon: t.icon,
        title: t.name,
        active: this._debugOpen.has(t.id),
        // Nothing to report → dimmed, so the bar answers before you press it.
        dim: t.quiet,
        handleClick: () => {
          if (this._debugOpen.has(t.id)) this._debugOpen.delete(t.id)
          else this._debugOpen.add(t.id)
          // No hand re-sync: `_repaintPanels` reconciles, and doing it here
          // as well is what let the two paths drift.
          this._repaintPanels()
        },
      })),
      // Gadgets last: diagnostics are the bar's main job, and a toggle moving
      // position as tools appear would be worse than a fixed tail.
      ...this._panelGadgets().map((g) => ({
        icon: g.icon,
        title: g.name,
        active: g.active,
        handleClick: g.handleClick,
      })),
      // The page's own (undo, redo…), at the right end.
      ...(actions.length > 0 ? [{ spacer: true as const }, ...actions] : []),
    ]
  }

  /*
  DISPOSE THE SET WE ARE REPLACING.

  This method is re-invoked on every `_repaintPanels()` — pause/resume, any
  icon-bar toggle, every gear open — and each call builds a FRESH widget list
  from `scenePanel(this)`. The previous list becomes garbage, but a widget that
  registered itself somewhere does not: `spinner3d` joins a module-global
  ticker, so orphans kept animating forever and each held its whole SVG subtree
  alive through the tick closure. A leak, not merely wasted CPU.

  Reaping by `el.isConnected` looks tempting and is wrong: `SvgTexture`
  serialises the panel with `XMLSerializer` and never attaches it, so an
  IN-SCENE panel's SVG is legitimately detached for its whole life and would be
  culled while visible.

  The owner knows. It built the list, it is replacing the list, so it disposes
  the list — which is also why `dispose` is on `Widget3d` rather than on the
  one widget that currently needs it.
  */
  private _disposeWidgets(key: 'flat' | 'xr'): void {
    for (const w of this._builtWidgets[key]) {
      try {
        w.dispose?.()
      } catch {
        // A consumer's dispose must not take the repaint with it.
      }
    }
    this._builtWidgets[key] = []
  }

  private _builtWidgets: { flat: Widget3d[]; xr: Widget3d[] } = {
    flat: [],
    xr: [],
  }

  /*
  COLLAPSIBLE SECTIONS (board #2466): folded or tabbed by the exported
  `foldSections` (widgets3d), so a plain panel3d gets the same behaviour
  (board #2805). Here, in `_panelWidgets`, the one place both presentations
  get their rows, so flat and XR fold identically; the open set and the
  active tab persist per page.
  */
  private _foldSections(rows: Widget3d[]): Widget3d[] {
    return foldSections(rows, {
      key: `tosi-b3d:sections:${location.pathname}`,
      mode: this.panelSections,
      repaint: () => this._repaintPanels(),
    })
  }

  private _panelWidgets(xr = false): Widget3d[] {
    const key = xr ? 'xr' : 'flat'
    this._disposeWidgets(key)
    const all = this.scenePanel(this)
    const rows = this._foldSections(all)
    const items = this._barItems()
    if (items.length === 0) {
      // Nothing in the bar → nothing to stop, clear this presentation's live bucket.
      this._liveDebug[key] = []
      // ALL of them, folded ones included: they were built, so they dispose.
      this._builtWidgets[key] = all
      return rows
    }
    /*
    THE PANEL CARRIES THE AUTHOR'S ROWS AND NOTHING ELSE.

    Neither presentation gets its bar from here — flat renders the items as
    header buttons, XR builds an `iconBar3d` that also carries Exit VR and
    Re-seat — and as of now neither gets the DEBUG READOUTS from here either.

    DEBUG TOOLS ARE POPUPS, not rows.

    They used to be spliced in above the author's controls, so switching a
    diagnostic on shoved the whole panel down and changed its height — and the
    thing you were measuring moved while you measured it. Tonio: "Having one of
    these info panels push out the panel layout is a bad experience."

    The state still lives in `_debugOpen`; what changed is where the rows are
    rendered. `_syncDebugPopups` opens and closes them against that set, so the
    icon bar's active state and the popup cannot disagree.
    */
    this._builtWidgets[key] = all
    return rows
  }

  // window.requestAnimationFrame stops firing during an immersive XR session (the
  // session's own frame loop drives rendering instead). tosijs batches component
  // re-renders via rAF, so REACTIVE ATTRIBUTE BINDINGS — a skybox's `timeOfDay`
  // bound to a slider, say — silently stop updating in VR (an explicit `.observe()`
  // still fires, which is why some controls worked and others didn't). Intercept
  // rAF while in-session and flush its callbacks from the XR frame loop; restore on
  // exit. Babylon renders via the XR session's rAF (not window's), so its loop is
  // untouched. Returns a restore function.
  private _installXrRafPump(base: BABYLON.WebXRExperienceHelper): () => void {
    const realRaf = window.requestAnimationFrame.bind(window)
    const realCancel = window.cancelAnimationFrame.bind(window)
    let queue: Array<{ id: number; cb: FrameRequestCallback }> = []
    let nextId = 1
    window.requestAnimationFrame = (cb: FrameRequestCallback): number => {
      const id = nextId++
      queue.push({ id, cb })
      return id
    }
    window.cancelAnimationFrame = (id: number): void => {
      queue = queue.filter((q) => q.id !== id)
    }
    const pump = () => {
      if (queue.length === 0) return
      const due = queue
      queue = []
      const now = realNow()
      for (const { cb } of due) {
        try {
          cb(now)
        } catch (err) {
          console.warn('rAF callback failed during XR', err)
        }
      }
    }
    const obs = base.sessionManager.onXRFrameObservable.add(pump)
    return () => {
      base.sessionManager.onXRFrameObservable.remove(obs)
      window.requestAnimationFrame = realRaf
      window.cancelAnimationFrame = realCancel
      pump() // flush anything queued just before exit
    }
  }

  connectedCallback(): void {
    super.connectedCallback()
    this._blockPageZoom()
    /*
    A MOVE MUST NOT COST A SCENE.

    Re-parenting an element fires `disconnectedCallback` then
    `connectedCallback` in the SAME task, and this method builds an Engine and a
    Scene unconditionally — so a move built a second one. The first is then
    disposed, which disposes its materials, which deletes their shader programs,
    and the SURVIVING scene renders black while every uniform reads correct and
    `isReady()` returns true. `gl.isProgram()` is false and nothing says so.

    Reported by tosijs-3d-ensemble (#58) with the measurement that pins it: two
    Scene objects 43ms apart, a SkyMaterial rebuilt across the boundary, a
    `deleteProgram`, and NO add/remove recorded on the element itself — because
    the move was of an ancestor HOST, which disconnects everything in its shadow
    root. This is also the real cause of the intermittent black sky in #51.

    A move need not touch this element at all, and it is ordinary DOM: SPA
    routers, layout changes, re-parenting. So teardown is DEFERRED (see
    `disconnectedCallback`) and a reconnect in the same task simply cancels it —
    the scene never stopped existing, and there is nothing to rebuild.
    */
    if (this._teardownTimer != null) {
      clearTimeout(this._teardownTimer)
      this._teardownTimer = null
      return
    }
    // Reconnected after teardown already ran, or connected for the first time.
    // Joins the page's agent registry: a Set add, nothing runs until a call.
    this._agentOff = registerAgentScene(this)
    // The dev server's test checklist on the bar; a no-op off the dev server.
    this._checklistOff = watchSceneChecklist(this)
    // The page's places, if it has said where there is to go (scene-nav).
    this._navOff = watchSceneNav(this)
    // Described on demand only (see the canvas in `content`).
    this.shadowRoot?.addEventListener('focusin', this._wakeOnFocus)
    this.addEventListener('pointerdown', this._notePointer, true)
    this.addEventListener('pointerup', this._notePointer, true)
    this.addEventListener('wheel', this._holdSideways, {
      capture: true,
      passive: false,
    })
    this.shadowRoot?.addEventListener('click', this._wakeOnClick, true)
    if (debugSink.url !== '') this._traceInput()
    ;(this.parts.describeButton as HTMLElement).addEventListener(
      'click',
      this._describeAloud
    )
    // Input focus follows the pointer: hovering or pressing anywhere in this scene
    // (canvas OR the glass-gamepad / panel overlays, which are siblings of the canvas)
    // makes it the one shared keyboard/gamepad input drives — see hasInputFocus. Listen
    // on the host so overlay interaction counts; pointerdown bubbles from any child.
    this.addEventListener('pointerenter', () => this.takeInputFocus())
    // A system panel given new content (`el.svg = next`), #111.
    this.addEventListener('panelcontent', this._swapSystemContent)
    this.addEventListener('panelanchor', this._reanchorSystemPanel)
    // A system panel's icon changed: its button's picture follows.
    this.addEventListener('panelicon', () => this._systemButtons())
    this.addEventListener('pointerdown', () => this.takeInputFocus())
    window.addEventListener('pointerup', this._freeTouchSlot, true)
    window.addEventListener('pointercancel', this._freeTouchSlot, true)
    window.addEventListener('blur', this._noteWindowBlur)
    /*
    NEVER TWO ENGINES ON ONE CANVAS.

    Building a second WebGL context over a live one does not fail loudly: the
    first context's shader PROGRAMS become invalid while every uniform still
    reads back correctly, so the symptoms are meshes rendering white, a dark
    sky, or a half-loaded scene — four different-looking failures with one
    cause. tosijs-3d-ensemble measured exactly that (#56): correct sky uniforms
    alongside `gl.isProgram(program) === false`, `gl.getError() === 1282`, and
    two `webgl2` contexts created 207ms apart on a single load.

    `connectedCallback` should not reach here twice — a disconnect always
    schedules the teardown that a same-task reconnect cancels (#58) — but
    "should not" is what the old code relied on, and this failure is invisible
    until someone reads it off the GL context. Cheap to make impossible.
    */
    // A DISPOSED engine is what a genuine remove-then-re-add leaves behind —
    // the ordinary case, not this one, so it must not warn or dispose twice.
    if (this.engine != null && !this.engine.isDisposed) {
      console.warn(
        'b3d: an engine already exists on this element; disposing it before ' +
          'building another. A second WebGL context silently invalidates the ' +
          "first one's shader programs — white meshes, dark sky, or a " +
          'half-loaded scene.'
      )
      this._teardown()
    }
    /*
    A TORN-DOWN CANVAS IS SPENT. Teardown LOSES its context on purpose (see
    `loseContextOnDispose` below), and a lost context is what `getContext`
    hands back for that canvas forever after — so an element removed and later
    re-added would build its engine on a dead context and render nothing.
    Swap in a fresh canvas; `parts.canvas` re-queries once the old one is
    disconnected.
    */
    let cnv = this.parts.canvas as HTMLCanvasElement
    if (this._canvasSpent) {
      const fresh = document.createElement('canvas')
      for (const a of Array.from(cnv.attributes))
        fresh.setAttribute(a.name, a.value)
      cnv.replaceWith(fresh)
      cnv = fresh
      this._canvasSpent = false
    }
    cnv.addEventListener('wheel', (e) => e.preventDefault(), { passive: false })
    this.engine = new BABYLON.Engine(cnv, true, {
      preserveDrawingBuffer: true,
      stencil: true,
      /*
      RELEASE THE CONTEXT, don't wait for GC (tosijs-3d#79). Babylon's
      `dispose()` keeps the WebGL context alive unless told otherwise, so every
      torn-down scene held one until its canvas was collected — and Chrome caps
      live contexts per page, so an SPA navigating back and forth stalled after
      about eight trips. Teardown only runs on a genuine removal (a move
      cancels it), so there is nothing here to keep.
      */
      loseContextOnDispose: true,
      // Babylon 8 makes the legacy audio engine opt-in (older versions
      // defaulted it on). Without this, `new BABYLON.Sound()` silently
      // no-ops — it never even fetches the file. b3d-sound depends on it.
      audioEngine: true,
    })
    /*
    SAY SO WHEN THE CONTEXT GOES.

    A lost WebGL context is the other way to get white meshes and a dark sky
    with every uniform still reading back correctly, and it is silent by
    default — the page simply renders wrong. Chrome caps contexts near 16 per
    page and force-loses the OLDEST, so an SPA that leaks engines takes out the
    scene you are currently looking at rather than the one that leaked.

    Naming it costs two listeners and turns an afternoon of bisecting into a
    line in the console and the debug ring — which is the only readout that
    exists inside a headset.
    */
    cnv.addEventListener('webglcontextlost', (e) => {
      // Our own teardown loses it on purpose: nothing to report.
      if (releasedCanvases.has(cnv)) return
      e.preventDefault() // allows a restore; without this it is permanent
      console.warn(
        'b3d: WebGL context LOST. Meshes may render white or the sky dark. ' +
          'Usually too many live contexts on one page (browsers cap ~16 and ' +
          'drop the oldest) — check for scenes that were never disposed.'
      )
      this.logDebug('gl', { event: 'context-lost' })
    })
    cnv.addEventListener('webglcontextrestored', () => {
      console.warn('b3d: WebGL context restored.')
      this.logDebug('gl', { event: 'context-restored' })
    })

    this.scene = new BABYLON.Scene(this.engine)
    this._applyClearColor()
    this.scene.collisionsEnabled = true
    this.scene.gravity = new BABYLON.Vector3(0, -9.81 / 60, 0)
    // Nearest first, the sky last: a covered pixel is rejected before it is
    // shaded (see draw-order.ts). Babylon's default is creation order.
    const order = nearFirst(this.scene)
    this.scene.setRenderingOrder(0, order, order)

    // Seed device quality BEFORE any child component builds, so terrain/shadows/
    // reflections resolve their `auto` defaults against the right budget on frame 1.
    // Never let quality setup break the scene — fall back to the safe default.
    try {
      this._setupQuality()
    } catch (err) {
      console.warn('b3d quality setup failed; using default profile', err)
    }

    const init = async () => {
      if (this.sceneCreated !== noop) {
        await this.sceneCreated(this, BABYLON)
      }
      if (this.scene.activeCamera === undefined) {
        const DEG = Math.PI / 180
        const camera = new BABYLON.ArcRotateCamera(
          'default-camera',
          -Math.PI / 2, // alpha (facing -Z)
          60 * DEG, // beta (~30° elevation to start)
          8, // radius
          BABYLON.Vector3.Zero(),
          this.scene
        )
        // beta is measured from straight-up: elevation = 90° - beta. Clamp it so
        // the camera stays between min/maxElevation above the horizon (never
        // under the ground), and clamp radius so you can't zoom out to orbit or
        // in through the scene.
        camera.upperBetaLimit = (90 - this.minElevation) * DEG
        camera.lowerBetaLimit = (90 - this.maxElevation) * DEG
        camera.lowerRadiusLimit = this.minDistance
        camera.upperRadiusLimit = this.maxDistance
        camera.attachControl(cnv, false)
        // Shift-drag, a trackpad drag or two fingers pan; the wheel or a pinch zooms (#52).
        touchOrbit(camera)
        this.setActiveCamera(camera)
      }
      this.gui = new GUI.GUI3DManager(this.scene)
      this.engine.runRenderLoop(this._update)

      // Mount the glass gamepad (if requested) before releasing descendants, so
      // b3dInputFocus sees its source when it wires up input.
      this._setupGamepad()
      this._holdGamepadForLoading()

      // Scene is ready. Release any B3dChild components that connected and asked
      // (whenReady) before the scene was up — they insert themselves now. Anything
      // connecting later self-registers and runs immediately.
      // Errors, on the one readout that exists in a headset — see
      // _installErrorCapture. Registered once, with the scene.
      this._errorCaptureOff = this._installErrorCapture()
      this.addDebugSource({
        name: 'errors',
        quiet: () => this._errors.length === 0,
        lines: () => {
          if (this._errors.length === 0) return ['none']
          const last = this._errors[this._errors.length - 1]
          return [
            `${this._errors.length} seen · last f${last.f} @${last.at}`,
            last.msg.slice(0, 46),
          ]
        },
        actions: [
          {
            label: 'Clear',
            handleClick: () => {
              this._errors = []
              this._repaintPanels()
            },
          },
        ],
      })
      // A picture of the view, from the panel, flat or in a headset.
      this.addDebugSource({
        name: 'Screenshot',
        icon: 'download',
        lines: () => ['Save the view as a PNG.'],
        actions: [
          {
            label: 'With panels',
            handleClick: () => void this._screenshotFromPanel(true),
          },
          {
            label: 'Scene only',
            handleClick: () => void this._screenshotFromPanel(false),
          },
        ],
      })
      this._sceneReady = true
      // Pause plumbing: watchers first, then the initial state — so a scene
      // that comes up paused already has its panel and its listeners.
      this._watchPause()
      if (this.startPaused) this.pause('start')
      const queued = this._readyQueue
      this._readyQueue = []
      for (const cb of queued) cb()

      // Offer WebXR (non-blocking — it must not delay the canvas reveal).
      void this._setupXR()

      // Mount the gear-toggled DOM-overlay settings panel (flat screens). The
      // in-scene XR copy is built on session entry.
      this._setupScenePanel()
      this._setupFullscreen()

      // NPC nameplates (above non-player bipeds), in flat AND XR.
      this._setupNameplates()

      // Fade in canvas once all pending file loads complete and shaders compile.
      // Falls back to revealing after assets load even if shaders are still
      // compiling, to avoid an indefinitely hidden canvas.
      const spinner = this.parts.spinner as HTMLElement
      let revealed = false
      this.shown = false
      // NOTHING HEARD BEFORE ANYTHING IS SEEN: the effect voices (traffic,
      // lamps, effects) and the scene's own sounds wait for the reveal.
      this._audioHold?.()
      this._audioHold = holdEffectAudio()
      // Babylon's own sounds: muted, not disabled (a disabled scene drops an
      // autoplay sound that finishes loading meanwhile). Page-wide, so held
      // with every other loading scene's.
      this._audioUnmute = muteBabylonAudio()
      const reveal = () => {
        if (revealed) return
        revealed = true
        this.shown = true
        mark('shown')
        this._releaseAudio()
        // Frame times for the 20 s after showing, a second at a time.
        const frames: number[] = []
        let count = 0
        let second = realNow()
        const watch = this.engine.onEndFrameObservable.add(() => {
          count++
          const now = realNow()
          if (now - second < 1000) return
          frames.push(Math.round((now - second) / count))
          count = 0
          second = now
          if (frames.length >= 20) {
            this.engine.onEndFrameObservable.remove(watch)
            sendDebug('load', { ...timeline, frameMsAfter: frames.join(' ') })
          }
        })
        // Where those frames go, by callback, for two minutes (debug sink only).
        if (debugSink.url !== '')
          frameProfile(this.scene, {
            seconds: 120,
            every: 5,
            report: (s) => sendDebug('frame', { ...s }),
            extra: () => [
              [
                'xrFrame',
                this.xrHelper?.baseExperience?.sessionManager
                  ?.onXRFrameObservable,
              ],
            ],
          })
        cnv.classList.add('ready')
        this.dispatchEvent(new CustomEvent('shown'))
        this._suppressGamepad('loading', false)
        // Once, if someone is listening: the canvas may already hold focus,
        // and a second focus fires nothing.
        if (this._assistive) this._describe(false)
        // Not a spinner a page is holding up for its own loading.
        if (!this._loadingHeld) spinner.classList.add('hidden')
        // Enable the toolbar only now the scene is up — the gear + Enter VR
        // shouldn't be clickable while the scene is still loading.
        const gearBtn = this.parts.scenePanelGear as
          | HTMLButtonElement
          | undefined
        const vrBtn = this.parts.enterVrButton as HTMLButtonElement | undefined
        if (gearBtn) gearBtn.disabled = false
        if (vrBtn) vrBtn.disabled = false
      }
      // Holds (`holdLoading`) and a streaming terrain keep the scene hidden,
      // for at most this long: a hold never released must not hide it forever.
      const started = realNow()
      const giveUp = started + 20000
      // A load's timeline for the debug sink: when files, holds and terrain
      // were done, when it was shown, and the frame times after (a headset's
      // load cannot be watched any other way).
      const timeline: Record<string, number | string> = {}
      const mark = (what: string) => {
        if (!(what in timeline))
          timeline[what] = Math.round(realNow() - started)
      }
      let lastHolds = ''
      const checkReady = () => {
        const holds = [...this._loadingHolds]
          .map((h) => h.replace(/#\d+$/, ''))
          .join(', ')
        if (holds !== lastHolds && lastHolds !== '') mark(`built ${lastHolds}`)
        lastHolds = holds
        if (this.scene.getWaitingItemsCount() === 0) mark('files')
        if (this._loadingHolds.size === 0) mark('holds')
        if (!this._terrainBusy()) mark('terrain')
        const built = this._loadingHolds.size === 0 && !this._terrainBusy()
        if (!built && realNow() > giveUp) {
          timeline.gaveUp = holds || 'terrain'
          console.warn(
            `tosi-b3d: shown while still building (${holds || 'terrain'})`
          )
        }
        if (
          this.scene.getWaitingItemsCount() === 0 &&
          (built || realNow() > giveUp)
        ) {
          /*
          And every shader compiled: Babylon skips a mesh whose shader is not
          ready, so a scene shown early fills in piece by piece (a Quest took
          14 s after a reveal that waited 0.5 s for this). The fallback is for a
          shader that never finishes, not a slow device.
          */
          this.scene.executeWhenReady(() => {
            mark('shaders')
            reveal()
          })
          setTimeout(() => {
            if (!revealed) timeline.shadersGaveUp = 1
            reveal()
          }, 10000)
        } else {
          setTimeout(checkReady, 100)
        }
      }
      // Start checking after a brief delay to let child components begin loading
      setTimeout(checkReady, 100)
    }

    init()
  }

  // WebXR is on by default. The `no-xr` attribute opts out; a `setupXr` hook
  // overrides the whole flow. Otherwise, when an immersive-vr session is
  // supported, mount a floating Enter/Exit-VR button wired to a default XR
  // experience (its own UI suppressed so the button matches the host theme).
  /** Request (or stop requesting) the layers feature with multiview, for the next session. */
  private _applyXrMultiview(): void {
    const fm = this.xrHelper?.baseExperience?.featuresManager
    if (fm == null) return
    const name = BABYLON.WebXRFeatureName.LAYERS
    const has = fm.getEnabledFeature(name) != null
    if (!isOff(this.xrMultiview) && !has) {
      try {
        // Optional (not required): a browser without layers still enters VR.
        fm.enableFeature(
          name,
          'latest',
          { preferMultiviewOnInit: true },
          true,
          false
        )
      } catch (err) {
        console.warn('tosi-b3d: multiview unavailable', err)
        sendDebug('xr', { multiview: 'enable failed', error: String(err) })
      }
    } else if (isOff(this.xrMultiview) && has) fm.disableFeature(name)
  }

  /** Request (or stop requesting) WebXR anchors, for the next session. */
  private _applyXrAnchors(): void {
    const fm = this.xrHelper?.baseExperience?.featuresManager
    if (fm == null) return
    const name = BABYLON.WebXRFeatureName.ANCHOR_SYSTEM
    const has = fm.getEnabledFeature(name) != null
    if (this.xrAnchors === 'on' && !has) {
      try {
        // Optional: a browser without anchors still enters.
        fm.enableFeature(name, 'latest', {}, true, false)
      } catch (err) {
        sendDebug('xr', { anchors: 'enable failed', error: String(err) })
      }
    } else if (this.xrAnchors !== 'on' && has) fm.disableFeature(name)
  }

  private _roomAnchors: RoomAnchors | null = null
  /**
   * Pin a node to a place in the real room: `point` (and `rotation`, a world
   * turn) as the scene shows it now. The node stays on that place however
   * you are moved or scaled; parent a panel or a mesh to it. Needs a session
   * with anchors (`xr-anchors="on"`, and a browser that has them); resolves
   * null otherwise. Pins go with the session.
   */
  async pinInRoom(
    point: BABYLON.Vector3,
    rotation?: BABYLON.Quaternion
  ): Promise<RoomPin | null> {
    if (!this.xrActive || this.xrFrames == null) return null
    if (this._roomAnchors == null) {
      const fm = this.xrHelper?.baseExperience?.featuresManager
      const system = fm?.getEnabledFeature(
        BABYLON.WebXRFeatureName.ANCHOR_SYSTEM
      ) as BABYLON.WebXRAnchorSystem | undefined
      if (system == null || !system.attached) return null
      this._roomAnchors = roomAnchors(system, this.xrFrames.room)
    }
    try {
      return await this._roomAnchors.pin(point, rotation)
    } catch (err) {
      sendDebug('xr', { anchors: 'pin failed', error: String(err) })
      return null
    }
  }

  /** What multiview is doing: off, asked for, or drawing. */
  private _multiviewState(inSession = this.xrActive): string {
    const f = this.xrHelper?.baseExperience?.featuresManager?.getEnabledFeature(
      BABYLON.WebXRFeatureName.LAYERS
    ) as any
    if (f == null)
      return isOff(this.xrMultiview)
        ? 'off'
        : 'not requested (failed to enable)'
    if (!inSession) return 'requested for the next session'
    return f._isMultiviewEnabled === true
      ? 'ON (both eyes in one pass)'
      : 'requested, not available here'
  }

  /**
   * In a session, show `centre` a step ahead of you at chest height, `radius`
   * world units as `across` metres (default 0.75: something a metre and a half
   * wide), by moving and scaling the VIEWER (WebXR's worldScalingFactor). The
   * scene is untouched. The default AR session frames what the flat view was
   * looking at; call it again (on `xrenter`, or from a "look at") to choose.
   * `ms` eases there from what is in front of you now (the camera glides
   * rather than jumps); 0 (the default) goes at once. `height` puts the centre
   * that many metres over your floor instead of `above` below your eyes: with
   * `across` equal to `radius` (life size) and `height` the centre's height
   * over its ground, a thing stands on your floor.
   */
  xrFrame(
    centre: { x: number; y: number; z: number },
    radius: number,
    opts: {
      across?: number
      distance?: number
      above?: number
      height?: number
      ms?: number
    } = {}
  ): void {
    const base = this.xrHelper?.baseExperience
    const rig = this._xrRig
    if (base == null || rig == null || !this.xrActive) return
    const sm = base.sessionManager
    if (this._xrFrameObs != null)
      sm.onXRFrameObservable.remove(this._xrFrameObs)
    // A changed scale reaches the head a frame late, so settle over a few.
    let frames = 0
    const at = { x: centre.x, y: centre.y, z: centre.z }
    const ms = Math.max(0, opts.ms ?? 0)
    const across = opts.across ?? 0.75
    const distance = opts.distance ?? 1.2
    const above = opts.above ?? 0.35
    const framed = (this._xrFramed = {
      show: [at, radius, { ...opts, ms: 0 }],
      left: null as XrViewer | null,
    })
    /*
    A GLIDE eases the framed centre and size from what is in front of you
    now (the world point at the spot the frame puts its centre, and the
    size that fills it) to the target: the centre in a line, the size
    geometrically, so a trip from the whole system down to a moon is even.
    */
    /*
    WHERE YOU ARE AND WHICH WAY YOU FACE ARE READ ONCE, when it starts. Read
    every frame they were wrong every frame: a changed scale reaches the
    head camera a frame late, so each reading was off by the last step, and
    the glide juddered (it was smooth flat, where nothing lags); and the
    world turned with every movement of your head until it settled.
    */
    let from: {
      c: XrVec
      r: number
      eye: XrVec
      facing: number
    } | null = null
    let started = 0
    this._xrFrameObs = sm.onXRFrameObservable.add(() => {
      if (rig.parent != null) return
      /*
      NOT BEFORE THE VIEWER HAS BEEN TURNED to face what the flat view showed,
      which waits for a real head pose. A headset has none for its first
      frames: framed then, the thing was put ahead of a head that was not
      there yet, and the turn that followed swung it round behind you with
      its back to you.
      */
      if (this._xrYawNeeded) return
      const viewer = rigViewer(rig, sm.worldScalingFactor)
      if (from == null) {
        started = realNow()
        const cam = base.camera
        // Turned this very frame: the head's place in the world is a step old.
        rig.computeWorldMatrix(true)
        cam.getViewMatrix(true)
        const eye = worldToRoom(viewer, cam.globalPosition)
        const look = cam.getDirection(BABYLON.Axis.Z)
        const facing = Math.atan2(look.x, look.z) - viewer.yaw
        from = {
          c: roomToWorld(viewer, {
            x: eye.x + Math.sin(facing) * distance,
            y: opts.height ?? eye.y - above,
            z: eye.z + Math.cos(facing) * distance,
          }),
          r: viewer.scale * across,
          eye,
          facing,
        }
      }
      const { eye, facing } = from
      const p = ms > 0 ? Math.min(1, (realNow() - started) / ms) : 1
      if (p >= 1 && ++frames > 10 && this._xrFrameObs != null) {
        sm.onXRFrameObservable.remove(this._xrFrameObs)
        this._xrFrameObs = null
      }
      const e = p * p * (3 - 2 * p)
      const c =
        p >= 1
          ? at
          : {
              x: from.c.x + (at.x - from.c.x) * e,
              y: from.c.y + (at.y - from.c.y) * e,
              z: from.c.z + (at.z - from.c.z) * e,
            }
      const r =
        p >= 1
          ? radius
          : from.r *
            Math.pow(Math.max(1e-9, radius) / Math.max(1e-9, from.r), e)
      framed.left = frameViewer(viewer, c, r, eye, facing, opts)
      applyViewer(rig, sm, framed.left)
    })
  }

  /**
   * The headset was recentred: what `xrFrame` framed goes ahead of you again.
   * Not once you have walked, turned or dragged it somewhere: that is yours.
   */
  private _xrReframe(): void {
    const framed = this._xrFramed
    const rig = this._xrRig
    const sm = this.xrHelper?.baseExperience?.sessionManager
    // Nothing framed, or it has not been shown yet and is still to come.
    if (framed?.left == null || rig == null || sm == null) return
    if (sameViewer(framed.left, rigViewer(rig, sm.worldScalingFactor)))
      this.xrFrame(...framed.show)
  }

  /** The session Enter VR starts: AR where passthrough is asked for and offered. */
  private _xrSessionMode(): XRSessionMode {
    if (this.xrPassthrough === 'on' && this._arSupported) return 'immersive-ar'
    return this._vrSupported ? 'immersive-vr' : 'immersive-ar'
  }

  /** Start a session (`mode`, else what Enter VR starts), or end the one running. */
  private async _enterXr(mode?: XRSessionMode): Promise<void> {
    const base = this.xrHelper?.baseExperience
    if (base == null) return
    try {
      if (this.xrActive) {
        await base.exitXRAsync()
      } else {
        // Flush any pending tosijs renders WHILE flat rAF still works, so no
        // component's per-element `_renderQueued` flag is left stranded when the
        // immersive session suspends window.requestAnimationFrame. Otherwise a
        // component with a render already queued at entry (e.g. the skybox, whose
        // realtimeScale setInterval constantly queues one) never schedules
        // another render in-session and its reactive bindings freeze — the
        // "time-of-day slider dead on first XR entry" bug.
        await updates()
        this._applyXrAnchors()
        await base.enterXRAsync(mode ?? this._xrSessionMode(), 'local-floor')
      }
    } catch (err) {
      console.warn('XR session change failed', err)
    }
  }

  /*
  MORE THAN ONE WAY IN: with `xrPassthrough="offer"` on a device that has
  VR and passthrough, the bar's VR button is a bar menu (VR, Passthrough),
  a sub-ring in the system ring. In a session it is the plain Exit button
  again: one way out.
  */
  private _xrModeMenu: (HTMLElement & { barButton: string }) | null = null
  private _syncXrModeMenu(): void {
    const vrButton = this.parts?.enterVrButton as HTMLButtonElement | undefined
    if (vrButton == null || this.xrHelper == null) return
    const choose =
      this.xrPassthrough === 'offer' &&
      this._vrSupported &&
      this._arSupported &&
      !this.xrActive
    if (choose && this._xrModeMenu == null) {
      const menu = barMenu({
        icon: 'xrColor',
        title: 'Enter VR',
        layout: 'list',
        options: [
          {
            label: 'VR',
            handleSelect: () => void this._enterXr('immersive-vr'),
          },
          {
            label: 'Passthrough',
            handleSelect: () => void this._enterXr('immersive-ar'),
          },
        ],
      }) as unknown as HTMLElement & { barButton: string }
      this._xrModeMenu = menu
      this.append(menu)
    }
    if (this._xrModeMenu != null) {
      const want = choose ? 'on' : 'off'
      if (this._xrModeMenu.barButton !== want) this._xrModeMenu.barButton = want
    }
    vrButton.hidden = choose
  }

  /**
   * Passthrough: the room is the backdrop. The clear colour goes transparent
   * and every sky mesh (they are `infiniteDistance`) is hidden for the session;
   * the skybox stops writing the clear colour while `passthrough` is set.
   */
  /*
  IN PASSTHROUGH THE ROOM IS THE BACKDROP: the clear colour is transparent,
  and the scene's own backdrop is left out: anything at infinite distance (the
  sky, the stars) and anything marked `metadata.b3dBackdrop` (a b3dGround).
  Left out by `visibility` 0, which the draw list skips and picking does not,
  so a ground is still there to stand on and point at. Held every frame, not
  set once: the sky turns its own dome back on as it updates (it did, and
  the sky covered the room), and a backdrop made during the session is caught
  within a quarter of a second.
  */
  private _enterPassthrough(): () => void {
    const scene = this.scene
    this.passthrough = true
    const clear = scene.clearColor.clone()
    const hidden = new Map<BABYLON.AbstractMesh, number>()
    const isBackdrop = (m: BABYLON.AbstractMesh) =>
      m.infiniteDistance ||
      (m.metadata as { b3dBackdrop?: boolean } | null)?.b3dBackdrop === true
    const sweep = () => {
      for (const m of scene.meshes)
        if (!hidden.has(m) && isBackdrop(m)) hidden.set(m, m.visibility)
    }
    sweep()
    let frame = 0
    const keep = scene.onBeforeRenderObservable.add(() => {
      scene.clearColor.set(0, 0, 0, 0)
      if (++frame % 15 === 0) sweep()
      for (const m of hidden.keys()) if (m.visibility !== 0) m.visibility = 0
    })
    for (const m of hidden.keys()) m.visibility = 0
    return () => {
      this.passthrough = false
      scene.onBeforeRenderObservable.remove(keep)
      scene.clearColor.copyFrom(clear)
      for (const [m, v] of hidden) if (!m.isDisposed()) m.visibility = v
    }
  }

  private async _setupXR(): Promise<void> {
    if (this.noXr) return
    if (this.setupXr !== noop) {
      await this.setupXr(this, BABYLON)
      return
    }
    if (navigator.xr == null) return
    const offers = async (mode: XRSessionMode): Promise<boolean> => {
      try {
        return (await navigator.xr?.isSessionSupported(mode)) === true
      } catch {
        return false
      }
    }
    this._vrSupported = await offers('immersive-vr')
    this._arSupported = await offers('immersive-ar')
    // A panel may offer AR only where it exists.
    this.refreshScenePanel?.()
    const supported =
      this._vrSupported || (this._arSupported && this.xrPassthrough !== 'off')
    if (!supported || this.xrHelper != null) return

    // Creating the default experience can steal scene.activeCamera (switching
    // to the XR camera on creation), which blanks the flat view before you ever
    // enter VR. Capture the flat camera and restore it; enterXRAsync swaps
    // cameras properly when you actually enter, and restores on exit.
    const flatCamera = this.scene.activeCamera
    const xr = await this.scene.createDefaultXRExperienceAsync({
      disableDefaultUI: true,
      /*
      THE RIGHT HAND POINTS FIRST. Babylon points with ONE controller, the
      first to connect (often the left), and the first trigger press on the
      other one only SWITCHES to it: the press itself is dropped. So a
      right-handed player's first press in a session did nothing (seen in the
      emulated headset as "the first press after entry is lost"). The other
      hand takes over when a finger lands on its trigger (the session's frame
      loop), so its first press acts too.

      THE LASERS ARE DRAWN OVER THE PANELS (`pointerLayerScene`): drawn with
      the world, every panel in the UI layer covered them.
      */
      pointerSelectionOptions: xrPointerOptions(this.scene) as any,
    })
    this.xrHelper = xr
    this._applyXrMultiview()
    try {
      // An earlier build kept a choice here, and on a Quest 'on' is a grey view.
      localStorage.removeItem('tosi-b3d-xr-multiview')
    } catch {
      /* private mode */
    }
    /*
    THE POINTER DOES NOT PICK WHAT YOU ARE SITTING IN.

    In a cockpit the hull is all around you and nearer than any panel, so the
    controller's ray landed on the canopy: the laser dot sat on the cockpit,
    and on a Quest the panel behind it could be hovered but not pressed or
    dragged, with no way out of the session (Tonio, 0.9.0 run-through, board
    #3198). The panel re-picks past an occluder, which is why an emulated
    controller could still press it, but that is a second pick standing in for
    a first one that should never have hit the hull.

    So anything beneath the node the rig is parented to (the vehicle you are
    riding) is not a pointer target. The rig's own children (the panels) still
    are. On foot, or in a chase view, the rig is parented to nothing you could
    be inside, and nothing changes.
    */
    if (xr.pointerSelection != null) {
      xr.pointerSelection.raySelectionPredicate = (m) =>
        m.isEnabled() &&
        m.isVisible &&
        m.isPickable &&
        // Answered by a ray proxy (a city's buildings and roads): Babylon
        // walks every thin-instance copy for each controller's ray, every frame.
        m.metadata?.b3dRayProxy !== true &&
        !insideCarrier(m, this._xrRig)
    }
    /*
    A CONTROLLER'S RAY IS 1000 UNITS LONG, in scene units. With the viewer
    scaled up (WebXR's worldScalingFactor: a tabletop view), the panels a metre
    off are a thousand units away and the ray stopped short of them: seen, never
    pressed. Every ray is built here (Babylon's pointer and our presses), so it
    is stretched here, by the scale.
    */
    const scaled = new WeakSet<object>()
    const stretchRay = (source: BABYLON.WebXRInputSource) => {
      if (scaled.has(source)) return
      scaled.add(source)
      const build = source.getWorldPointerRayToRef.bind(source)
      source.getWorldPointerRayToRef = (ray, grip) => {
        build(ray, grip)
        ray.length *= Math.max(
          1,
          xr.baseExperience.sessionManager.worldScalingFactor
        )
      }
    }
    for (const c of xr.input.controllers) stretchRay(c)
    xr.input.onControllerAddedObservable.add(stretchRay)
    if (xr.pointerSelection != null)
      pressWithEitherHand(
        xr,
        this.scene,
        (c) => this._xrMayTakePointer?.(c) ?? true
      )
    this._unpickLayers?.()
    this._unpickLayers = pickLayersFirst(xr, this.scene)
    if (flatCamera != null && this.scene.activeCamera !== flatCamera) {
      this.scene.activeCamera = flatCamera
    }
    const base = xr.baseExperience
    if (base == null) return
    base.onStateChangedObservable.add((state) => {
      // A choice made in a session applies from the next one.
      if (state === BABYLON.WebXRState.NOT_IN_XR) this._applyXrMultiview()
      if (state === BABYLON.WebXRState.IN_XR)
        sendDebug('xr', { multiview: this._multiviewState(true) })
      if (state !== BABYLON.WebXRState.IN_XR) return
      // The flat settings panel rides the flat camera; the headset has its own.
      this._disposeFlatScenePanel()
      this._xrSessions += 1
      // Baseline from the FIRST entry only — the point is the trend across
      // sessions, so re-baselining each time would hide exactly what we want.
      this._xrBaseline ??= {
        mesh: this.scene.meshes.length,
        mat: this.scene.materials.length,
        tex: this.scene.textures.length,
      }
    })

    const vrButton = this.parts.enterVrButton as HTMLButtonElement
    vrButton.addEventListener('click', () => void this._enterXr())
    // Arrived from another page of this site in a headset, where the browser
    // hands the session on: straight back in (scene-nav).
    this._grantedOff?.()
    this._grantedOff = whenSessionGranted(() => {
      if (!this.xrActive) void this._enterXr()
    })
    // A live map of XR controller component states (thumbsticks/buttons), built
    // once so we don't double-register listeners across sessions.
    const controllers: TosiXRControllerMap = xrControllers(xr)

    // Feed the XR controllers through the same VirtualGamepad spine as the
    // keyboard/glass gamepad: add an XrGamepadSource to the scene's input focus,
    // so the focused controllable (biped/aircraft/car) is driven by the
    // controllers in VR through its existing mapping. No per-entity XR code.
    const focus = this.querySelector('tosi-b3d-input-focus') as {
      inputMappedProvider?: { addSource(s: unknown): void }
      focused?: { mesh?: BABYLON.AbstractMesh }
    } | null
    const xrSource = new XrGamepadSource(controllers)
    // A button's ring (holdMenu) reads the same controllers in a session.
    this._xrPadSource = xrSource
    focus?.inputMappedProvider?.addSource(xrSource)
    // Standalone <tosi-b3d-controller>s self-wire their own input, so feed them the XR
    // controllers too (same VirtualGamepad spine — the VR sticks/triggers drive them).
    for (const c of Array.from(this.querySelectorAll('tosi-b3d-controller'))) {
      ;(c as any).inputMappedProvider?.addSource(xrSource)
    }
    // The default experience enables teleportation; we drive locomotion
    // ourselves, so remove it to stop the thumbstick fighting our movement.
    try {
      xr.teleportation?.dispose()
    } catch {
      /* teleportation may not have been enabled */
    }

    // In a session the WebXR headset camera takes over (Babylon switches
    // scene.activeCamera to it); the flat-screen orbit camera is restored on
    // exit. On entry we stand the viewer on a walkable floor and wire stick
    // locomotion; on exit we tear it down.
    let xrSession: { dispose: () => void } | undefined
    let restoreRaf: (() => void) | undefined
    let endPassthrough: (() => void) | undefined
    base.onStateChangedObservable.add((state) => {
      this.xrActive = state === BABYLON.WebXRState.IN_XR
      setKeyboardHeadset(this.xrActive)
      // Full screen means nothing in a headset: its button leaves the bar.
      const fullscreen = this.parts.fullscreenButton as
        | HTMLButtonElement
        | undefined
      if (fullscreen != null && this._fullscreenWired)
        fullscreen.hidden = this.xrActive
      // The menu of ways in is the Exit button again in a session.
      this._syncXrModeMenu()
      // SSAO must be gone BEFORE the headset camera becomes active, which
      // happens during ENTERING_XR, ahead of IN_XR.
      this._xrPresenting = state !== BABYLON.WebXRState.NOT_IN_XR
      this._applySsao()
      // Keep the xrColor icon as the button face; the title carries the state
      // (the flat button isn't visible in-session anyway). Setting textContent
      // here would wipe the icon.
      const ar = this.xrPassthrough === 'on' && this._arSupported
      vrButton.title = this.xrActive
        ? this.passthrough || ar
          ? 'Exit AR'
          : 'Exit VR'
        : ar
        ? 'Enter AR'
        : 'Enter VR'
      if (state === BABYLON.WebXRState.IN_XR) {
        /*
        ENTERING VR UNPAUSES. Putting the headset on IS the resume.

        A world you deliberately stepped INTO has no good reason to be frozen,
        and the state was actively broken: entering a paused scene showed no
        pause panel at all in-session (it exists, it is just never presented on
        a path where the pause pre-dates the session), so you arrived in a
        stopped world with no visible way out — the panel's toggle was the only
        escape, and only if you knew to look.

        This removes the state rather than teaching the panel to appear in it,
        which is the smaller and more honest fix (Tonio: "arguably entering VR
        should unpause a paused scene"). It is also symmetric with
        `enterXrOnResume`, which already couples resume → enter.

        Safe against re-entry: `xrActive` is set above, so `resume()`'s
        `enterXrOnResume && !xrActive` guard cannot fire a second entry. And you
        can still pause in VR — the panel's transport toggle does it.
        Leaving puts the pause back (see the exit).
        */
        this._pausedBeforeXr = this.paused
        if (this.paused) this.resume()
        // Snapshot the flat orbit camera so exit can restore it (see the field
        // note). Babylon only mutates the non-XR camera on the way OUT, so the
        // angles here are still the pre-entry ones.
        const fc = this.camera
        this._flatOrbitState =
          fc instanceof BABYLON.ArcRotateCamera
            ? {
                alpha: fc.alpha,
                beta: fc.beta,
                radius: fc.radius,
                target: fc.target.clone(),
              }
            : null
        // Stereo doubles fill — drop to the XR render-scaling budget on entry, and
        // back to the flat one on exit (the cheap lever that's safe to change live).
        this._applyHardwareScaling(true)
        this._applyXrResolution()
        this._applyGroundDetail(true)
        // Same reason: the XR tier is a smaller ambient pool, so re-divide it. A snowstorm
        // that was honest on a monitor may only afford to be nothing at all in a headset.
        this._reallocAmbient()
        // And re-arm the warm-up: XR entry is the single worst frame-rate moment there is
        // (stereo shaders compiling, the session spinning up). Judging the pool there and
        // shedding IRREVERSIBLY is how you lose the weather to a hitch that's already over.
        this._ambientWarmupMs = 10000
        this._ambientBadSamples = 0
        // Keep tosijs's rAF-batched reactive bindings flushing while in-session.
        restoreRaf ??= this._installXrRafPump(base)
        if (base.sessionManager.sessionMode === 'immersive-ar')
          endPassthrough ??= this._enterPassthrough()
        /*
        THE NEAR PLANE IS IN ROOM METRES (Babylon hands `minZ` to the headset
        unscaled). Its 10 cm is right life-size, but in AR you lean in to a
        miniature: at a solar system a metre and a half across, the inner
        planets are a few centimetres from the Sun and a 10 cm near plane cut
        them all away. 1 cm in passthrough; VR keeps 0.1, where a nearer plane
        would cost a big world its depth precision far off.
        */
        base.camera.minZ = this.passthrough ? 0.01 : 0.1
        xrSession ??= this._startDefaultXrExperience(base, controllers)
        // A modal open on the monitor comes into the headset with you.
        this._representModals()
        this.dispatchEvent(
          new CustomEvent('xrenter', {
            detail: { passthrough: this.passthrough },
          })
        )
      } else if (state === BABYLON.WebXRState.NOT_IN_XR) {
        // Restore the orbit camera Babylon has just carried the (low) headset
        // pose into. Runs after Babylon's restore; setting target then angles
        // overrides the setPosition() it did, and ArcRotate recomputes position
        // from these next frame. Free cameras keep the carry-back (state is null).
        const fc = this.camera
        const s = this._flatOrbitState
        if (s != null && fc instanceof BABYLON.ArcRotateCamera) {
          fc.setTarget(s.target)
          fc.alpha = s.alpha
          fc.beta = s.beta
          fc.radius = s.radius
        }
        this._flatOrbitState = null
        // The pointer that pressed Enter VR never left the flat bar, so it
        // came back with that button still lit until the bar was hovered.
        ;(
          this._sceneBar?.svg as unknown as {
            handlePointer?: (k: 'leave', x: number, y: number) => void
          }
        )?.handlePointer?.('leave', 0, 0)
        this._applyHardwareScaling(false)
        this._applyGroundDetail(false)
        this._xrViewportOff?.()
        this._xrViewportOff = null
        this._reallocAmbient()
        xrSession?.dispose()
        xrSession = undefined
        endPassthrough?.()
        endPassthrough = undefined
        this.dispatchEvent(new CustomEvent('xrexit'))
        restoreRaf?.()
        restoreRaf = undefined
        /*
        LEAVING VR PUTS BACK THE PAUSE YOU ENTERED WITH, and pauses nothing
        else. Entering unpauses (putting the headset on is the resume), so a
        scene that was paused comes back out paused; one that was running
        carries on in the flat view (Tonio: the automatic pause was a pain
        point, and leaving VR pausing every scene was one of them). A pause
        made in the headset stays.
        */
        // …and one open in the headset comes back out to the monitor.
        this._representModals()
        if (this._pausedBeforeXr && !this.paused) this.pause('xr')
        this._pausedBeforeXr = false
      }
    })
    // XR is available — reveal the Enter VR button (grouped next to the gear in the
    // scene toolbar, so it's obvious when VR is available and never clipped by the
    // panel's scroll), or the menu of ways in.
    vrButton.hidden = false
    this._syncXrModeMenu()
  }

  // The built-in XR experience used when no `setupXr` hook is supplied: stand
  // the viewer on a grid floor near the scene, walk with the left stick
  // (relative to head facing), turn with the right stick, and change altitude
  // with the BUMPERS (left down / right up, analog — the same hand logic as
  // brake/accelerate on the triggers). The right stick's vertical still flies
  // when nothing is claiming it, but the bumpers are the reliable path: that
  // axis doubles as panel scroll. A rig
  // TransformNode is the movable anchor — live head tracking applies as a local
  // transform on top. Returns a disposer that tears everything down on exit.
  private _startDefaultXrExperience(
    base: BABYLON.WebXRExperienceHelper,
    controllers: TosiXRControllerMap
  ): { dispose: () => void } {
    const scene = this.scene
    const cam = base.camera

    const rig = new BABYLON.TransformNode('xr-rig', scene)
    this._xrRig = rig
    refuseOwnAncestor(rig)
    /*
    ARRIVE WHERE YOU WERE LOOKING FROM — height included.

    This used to take the flat camera's x/z and pin y to ZERO: "stand on the
    floor". That is right for a scene you walk around in and wrong for the ones
    this framework is mostly made of, where the flat camera ORBITS a subject from
    several metres up and looks down at it. Dropping to the floor puts you under
    the thing you came to look at. Tonio: "your world position is always quite
    low."

    So seed the height too, minus a nominal eye height, because `local-floor`
    adds the viewer's REAL head height on top — the aim is for your head to land
    where the flat camera was, not the rig's origin. Floored at 0 so a camera
    that dipped below ground does not bury you.

    (Orientation is deliberately NOT seeded. Where you look is your head's
    business — pinning it fights the headset — and the height was the part that
    actually broke the framing.)
    */
    const p = this.camera?.position
    const NOMINAL_EYE = 1.6
    rig.position.set(
      p?.x ?? 0,
      Math.max(0, (p?.y ?? NOMINAL_EYE) - NOMINAL_EYE),
      p?.z ?? -this.minDistance * 2
    )
    cam.parent = rig

    // Reference frames for spatial UI (body/neck/face follow the head; rig/world
    // are locomotion/play-space). Updated each XR frame below; UI parents to one.
    const frames = new XrFrames(scene, rig, cam, {
      worldScale: () => base.sessionManager.worldScalingFactor,
    })
    frames.attachInput(this.xrHelper?.input) // hand/wrist frames follow the grips
    this.xrFrames = frames

    // Body-anchored panels (inventory over the shoulders, quick-access at the
    // waist), pinned to their frame and revealed by looking toward them.
    // Whatever was open flat goes; it opens again from the headset's bar.
    // An app's chrome (exclusive="off") comes along.
    this._carrySystemPanels(true)
    const bodySpecs = this.bodyPanels(this).filter(
      (spec) => spec.anchor !== 'system-bar'
    )
    const bodyPanels = bodySpecs.map((spec) =>
      attachFramePanel(
        scene,
        cam,
        frames.get(spec.frame ?? 'body'),
        presentationSpec(spec, false)
      )
    )

    // NPC nameplates run in a GENERAL manager now (flat + XR) — see
    // _setupNameplates() — since a frame panel gaze-reveals off the active camera
    // and works on a monitor too, not just in a headset. Not created here.

    /*
    THE SETTINGS PANEL IS ASKED FOR, as it is flat. It used to hang 60° up
    for the whole session; now the scene's TOOLBAR sits there (below) and
    opens it, carries Exit VR, and brings the body panels (inventory,
    journal) front and centre. Tonio: "more consistent and intuitive", and
    the rig positions are kept free for other things.

    Rebuildable while open: a structural change (expanding the perf stats, a
    debug source adding a line) builds a NEW panel element into the same
    plane (`rebuild`), because the panel's pointer/scroll closures can't
    survive having their widgets swapped underneath them. Live numbers update
    the <text> nodes in place.
    */
    let panel: ReturnType<typeof this._attachXrPanel> | null = null
    const closeXrPopups = () => {
      /*
      AND THE POPUPS GO WITH IT. The plane stays now, but the rows a popup
      came from (and its live debug lines) are rebuilt, so it is closed and
      `_syncDebugPopups` re-opens whatever `_debugOpen` still asks for against
      the new panel. (A popup still blinks on a structural rebuild here.)

      CLOSED, not dropped. Dropping the handles relied on every popup being a
      child of the plane and dying with it. One that was not (torn off, or
      asked for and not yet mounted when the next rebuild came) stayed in the
      scene with nothing holding it: a second Perf Stats that never updated
      and could not be closed, seen on a Quest after a sweep. Closed BEFORE
      the plane goes, and quietly: this is not the user closing the tool.
      */
      this._rebuildingXrPanel = true
      try {
        for (const [id, handle] of [...this._debugPopups]) {
          handle.close()
          this._retirePopup(id)
        }
      } finally {
        this._rebuildingXrPanel = false
      }
    }
    const closeXrPanel = () => {
      if (panel == null) return
      closeXrPopups()
      panel.dispose()
      panel = null
      this._xrPanelEl = null
    }
    const toggleXrPanel = () => {
      if (panel != null) return closeXrPanel()
      // One at a time: an exclusive system panel (the inventory) goes.
      this._closeSystemPanels(true)
      panel = this._attachXrPanel(base, frames.eye)
    }
    this._closeXrSettings = closeXrPanel
    this._toggleXrSettings = toggleXrPanel
    this._refreshXrPanel = () => {
      if (panel == null) return
      this._whenReleased(this._xrPanelEl as Element | null, () => {
        if (panel == null) return
        closeXrPopups()
        panel.rebuild()
      })
    }
    const xrBar = this._xrToolbar(scene, cam, frames, {
      settings: toggleXrPanel,
      settingsOpen: () => panel != null,
      exit: () => void this.xrHelper?.baseExperience?.exitXRAsync(),
    })

    // A subtle grid floor — something to stand on and judge motion against.
    // Show the grid when `xr-grid="on"`, or `"auto"` (default) UNLESS a player
    // entity is driving the rig — a focused controllable (biped/car/aircraft via
    // input-focus) is its own "non-default rig", so auto hides the grid there.
    // `"off"` always hides it. (A custom setupXr never reaches this code at all.)
    const focus = this.querySelector('tosi-b3d-input-focus') as {
      focused?: unknown
    } | null
    const playerDriven = focus?.focused != null
    const showGrid =
      !this.passthrough &&
      (this.xrGrid === 'on' || (this.xrGrid === 'auto' && !playerDriven))
    let ground: BABYLON.Mesh | undefined
    let grid: GridMaterial | undefined
    if (showGrid) {
      ground = BABYLON.MeshBuilder.CreateGround(
        'xr-ground',
        { width: 200, height: 200 },
        scene
      )
      ground.isPickable = false
      /*
      UNDER THE SUBJECT, not at the world origin — and not under the viewer.

      Pinned to (0,0) it was a mystery grid off in the distance for any scene
      whose subject isn't at the origin (VR-only, since it doesn't exist flat).
      Moving it under the RIG then made it "overlap but not centred": an orbit
      camera sits `radius` away from what it looks at, so a floor under your
      feet is a floor beside the volcano.

      The subject is the orbit camera's TARGET — the same point the flat view
      frames — so the grid lands under the thing the demo is about. Falls back
      to the rig for a non-orbit camera, where "under the viewer" IS the floor.
      Stays in WORLD space (not parented) so it remains a motion reference.
      */
      const flatCam = this.camera as BABYLON.ArcRotateCamera | null
      const subject = (flatCam as any)?.target as BABYLON.Vector3 | undefined
      ground.position.x = subject?.x ?? rig.position.x
      ground.position.z = subject?.z ?? rig.position.z
      // Drop a smidge BELOW y=0 so it doesn't z-fight ("z-chase") with a scene
      // ground / water / terrain at 0 — and so the real scene ground wins visually
      // (the grid only shows through where there's no ground, rather than covering
      // it). Imperceptible underfoot (you stand on the local-floor at 0).
      ground.position.y = -0.05
      grid = new GridMaterial('xr-ground-grid', scene)
      grid.majorUnitFrequency = 5
      grid.minorUnitVisibility = 0.4
      grid.gridRatio = 1
      grid.mainColor = new BABYLON.Color3(0.09, 0.11, 0.15)
      grid.lineColor = new BABYLON.Color3(0.25, 0.45, 0.7)
      grid.opacity = 0.7
      ground.material = grid
    }

    /*
    LOCOMOTION IS SCALE-BLIND — and that reads as "the left stick is broken".

    2.5 m/s is right for a room-sized demo and invisible in a landscape one. The
    volcano chunk is 128 * 4 = 512 units across and the rig sits hundreds of
    units out, so walking moved ~0.5% of the scene per second: indistinguishable
    from nothing. TURNING is angular (rad/s) and therefore scale-free, which is
    exactly why the right stick felt fine while the left felt dead — the
    symptom that sent us hunting a missing controller (Tonio, VR pass 2; the
    readout showed the left stick present and reporting 0.00).

    Scale to the orbit camera's radius, which is what the flat view already uses
    to frame the scene. The clamp floor is 1 so a small demo keeps TODAY's
    numbers exactly; the ceiling stops a galaxy-scale camera from making a step
    a light-year.
    */
    const flatRadius = (this.camera as BABYLON.ArcRotateCamera | null)?.radius
    const MOVE_SCALE = Math.min(20, Math.max(1, (flatRadius ?? 8) / 8))
    const HORIZ_SPEED = 2.5 * MOVE_SCALE // metres/sec
    const VERT_SPEED = 2.0 * MOVE_SCALE
    const TURN_SPEED = 2.0 // radians/sec at full deflection
    const DEAD = 0.15
    const CHASE_HEIGHT = 2.5 // chase-cam height above a piloted entity
    // The scene's input focus (if any): when it has a focused controllable, the
    // XR controllers drive THAT (via XrGamepadSource → its mapping) and the rig
    // chase-follows it instead of free walk/fly. Looked up once; .focused is live.
    const focusEl = this.querySelector('tosi-b3d-input-focus') as {
      focused?: {
        getCameraTarget?: () => BABYLON.Node | null
        cameraView?: string
        crashed?: boolean
        eyeHeight?: number
        cockpitForward?: number
        chaseMinHeight?: number
        chaseHeight?: number
        chaseDistance?: number
        getHeadPosition?: () => BABYLON.Vector3 | null
        /** Level position+heading node to PARENT the chase rig to — see
         * `B3dControllable.getChaseAnchor`. Absent/null ⇒ the eased
         * world-space follow below. */
        getChaseAnchor?: () => BABYLON.TransformNode | null
        stickAims?: boolean
        /**
         * A view heading of its own, radians (0 = +Z), when it is not simply
         * behind the thing: null for "follow my facing".
         */
        chaseHeading?: () => number | null
        /** The hand whose pointing aims its weapon now, or null. */
        aimHand?: XrHand | null
        chaseView?: () => number
        lastInput?: {
          cameraZoom: number
          cameraPeek: number
          lookX?: number
          lookY?: number
        }
      }
    } | null
    let last = realNow()
    // Reused scratch vectors — never allocate inside the per-frame loop (in XR
    // that runs at 72-120fps, and the garbage was driving the perf creep).
    const fwd = new BABYLON.Vector3()
    const side = new BABYLON.Vector3()
    const head = new BABYLON.Vector3()
    const tmp = new BABYLON.Vector3()
    // Thumbstick-scroll: while a scrollable panel is gaze-visible, the RIGHT
    // stick's Y scrolls it and is withheld from vertical movement. One axis, one
    // hand — see the note at the call site for why it used to be everything.
    const SCROLL_SPEED = 1200 // panel viewBox units / sec at full stick (2× — VR thumbstick scroll felt sluggish vs the flat drag)
    // Chase-cam follow state (ported from the biped's XR camera): smoothly track
    // the piloted entity's position AND facing, with head-tracking compensation.
    const chasePos = new BABYLON.Vector3()
    const yawQuat = new BABYLON.Quaternion()
    const mtx = new BABYLON.Matrix()
    let chaseYaw = 0
    let chaseYawOffset = 0
    // Declared HERE, above `rearmYaw`, because re-seat has to re-arm this too —
    // see the note there. Kept out of the later block so the closure can never
    // reference it before initialisation.
    let chaseFirstFrame = true
    // Why the chase last took a forward, for the debug sink.
    let seatReason = 'entry'
    let cockpitYawOffset = 0 // head yaw captured when you take the seat
    // Deferred + re-armable, rather than captured once on entry. See the capture site.
    let yawCaptureNeeded = false
    // Same, for FREE locomotion (no piloted entity) — see the capture below.
    // Armed on entry so the first posed frame seats you facing the subject.
    this._xrYawNeeded = true
    // The head yaw the free seed captured. The eye frame (which the scene panel
    // hangs off) takes its yaw from `eyeYawOffset`, NOT from the head — so it
    // must carry the same offset or the panel sits `headYaw` away from where
    // you are looking. Cockpit already does this with `cockpitYawOffset`.
    let freeYawOffset = 0

    const sm = base.sessionManager
    /*
    AR: THE GRIPS GRAB THE WORLD. One grip drags it, both resize and turn it
    (xr-grab). Altitude on the grips means nothing in your own room.
    */
    const held: { left?: XrVec; right?: XrVec } = {}
    const gripWorld = (h: 'left' | 'right'): BABYLON.Vector3 | null => {
      const source = this.xrHelper?.input.controllers.find(
        (c) => c.inputSource.handedness === h
      )
      const node = source?.grip ?? source?.pointer
      if (node == null) return null
      node.computeWorldMatrix(true)
      return node.absolutePosition
    }
    const arGrab = (gripping: (h: 'left' | 'right') => boolean): void => {
      const viewer = rigViewer(rig, sm.worldScalingFactor)
      const hands = (['left', 'right'] as const).filter(
        (h) => gripping(h) && gripWorld(h) != null
      )
      // A grip pressed or let go: everything held is taken afresh, no jump.
      const same =
        hands.length === Object.keys(held).length &&
        hands.every((h) => held[h] != null)
      if (!same) {
        delete held.left
        delete held.right
        for (const h of hands) {
          const w = gripWorld(h)!
          held[h] = { x: w.x, y: w.y, z: w.z }
        }
        return
      }
      if (hands.length === 0) return
      const room = (h: 'left' | 'right') => worldToRoom(viewer, gripWorld(h)!)
      const next =
        hands.length === 1
          ? grabOne(viewer, held[hands[0]]!, room(hands[0]))
          : grabTwo(
              viewer,
              held.left!,
              held.right!,
              room('left'),
              room('right'),
              {
                minScale: 0.01,
                maxScale: 1e7,
              }
            )
      applyViewer(rig, sm, next)
    }
    /** A real head pose this frame? Before one arrives the camera's rotation is stale. */
    const hasViewerPose = (): boolean => {
      const f = sm.currentFrame
      const rs = sm.referenceSpace
      if (f == null || rs == null) return false
      try {
        return f.getViewerPose(rs) != null
      } catch {
        return false
      }
    }

    /**
     * Re-seat the head. Holding the Meta button (or any system recentre) fires `reset` on
     * the XR reference space — the runtime moves the world under you and expects the app
     * to take the new pose as forward.
     *
     * We used to bake `cockpitYawOffset` once, on entry, and then keep applying it — so a
     * system recentre changed the reference space while we went on correcting by a yaw
     * measured against the OLD one. The recentre appeared to do nothing (we were undoing
     * it), which is why the only cure was to exit and re-enter. Re-arm the capture and the
     * next posed frame re-derives it.
     */
    const rearmYaw = (): void => {
      /*
      RE-SEAT MUST RE-ARM ALL THREE CAMERA PATHS — they capture yaw separately.

      There are three, and each has its own capture: COCKPIT bakes
      `cockpitYawOffset` (gated on `yawCaptureNeeded`), FREE locomotion seeds
      `rig.rotation.y` (gated on `_xrYawNeeded`), and CHASE/FPV derives
      `chaseYawOffset` — gated on `chaseFirstFrame`, which re-seat used to leave
      alone. So re-seating in an aircraft's chase view did NOTHING, while the
      identical button worked in a cockpit and in an orbit demo.

      The tell was diagnostic: toggling cockpit↔chase "fixed" it, because the
      view-change path sets `chaseFirstFrame` — the repair was the toggle, not
      the button (Tonio, VR pass 2: "it did start working after I had toggled
      between cockpit and chase a bit").

      A capture added later must be re-armed here, or it inherits this bug.
      */
      yawCaptureNeeded = true
      // Orbit demos too, or the Meta button appears to do nothing in exactly
      // the scenes where you cannot fly out of a bad heading.
      this._xrYawNeeded = true
      // Chase/FPV. Also re-anchors `chasePos`, which is what a re-seat means
      // for a third-person camera.
      chaseFirstFrame = true
      seatReason = 're-armed'
      this._xrReframe()
      if (debugSink.url !== '') sendDebug('xr', { seat: 're-armed' })
    }
    let resetSpace: XRReferenceSpace | null = null
    const bindReset = (): void => {
      resetSpace?.removeEventListener('reset', rearmYaw)
      resetSpace = sm.referenceSpace ?? null
      resetSpace?.addEventListener('reset', rearmYaw)
    }
    bindReset()
    // Babylon swaps the reference space on teleport/recentre — rebind, and re-seat.
    const refSpaceObs = sm.onXRReferenceSpaceChanged.add(() => {
      bindReset()
      rearmYaw()
    })
    /*
    RE-SEAT IS A CHICKEN-AND-EGG GESTURE — so confirm it with your head straight.

    Re-seating takes your CURRENT head yaw as forward. But to press the button
    you must LOOK AT the button, so if the panel has drifted off to the left you
    turn left to reach it and re-seat then points the rig at... where the panel
    was. The gesture defeats itself exactly when you need it (Tonio, VR pass 2).

    So the button no longer re-seats. It raises a prompt and waits for a trigger:
    "look comfortably ahead, then pull the trigger." Pull it and the yaw is
    captured from wherever you are looking THEN, which is the direction you
    actually meant.

    The prompt is pinned to the FACE frame — head-locked, `reveal: 'always'`.
    Face-locking normally fights the headset and we avoid it; here it is the
    whole point, because the instruction has to stay readable WHILE you turn your
    head to face forward. This is the one case that earns it.

    The SYSTEM recentre (holding the Meta button) still re-seats immediately —
    you were already looking where you meant, and adding a confirmation to the
    headset's own gesture would be impertinent.
    */
    let reseatPrompt: { dispose: () => void } | null = null
    let reseatArmed = false
    let triggerWasDown = true // ignore a trigger still held from pressing the button
    const clearReseatPrompt = (): void => {
      reseatPrompt?.dispose()
      reseatPrompt = null
      if (reseatArmed) {
        this.suppressInput(false)
        this.freeze(false)
      }
      reseatArmed = false
    }
    const promptReseat = (): void => {
      if (reseatArmed) {
        // Pressing it again is a cancel — never trap someone behind a prompt.
        clearReseatPrompt()
        return
      }
      reseatArmed = true
      triggerWasDown = true
      // Borrowing the trigger means the trigger must stop meaning "shoot".
      // The input gate is unconditional (and is the only half a networked world
      // could honour); the freeze is policy, default on for single player.
      this.suppressInput(true)
      if (!isOff(this.reseatFreeze)) this.freeze(true)
      const svg = panel3d(
        {
          width: 420,
          height: 210,
          // DELIBERATELY NOT `panelBg`. This prompt appears in front of the
          // scene panel you were already looking at, and two near-identical
          // translucent dark slabs read as one confusing surface. `info` is the
          // themeable status SURFACE for exactly this: opaque, so the panel
          // behind cannot show through the instruction, and distinct enough to
          // say "different thing, acting now".
          background: w3dTheme.info,
        },
        label3d({ text: 'Re-seat', bold: true }),
        label3d({ text: '1. Look comfortably ahead.' }),
        label3d({ text: '2. Pull right trigger to reseat.' }),
        label3d({ text: 'Or, pull left trigger to cancel.', muted: true })
      )
      reseatPrompt = attachFramePanel(scene, cam, frames.get('face'), {
        frame: 'face',
        // Straight ahead of the FACE frame, so it is dead centre whichever way
        // you turn — and `focus` is the frame origin, i.e. your own eyes.
        anchor: {
          azimuthDeg: 0,
          elevationDeg: 0,
          distance: 0.9,
          focus: [0, 0, 0],
        },
        // ~2x the 0.26 default: at 0.9m that is a comfortable read rather than
        // a postage stamp, and a modal should out-weigh the panel behind it.
        width: 0.55,
        reveal: 'always',
        svg,
      })
    }
    this._recenterXr = promptReseat
    /*
    XR INPUT + RIG READOUT — because a headset has no console.

    "I can rotate with the right stick but cannot move" means the free-fly
    branch IS running (turn lives in it) while `controllers['left']` is absent —
    but absent WHY is unguessable from outside the headset, and guessing is what
    this session has repeatedly paid for. So say it out loud, in the one readout
    that exists in VR: which hands are seen, whether their thumbsticks report
    axes, and where the rig ended up (including whether the entry yaw seed
    actually fired).
    */
    const squeezeDbg = (h: 'left' | 'right') =>
      ((controllers[h] as Record<string, any> | undefined)?.[
        'xr-standard-squeeze'
      ]?.value as number | undefined) ?? 0
    const xrInputDbgOff = this.addDebugSource({
      name: 'xr input',
      lines: () => {
        const fmt = (h: 'left' | 'right') => {
          const c = controllers[h] as Record<string, any> | undefined
          if (c == null) return `${h[0].toUpperCase()}:—`
          const stick = c['xr-standard-thumbstick']
          const ax = stick?.axes
          if (ax == null)
            return `${h[0].toUpperCase()}:no-stick[${Object.keys(c).join(',')}]`
          return `${h[0].toUpperCase()}:${ax.x.toFixed(2)},${ax.y.toFixed(2)}`
        }
        const deg = (r: number) => ((r * 180) / Math.PI).toFixed(0)
        return [
          `${fmt('left')}  ${fmt('right')}`,
          `lift L${squeezeDbg('left').toFixed(1)} R${squeezeDbg(
            'right'
          ).toFixed(1)}`,
          `rig ${rig.position.x.toFixed(1)},${rig.position.y.toFixed(
            1
          )},${rig.position.z.toFixed(1)} yaw ${deg(rig.rotation.y)}°`,
          `seed ${this._xrYawNeeded ? 'PENDING' : 'done'} · parent ${
            rig.parent ? 'piloted' : 'world'
          } · x${MOVE_SCALE.toFixed(0)}`,
        ]
      },
    })
    let lastView = '' // re-seat when the camera view toggles
    let chaseZoom = 0.5 // 0..1 chase distance (right stick Y while piloting)
    let lastPiloted: BABYLON.TransformNode | null = null
    /*
    A FRAME WITHOUT A PILOT IS NOT A NEW SEAT. Seconds since anything was
    piloted: the chase takes your current head yaw as forward again only once
    this passes RESUME_S. A single frame with nothing piloted used to re-arm it,
    and the next frame re-seated you wherever you happened to be looking (the
    debug sink showed captures mid-drive with no re-seat asked for, #3726).
    */
    let freeTime = Infinity
    const RESUME_S = 1
    const ZOOM_RATE = 0.8
    const MAX_PEEK = 0.8 // radians of temporary look (right stick X), ~46°
    /** Was each trigger touched (or pulled) last frame? (The pointer follows a new touch.) */
    const triggerTouch = { left: false, right: false }
    /** Each trigger's press: on the UI (withheld from the game), not, or none. */
    const uiTrigger: { left: boolean | null; right: boolean | null } = {
      left: null,
      right: null,
    }
    /** Was a ring held open by the pointer last frame? (Its opening is the edge.) */
    let ringWasHeld = false
    /** Both grips held: since when, and where they were (a hold, unless they move). */
    let gripChord: {
      since: number
      l: BABYLON.Vector3
      r: BABYLON.Vector3
      /** Squeezed together (not a grip held for altitude, then the other): a quick one opens the ring. */
      together: boolean
    } | null = null
    /** When each grip closed (-1: open). */
    const gripSince = { left: -1, right: -1 }
    const isUiMesh = (m: BABYLON.AbstractMesh | null | undefined) =>
      m != null && (isNoCollide(m) || m.getScene() !== this.scene)
    const xrSource = (h: XrHand) =>
      this.xrHelper?.input.controllers.find(
        (c) => c.inputSource.handedness === h
      )
    /**
     * Is this hand's own ray on a panel? `any`: is there one along it at all,
     * whatever stands in front (only the UI's few planes are tested, so it can
     * be asked every frame).
     */
    const handOnUi = (h: XrHand, any = false): boolean => {
      const c = xrSource(h)
      if (c == null) return false
      const k = sm.worldScalingFactor || 1
      const ray = new BABYLON.Ray(
        BABYLON.Vector3.Zero(),
        BABYLON.Vector3.Forward(),
        100 * k
      )
      c.getWorldPointerRayToRef(ray)
      ray.length = 100 * k
      // In the XR frame, so the panel layers are asked first.
      const hit = scene.pickWithRay(
        ray,
        (m) =>
          m.isPickable && m.isEnabled() && m.isVisible && (!any || isUiMesh(m))
      )
      return hit?.hit === true && isUiMesh(hit.pickedMesh)
    }
    const aimHand = () => focusEl?.focused?.aimHand ?? null
    this._xrMayTakePointer = (c) => {
      const aiming = aimHand()
      const h = c.inputSource.handedness
      return aiming == null || h === aiming || handOnUi(h as XrHand)
    }
    const frame = base.sessionManager.onXRFrameObservable.add(() => {
      const now = realNow()
      // Re-seat confirmation: capture the yaw from where you are looking WHEN
      // YOU PULL, not from where you had to look to press the button. Either
      // hand. Edge-triggered, and `triggerWasDown` starts true so a trigger
      // still held from pressing the button doesn't fire it instantly.
      if (reseatArmed) {
        const t = (h: 'left' | 'right') =>
          ((controllers[h] as Record<string, any> | undefined)?.[
            'xr-standard-trigger'
          ]?.value ?? 0) > 0.6
        const rightDown = t('right')
        const leftDown = t('left')
        const down = rightDown || leftDown
        if (down && !triggerWasDown) {
          // RIGHT commits, LEFT cancels — two hands, no ambiguity, and no way
          // to be trapped behind the prompt.
          const commit = rightDown
          clearReseatPrompt()
          if (commit) rearmYaw()
        }
        triggerWasDown = down
      }
      const dt = Math.min((now - last) * 0.001, 0.1)
      last = now
      /*
      THE POINTER GOES TO THE HAND ABOUT TO PRESS. Babylon points with one
      hand and spends a press on the other only on switching to it, so a
      left-hand press on a slot did nothing the first time. A finger landing
      on a trigger (or starting to pull it) moves the pointer there first,
      so the press that follows acts. On the edge only, so fingers resting
      on both triggers do not flick it back and forth, and never while the
      pointing hand's trigger is down (that would end its press).
      */
      {
        const sel = this.xrHelper?.pointerSelection
        /*
        BOTH HANDS POINT WHILE A KEYBOARD SHOWS, so either can type. Babylon
        reads this option every frame; a plane keeps one press per pointer
        (b3d-svg-plane), so the other hand's ray cannot slide a key's press.
        */
        const both = keyboardShowing()
        const opts = (
          sel as unknown as
            | {
                _options?: {
                  enablePointerSelectionOnAllControllers?: boolean
                  disableSwitchOnClick?: boolean
                }
              }
            | undefined
        )?._options
        if (
          opts != null &&
          !!opts.enablePointerSelectionOnAllControllers !== both
        )
          opts.enablePointerSelectionOnAllControllers = both
        const attached = sel?.attachedControllerId ?? ''
        const inputs = this.xrHelper?.input.controllers ?? []
        const holding = inputs.some(
          (c) =>
            c.uniqueId === attached &&
            c.inputSource.gamepad?.buttons?.[0]?.pressed === true
        )
        /*
        ... UNLESS A HAND IS AIMING A WEAPON: then the beam is that hand's (see
        `aimingPointer`), and neither a touch nor Babylon's own switch on a
        press takes it. A press on a panel still does (`_xrMayTakePointer`).
        */
        const aiming = aimHand()
        if (opts != null) opts.disableSwitchOnClick = aiming != null
        if (aiming != null && !both) {
          const now = inputs.find((c) => c.uniqueId === attached)?.inputSource
            .handedness
          const want = aimingPointer({
            aiming,
            now: now === 'left' || now === 'right' ? now : null,
            pressing: holding,
            onUi: {
              left: handOnUi('left', true),
              right: handOnUi('right', true),
            },
          })
          const c = xrSource(want)
          if (c != null && c.uniqueId !== attached)
            sel?.setAttachedController(c.uniqueId)
        }
        for (const h of ['left', 'right'] as const) {
          const t = (controllers[h] as Record<string, any> | undefined)?.[
            'xr-standard-trigger'
          ]
          const on = t?.touched === true || (t?.value ?? 0) > 0.05
          if (on && !triggerTouch[h] && !holding && aiming == null) {
            const c = inputs.find((x) => x.inputSource.handedness === h)
            if (c != null && c.uniqueId !== attached)
              sel?.setAttachedController(c.uniqueId)
          }
          triggerTouch[h] = on
        }
      }
      /*
      A TRIGGER PULLED ON THE UI IS THE UI'S: pressed with its ray on a
      panel, or while a ring is open, the game reads it as up until it is
      let go, so pressing a loadout slot does not also fire the gun in your
      hand. Decided at the press, so a shot already going is not cut off.

      The hand's OWN ray is cast, not Babylon's pick: the pointer moves to a
      hand as its finger lands on the trigger and Babylon picks for it a frame
      later, so a quick press with the other hand read as "not on the UI" and
      fired (Tonio, pass 6).

      AND A PRESS ON NOTHING DISMISSES: with the settings panel or a
      one-at-a-time system panel open (an inventory, a chest, a shop), a
      trigger pulled with its ray on no UI closes them, and is not the game's
      either (it fired the gun).
      */
      const ringHeld = this._radial?.heldByPointer === true
      for (const h of ['left', 'right'] as const) {
        const key = h === 'left' ? 'leftTrigger' : 'rightTrigger'
        const v =
          ((controllers[h] as Record<string, any> | undefined)?.[
            'xr-standard-trigger'
          ]?.value as number | undefined) ?? 0
        const was = uiTrigger[h]
        if (v > 0.05 && was == null) {
          const c = xrSource(h)
          const under =
            c != null
              ? this.xrHelper?.pointerSelection?.getMeshUnderPointer(c.uniqueId)
              : null
          const onUi =
            this._radial?.isOpen === true || isUiMesh(under) || handOnUi(h)
          const dismissed = !onUi && this._dismissXrPanels()
          uiTrigger[h] = onUi || dismissed
          if (onUi || dismissed) padMenuOwns.add(key)
        } else if (v <= 0.02 && was != null) {
          uiTrigger[h] = null
          if (was && this._radial?.claims(key) !== true) padMenuOwns.delete(key)
        } else if (was === false && ringHeld && !ringWasHeld) {
          // Its hold opened a ring (a meshMenu): from here the press is the ring's.
          uiTrigger[h] = true
          padMenuOwns.add(key)
        }
      }
      ringWasHeld = ringHeld
      // Piloting a live controllable → the controllers fly it (via its mapping)
      // and the rig FOLLOWS it: positioned behind/at it AND rotated to face the
      // same way, so turning the entity turns your view (head tracking on top).
      // A crashed entity yields back to free walk/fly so you can leave the wreck.
      const entity = focusEl?.focused
      // First-person = fpv/cockpit; chase = third. Gates view-restricted panels.
      const viewCtx = {
        firstPerson: entity
          ? entity.cameraView === 'fpv' || entity.cameraView === 'cockpit'
          : true,
      }
      // Keep the body/neck/face frames tracking the head (after locomotion has
      // moved the rig last frame; before any UI reads them this frame).
      frames.update(dt)
      for (const p of bodyPanels) p.update(viewCtx)
      xrBar.update()
      for (const p of this._sysPanels.values()) p.panel.update()
      this._toastFrame()

      // getCameraTarget() (not .mesh) — the aircraft's node is `meshNode`, so
      // .mesh is undefined and it would never be chased.
      const piloted = entity?.crashed
        ? null
        : ((entity?.getCameraTarget?.() ??
            null) as BABYLON.TransformNode | null)
      if (piloted != null) {
        const view = entity?.cameraView ?? ''
        const eyeH = entity?.eyeHeight ?? 1.6
        const isFpv = view === 'fpv'
        const isCockpit = view === 'cockpit'
        const isChase = !isFpv && !isCockpit
        // Re-seat (recapture the recenter) on a view toggle as well as an entity
        // change, so cockpit↔chase doesn't snap.
        if (view !== lastView) {
          chaseFirstFrame = true
          seatReason = lastView === '' ? 'entry' : 'view'
          lastView = view
        }
        freeTime = 0
        /*
        Right stick (while piloting) zooms the chase and peeks left/right.
        From the camera axes if a mapping sets them, else from the LOOK axes,
        which is where the vehicle mappings (GTA's right stick) put the stick:
        only cameraPeek/cameraZoom were read here, nothing set them, and the
        right stick did nothing in VR in City Drive (Tonio). Stick forward
        (lookY > 0) zooms in: \`zoomIn\` > 0 brings the chase closer.
        */
        // A vehicle whose stick AIMS (a tank's gun) does not zoom with it, and
        // peeks only a little, toward where its turret is turning.
        const last = entity?.lastInput
        const aims = entity?.stickAims === true
        const zoomIn = last?.cameraZoom || (aims ? 0 : last?.lookY ?? 0)
        const peekIn = last?.cameraPeek || (last?.lookX ?? 0) * (aims ? 0.4 : 1)
        /*
        A vehicle that says which way its view faces (a car's orbit, a tank's
        turret) is FOLLOWED, and the rig ORBITS round it by that much (Tonio:
        "in VR the camera still pivots from behind the vehicle it doesn't
        orbit and it doesn't track the tank's turret heading"). Otherwise the
        stick peeks, turning the view in place.
        */
        const viewed = entity?.chaseView?.()
        const orbits = viewed != null
        const peekYaw = orbits ? viewed : peekIn * MAX_PEEK

        // COCKPIT: LITERALLY parent the rig to the hull — Babylon composes the
        // transform, so the camera inherits the airframe's full orientation with
        // zero hand-rolled quaternions. Identity local rotation = ride the hull's
        // orientation exactly. Scale is neutralized (rig world scale → 1) so head
        // tracking and the seat offset stay 1:1. The seat offset is head-comp'd
        // so your eye lands at (0, eyeH, cockpitForward) in the hull frame.
        if (isCockpit) {
          if (rig.parent !== piloted) {
            rig.parent = piloted
            refuseOwnAncestors(rig)
            yawCaptureNeeded = true
          }
          // Capture the head's entry yaw so we can recenter the CAMERA to look out the
          // nose without moving the (correctly-placed) panels.
          //
          // NOT on the frame we take the seat: for the first frames of a session the
          // viewer pose can still be null, and the camera then reports a stale/identity
          // rotation — so we'd bake a garbage yaw and you'd be seated facing the wrong
          // way. (The tell: exiting, holding your head still, and re-entering "fixed" it —
          // that just bought a clean capture.) Wait for a real pose.
          if (yawCaptureNeeded && hasViewerPose()) {
            cockpitYawOffset = cam.rotationQuaternion
              ? cam.rotationQuaternion.toEulerAngles().y
              : 0
            yawCaptureNeeded = false
          }
          // Neutralize the hull's scale so head tracking & the seat offset stay
          // 1:1 (no-op once the hull is canonical, but the model isn't always).
          const s = piloted.scaling.x || 1
          rig.scaling.set(1 / s, 1 / s, 1 / s)
          // Rig local rotation = RotationY(−entryYaw): swings the head to forward.
          BABYLON.Quaternion.RotationYawPitchRollToRef(
            -cockpitYawOffset,
            0,
            0,
            yawQuat
          )
          rig.rotationQuaternion = yawQuat
          // Head-comp THROUGH that rotation so the eye still lands at the seat.
          BABYLON.Matrix.FromQuaternionToRef(yawQuat, mtx)
          BABYLON.Vector3.TransformCoordinatesToRef(cam.position, mtx, tmp)
          rig.position.set(
            -tmp.x / s,
            (eyeH - tmp.y) / s,
            ((entity?.cockpitForward ?? 0.5) - tmp.z) / s
          )
          // Counter-rotate the eye frame by +entryYaw so the panels DON'T move
          // (they were already correct) while the camera recenters.
          frames.eyeYawOffset = cockpitYawOffset
          chaseFirstFrame = true // re-seat the chase on toggle-out
          return
        }

        // Non-cockpit: ensure the rig is back in world space — unless it is
        // riding a chase ANCHOR, which is the good case (see below).
        const chaseAnchor = isFpv ? null : entity?.getChaseAnchor?.() ?? null
        if (rig.parent != null && rig.parent !== chaseAnchor) {
          // setParent(null), NOT `parent = null` — see the note in the
          // free-walk branch. Harmless here (the pose is recomputed below), but
          // spelled the same way so neither site can drift into the other.
          rig.setParent(null)
          rig.scaling.set(1, 1, 1)
          chaseFirstFrame = true
          seatReason = 'unparented'
        }

        if (isChase) {
          chaseZoom = Math.max(
            0,
            Math.min(1, chaseZoom - zoomIn * dt * ZOOM_RATE)
          )
        }
        const loH = entity?.chaseMinHeight ?? eyeH
        const chaseH = entity?.chaseHeight ?? CHASE_HEIGHT
        const chaseD = entity?.chaseDistance ?? 5
        /*
        fpv: at the head (back 0). chase: behind + above (zoomable), and past
        0.6 of the way out the boom swings up to almost overhead (Tonio: "could
        pulling back bring you to almost overhead at its extreme").
        */
        const over = Math.max(0, (chaseZoom - 0.6) / 0.4) ** 2
        const back = isFpv
          ? 0
          : chaseD * (0.8 + chaseZoom * 1.1) * (1 - 0.8 * over)
        const up = isFpv
          ? eyeH
          : loH +
            (chaseH - loH) * chaseZoom +
            over * Math.max(0, chaseD * 3 - chaseH)
        // Up there it looks DOWN at the vehicle (Tonio: "the camera goes up
        // but doesn't point down"): the rig pitches toward a point a little
        // above it, all the way at the top of the arc.
        const lookDown = isFpv
          ? 0
          : over * Math.atan2(up - eyeH, Math.max(back, 0.5))
        /*
        The rig's turn: facing \`yaw\`, pitched DOWN by \`pitch\` about the axis
        across where the HEAD looks. The head faces the rig's forward turned by
        \`offset\` (captured when the chase began), so pitching about the rig's
        own side axis rolled the view instead, by as much as the head was
        turned: sideways overhead (Tonio). Checked: yaw and pitch land as asked,
        the head's side axis stays level.
        */
        function chaseTurn(
          yaw: number,
          pitch: number,
          offset: number,
          out: BABYLON.Quaternion
        ) {
          BABYLON.Quaternion.RotationAxisToRef(BABYLON.Axis.Y, yaw, out)
          out.multiplyInPlace(
            BABYLON.Quaternion.RotationAxis(BABYLON.Axis.X, pitch)
          )
          out.multiplyInPlace(
            BABYLON.Quaternion.RotationAxis(BABYLON.Axis.Y, -offset)
          )
        }
        piloted.getDirectionToRef(XR_FORWARD, fwd) // world forward
        // One that aims by hand turns its body to the hand, not your view.
        const heading = entity?.chaseHeading?.() ?? null
        if (heading != null) fwd.set(Math.sin(heading), 0, Math.cos(heading))
        const targetYaw = Math.atan2(fwd.x, fwd.z)
        // fpv: anchor to the actual head bone if the entity exposes it.
        const headPos = isFpv ? entity?.getHeadPosition?.() ?? null : null
        // The node ORIGIN — the vehicle convention's centred, grounded stance
        // point. NOT `getAbsolutePivotPoint()`: that returns the CoG, which is a
        // MASS centre authored off the centreline (the scout's is 0.4 units to
        // one side), so anchoring there shifts the chase sideways. Tried, and it
        // regressed the flat view.
        const targetX = headPos ? headPos.x : piloted.position.x - fwd.x * back
        const targetY = headPos ? headPos.y : piloted.position.y + up
        const targetZ = headPos ? headPos.z : piloted.position.z - fwd.z * back
        // Only from a real head pose, as the cockpit and free captures wait:
        // a session's first frames can carry a stale rotation, which left the
        // bar and panels off to one side until a re-seat.
        if ((chaseFirstFrame || lastPiloted !== piloted) && hasViewerPose()) {
          if (!chaseFirstFrame) seatReason = 'piloted changed'
          // Align to where the headset is currently looking so it doesn't snap.
          chaseFirstFrame = false
          lastPiloted = piloted
          chaseYawOffset = cam.rotationQuaternion
            ? cam.rotationQuaternion.toEulerAngles().y
            : 0
          chaseYaw = targetYaw - chaseYawOffset
          chasePos.set(targetX, targetY, targetZ)
          // A headset's seat, for the debug sink: where the head was when the
          // chase took its forward (#3726, re-seating on entry).
          if (debugSink.url !== '') {
            const deg = (r: number) => Math.round((r * 180) / Math.PI)
            sendDebug('xr', {
              seat: 'chase',
              reason: seatReason,
              headYaw: deg(chaseYawOffset),
              head: [cam.position.x, cam.position.y, cam.position.z].map(
                (n) => +n.toFixed(2)
              ),
              vehicleYaw: deg(targetYaw),
              frame: scene.getEngine().frameId,
            })
          }
        }

        /*
        PARENTED CHASE — the rigid path, when the entity offers an anchor.

        The rig becomes a CHILD of a level position+heading node the entity
        updates in the same tick it moves. That fixes three separate faults at
        once, all measured 2026-08-26 (see TODO → "THE CHASE RIG"):

          1. ORDER. This observer is `onXRFrameObservable`, which fires BEFORE
             `scene.render()`; the entity moves in `registerBeforeRender`, which
             fires inside it. So the world-space path below positions the rig
             from LAST frame's aircraft position, every frame — and a variable
             frame time turns that fixed lag into jitter. A child's world matrix
             is resolved at render, after the move.
          2. LAG. `chasePos += (target - chasePos) * k*dt` is a first-order
             tracker, so it sits `v/k` behind — about 6.8 m at 61 m/s, and
             PROPORTIONAL TO SPEED. Tonio, in a headset: "throttle up the
             aircraft gets further away. Throttle down it gets closer." A child
             at a fixed local offset cannot drift.
          3. FRAME-RATE DEPENDENCE. `k*dt` as a lerp factor is the wrong form
             (`1 - exp(-k*dt)` is the right one), so the easing itself changed
             behaviour with frame rate.

        Level and yaw-only, exactly as the un-parented version was: parenting to
        the airframe would hand the view its attitude, and a rolling horizon in
        a headset is why this was not simply parented in the first place.

        Head compensation stays. It is not decoration — `cam.position` is the
        tracked head offset within the rig, and in a floor-level reference space
        that is your whole standing height. It mirrors the cockpit branch above,
        which has always worked this way. The residual staleness is a frame of
        HEAD motion (millimetres), not a frame of aircraft motion (metres).
        */
        if (chaseAnchor != null) {
          if (rig.parent !== chaseAnchor) {
            rig.parent = chaseAnchor
            refuseOwnAncestors(rig)
            rig.scaling.set(1, 1, 1)
          }
          chaseTurn(peekYaw, lookDown, chaseYawOffset, yawQuat)
          rig.rotationQuaternion = yawQuat
          BABYLON.Matrix.FromQuaternionToRef(yawQuat, mtx)
          BABYLON.Vector3.TransformCoordinatesToRef(cam.position, mtx, tmp)
          // Anchor-local: +Z is the entity's forward, so behind is −Z; an
          // orbit swings "behind" round to behind where the view faces.
          const ox = orbits ? -back * Math.sin(peekYaw) : 0
          const oz = orbits ? -back * Math.cos(peekYaw) : -back
          rig.position.set(ox - tmp.x, up - tmp.y, oz - tmp.z)
          frames.eyeYawOffset = chaseYawOffset - peekYaw
          return
        }
        // Chase eases horizontally (turning doesn't snap); vertical always tracks
        // tightly so it doesn't sink below on a climb. fpv tracks tight all round.
        // `1 - exp(-k*dt)`, NOT `k*dt`: the latter is not frame-rate
        // independent, so the follow behaved differently at 72 and 90 Hz. Only
        // entities with no chase anchor still come through here (a biped, a
        // car) — an aircraft is parented above and does not ease at all.
        const posT = 1 - Math.exp(-(isChase ? 9 : 16) * dt)
        const posTy = 1 - Math.exp(-16 * dt)
        const yawT = 1 - Math.exp(-6 * dt)
        chasePos.x += (targetX - chasePos.x) * posT
        chasePos.y += (targetY - chasePos.y) * posTy
        chasePos.z += (targetZ - chasePos.z) * posT
        let yawDiff = targetYaw - chaseYawOffset - chaseYaw
        while (yawDiff > Math.PI) yawDiff -= Math.PI * 2
        while (yawDiff < -Math.PI) yawDiff += Math.PI * 2
        chaseYaw += yawDiff * yawT
        // Compensate for the head's local (tracked) offset so the HEAD lands at
        // chasePos: rig = chasePos − (headLocal rotated into the rig's yaw).
        chaseTurn(
          chaseYaw + peekYaw + chaseYawOffset,
          lookDown,
          chaseYawOffset,
          yawQuat
        )
        BABYLON.Matrix.FromQuaternionToRef(yawQuat, mtx)
        BABYLON.Vector3.TransformCoordinatesToRef(cam.position, mtx, tmp)
        rig.position.set(
          chasePos.x - tmp.x,
          chasePos.y - tmp.y,
          chasePos.z - tmp.z
        )
        rig.rotationQuaternion = yawQuat
        // Eye-frame panels align with the LOGICAL forward (entity facing), not
        // the rig's recentered yaw: cancel the recenter (and the live peek).
        frames.eyeYawOffset = chaseYawOffset - peekYaw
        return
      }

      // Free walk/fly. If we were just piloting, hand the rig's yaw back to euler
      // (a set rotationQuaternion overrides the euler the stick-turn below uses).
      // The chase forgets its seat only once nothing has been piloted for a
      // while (see `freeTime`).
      freeTime += dt
      if (freeTime >= RESUME_S) {
        chaseFirstFrame = true
        lastPiloted = null
        lastView = ''
      }
      // Match the seed: the eye frame's yaw is rig-local, so without this the
      // panel hangs `headYaw` away from your gaze — "the panel is behind me",
      // reproducibly, whenever you happened to enter facing off-axis.
      frames.eyeYawOffset = freeYawOffset
      if (rig.parent != null) {
        /*
        `setParent(null)`, NEVER `parent = null`.

        Assigning `parent` KEEPS THE LOCAL POSE and reinterprets it as world, so
        a rig sitting at local (0, 2, −5) behind its parent teleports to (0, 2,
        −5) in the WORLD — next to the origin. `setParent` preserves the world
        transform, which is what "back to world space" was always supposed to
        mean.

        This is the path a death takes: `releaseFocus()` nulls the focused
        entity, so the next XR frame finds nothing piloted and falls through to
        here. Tonio, VR: "I collided with wreckage high up and respawned at the
        origin or starting point with the wrecked plane hanging in mid-air off
        in the distance." He was not moved away from the wreck — he was moved to
        the ORIGIN, and the wreck stayed where he died (measured: a corpse
        drifts 0.05 m in 10 s).

        The comment here used to say "came from the cockpit", and that was true:
        only the cockpit branch parented the rig, which is why TODO has carried
        "COCKPIT DEATH: … the aircraft was moved way away from me" as a
        cockpit-only oddity since 0.7.0. Parenting the CHASE rig (the jitter
        fix) made the same latent bug reachable from the view people actually
        fly in, which is how a five-month-old note finally got diagnosed.
        */
        rig.setParent(null)
        rig.scaling.set(1, 1, 1)
      }
      if (rig.rotationQuaternion != null) {
        rig.rotation.y = rig.rotationQuaternion.toEulerAngles().y
        rig.rotationQuaternion = null
      }

      /*
      FACE WHAT YOU WERE LOOKING AT — the free-locomotion case.

      Both PILOTED paths seed yaw against the head (cockpit bakes
      `cockpitYawOffset`, chase does `chaseYaw = targetYaw - chaseYawOffset`).
      Free locomotion never did, so an ORBIT demo — one with no piloted entity,
      which is most of them — dropped you in facing whichever way your head
      physically pointed, with the scene wherever the unrotated rig left it.
      Reported as the panel being "behind and left" and the subject "nowhere in
      sight" (Tonio, VR pass 2, carved-landform/volcano).

      Same shape as the cockpit capture, including the reason it waits: for the
      first frames of a session the viewer pose can be null and the camera
      reports a stale rotation, so capturing early bakes a garbage yaw. That is
      also why TOGGLING VIEWS "fixed" it — the toggle re-armed a capture on a
      frame that had a real pose.

      Forward is the flat camera's view direction (an ArcRotateCamera looks at
      its target), so you arrive looking at what you were looking at.
      */
      if (this._xrYawNeeded && hasViewerPose()) {
        const flat = this.camera as BABYLON.ArcRotateCamera | null
        if (flat != null) {
          const tgt = (flat as any).target as BABYLON.Vector3 | undefined
          const dx = (tgt?.x ?? 0) - flat.position.x
          const dz = (tgt?.z ?? 0) - flat.position.z
          if (Math.hypot(dx, dz) > 1e-4) {
            const headYaw = cam.rotationQuaternion
              ? cam.rotationQuaternion.toEulerAngles().y
              : 0
            rig.rotation.y = Math.atan2(dx, dz) - headYaw
            freeYawOffset = headYaw
          }
        }
        this._xrYawNeeded = false
      }

      // An open ring points with the sticks: they do not also walk or turn.
      const ringUp = this._radial?.isOpen === true
      const left = ringUp
        ? undefined
        : controllers['left']?.['xr-standard-thumbstick']?.axes
      const right = ringUp
        ? undefined
        : controllers['right']?.['xr-standard-thumbstick']?.axes

      /*
      PANEL SCROLL — the RIGHT stick's Y, and nothing else.

      This used to withhold BOTH sticks from locomotion whenever a scrollable
      panel was visible, and it set the withhold flags for every connected
      controller UNCONDITIONALLY — not when a stick had actually scrolled
      anything. So a scene with a scene-panel long enough to scroll had NO
      locomotion at all: left stick dead, turn dead, vertical dead. Reported as
      "I'm stuck here… it's still not allowing me to move around at all in VR",
      on demo after demo, while every control was implemented and correct.

      Scroll stays gated on GAZE rather than on the controller ray (a pick that
      breaks must not take the only escape hatch with it — that lesson holds).
      What changed is the COST: it claims one axis on one hand, so walking and
      turning are never withheld, and the most you lose while reading a panel is
      vertical movement — which you are not using while reading a panel.
      */
      let rightScroll = false
      if (panel != null && panel.scrollable && panel.plane.visibility > 0.5) {
        const axes = right
        if (axes != null && Math.abs(axes.y) > DEAD) {
          panel.scrollBy(axes.y * SCROLL_SPEED * dt)
          rightScroll = true
        }
      }

      if (
        left != null &&
        (Math.abs(left.x) > DEAD || Math.abs(left.y) > DEAD)
      ) {
        // Walk relative to where the head currently faces (flattened to floor).
        cam.getDirectionToRef(XR_FORWARD, fwd)
        fwd.y = 0
        fwd.normalize()
        cam.getDirectionToRef(XR_RIGHT, side)
        side.y = 0
        side.normalize()
        // In AR you walk at your own scale: a giant takes giant steps.
        const step =
          HORIZ_SPEED *
          dt *
          (this.passthrough ? sm.worldScalingFactor / MOVE_SCALE : 1)
        fwd.scaleToRef(-left.y * step, tmp)
        rig.position.addInPlace(tmp)
        side.scaleToRef(left.x * step, tmp)
        rig.position.addInPlace(tmp)
      }
      /*
      ALTITUDE ON THE BUMPERS: left = down, right = up.

      Tonio's mapping, and the same hand logic as the triggers (left brakes,
      right accelerates) so the pair is learned once. It is ANALOG — squeeze
      value, not a boolean — so you can ease onto a height rather than bang
      between rates.

      It exists because the right stick's vertical was not a reliable way down.
      That axis is ALSO the panel scroll, so in any scene with a scrollable
      panel open — which is most of the demos, they set `scenePanelOpen` — the
      stick scrolls and the rig does not move, and the control appears simply
      missing ("there's still no way to change your altitude"). Two dedicated
      buttons cannot be stolen by a panel.

      The stick keeps working when nothing is claiming it, so nobody who
      already knows it loses it.
      */
      const squeeze = (h: 'left' | 'right') =>
        ((controllers[h] as Record<string, any> | undefined)?.[
          'xr-standard-squeeze'
        ]?.value as number | undefined) ?? 0
      const ar = this.passthrough && rig.parent == null
      /*
      THE SYSTEM RING ON THE GRIPS. Both squeezed and let go quickly opens it
      to stay: a thumbstick points and its click picks, or the trigger taps a
      slice; both grips again hold it (let go to pick, nothing lit closes).
      Both held still for half a second opens it held by them (a thumbstick
      points; let go to pick). Each grip alone keeps its job (altitude; in
      AR, grabbing the room), and both at once does nothing else. Not while a
      player is driven (the game has the bumpers) or a page has given a
      bumper a hold.
      */
      const gripsDown = () => squeeze('left') > 0.5 && squeeze('right') > 0.5
      for (const h of ['left', 'right'] as const)
        if (squeeze(h) <= 0.5) gripSince[h] = -1
        else if (gripSince[h] < 0) gripSince[h] = now
      if (gripsDown() && !ringUp && !this._gameHasBumpers()) {
        const l = gripWorld('left')
        const r = gripWorld('right')
        const k = 1 / Math.max(1e-6, sm.worldScalingFactor)
        if (gripChord == null && l != null && r != null)
          gripChord = {
            since: now,
            l: l.clone(),
            r: r.clone(),
            together: Math.abs(gripSince.left - gripSince.right) < 250,
          }
        else if (gripChord != null && gripChord.since >= 0) {
          /*
          IN PASSTHROUGH both grips drag and scale the room, so there the
          chord is a hold that stays put: moved more than 6 cm, it is a grab.
          Squeezing a grip moves the controller a little, so it is measured
          from a moment after both closed. Otherwise both grips do nothing
          else, and a hand that drifts is still a hold (3 cm stopped a real
          one).
          */
          if (ar && l != null && r != null && now - gripChord.since < 150) {
            gripChord.l.copyFrom(l)
            gripChord.r.copyFrom(r)
          }
          const moved =
            ar &&
            (l == null ||
              r == null ||
              BABYLON.Vector3.Distance(l, gripChord.l) * k > 0.06 ||
              BABYLON.Vector3.Distance(r, gripChord.r) * k > 0.06)
          if (moved) gripChord.since = -1
          else if (now - gripChord.since >= RADIAL_DWELL_MS) {
            gripChord.since = -1
            this.openSystemRing({ test: gripsDown })
          }
        }
      } else if (!gripsDown()) {
        // Let go before the hold: the ring opens to stay.
        if (
          gripChord != null &&
          gripChord.since >= 0 &&
          gripChord.together &&
          !ringUp &&
          !this._gameHasBumpers()
        )
          this.openSystemRing(null, { test: gripsDown })
        gripChord = null
      }
      if (ar && !ringUp) arGrab((h) => squeeze(h) > 0.5)
      const lift = ar || ringUp ? 0 : squeeze('right') - squeeze('left')
      if (Math.abs(lift) > DEAD) rig.position.y += lift * VERT_SPEED * dt
      if (right != null && !rightScroll && Math.abs(right.y) > DEAD) {
        rig.position.y += -right.y * VERT_SPEED * dt // push up to ascend
      }
      if (right != null && Math.abs(right.x) > DEAD) {
        // Smooth-turn around the head (not the rig origin) so you spin in place
        // rather than orbiting when you've stepped off-centre. Rotate, then nudge
        // the rig so the head's world XZ is unchanged.
        head.copyFrom(cam.globalPosition)
        rig.rotation.y += right.x * TURN_SPEED * dt // push right → turn right
        rig.computeWorldMatrix(true)
        cam.computeWorldMatrix()
        rig.position.x += head.x - cam.globalPosition.x
        rig.position.z += head.z - cam.globalPosition.z
      }
    })

    /*
    AR ARRIVES LOOKING AT WHAT THE FLAT VIEW SHOWED: the orbit camera's target
    a step ahead, as big as it looked from the orbit (the camera's distance
    becomes 1.2 m). A page frames something else with `xrFrame` on `xrenter`.
    */
    const flatOrbit = this.camera
    if (
      this.passthrough &&
      !playerDriven &&
      flatOrbit instanceof BABYLON.ArcRotateCamera
    ) {
      const radius = (this._flatOrbitState?.radius ?? flatOrbit.radius) * 0.625
      const t = this._flatOrbitState?.target ?? flatOrbit.target
      this.xrFrame(t, radius)
    }

    return {
      dispose: () => {
        base.sessionManager.onXRFrameObservable.remove(frame)
        this._xrMayTakePointer = null
        if (this._xrFrameObs != null) {
          base.sessionManager.onXRFrameObservable.remove(this._xrFrameObs)
          this._xrFrameObs = null
        }
        this._xrFramed = null
        /*
        The next session starts life-size. This runs as the session ENDS:
        Babylon's setter stores the value, then tells the depth range, which
        calls updateRenderState on the ended session and throws. Uncaught,
        that aborted the rest of this teardown and Babylon's own exit (back
        to the flat camera): a black canvas after Exit VR.
        */
        if (base.sessionManager.worldScalingFactor !== 1)
          try {
            base.sessionManager.worldScalingFactor = 1
          } catch {
            // Stored before the throw; the ended session needed nothing.
          }
        clearReseatPrompt()
        xrInputDbgOff()
        sm.onXRReferenceSpaceChanged.remove(refSpaceObs)
        resetSpace?.removeEventListener('reset', rearmYaw)
        this._recenterXr = noop
        this._refreshXrPanel = noopRefresh
        this._xrPanelEl = null
        panel?.dispose()
        this._viewEditor?.dispose()
        this._viewEditor = null
        this._closeXrSettings = noop
        this._toggleXrSettings = noop
        this._carrySystemPanels(false)
        this._toasts?.dispose()
        xrBar.dispose()
        for (const p of bodyPanels) p.dispose()
        this._roomAnchors?.dispose()
        this._roomAnchors = null
        frames.dispose()
        this.xrFrames = null
        cam.parent = null
        ground?.dispose()
        grid?.dispose()
        rig.dispose()
      },
    }
  }

  // Build a panel SVG from a row list. Each surface (overlay, in-scene) builds
  // its own with independent widget instances bound to the same reactive
  // values, so they stay in sync.
  /*
  SIZE TO THE CONTENT, capped — and PIN the bar.

  The height used to be guessed as `46 + rows * 48`, which assumes a row is
  about 48px tall. Most are. `lightEditor3d` is ONE row that lays out over
  1200px, so a panel holding it was built ~190px tall and you scrolled a
  postage stamp: Tonio, from the headset, "crammed into a tiny tiny view so you
  have to scroll it constantly… I didn't try messing with curves because they
  were too far down."

  `height: 'fit'` measures the widgets and takes their real total; `maxHeight`
  stops it becoming a wall. Past the cap it scrolls, as before — but now only
  when it genuinely does not fit.

  `header` keeps the icon bar out of that scroll. It carries Exit VR, and a
  control you need in order to LEAVE must not be the one that scrolls away.
  */
  /*
  IN THE SCENE it has a title bar: move, `panelTitle`, and (flat) close, as a
  popup has, in the band that used to be empty headroom. The DOM panel keeps
  its own HTML head over that band instead.
  */
  private _makePanel(
    rows: Widget3d[],
    header: Widget3d[] = [],
    grip = false,
    maxHeight = 620,
    handleClose?: () => void
  ): SVGSVGElement {
    return panel3d(
      {
        width: 320,
        height: 'fit',
        maxHeight,
        // Only the in-scene panel is draggable — the flat one is a DOM overlay
        // the page already positions, and a grab bar there would do nothing.
        grip,
        title: grip ? (this as any).panelTitle || undefined : undefined,
        handleClose,
        // The DOM panel: room for the HTML head's buttons (top-right).
        paddingTop: grip ? undefined : 34,
        header,
      },
      ...rows
    )
  }

  // Flat-screen surface: the owl on the system bar toggles the settings panel
  // (in the scene, or a DOM overlay with flat-ui="dom"). Only revealed when the
  // scenePanel hook returns widgets. The panel is REBUILT each time it opens (not once at setup), so a hook whose
  // contents depend on async state — e.g. a library mesh-picker list that only
  // exists after the GLB loads — is always current when you open it. (The in-XR
  // panel likewise re-invokes the hook when it's built on VR entry.)
  // NPC nameplates in ALL contexts (flat + XR): a gaze-revealed label above each
  // non-player biped. A frame panel already reveals off `scene.activeCamera`, so
  // the same code works on a monitor and in a headset — no XR-specific wiring.
  // Created lazily as bipeds' GLBs load (and disposed when they leave), updated
  // every rendered frame (onBeforeRenderObservable fires in both flat and XR).
  private _setupNameplates(): void {
    const scene = this.scene
    // A `Nameplates` debug source used to hang here, reporting gaze-reveal internals
    // (xr/cam/updates/cos) to diagnose plates staying visible inside a session. That's
    // resolved, so it's gone — scaffolding kept past its bug is just a row competing for
    // panel space with whatever you're debugging NEXT. The instrumentation it read
    // (`panel.debug` in frame-panel.ts) is deliberately still there and still live, so
    // restoring the readout is one `addDebugSource` block if the reveal ever regresses.
    scene.onBeforeRenderObservable.add(() => {
      const cam = scene.activeCamera as BABYLON.TargetCamera | null
      if (cam == null) return
      // Add newly-ready bipeds / drop departed ones only occasionally (querySelector
      // + set churn shouldn't run every frame).
      if (this._nameplateScan-- <= 0) {
        this._nameplateScan = 30
        this._scanNameplates(cam)
      }
      for (const [el, n] of this._nameplates) {
        // Talking to you, they need no name over their head: the balloon is
        // there (and the plate sat behind it).
        const talk = (
          el.querySelector('tosi-b3d-conversation') as {
            talk?: { ended?: boolean } | null
          } | null
        )?.talk
        const talking = talk != null && !talk.ended
        n.panel.mesh.setEnabled(!talking)
        if (n.panel.drawn !== n.panel.mesh) n.panel.drawn.setEnabled(!talking)
        if (talking) continue
        n.ef.update(cam)
        n.panel.update()
      }
    })
  }

  private _scanNameplates(cam: BABYLON.TargetCamera): void {
    const scene = this.scene
    const seen = new Set<Element>()
    for (const el of Array.from(this.querySelectorAll('tosi-b3d-biped'))) {
      const b = el as any
      if (b.player || b.mesh == null) continue
      seen.add(el)
      if (this._nameplates.has(el)) continue
      const ef = new EntityFrame(scene, b.mesh, {
        offset: [0, (b.eyeHeight ?? 1.7) + 0.25, 0],
      })
      const panel = attachFramePanel(scene, cam, ef.node, {
        // Aim the cone at the NPC, not at the plate floating above their head. The wide
        // 70°/40° cone that used to be here was a WORKAROUND for measuring against the plate
        // (looking at someone didn't reveal their name), and 70° is most of your field of
        // view — which is why the plates never went away. With the cone pointed at the
        // subject, a tight one behaves: look at someone, get their name; look away, lose it.
        gazeTarget: b.mesh,
        // Aim at the CHEST. A biped's node origin is at their FEET — with a tight cone aimed
        // there, standing near someone in VR puts their feet ~40° below your gaze, so looking
        // them in the eye revealed nothing at all (the plates read 0 forever). Flat hid this
        // completely: a chase camera looks DOWN at the scene, so the feet sit near the middle
        // of the screen and it all seemed fine.
        gazeOffset: [0, (b.eyeHeight ?? 1.7) * 0.6, 0],
        anchor: {
          position: [0, 0, 0],
          focus: [0, 0, 1], // faces +Z = toward the viewer (frame turns to face you)
          // Not too tight: in a headset you aim with your head, not a mouse.
          revealStartDeg: 32,
          revealFullDeg: 14,
        },
        // Fade with distance rather than cliff-edging. A hard `maxDistance: 8` was tried and
        // removed because it snapped plates out of existence and the monitor-tuned cutoff was
        // wrong in a headset. Fade, don't switch — same lesson as the fog and the bubbles.
        // Pulled in per Tonio: plates should declutter at much closer range than the first pass.
        fadeFrom: 4,
        fadeTo: 9,
        // Compact card (280×116 vs the default 320×200) — ~50% less padding
        // around the label so the plaque hugs the name and doesn't hang low.
        svg: placeholderPanelSvg((b.id as string) || '$6M biped', 280, 116),
        width: 0.6,
        // UI size: the same size in view however far off they stand (a
        // fixed 60 cm was too small to read at a few metres), sitting on the
        // point over their head.
        viewSize: { widthDeg: 12, pin: 'bottom' },
        // No distance gate: an earlier `maxDistance: 8` hid nameplates in VR
        // (the head is easily >8m from NPCs), while flat worked. The 26° gaze
        // cone already declutters — you only see the ones you look at.
      })
      this._nameplates.set(el, { ef, panel })
    }
    // Drop nameplates whose biped is gone (removed from the DOM / disposed mesh).
    for (const [el, n] of this._nameplates) {
      if (!seen.has(el)) {
        n.panel.dispose()
        n.ef.dispose()
        this._nameplates.delete(el)
      }
    }
    this._nameplateList = [...this._nameplates.values()]
  }

  /*
  FULL SCREEN, from manta's own: the standard API with the webkit fallback.
  The SCENE goes full screen rather than the page, so a demo on a doc page
  fills the screen without the page around it. Where neither API exists
  (iPhone Safari lets only a video go full screen), the button MAXIMISES the
  scene instead: fixed over the page, filling what is visible, which is what
  a page like manta's play page does by its own layout.
  */
  private _fullscreenWired = false
  private _setupFullscreen(): void {
    const btn = this.parts.fullscreenButton as HTMLButtonElement | undefined
    if (btn == null || this._fullscreenWired) return
    this._fullscreenWired = true
    const el = this as any
    const doc = document as any
    const can =
      !!(el.requestFullscreen || el.webkitRequestFullscreen) &&
      (doc.fullscreenEnabled ?? doc.webkitFullscreenEnabled ?? true)
    btn.hidden = false
    const isFull = () =>
      can
        ? (doc.fullscreenElement ?? doc.webkitFullscreenElement) === this
        : this.hasAttribute('data-maximized')
    const sync = (): void => {
      const full = isFull()
      btn.title = full ? 'Leave full screen' : 'Full screen'
      btn.replaceChildren(full ? svgIcons.minimize() : svgIcons.maximize())
      // The canvas changed size with the element.
      this.engine?.resize()
    }
    /*
    Into the TOP LAYER as a manual popover, not just `position: fixed`: an
    ancestor with containment or a transform (a doc page's example card) makes
    a fixed element fill the CARD, not the screen. Never moved in the DOM,
    since a moved scene is disconnected and reconnected.
    */
    const pop = this as unknown as {
      showPopover?: () => void
      hidePopover?: () => void
    }
    const maximize = (on: boolean) => {
      if (on) {
        resetPageZoom()
        this.setAttribute('data-maximized', '')
        if (pop.showPopover != null) {
          this.setAttribute('popover', 'manual')
          try {
            pop.showPopover()
          } catch {
            // Already open, or refused: the fixed layout still applies.
          }
        }
      } else {
        if (this.hasAttribute('popover')) {
          try {
            pop.hidePopover?.()
          } catch {
            // Not open.
          }
          this.removeAttribute('popover')
        }
        this.removeAttribute('data-maximized')
      }
      sync()
    }
    const toggle = () => {
      if (!can) {
        maximize(!this.hasAttribute('data-maximized'))
        return
      }
      // A refusal (no user gesture, a policy) is not worth an uncaught
      // rejection: the button simply did nothing.
      const r = isFull()
        ? (doc.exitFullscreen || doc.webkitExitFullscreen).call(doc)
        : (el.requestFullscreen || el.webkitRequestFullscreen).call(el)
      ;(r as Promise<void> | undefined)?.catch?.(() => {})
    }
    btn.addEventListener('click', toggle)
    document.addEventListener('fullscreenchange', sync)
    document.addEventListener('webkitfullscreenchange', sync)
    // Removed with the rest: teardown clears `_fullscreenWired`, and the
    // button outlives it, so a reconnect would otherwise add a second toggle.
    this._fullscreenOff = () => {
      // Not through `maximize`: its resize would reach an engine on its way out.
      if (this.hasAttribute('popover')) {
        try {
          pop.hidePopover?.()
        } catch {
          // Not open.
        }
        this.removeAttribute('popover')
      }
      this.removeAttribute('data-maximized')
      btn.removeEventListener('click', toggle)
      document.removeEventListener('fullscreenchange', sync)
      document.removeEventListener('webkitfullscreenchange', sync)
    }
  }
  private _fullscreenOff: (() => void) | null = null

  /*
  PAGE ZOOM, on iPhone Safari. Its pinch arrives as its own `gesture*` events,
  which `touch-action` does not stop, so they are cancelled here; and a page
  that got zoomed anyway (before the scene loaded, from outside it) is reset
  whenever the scene goes full screen or the zoom changes while it is, since
  a scene that covers the screen leaves nothing to pinch out on.
  */
  private _zoomBlocked = false
  private _blockPageZoom(): void {
    if (this._zoomBlocked) return
    this._zoomBlocked = true
    const stop = (e: Event) => e.preventDefault()
    const active = { passive: false } as AddEventListenerOptions
    this.addEventListener('gesturestart', stop, active)
    this.addEventListener('gesturechange', stop, active)
    // Safari's gesture events need not leave the shadow DOM; touch events do.
    // A two-finger move here is never a page pinch, and a quick second tap is
    // never a double-tap zoom.
    this.addEventListener(
      'touchmove',
      (e) => {
        if (e.touches.length > 1) e.preventDefault()
      },
      active
    )
    let lastTap = 0
    this.addEventListener(
      'touchend',
      (e) => {
        const now = e.timeStamp
        if (now - lastTap < 350) e.preventDefault()
        lastTap = now
      },
      active
    )
    // A page zoomed anyway is put back the moment you touch the scene: a scene
    // that fills the screen leaves nowhere else to pinch out.
    this.addEventListener('touchstart', () => resetPageZoom(), {
      passive: true,
    })
    const vv = (window as { visualViewport?: VisualViewport }).visualViewport
    vv?.addEventListener('resize', () => {
      if (this.hasAttribute('data-maximized') && vv.scale > 1.01)
        resetPageZoom()
    })
  }

  private _setupScenePanel(): void {
    const gear = this.parts.scenePanelGear as HTMLButtonElement
    const host = this.parts.scenePanelHost as HTMLElement
    if (!this._scenePanelWired) {
      this._scenePanelWired = true
      gear.addEventListener('click', () => {
        // In a headset its panel is the headset's (the page's is not seen).
        if (this.xrActive) return this._toggleXrSettings()
        if (this._scenePanelOpen()) this._closeScenePanel()
        else this._openScenePanel()
      })
      // Held on the system bar: back where it started, and open.
      gear.addEventListener('systemhold', () => {
        if (this.xrActive) {
          this._closeXrSettings()
          this._xrPanelSeat = null
          return this._toggleXrSettings()
        }
        this._flatPanelSpot = null
        this._closeScenePanel()
        this._openScenePanel()
      })
      /*
      A PRESS ON THE BACKGROUND CLOSES IT.

      The flat panel is a transient overlay over the scene, and every other
      transient overlay in this library already dismisses that way — the
      surface's popups do it on PRESS, and for the reason stated there: a press
      that starts outside was never meant for the panel, and waiting for the
      release leaves it open under a pointer that has already moved on.

      Three things must NOT close it, and each is a bug if it does:
      - a press inside the panel (you are using it)
      - a press on the GEAR, which toggles — closing here first would make the
        gear's own handler reopen it, so it would look inert
      - a drag that merely ENDS outside, which is an ordinary slider gesture
        leaving the track

      `pointerdown` on the host element rather than the document: the scene owns
      its own overlay, and a page with several scenes should not have one
      dismiss another's panel.
      */
      this.addEventListener('pointerdown', (e) => {
        // The one-at-a-time system panels (the inventory, a chest) go too, as
        // a trigger pulled on nothing closes them in a headset.
        const exclusiveOpen = [...this._sysPanels.values()].some(
          (p) => p.exclusive
        )
        // A field with the keys lets them go too: walking with WASD typed
        // into the comment field you had left.
        const typing = activeTextField() != null
        if (!this._scenePanelOpen() && !exclusiveOpen && !typing) return
        // A press a panel in the scene took (the settings panel itself, the
        // corner toolbar) is theirs, not the background's.
        if (pointerClaimedByPanel(e)) return
        /*
        `composedPath()`, NOT `e.target`.

        The panel lives behind a shadow boundary, so a listener out here sees
        the target RETARGETED to the host element — `host.contains(e.target)`
        is then false for a press on the panel's own controls, and the panel
        closes under the finger that was using it. Measured: pressing a slider
        inside the panel dismissed it.

        The composed path is the real route the event took, boundaries and all,
        so asking whether the panel or the gear is on it answers the question
        that was actually being asked.
        */
        const path = e.composedPath()
        if (path.includes(host) || path.includes(gear)) return
        // Nor a screen reader's copies of its controls, laid over it: VoiceOver
        // presses them with a real tap, and closing here took the copy away
        // before its click.
        if (path.includes(this.parts.ariaMirrorHost as Element)) return
        // A system panel goes only for a press on the scene itself: the
        // glass pad beside a chest's panel is walking, not dismissing.
        const onScene = path[0] === this.parts.canvas
        if (!onScene && !this._scenePanelOpen()) return
        if (this._scenePanelOpen()) this._closeScenePanel()
        if (onScene && exclusiveOpen) this._closeSystemPanels(true)
        if (onScene) releaseTextFocus()
        // The press that closed them is not the game's (no jump, no shot):
        // cancelled, it sends no mousedown, which the game's mouse reads.
        if (onScene) e.preventDefault()
      })
    }
    // Reveal the gear when the panel has anything in it: the scenePanel hook's
    // rows, or its icon bar (Pause, unless `panelPause` is off). Rows alone hid the owl on a
    // page with no settings of its own, which the headset still showed.
    // (Enter VR is a SEPARATE button grouped next to the gear — see the toolbar —
    // so XR availability no longer gates the gear.)
    if (this._panelWidgets().length > 0 || this._barItems().length > 0) {
      gear.hidden = false
      if ((this as any).scenePanelOpen) this._openScenePanel()
    }
  }

  /**
   * Open the flat scene panel: a header row of small round buttons pinned
   * top-right — the icon-bar items, then close — over the panel body.
   *
   * The toggles used to be a full-width `iconBar3d` row inside the body, which
   * spent a whole row of a small panel on things you press once. They are the
   * same items either way (`_barItems`); only the flat LAYOUT changed.
   */
  /*
  THE SETTINGS PANEL, IN THE SCENE (flatUi 'scene'; #3307). The same panel the
  headset gets (`_makePanel` with an icon bar), as a `ui`-layer frame panel
  pinned under the corner toolbar, a little nearer than the loadout so two ui
  panels never share a depth. Its popups are made in the same layer and hang
  from its drawn mesh (`attachSceneLayer`). Rebuilt on refresh like the DOM one.
  */
  private _flatScenePanel: {
    el: SVGSVGElement
    panel: {
      update: () => void
      dispose: () => void
      drawn: BABYLON.Mesh
      setSvg: (next: SVGSVGElement) => void
    }
    /** The plane's size as built (it scales as the content changes). */
    planeW: number
    planeH: number
    frames: XrFrames
    obs: BABYLON.Nullable<BABYLON.Observer<BABYLON.Camera>>
  } | null = null
  private _flatPanelSpot: ScreenAnchor | null = null
  private _scenePanelOpen(): boolean {
    if (this._flatScenePanel != null) return true
    const host = this.parts?.scenePanelHost as HTMLElement | undefined
    return host != null && !host.hasAttribute('hidden')
  }
  private _disposeFlatScenePanel(): void {
    const f = this._flatScenePanel
    if (f == null) return
    this.scene?.onBeforeCameraRenderObservable.remove(f.obs)
    f.panel.dispose()
    f.frames.dispose()
    this._flatScenePanel = null
    this._syncGamepadCover()
  }
  /*
  THE GLASS GAMEPAD STANDS ASIDE while in-scene UI is up. It is HTML over the
  canvas (it stays DOM, #3307), so it covers in-scene panels and takes their
  presses where they overlap: a press on the settings panel under its bumper
  closed the panel. While the settings panel or a pause is up you are not
  playing, so it hides, and comes back after. (The DOM panel sat above it.)

  A SYSTEM PANEL ONLY IF THE PERSON OPENED IT (#3436). Opened with its button,
  they are looking at it, not playing, so the pad gets out of the way. Opened
  by code (an objectives list shown for a while, an app's pinned chrome) it is
  up while they play, and on a phone hiding the pad took the controls away:
  place one clear of the pad's clusters (its `screenAnchor`) instead. Tonio:
  "if the user discloses a panel, the pad should get out of the way".
  */
  private _syncGamepadCover(): void {
    if (this._holdPanelEvents) return
    const covered =
      this._flatScenePanel != null ||
      this._modals.size > 0 ||
      [...this._sysPanels.values()].some((p) => p.byUser)
    this._suppressGamepad('in-scene-ui', covered)
  }
  private _holdPanelEvents = false
  /** The panel pressed or opened last: `'settings'` or a system panel's key. */
  private _panelFocus: unknown = null
  private _openFlatScenePanel(): boolean {
    const scene = this.scene
    const cam = scene?.activeCamera
    if (scene == null || cam == null) return false
    // Close is in the title bar now, as a popup's is.
    const items = this._barItems()
    const el = this._makePanel(
      this._panelWidgets(),
      items.length > 0 ? [iconBar3d({ items })] : [],
      true,
      this._flatPanelMax() - 64,
      () => this._closeScenePanel()
    )
    const vb = el.viewBox.baseVal
    // The height it was built for (handleResize rebuilds it on a change).
    this._panelHeightKey = this.clientHeight
    /*
    REBUILT IN PLACE. Every icon press and refresh rebuilds this panel, and a
    new plane is blank until its texture is drawn: on a headset-speed CPU
    that showed the scene through the panel for two or three frames on every
    rebuild (measured at 4x CPU throttle). The same plane takes the new
    content; its texture keeps the old picture until the new one is ready.
    */
    const live = this._flatScenePanel
    if (live != null) {
      carryScroll(live.el, el)
      live.panel.setSvg(el)
      live.el = el
      if (this._flatPanelSpot != null) this._flatPanelSpot.height = vb.height
      this._attachFlatLayer(el, live.panel.drawn, live.planeW, live.planeH)
      return true
    }
    const W = 0.3
    const H = W * ((vb.height || 1) / (vb.width || 1))
    const frames = XrFrames.flat(scene, cam)
    // ONE anchor object, kept: a drag by the title bar writes its spot into
    // it, so a rebuild (any icon press) leaves the panel where you put it.
    const spot = (this._flatPanelSpot ??= {
      left: '50%',
      anchorX: 0.5,
      top: UNDER_BAR,
      distance: 0.9,
    })
    // One viewBox unit per CSS pixel, as the DOM panel drew it.
    spot.height = vb.height
    const panel = attachFramePanel(
      scene,
      cam as BABYLON.TargetCamera,
      frames.get('face'),
      {
        frame: 'face',
        anchor: { position: [0, 0, 1] },
        presence: 'both',
        reveal: 'always',
        layer: 'ui',
        svg: el,
        width: W,
        resolution: 1024,
        screenAnchor: spot,
        handlePress: () => {
          this._panelFocus = 'settings'
        },
      }
    )
    this._panelFocus = 'settings'
    const obs = scene.onBeforeCameraRenderObservable.add((rendering) => {
      if (rendering !== cam) return
      frames.update(0)
      panel.update()
    })
    this._attachFlatLayer(el, panel.drawn, W, H)
    this._flatScenePanel = { el, panel, planeW: W, planeH: H, frames, obs }
    this._syncGamepadCover()
    return true
  }
  /** The flat settings panel's popups go on their own surface in front of it. */
  private _attachFlatLayer(
    el: SVGSVGElement,
    drawn: BABYLON.Mesh,
    planeW: number,
    planeH: number
  ): void {
    attachSceneLayer({
      svg: el,
      owner: this as unknown as PopupOwner,
      openerMesh: drawn,
      planeW,
      planeH,
      // One viewBox unit per CSS pixel, so the screen is the canvas, offset
      // by where the panel is pinned (or dragged to).
      screenRoom: () => {
        const h = this.parts.canvas?.clientHeight ?? 0
        const top = Number(this._flatPanelSpot?.top) || 0
        return h > 0 ? { top: -top, bottom: h - top } : null
      },
    })
  }

  private _openScenePanel(): void {
    // One at a time: an exclusive system panel (the inventory) goes.
    this._closeSystemPanels(true)
    if (!this._flatDom() && !this.xrActive && this._openFlatScenePanel())
      return this._syncAriaMirror()
    const host = this.parts.scenePanelHost as HTMLElement
    const mk = (
      title: string,
      icon: Element | string,
      onClick: () => void,
      active = false,
      dim = false
    ): HTMLButtonElement => {
      const b = button(
        {
          class: active ? 'scene-panel-btn active' : 'scene-panel-btn',
          type: 'button',
          title,
          // Dimmed, not DISABLED: an empty error log is still worth opening to
          // confirm it is empty, and a button you cannot press cannot tell you
          // that.
          style: dim ? { opacity: '0.45' } : {},
        },
        icon
      ) as HTMLButtonElement
      b.addEventListener('click', (e) => {
        e.stopPropagation()
        onClick()
      })
      return b
    }
    // The title takes the slack here, so the spacer has nothing to do.
    const buttons = this._barItems().flatMap((it) =>
      it.spacer
        ? []
        : mk(
            it.title ?? it.icon,
            (svgIcons as Record<string, () => Element>)[it.icon]?.() ??
              svgIcons.bug(),
            () => it.handleClick?.(),
            it.active,
            it.dim
          )
    )
    buttons.push(
      mk(
        'Close',
        // In a session the flat overlay isn't visible anyway, but keep it
        // playful: a bug-eyed face for VR, the close icon on flat screens.
        this.xrActive ? '😳' : svgIcons.close(),
        () => this._closeScenePanel()
      )
    )
    /*
    KEEP THE POPUPS. They are SIBLINGS of the panel, not children of it — which
    is the whole point of a DOM layer, since a popup inside the panel's `<svg>`
    is cropped by its viewBox — so a plain `replaceChildren` deletes every open
    popup along with the panel it is rebuilding.

    That is what "clicking reset worst closed the panel" was: every action
    button repaints, every repaint rebuilt this host, and the popup the button
    was IN went with it. Re-appending the holders keeps everything about them
    that a rebuild has no business touching — where they were dragged to, how
    far they were scrolled, and the live rows already ticking inside them.
    */
    const fresh = this._makePanel(
      this._panelWidgets(),
      [],
      false,
      this._flatPanelMax()
    )
    carryScroll(host.querySelector(':scope > svg[data-w3d="panel"]'), fresh)
    replaceKeepingLayers(
      host,
      div(
        { class: 'scene-panel-head' },
        span({ class: 'scene-panel-title' }, (this as any).panelTitle ?? ''),
        ...buttons
      ),
      fresh
    )
    host.removeAttribute('hidden')
    this._panelHeightKey = this.clientHeight
    this._syncAriaMirror()
  }

  /*
  ASSISTIVE, ON DEMAND (#3699). Nothing for a screen reader is built until
  someone is using one: the first time focus lands anywhere in the scene
  (Tab, or VoiceOver moving onto the owl or the scene). Until then the scene
  carries only what is static: the system bar's real buttons, the canvas's
  name, the describe button. After it, the panels and modals are mirrored
  (placed over what they mirror), the scene is described and the pad's
  controls named. Nothing runs on a timer even then.
  */
  private _assistive = false
  /** Has anyone used the scene's assistive surface (so it is being kept up)? */
  get assistive(): boolean {
    return this._assistive
  }
  private _goAssistive = (e: Event) => {
    if (this._focusQuiet) return
    if ((e.target as Element | null) === this.parts?.canvas)
      this._describe(false)
    if (this._assistive) return
    this._assistive = true
    this.toggleAttribute('data-assistive', true)
    this._syncAriaMirror()
    this._describe(false)
    for (const m of this._modals) m.unmirror ??= this._mirrorModal(m.svg)
    for (const mirror of this._modalMirrors) mirror.update()
    ;(
      this.querySelector('tosi-b3d-input-focus') as {
        labelPad?: () => void
      } | null
    )?.labelPad?.()
  }
  /*
  FOCUS FROM A PRESS IS NOT A SCREEN READER. The canvas is focusable, so a
  mouse press on the scene focuses it, and that woke everything for every
  mouse user: the copies then lay over the panel and took its clicks. Focus
  within a second of a press or its release in this scene is the press's,
  and is ignored (a touch focuses on release, so a held drag's focus came
  long after its press). Until then the placed copies take no touches either,
  or a sighted tap on a phone reached a real `<select>` and Android opened its
  own picker.
  VoiceOver selecting a control sends no press before its focus (read off an
  iPhone), and a press on the hidden bar buttons still wakes it through
  `_wakeOnClick`.
  */
  /*
  A SIDEWAYS TRACKPAD DRAG OVER THE SCENE IS THE SCENE'S. Uncancelled, a
  horizontal two-finger drag is the browser's back/forward swipe, and the
  camera only cancels a wheel once it has classed it as a pan, so a drag
  that started sideways left the page. The default (scrolling, history) is
  cancelled; the event still reaches the camera and the panels.
  */
  private _holdSideways = (e: WheelEvent) => {
    if (Math.abs(e.deltaX) > Math.abs(e.deltaY) && e.cancelable)
      e.preventDefault()
  }
  private _pressedAt = -Infinity
  private _notePointer = () => {
    this._pressedAt = realNow()
  }
  /*
  NOR IS THE BROWSER GIVING FOCUS BACK. Leave the window and return, and what
  had the focus gets it again, with no press: every mouse user who had
  clicked the scene woke all this by switching apps.
  */
  private _focusAtBlur: Element | null = null
  private _noteWindowBlur = () => {
    this._focusAtBlur = this.shadowRoot?.activeElement ?? null
  }
  private _wakeOnFocus = (e: Event) => {
    const returned = e.target === this._focusAtBlur
    this._focusAtBlur = null
    if (returned) return
    if (realNow() - this._pressedAt < 1000) return
    this._goAssistive(e)
  }

  /*
  WHAT A PRESS ACTUALLY IS, FROM A DEVICE (dev only: the debug sink is set).
  Each discrete input event the scene gets (no moves) goes to the sink with
  its real target, where it landed and whether it was genuine, so a
  screen reader on a phone can be read from the sink instead of guessed at.
  */
  private _traceBuffer: Record<string, unknown>[] = []
  private _traceInput(): void {
    const name = (n: EventTarget | undefined): string => {
      const e = n as Element | undefined
      if (e?.tagName == null) return String(n)
      const bits = [e.tagName.toLowerCase()]
      for (const a of [
        'part',
        'data-part',
        'data-key',
        'role',
        'aria-label',
        'title',
      ])
        if (e.getAttribute(a)) bits.push(`${a}=${e.getAttribute(a)}`)
      const style = (e as HTMLElement).style?.pointerEvents
      if (style) bits.push(`pe=${style}`)
      const named = e.parentElement?.closest(
        '[part], [data-part], [data-key], button, svg'
      )
      if (bits.length === 1 && named != null) bits.push(`in ${name(named)}`)
      return bits.join(' ')
    }
    const record = (ev: Event) => {
      const t = ev as TouchEvent & PointerEvent
      const p = t.touches?.[0] ?? t.changedTouches?.[0] ?? t
      this._traceBuffer.push({
        type: ev.type,
        trusted: ev.isTrusted,
        x: Math.round(p.clientX ?? -1),
        y: Math.round(p.clientY ?? -1),
        pointer: t.pointerType,
        target: name(ev.composedPath()[0]),
        focus: name(this.shadowRoot?.activeElement ?? undefined),
        assistive: this._assistive,
        // The page's own scroll, and the visible part's place in it: apart,
        // a touch and its click land in two places.
        page: [
          Math.round(window.scrollY),
          Math.round(window.visualViewport?.offsetTop ?? 0),
          window.innerHeight,
          document.documentElement.scrollHeight,
        ],
      })
      if (this._traceBuffer.length === 1)
        setTimeout(() => {
          sendDebug('input', {
            ua: navigator.userAgent,
            events: this._traceBuffer,
          })
          this._traceBuffer = []
        }, 400)
    }
    for (const type of [
      'touchstart',
      'touchend',
      'pointerdown',
      'pointerup',
      'mousedown',
      'click',
      'focusin',
      'touchcancel',
      'pointercancel',
    ])
      this.addEventListener(type, record, { capture: true, passive: true })
    /*
    A press OVER the scene that the page took: a panel of the page lying on
    it (the checklist), whose touch and click can land on different things
    once Safari's scroll and the page's are out of step.
    */
    const over = (ev: Event) => {
      if (ev.composedPath().includes(this)) return
      const t = ev as TouchEvent & PointerEvent
      const p = t.touches?.[0] ?? t.changedTouches?.[0] ?? t
      const r = this.getBoundingClientRect()
      if (
        p.clientX >= r.left &&
        p.clientX <= r.right &&
        p.clientY >= r.top &&
        p.clientY <= r.bottom
      )
        record(ev)
    }
    const presses =
      'touchstart touchend touchcancel pointerdown pointerup pointercancel click'.split(
        ' '
      )
    for (const type of presses)
      window.addEventListener(type, over, { capture: true, passive: true })
    this._traceOff = () => {
      for (const type of presses) window.removeEventListener(type, over, true)
    }
  }
  private _traceOff: (() => void) | null = null

  /*
  iOS VoiceOver presses a button WITHOUT focusing it, so focus alone never
  woke the scene there. A real (trusted) click on one of the hidden HTML
  buttons wakes it too: in `data-mirror` mode they take no pointer events, so
  a sighted tap lands on the drawn bar and the bar presses them with
  `click()`, which is untrusted.
  */
  private _wakeOnClick = (e: Event) => {
    if (this._assistive || !e.isTrusted) return
    const t = e.target as Element | null
    if (
      t?.closest?.('.scene-lozenge[data-mirror]') != null ||
      t === this.parts?.describeButton
    )
      this._goAssistive(e)
  }

  /*
  THE SCREEN READER'S PANEL (`aria-mirror`): rebuilt with the panel, values
  re-read when one of its controls takes focus. Flat only: a headset has no
  DOM.
  */
  private _ariaMirror: AriaMirror | null = null
  private _syncAriaMirror(): void {
    // The owl says whether its panel is open. Written only on a change: the
    // system bar watches its buttons' attributes and rebuilds on each write.
    const gear = this.parts?.scenePanelGear as HTMLElement | undefined
    const expanded = String(this._scenePanelOpen())
    if (gear != null && gear.getAttribute('aria-expanded') !== expanded)
      gear.setAttribute('aria-expanded', expanded)
    if (!this._assistive) return
    const host = this.parts?.ariaMirrorHost as HTMLElement | undefined
    const live = this._livePanel() as { controls?: () => ControlNode[] } | null
    if (host == null || live?.controls == null || this.xrActive) {
      this._ariaMirror?.clear()
      return
    }
    this._ariaMirror ??= ariaMirror(
      host,
      () =>
        (
          this._livePanel() as { controls?: () => ControlNode[] } | null
        )?.controls?.() ?? null,
      {
        label: () => `${(this as any).panelTitle || 'Scene'} settings`,
        place: (box) => this._panelToHost(this._livePanel(), box),
        touchable: () => this._assistive,
      }
    )
    this._ariaMirror.update()
    this._syncModalInert()
  }
  /*
  A PANEL BOX ON THE SCREEN: where a box in a panel's units is over the
  scene element, in CSS pixels. The flat settings panel draws a viewBox unit
  per CSS pixel at its spot; a modal is centred, scaled to fit 80% of the
  height; a panel in the DOM is wherever the page laid it out.
  */
  private _panelToHost(
    panel: Element | null,
    box: { x: number; y: number; w: number; h: number }
  ): { x: number; y: number; w: number; h: number } | null {
    if (panel == null) return null
    const svg = panel as SVGSVGElement
    const vb = svg.viewBox?.baseVal
    if (vb == null || !(vb.width > 0) || !(vb.height > 0)) return null
    let left: number
    let top: number
    let scale: number
    if (svg.isConnected) {
      const r = svg.getBoundingClientRect()
      const me = this.getBoundingClientRect()
      if (!(r.width > 0)) return null
      scale = r.width / vb.width
      left = r.left - me.left
      top = r.top - me.top
    } else if (this._flatScenePanel?.el === panel) {
      const spot = this._flatPanelSpot
      left = Number(spot?.left) || 0
      top = Number(spot?.top) || 0
      scale = 1
    } else {
      const cnv = this.parts?.canvas as HTMLElement | undefined
      const W = cnv?.clientWidth ?? 0
      const H = cnv?.clientHeight ?? 0
      if (!(W > 0) || !(H > 0)) return null
      const tall = Math.min(vb.height, H * 0.8)
      scale = tall / vb.height
      left = (W - vb.width * scale) / 2
      top = (H - tall) / 2
    }
    return {
      x: left + (box.x - vb.x) * scale,
      y: top + (box.y - vb.y) * scale,
      w: box.w * scale,
      h: box.h * scale,
    }
  }
  private _disposeAriaMirror(): void {
    this._ariaMirror?.dispose()
    this._ariaMirror = null
  }

  /*
  THE FLAT PANEL FITS THE SPACE IT HAS (board #2466). It draws one viewBox
  unit per CSS pixel, and was capped at a fixed 620: on a short window or a
  phone a long panel (Land and Sky) ran off the bottom. Capped at the scene's
  height less the overlay's 12 px inset top and bottom, its own scrolling
  takes over. Re-measured when the scene resizes (see handleResize). The XR
  panel keeps 620: in a headset there is no window to fit.
  */
  private _panelHeightKey = 0
  private _settledSize = ''
  private _panelResizeTimer: ReturnType<typeof setTimeout> | null = null

  /**
   * The height in CSS pixels a flat system panel's CONTENT has: from its top
   * (under the system bar, or where `panelEl`, its `<tosi-b3d-panel>`, was
   * dragged to) to the bottom of the view, less its title bar. Cap a panel's
   * `maxHeight` with it and rebuild on `resizeend`.
   */
  panelRoom(panelEl?: Element): number {
    const spot = panelEl == null ? undefined : this._systemSpots.get(panelEl)
    const top = typeof spot?.top === 'number' ? spot.top : UNDER_BAR
    const h = (this.parts?.canvas as HTMLElement | undefined)?.clientHeight
    // titled3d's title bar (widgets3d's popup chrome band).
    const titleBar = 30
    return Math.max(120, (h || 600) - top - 8 - titleBar)
  }
  private _flatPanelMax(): number {
    const h = this.clientHeight
    if (!(h > 0)) return 620
    return Math.max(160, Math.min(620, h - 24))
  }

  private _closeScenePanel(): void {
    // A field in it gives the keys back to the game, as a system panel's does.
    const drawn = this._flatScenePanel?.el
    if (drawn != null) releaseTextFocus(drawn)
    releaseTextFocus(this.parts.scenePanelHost as HTMLElement)
    this._disposeFlatScenePanel()
    ;(this.parts.scenePanelHost as HTMLElement).setAttribute('hidden', '')
    this._syncAriaMirror()
    // Debug tools collapse again on next open — kept out of the way by default.
    this._debugOpen.clear()
    // …and their popups go with the panel that opened them, live rows included.
    for (const [id, h] of [...this._debugPopups]) {
      h.close()
      this._retirePopup(id)
    }
  }

  /*
  AGENTS (#3699). The settings panel as named controls, for the tools in
  `b3d-agent`. Open, it is the panel on screen (folded sections, open
  popups); closed, its rows are built unfolded and kept until the next read,
  so a set reaches the same widget that is then read back.
  */
  declare agent: '' | 'off' | 'read' | 'on'
  declare navigation: 'on' | 'off'
  private _agentOff: (() => void) | null = null
  private _checklistOff: (() => void) | null = null
  private _navOff: (() => void) | null = null
  private _grantedOff: (() => void) | null = null
  /** The scene in words, into the canvas's description; `aloud` also speaks it. */
  private _describe(aloud: boolean): void {
    const desc = this.parts?.sceneDescription as HTMLElement | undefined
    if (desc == null || this.scene == null) return
    const sky = this.querySelector('tosi-b3d-skybox') as {
      timeOfDay?: number
      daylight?: number
    } | null
    const text = describeScene({
      title: this._sceneTitle(),
      ...sceneEntities(this as unknown as SceneAgentHost),
      timeOfDay: sky?.timeOfDay,
      daylight: sky?.daylight,
    })
    desc.textContent = text
    if (!aloud) return
    // Emptied first, so asking twice is announced twice.
    const say = this.parts.sceneAnnouncer as HTMLElement
    say.textContent = ''
    setTimeout(() => (say.textContent = text), 50)
  }
  private _describeAloud = () => this._describe(true)
  private _sceneTitle(): string {
    return (this as any).panelTitle || this.id || 'Scene'
  }
  private _agentKey = ''
  private _agentRows: Widget3d[] = []
  private _disposeAgentRows(): void {
    for (const w of this._agentRows) {
      try {
        w.dispose?.()
      } catch {
        // A consumer's dispose must not take the read with it.
      }
    }
    this._agentRows = []
  }
  /** The name in this scene's tool names: its id, else its panel title. */
  agentName(): string {
    return this.id || (this as any).panelTitle || ''
  }
  agentExposure(): AgentExposure | '' {
    return this.agent ?? ''
  }
  agentTools(): B3dAgentTool[] {
    const host = this as unknown as SceneAgentHost
    return [...sceneTools(host), ...controlTools(host), ...panelTools(this)]
  }
  agentPanelOpen(): boolean {
    return this._livePanel() != null
  }
  agentControls(fresh = true): ControlNode[] {
    const live = this._livePanel() as {
      controls?: () => ControlNode[]
    } | null
    if (live?.controls != null) {
      this._disposeAgentRows()
      return live.controls()
    }
    if (fresh || this._agentRows.length === 0) {
      this._disposeAgentRows()
      const items = this._barItems()
      this._agentRows = [
        ...(items.length > 0 ? [iconBar3d({ items })] : []),
        ...this.scenePanel(this),
      ]
    }
    return controlTree(this._agentRows)
  }

  /** Rebuild the flat scene panel from the current rows, if it's open.
   * Call after async state the panel reflects has changed (e.g. a library loaded,
   * or XR availability / session state) so an already-open panel updates. */
  refreshScenePanel(): void {
    /*
    BOTH PRESENTATIONS. In a headset the settings panel is the XR one, and
    this only rebuilt the flat panel, so a tool that refreshes after a change
    (the rig tool's animate toggle following its view) drew the old state in
    VR (Tonio: the toggle stayed on while the clip had stopped).
    */
    this._refreshXrPanel()
    if (!this._scenePanelOpen()) return
    this._whenReleased(this._livePanel(), () => {
      if (this._scenePanelOpen()) this._openScenePanel()
    })
  }
  /** The settings panel element showing now, in whichever presentation. */
  private _livePanel(): Element | null {
    if (this._flatScenePanel != null) return this._flatScenePanel.el
    const host = this.parts?.scenePanelHost as HTMLElement | undefined
    // A closed DOM panel is hidden, not emptied.
    if (host == null || host.hasAttribute('hidden')) return null
    return host.querySelector(':scope > svg[data-w3d="panel"]') ?? null
  }
  /*
  NOT MID-PRESS. A rebuild that lands while a slider is being dragged (a
  debug line arriving, a library finishing its load) replaced the slider
  under the finger and ended the drag. Held until the release, then run once:
  later requests while it waits are the same rebuild.
  */
  private _held = new WeakMap<Element, () => void>()
  /** Run once no press is in progress on this panel (`<tosi-b3d-panel>`'s
   * `rebuild` asks too). */
  _whenReleased(el: Element | null, run: () => void): void {
    const pressing = () => !!(el as { pressing?: boolean } | null)?.pressing
    const scene = this.scene
    if (el == null || scene == null || !pressing()) return run()
    const waiting = this._held.has(el)
    this._held.set(el, run)
    if (waiting) return
    const obs = scene.onBeforeRenderObservable.add(() => {
      if (pressing()) return
      scene.onBeforeRenderObservable.remove(obs)
      const latest = this._held.get(el)
      this._held.delete(el)
      latest?.()
    })
  }

  // Mount the split touch "glass" gamepad when the `gamepad` attribute is
  // present, as a light-DOM child (projected over the canvas via the slot, and
  // findable by b3dInputFocus, which adds its poll() to the input provider).
  // The attribute value selects/positions controls.
  private _setupGamepad(): void {
    const attr = this.getAttribute('gamepad')
    const prop = (this as any).gamepad
    if (attr == null && (prop === false || prop == null)) return
    const spec = typeof prop === 'string' && prop !== '' ? prop : attr ?? ''
    this.appendChild(
      b3dGamepad({
        controls: spec,
        scale: (this as any).gamepadScale ?? 1,
        // Reachable opt-out: the pad fades once a real input device appears,
        // and a scene that WANTS it permanent (kiosk, screenshot, a demo about
        // the pad) had no way to say so.
        fade: (this as any).gamepadFade ?? 'on',
      })
    )
    // A scene that starts paused got there before the pad existed.
    if (this._paused) this._suppressGamepad('pause', true)
  }
  /** No pad over the spinner: hidden until the scene is revealed. */
  private _holdGamepadForLoading(): void {
    const cnv = this.parts?.canvas as HTMLElement | undefined
    if (cnv != null && !cnv.classList.contains('ready'))
      this._suppressGamepad('loading', true)
  }

  // In-scene surface: render the panel onto a plane positioned each frame in
  // WORLD space relative to the HEAD (not the rig / flat camera), floating
  // overhead in the direction you face and fading in only as you tilt your head
  // up — so it never obstructs the forward view. Picks route via the scene
  // pointer observable (mouse and XR controllers alike) into the panel's own
  // viewBox coords. Returns a disposer.
  /*
  THE SYSTEM BAR IN A HEADSET, where the settings panel used to hang for the
  whole session (#3307): the same `systemBar` as the flat corner one. The
  owl opens and closes the settings panel just under it; then a button per
  system panel (a panel with an `icon`, the inventory), which opens under it
  too; then Exit VR. Enter VR and full screen mean nothing in a session.

  TWICE the flat bar's size: at this distance the flat one's proportions
  came out "teeny" (Tonio, in a headset).
  */
  private _xrToolbar(
    scene: BABYLON.Scene,
    cam: BABYLON.TargetCamera,
    frames: XrFrames,
    act: {
      settings: () => void
      settingsOpen: () => boolean
      exit: () => void
    }
  ): { update: () => void; dispose: () => void } {
    const mk = (icon: Element, title: string, click: () => void) => {
      const b = button({ type: 'button', title }, icon) as HTMLButtonElement
      b.addEventListener('click', () => {
        sendDebug('xr-bar', { click: title })
        click()
      })
      return b
    }
    // The owl, as on the flat bar: the gear button's own icon.
    const gear = this.parts.scenePanelGear as HTMLElement | undefined
    const owl =
      (gear?.querySelector('svg')?.cloneNode(true) as Element | undefined) ??
      svgIcons.settings()
    /*
    VIEW AND MENU, IF THE SCENE ASKED FOR THEM. In a headset the stick clicks
    are stick presses, so the pad's view and menu buttons have no controller
    button; the bar carries them, but only when the glass pad's controls name
    them outright (`gamepad="…,view,menu"`), so a scene that never uses them
    does not get two dead buttons.
    */
    const pads = this._gamepads()
    const padButtons = (
      [
        ['view', svgIcons.copy(), 'View'],
        ['menu', svgIcons.menu(), 'Menu'],
      ] as const
    )
      .filter(([part]) => pads.some((p) => p.requested?.(part)))
      .map(([part, icon, title]) =>
        mk(icon, title, () => pads.forEach((p) => p.pulse?.(part)))
      )
    const settingsButton = mk(owl, 'Settings', act.settings)
    const exitButton = mk(svgIcons.logOut(), 'Exit VR', act.exit)
    // The way to the settings and the way out stay on a full bar.
    settingsButton.dataset.barKeep = ''
    exitButton.dataset.barKeep = ''
    const notMore = (b: HTMLButtonElement) =>
      b !== (this._more ? this._systemButtonOf.get(this._more) : null)
    /*
    The system panels can change during a session (a menu that leaves the bar
    in a headset, a panel added late), so the bar is rebuilt when they do,
    into the same plane: checked every 30 frames, as the flat bar is.
    */
    let system = this._systemButtons()
    // The owl is lit while its panel shows, as on the flat bar.
    const syncOwl = () => {
      const open = String(act.settingsOpen())
      if (settingsButton.getAttribute('aria-expanded') !== open)
        settingsButton.setAttribute('aria-expanded', open)
    }
    syncOwl()
    const makeBar = () => {
      this._xrBarButtons = [
        settingsButton,
        ...system.filter(notMore),
        ...padButtons,
        exitButton,
      ]
      const bar = systemBar(
        this._xrBarButtons,
        this._barOptions(() => this._xrBarFit())
      )
      /*
      WHAT A PRESS ON THE BAR DID, to the debug sink: in the aircraft a
      headset lit a button and the press never landed, while the emulated
      headset's presses clicked. Presses and releases are rare, so this is
      cheap.
      */
      const barSvg = bar.svg as unknown as {
        handlePointer: (k: string, x: number, y: number) => void
      }
      const handle = barSvg.handlePointer
      barSvg.handlePointer = (k, x, y) => {
        if (k === 'down' || k === 'up')
          sendDebug('xr-bar', { kind: k, x: Math.round(x), y: Math.round(y) })
        handle(k, x, y)
      }
      this._xrBarSvg = bar.svg
      this._xrBar = bar
      return bar
    }
    let bar = makeBar()
    // Where the controls are, said by something that goes there.
    this.postNotification({
      message: 'Settings and Exit VR are on the bar above you',
      duration: 15,
    })
    const vb = bar.svg.viewBox.baseVal
    const width = XR_BAR_UNIT * (vb.width || 100)
    /*
    AT THE TOP OF THE VIEW (panel-orbit's `xrBarElevation`): the person's
    view (view-comfort), whose top is by default well under the lens's, about
    20° up on a Quest 3. The view is known once the eyes have their
    projections, on the first frame or so, and the bar moves there then; it
    moves again when the person changes the top of their view.
    */
    this._xrBarHalfDeg =
      (Math.atan2((XR_BAR_UNIT * (vb.height || 40)) / 2, XR_BAR_DISTANCE) *
        180) /
      Math.PI
    this._xrBarHalfWideDeg =
      (Math.atan2(width / 2, XR_BAR_DISTANCE) * 180) / Math.PI
    let measured = false
    let logged = false
    let logLater: ReturnType<typeof setTimeout> | undefined
    const deg = (t: number) => Math.round((Math.atan(t) * 1800) / Math.PI) / 10
    const degs = (v: TangentBounds) => ({
      left: deg(v.left),
      right: deg(v.right),
      bottom: deg(v.bottom),
      top: deg(v.top),
    })
    const measure = () => {
      const view = headView(cam)
      if (view == null) return
      measured = true
      const topDeg = (Math.atan(view.top) * 180) / Math.PI
      this._xrViewBottomDeg = (Math.atan(view.bottom) * 180) / Math.PI
      this._xrViewHalfWideDeg =
        (Math.min(-Math.atan(view.left), Math.atan(view.right)) * 180) / Math.PI
      // The top of the lens, measured even when the whole view is not.
      const lensTop =
        (Math.atan(tangentBounds(eyeViews(cam)).top) * 180) / Math.PI
      this._xrBarElev = xrBarElevation(
        topDeg,
        this._xrBarHalfDeg,
        Number.isFinite(lensTop) ? lensTop : topDeg
      )
      /*
      THE HEADSET'S OWN VIEW, each eye, the view used and where the bar went,
      for tuning view-comfort from a real device (the debug sink). Again a
      second after the setting last changed, so a drag's result arrives. The
      emulated headset says so: its user agent is a Quest's.
      */
      const logView = () =>
        sendDebug('xr-view', {
          emulated:
            typeof (globalThis as { __xrTest?: unknown }).__xrTest !==
            'undefined',
          ua: typeof navigator === 'undefined' ? '' : navigator.userAgent,
          eyes: eyeViews(cam).map(degs),
          used: degs(view),
          comfort: viewComfort(),
          bar: Math.round(this._xrBarElev * 10) / 10,
          lensTop: Math.round(lensTop * 10) / 10,
        })
      if (!logged) {
        logged = true
        logView()
      } else {
        clearTimeout(logLater)
        logLater = setTimeout(logView, 1000)
      }
      panel.setAnchor({ elevationDeg: this._xrBarElev })
      // Panels laid out before the view was measured, laid out in it.
      this._reseatXrSystemPanels()
    }
    const panel = attachFramePanel(scene, cam, frames.eye, {
      frame: 'eye',
      anchor: {
        azimuthDeg: 0,
        elevationDeg: this._xrBarElev,
        distance: XR_BAR_DISTANCE,
      },
      reveal: 'always',
      layer: 'ui',
      // Over every panel, and pressed first where one is dragged over it.
      stack: 'top',
      svg: bar.svg,
      width,
      resolution: 512,
      /*
      OUT OF VIEW (looking down at a table, say), A TAB AT THE EDGE, as every
      panel has. It cannot come to your gaze (its place is up, where you
      learned it), so a tap opens the bar as a ring where you look: the same
      buttons, the same picks.
      */
      edgeTab: {
        title: 'System',
        icon: 'menu',
        handleTap: () => {
          if (this._radial?.isOpen !== true) this.openSystemRing()
        },
      },
    })
    // A change to the person's view setting lays the panels out again.
    const comfortOff = onViewComfort(() => {
      measured = false
    })
    let checkIn = 30
    return {
      update: () => {
        if (!measured) measure()
        syncOwl()
        if (--checkIn <= 0) {
          checkIn = 30
          const now = this._systemButtons()
          if (
            now.length !== system.length ||
            now.some((b, i) => b !== system[i])
          ) {
            system = now
            const old = bar
            bar = makeBar()
            panel.setSvg(bar.svg)
            old.dispose()
          }
        }
        panel.update()
      },
      dispose: () => {
        comfortOff()
        clearTimeout(logLater)
        if (this._xrBarSvg === bar.svg) this._xrBarSvg = null
        if (this._xrBar === bar) this._xrBar = null
        this._xrBarButtons = null
        panel.dispose()
        bar.dispose()
      },
    }
  }
  /** The Headset view editor, while it is open (headset only). */
  private _viewEditor: ViewComfortEditor | null = null
  /*
  THE PERSON'S VIEW (view-comfort): the Headset view button on the headset's
  settings panel closes it and shows the view as a box whose edges are
  dragged to taste, with the fold point, Restore defaults, Face this way
  (the re-seat, and the system panels laid out again), Cancel and Save; Save
  and Cancel bring the settings panel back. A setting of the person's, kept
  for the site on Save, and only in a headset (flat has no view to adjust).
  */
  private _openViewEditor(): void {
    const scene = this.scene
    const cam = this.xrHelper?.baseExperience?.camera
    if (scene == null || cam == null) return
    this._viewEditor?.dispose()
    this._closeXrSettings()
    this._viewEditor = openViewComfortEditor({
      camera: cam,
      drawScene: panelLayerScene(scene, 'ui'),
      scale: this.xrHelper?.baseExperience?.sessionManager.worldScalingFactor,
      handleDone: () => {
        this._viewEditor = null
        this._toggleXrSettings()
      },
      // Face this way: the settings panel's re-seat, and the open system
      // panels laid out again in the view as it now is.
      handleRecentre: () => {
        this.recenterXr()
        this._reseatXrSystemPanels()
      },
    })
  }
  /** The VR toolbar's SVG while a session has one (for tests and tools). */
  private _xrBarSvg: SVGSVGElement | null = null
  /** The headset's system bar while a session has one. */
  private _xrBar: SystemBar | null = null
  /**
   * In a headset, close the settings panel and the one-at-a-time system
   * panels (a press on nothing while they show). True if any closed. A
   * panel that stays beside others (`exclusive: false`, a HUD, a tool) stays.
   */
  private _dismissXrPanels(): boolean {
    let any = false
    for (const key of [...this._sysPanels.keys()]) {
      const spec = this._systemEntries().find((x) => x.el === key)?.spec
      if (spec?.exclusive === false) continue
      this._closeSystemPanel(key)
      any = true
    }
    if (this._xrPanelEl != null) {
      this._closeXrSettings()
      any = true
    }
    return any
  }
  /** Where the headset's system bar is (degrees up) and half its height. */
  private _xrBarElev = XR_BAR_NOTICE_DEG
  private _xrBarHalfDeg = 2
  /** Half the headset's system bar's width, in degrees. */
  private _xrBarHalfWideDeg = 6
  /** A panel's middle (in the eye frame) moved down out from behind the headset's bar, if it was behind it. */
  private _clearOfXrBar(
    azimuthDeg: number,
    elevationDeg: number,
    halfWideDeg: number,
    halfDeg: number
  ): number {
    return clearOfBar(
      azimuthDeg,
      elevationDeg,
      halfWideDeg,
      halfDeg,
      {
        elevationDeg: this._xrBarElev,
        halfDeg: this._xrBarHalfDeg,
        halfWideDeg: this._xrBarHalfWideDeg,
      },
      this._xrViewBottomDeg
    )
  }
  /** How far down the headset's view reaches, looking level (degrees). */
  private _xrViewBottomDeg = -45
  /** Half the headset's shared view across, looking level (degrees). */
  private _xrViewHalfWideDeg = 45
  /*
  A SYSTEM PANEL'S SEAT IN A HEADSET is its pin solved in the headset's
  layout rectangle (panel-orbit's "One layout, two presentations"): the safe
  frustum standing in for the canvas, in the units the panel is drawn in, so
  an app's columns keep their arrangement and nothing runs out of view.
  */
  private _xrLayoutSeat(
    pin: ScreenAnchor | undefined,
    vb: { width: number; height: number }
  ): { azimuthDeg: number; elevationDeg: number; scale: number } {
    const rect = xrLayoutRect({
      barElevationDeg: this._xrBarElev,
      barHalfDeg: this._xrBarHalfDeg,
      viewBottomDeg: this._xrViewBottomDeg,
      viewHalfWideDeg: this._xrViewHalfWideDeg,
      underBar: UNDER_BAR,
      metresPerUnit: XR_PANEL_K,
      distance: XR_BAR_DISTANCE,
      // The page's own width for it (`xr-layout-wide`), when it gives one.
      wideDeg: Number(this.xrLayoutWide) || 0,
    })
    const size = { width: vb.width || 400, height: vb.height || 400 }
    // Panels pinned to the bottom go to the view's bottom where the widest
    // of them ends, together (panel-orbit's xrBottomDrop): every one the
    // page declares counts, open or not, so opening one moves no other.
    const drop =
      pin?.bottom != null && pin.top == null
        ? xrBottomDrop(
            [
              { pin, size },
              ...this._systemEntries().map(({ spec }) => {
                const box = spec.svg?.viewBox?.baseVal
                return {
                  pin: spec.screenAnchor,
                  size: {
                    width: box?.width || 400,
                    height: box?.height || 400,
                  },
                }
              }),
            ],
            rect,
            UNDER_BAR,
            this._xrViewBottomDeg
          )
        : 0
    return xrLayoutSeat(pin, size, rect, UNDER_BAR, drop)
  }
  /**
   * Lay the open system panels out again in a headset (the view measured,
   * a host re-stacking them), except those a person put somewhere.
   */
  private _reseatXrSystemPanels(only?: Element): void {
    if (!this.xrActive) return
    for (const [key, open] of this._sysPanels) {
      if (only != null && key !== only) continue
      if (this._systemXrSpots.has(key) || open.xrScale == null) continue
      const spec = this._systemEntries().find((x) => x.el === key)?.spec
      const vb = open.shownBox()
      const laid = this._xrLayoutSeat(spec?.screenAnchor, vb)
      const at =
        (spec?.screenAnchor == null
          ? this._xrMenuSeat(key, vb, laid.scale)
          : null) ?? laid
      // In place, the same plane: a new one is blank until drawn.
      open.panel.setAnchor?.(
        { azimuthDeg: at.azimuthDeg, elevationDeg: at.elevationDeg },
        laid.scale / open.xrScale
      )
    }
  }

  private _attachXrPanel(
    base: BABYLON.WebXRExperienceHelper,
    anchorFrame: BABYLON.TransformNode
  ): {
    dispose: () => void
    plane: BABYLON.AbstractMesh
    scrollBy: (dy: number) => void
    scrollable: boolean
    /** Rebuild the rows into the same plane (see `_refreshXrPanel`). */
    rebuild: () => void
  } {
    const scene = this.scene
    // In-scene panel always carries an Exit-VR button (you can't reach a DOM
    // button inside a headset), plus any scenePanel widgets.
    // Exit VR and Re-seat ride in the ICON BAR rather than taking a full-width
    // row each. Two labelled buttons cost a third of a small panel for two
    // things you press once a session — and the panel's job in a headset is the
    // author's controls, not its own chrome. They are appended at the MOUNT
    // SITE (never branched into the shared widget list) because they are
    // genuinely XR-only: Re-seat is meaningless flat, and flat already has an
    // Exit VR in the toolbar lozenge.
    //
    // It is the PINNED header, not row 0: Exit VR scrolling out of reach is the
    // one failure this panel cannot recover from inside a headset.
    // Exit VR is on the system bar above it (Tonio: "doesn't need an exit
    // vr button").
    type PanelEl = SVGSVGElement & {
      handlePointer?: (kind: string, x: number, y: number) => void
      scrollBy?: (dy: number) => void
      scrollable?: boolean
      gripHit?: (x: number, y: number) => boolean
    }
    const build = (): PanelEl => {
      const barRow = iconBar3d({
        items: [
          {
            icon: 'compass',
            title: 'Re-seat (look forward first)',
            active: false,
            handleClick: () => this.recenterXr(),
          },
          {
            icon: 'maximize',
            title: 'Headset view',
            active: false,
            handleClick: () => this._openViewEditor(),
          },
          ...this._barItems(),
        ],
      })
      const rows: Widget3d[] = this._panelWidgets(true)
      // A ×, as the flat panel has: one UI (it closes to the system bar).
      return this._makePanel(rows, [barRow], true, 620, () =>
        this._closeXrSettings()
      ) as PanelEl
    }
    let panelEl = build()
    /*
    THE PANEL A POPUP SHOULD OPEN ON, while a session is running.

    `_livePanelEl` only ever looked at the FLAT overlay's host, which is not
    visible in a headset — so `_syncDebugPopups` found no panel, returned early,
    and opened nothing, while `_debugOpen` kept the tool's id and lit its icon.
    Tonio, from a Quest 3: "In VR the popup panels don't appear. There's a flash
    and nothing. The indicator suggests it thinks the popup is open." It did
    think so; there was simply nowhere for it to put one.

    (The flash was the repaint underneath: toggling the icon rebuilds this panel,
    which in XR means dispose and re-attach.)
    */
    this._xrPanelEl = panelEl as unknown as { popup?: PanelPopup }
    // LIVE numbers in the headset. The XR panel is built once at entry, so a debug
    // readout would otherwise freeze at whatever it said when you put the headset on —
    // useless for watching a worst-frame spike as you fly. The SvgTexture re-renders
    // ⚠️ DO NOT "refresh" this panel by swapping its children.
    //
    // `panel3d` hangs `handlePointer`, `scrollBy` and `scrollable` off the SVG element as
    // CLOSURES over the widget objects it built, and the element's viewBox is sized for
    // that row count. `replaceChildren()` therefore leaves the pointer router aiming at
    // detached widgets laid out for a different height — the ray still reports a hit on
    // the panel and a plausible uv, but it maps to the WRONG control (a few px off, or
    // wildly, depending on how far the layout drifted), and scrolling dies outright
    // because `scrollBy` still drives nodes that are no longer in the tree.
    //
    // That is exactly what happened: a 500ms child-swap made the XR panel untargetable,
    // and only in scenes with a registered debug source — which is why the terrain demo
    // broke and the otherwise-identical combat demo didn't.
    //
    // Structural changes REBUILD the panel (a new element into the same plane: see `_refreshXrPanel`,
    // set where the panel is created). Live NUMBERS don't need any of that — `_startLiveDebug`
    // rewrites the <text> nodes in place, which changes no structure and no closure.
    let vb = panelEl.viewBox.baseVal

    // Anchored to the eye frame (origin = your head), under the system bar,
    // as the other system panels are. The position is derived through
    // `panel-orbit` rather than written out here, so the seat you start at and
    // the seats you drag to cannot disagree.
    const PLANE_W = 1.0 // metres wide (height follows the panel's aspect)
    const D = 1.4 // distance (matches the other eye-frame panels)

    // Height in metres, kept because the orbit needs to know how tall the panel
    // LOOKS from the anchor in order to seat it by an edge rather than a centre.
    // As built; a rebuild into a different height scales the plane (`sy`).
    const planeH = PLANE_W * (vb.height / vb.width)
    let sy = 1
    const plane = BABYLON.MeshBuilder.CreatePlane(
      'xr-panel',
      {
        width: PLANE_W,
        height: planeH,
        sideOrientation: BABYLON.Mesh.DOUBLESIDE,
      },
      scene
    )
    // Pointer-pickable, collision-invisible — this panel hangs in front of your
    // face, which in cockpit view is inside the aircraft's impact sweep.
    markUiMesh(plane)
    /*
    DRAWN IN THE UI LAYER, over the world, as the bar and the system panels
    are. In the world it was drawn by depth, so whatever was nearer covered
    it: a planet framed 1.2 m ahead stood in front of a panel 1.4 m away.
    `plane` stays here, unseen, riding its frame and doing the placement and
    the picking as before; `shown`, in the layer, takes its pose each frame
    (frame-panel's layered copy). Popups open from `shown`, so they are in
    the layer too.
    */
    const drawScene = panelLayerScene(scene, 'ui')
    const shown = BABYLON.MeshBuilder.CreatePlane(
      'xr-panel-shown',
      {
        width: PLANE_W,
        height: planeH,
        sideOrientation: BABYLON.Mesh.DOUBLESIDE,
      },
      drawScene
    )
    shown.rotationQuaternion = new BABYLON.Quaternion()
    // In front of an app's panels that stay open beside it (their ranks are
    // small), under the bar (frame-panel's TOP_ALPHA): one order for both eyes.
    shown.alphaIndex = 500
    markUiMesh(shown)
    plane.isVisible = false

    // The panel is near-static, so re-rasterising the SVG at high res every
    // 30ms (the SvgTexture default) was the main XR perf regression — throttle
    // hard and drop the resolution. A settings panel doesn't need 33fps.
    const tex = new SvgTexture({
      scene: drawScene,
      element: panelEl,
      resolution: 512,
      updateInterval: 200,
    })
    const mat = new BABYLON.StandardMaterial('xr-panel-mat', drawScene)
    mat.backFaceCulling = false
    mat.emissiveTexture = tex.texture
    mat.opacityTexture = tex.texture
    mat.diffuseColor = BABYLON.Color3.Black()
    mat.disableLighting = true
    shown.material = mat
    plane.visibility = 0
    shown.visibility = 0
    const syncShown = (): void => {
      plane.computeWorldMatrix(true)
      plane
        .getWorldMatrix()
        .decompose(shown.scaling, shown.rotationQuaternion!, shown.position)
      shown.visibility = plane.visibility
      const on = plane.isEnabled()
      if (shown.isEnabled() !== on) shown.setEnabled(on)
    }
    const shownSync = scene.onBeforeCameraRenderObservable.add(syncShown)
    // The XR rig is the camera's parent. Make the panel a SECOND child of that
    // rig — the SAME coordinate space as the camera — at a FIXED local pose: the
    // head (camera) rotates within the rig to look at it, while the panel itself
    // never moves or rotates. So it's rock-steady relative to you and stays put
    // to be pointed at. No billboard (that would re-rotate it every frame). (#1)
    plane.parent = anchorFrame
    plane.billboardMode = BABYLON.Mesh.BILLBOARDMODE_NONE

    /*
    POPUPS ARE POPUPS, not things cropped by the panel that opened them.

    Without a layer host this panel is not in the DOM (it is rasterised to a
    texture), so `showLayer` finds nowhere to mount and degrades to a popup
    bounded by the panel's own viewBox. In a headset that came out as a `spin`
    menu squeezed into the room left below its row — Tonio: "the pop up for
    speed is tiny… and it's clipped to the panel. We need pop ups to be pop ups
    and not constrained by the thing that pops them."

    `panelScene` has had this since the keyboard needed it; the settings panel
    never did, so every popup opened from it in VR took the cropped path. It is
    the same call now rather than a second copy of the placement maths.
    */
    attachSceneLayer({
      svg: panelEl,
      owner: this as unknown as PopupOwner,
      openerMesh: shown,
      planeW: PLANE_W,
      planeH,
    })

    /** Put the panel at a seat — the one place that writes its pose. */
    const seatPanel = (seat: Orbit): void => {
      const centre = orbitCentre(seat, angularHeight(planeH * sy, D))
      const p = orbitPosition(centre)
      plane.position.set(p.x, p.y, p.z)
      const aim = faceViewer(p, { x: 0, y: 0, z: 0 })
      plane.rotationQuaternion = BABYLON.Quaternion.RotationYawPitchRoll(
        aim.yaw,
        aim.pitch,
        0
      )
    }

    /** The seat the drag is currently asking for, BEFORE band or clamp. */
    /*
    THE SEAT SURVIVES A REBUILD, so pressing Pause does not move the panel.

    A gadget press rebuilds the panel (dispose + re-attach — structural changes
    have to, see `_refreshXrPanel`), and this used to be re-initialised to the
    default each time. So the panel you had just dragged somewhere comfortable
    jumped back to 60° up the moment you used it. Tonio: "If I hit the pause in
    the in-vr panel (after dragging it to a new location) it snaps back to
    default position (pause works, but I didn't want the panel to move away)."

    It lives on the ELEMENT, not in this closure, because the closure is exactly
    what a rebuild throws away.
    */
    // First seat: its top just under the bar (a seat names an edge, so the
    // seat is the one whose middle is half the panel below that).
    if (this._xrPanelSeat == null) {
      const tall = angularHeight(planeH, D)
      const edge = this._xrBarElev - this._xrBarHalfDeg
      const centre = hangUnder(
        edge - 2,
        tall / 2,
        this._xrViewBottomDeg,
        edge - 0.5
      )
      this._xrPanelSeat = clampOrbit({
        azimuthDeg: 0,
        elevationDeg: seatForCentre(centre, tall),
        radius: D,
      })
    }
    let wanted: Orbit = { ...this._xrPanelSeat }

    const orbitTo = (ray: BABYLON.Ray): void => {
      const inv = new BABYLON.Matrix()
      anchorFrame.getWorldMatrix().invertToRef(inv)
      /*
      AIM AT A POINT ON THE RAY, not along its DIRECTION.

      The direction is the controller's, and the sphere is centred on your HEAD.
      Applying one to the other treats the controller as if it were at your eyes
      — so the panel sat where the maths said rather than where you pointed, and
      every wobble of your hand swung it by the whole offset between the two.
      Tonio: "jittery while dragging and doesn't seem to track the cursor
      properly (the cursor points towards it not away)."

      Taking a point `D` along the ray and asking which way THAT lies from the
      anchor is the actual question — "where on my sphere am I pointing" — and
      it is stable, because head and hand move together rather than differencing.

      `TransformCoordinates`, not `TransformNormal`: a point carries the frame's
      translation and a direction does not, and using the wrong one here is
      precisely the error being fixed.
      */
      // The ORIGIN as a point and the DIRECTION as a vector — a point carries
      // the frame's translation and a vector does not, and using one transform
      // for both is the same class of error `orbitFromAim` exists to prevent.
      const o = BABYLON.Vector3.TransformCoordinates(ray.origin, inv)
      const d = BABYLON.Vector3.TransformNormal(ray.direction, inv)
      wanted = orbitFromAim(
        { x: o.x, y: o.y, z: o.z },
        { x: d.x, y: d.y, z: d.z },
        // The RADIUS is the sphere's, not the centre's — `orbitCentre` shifts
        // the centre off the seat's stated elevation, so reading it back would
        // shrink the sphere a little on every frame of a drag.
        { ...wanted, radius: D }
      )
      /*
      `wanted` STAYS RAW — not clamped here.

      The band is what shows a limit (`bandOrbit` below) and the clamp is what
      the release springs back to. Clamping at this point would flatten the raw
      overshoot the band is computed from, so the panel would simply stop at the
      limit again and the rubber band would never engage.
      */
      this._xrPanelSeat = { ...wanted }
      // BANDED while the hand is down: past a limit the panel keeps following
      // you, stiffening, so a limit reads as a limit rather than as a dropped
      // drag. `releaseOrbit` is the other half.
      seatPanel(bandOrbit(wanted))
    }

    /*
    SPRING BACK on release, to the CLAMPED seat.

    This is what makes the stretch a band rather than a bigger box — the panel
    may pass a limit but must never come to rest past one, because out there its
    own Exit VR and Re-seat buttons are hard to reach.

    Eased over a fixed short time rather than a spring with a stiffness: a
    critically-damped spring is nicer to tune and worse to be inside, since an
    overshoot on the way back is another moment where the panel is somewhere you
    did not put it. This just goes there, quickly, and stops.
    */
    let springOff: (() => void) | null = null
    const releaseOrbit = (): void => {
      springOff?.()
      const from = { ...bandOrbit(wanted) }
      const to = clampOrbit(wanted)
      wanted = to
      this._xrPanelSeat = { ...to }
      if (
        Math.abs(from.azimuthDeg - to.azimuthDeg) < 0.01 &&
        Math.abs(from.elevationDeg - to.elevationDeg) < 0.01
      ) {
        seatPanel(to)
        return
      }
      const SPRING_MS = 180
      let t = 0
      const obs = scene.onBeforeRenderObservable.add(() => {
        t += scene.getEngine().getDeltaTime()
        const k = Math.min(1, t / SPRING_MS)
        // Ease out: fastest at the start, so it reads as the band letting go.
        const e = 1 - (1 - k) * (1 - k)
        seatPanel({
          azimuthDeg: from.azimuthDeg + (to.azimuthDeg - from.azimuthDeg) * e,
          elevationDeg:
            from.elevationDeg + (to.elevationDeg - from.elevationDeg) * e,
          radius: to.radius,
        })
        if (k >= 1) springOff?.()
      })
      springOff = () => {
        scene.onBeforeRenderObservable.remove(obs)
        springOff = null
      }
    }

    let placed = false
    const frame = base.sessionManager.onXRFrameObservable.add(() => {
      if (placed) return
      placed = true
      // Seat ONCE under the bar in the eye frame (origin = head), facing your
      // head. `faceViewer` aims the plane's VISIBLE face (local -Z) at your head;
      // this used to aim +Z and cancel the resulting mirror twice over — once on
      // the texture and once on every pick. See dialog-placement.faceViewer.
      // Through the ORBIT, so the seat you start at and the seats you drag to
      // are computed the same way — otherwise the first drag jumps by however
      // much the two disagreed.
      seatPanel(wanted)
      plane.visibility = 1
    })

    const T = BABYLON.PointerEventTypes
    let vx = 0
    let vy = 0
    let dragging = false

    /*
    OUT OF VIEW, ITS HEADER AT THE EDGE (edge-tab). A tap seats it on your
    gaze: a seat names an edge, so the seat is solved for the one whose
    centre is where you look. Not while it is dragged.
    */
    const seatAtGaze = (): void => {
      const c = scene.activeCamera
      if (c == null) return
      const inv = new BABYLON.Matrix()
      anchorFrame.computeWorldMatrix(true).invertToRef(inv)
      const o = BABYLON.Vector3.TransformCoordinates(c.globalPosition, inv)
      const d = BABYLON.Vector3.TransformNormal(
        c.getDirection(
          new BABYLON.Vector3(0, 0, scene.useRightHandedSystem ? -1 : 1)
        ),
        inv
      )
      const gaze = orbitFromAim(
        { x: o.x, y: o.y, z: o.z },
        { x: d.x, y: d.y, z: d.z },
        { ...wanted, radius: D }
      )
      const tall = angularHeight(planeH * sy, D)
      // Where you look, but never up behind the bar.
      const centre = this._clearOfXrBar(
        gaze.azimuthDeg,
        gaze.elevationDeg,
        (Math.atan2(PLANE_W / 2, D) * 180) / Math.PI,
        tall / 2
      )
      const seat = { ...gaze }
      for (let i = 0; i < 6; i++)
        seat.elevationDeg += centre - orbitCentre(seat, tall).elevationDeg
      springOff?.()
      wanted = clampOrbit(seat)
      this._xrPanelSeat = { ...wanted }
      seatPanel(wanted)
    }
    const edge = attachEdgeTab(scene, {
      title: this.panelTitle || 'Settings',
      icon: this.panelIcon || 'tosiXr',
      drawScene: panelLayerScene(scene, 'ui'),
      handleTap: seatAtGaze,
    })
    let folded = false
    // Never opens out of view: off to the side, it comes to your gaze.
    let seenOpen = false
    const edgeFrame = base.sessionManager.onXRFrameObservable.add(() => {
      const live = placed && !dragging && plane.visibility > 0.5
      let now = live ? edge.update(plane) : (edge.hide(), false)
      if (live && now && !seenOpen) {
        seatAtGaze()
        now = edge.update(plane)
      }
      if (live) seenOpen = true
      if (now !== folded) {
        folded = now
        if (now) panelEl.handlePointer?.('leave', 0, 0)
        plane.setEnabled(!now)
      }
    })

    /*
    SEAT THE PANEL WHERE YOU ARE POINTING, on its own sphere.

    The ray is world-space and the panel lives in the anchor's space, so the
    direction is taken into local space first — otherwise the panel orbits the
    world origin, which is only the same place by accident.

    A SEAT names the panel's far edge, not its centre (`orbitCentre`): pinning
    the edge furthest from the equator means a tall panel's extra height always
    lands somewhere more comfortable rather than trailing into the floor or
    pushing past the ceiling it was clamped to.
    */
    // XR pointer diagnostics, shown ON THE PANEL — the only way to debug a panel you
    // can't press. (The panel renders fine and its lines are live, so you can READ it in
    // the headset even when picking is broken.) Off unless something registered.
    const dbg = {
      kind: '-',
      events: 0,
      hit: '-',
      repick: '-',
      vis: 0,
      uv: '-',
    }
    const offDbg = this.addDebugSource({
      name: 'xr pointer',
      lines: () => [
        `events ${dbg.events}  last ${dbg.kind}  vis ${dbg.vis.toFixed(2)}`,
        `pick ${dbg.hit}`,
        `repick ${dbg.repick}  uv ${dbg.uv}`,
      ],
    })
    /*
    BOTH SCENES' POINTER EVENTS. A press on the drawn copy is delivered to the
    UI layer's scene (Babylon's utility layer takes it and the world never
    hears of it); one beside it, a drag's moves off it, to the world's.
    */
    let lastEvent: unknown = null
    let lastType = -1
    const onPanelPointer = (pi: BABYLON.PointerInfo): void => {
      if (pi.event === lastEvent && pi.type === lastType) return
      lastEvent = pi.event
      lastType = pi.type
      const kind =
        pi.type === T.POINTERDOWN
          ? 'down'
          : pi.type === T.POINTERUP
          ? 'up'
          : pi.type === T.POINTERMOVE
          ? 'move'
          : ''
      if (kind) {
        dbg.events++
        dbg.kind = kind
        dbg.vis = plane.visibility
        dbg.hit = pi.pickInfo?.pickedMesh
          ? `${pi.pickInfo.pickedMesh.name}${
              pi.pickInfo.pickedMesh === plane ? ' (PANEL)' : ''
            }`
          : pi.pickInfo?.ray
          ? 'nothing (ray ok)'
          : 'NO RAY'
      }
      // Only interactive while it's actually visible (you're looking at it),
      // and not while it is folded to its header (the re-pick below would
      // still find the plane).
      if (
        !kind ||
        plane.visibility < 0.5 ||
        !plane.isEnabled() ||
        typeof panelEl.handlePointer !== 'function'
      )
        return
      const pick = pi.pickInfo
      // The drawn copy is the same plane, so its texture coordinates are the panel's.
      const onPanel = (m: BABYLON.Nullable<BABYLON.AbstractMesh> | undefined) =>
        m === plane || m === shown
      let uv =
        pick?.hit && onPanel(pick.pickedMesh)
          ? pick.getTextureCoordinates()
          : null
      /*
      The panel may be occluded (e.g. the aircraft cockpit hull blocks the
      controller ray) — re-pick against ONLY the panel so it is still pointable.

      ⚠️ BUT NOT PAST ANOTHER PANEL. The re-pick ignored what the ray actually
      hit, so once this panel opened a popup on its own plane — in FRONT of it,
      which is the whole point of a layer — every press aimed at that popup was
      re-picked onto the panel behind and routed there. The popup's own close
      and move glyphs never saw a thing, and it could not be dismissed. That is
      a regression I introduced by routing menus through the scene layer, and
      the guard is: an occluder that is itself UI wins, because it is something
      the person is deliberately pointing at.
      */
      const blockedByUi =
        pick?.hit === true &&
        pick.pickedMesh != null &&
        !onPanel(pick.pickedMesh) &&
        isNoCollide(pick.pickedMesh)
      if (!uv && !blockedByUi && pick?.ray) {
        // A full-length copy: the XR pointer's ray is cut to the distance of
        // the occluder it hit, so re-casting it can never reach a panel behind.
        const p2 = scene.pickWithRay(
          new BABYLON.Ray(
            pick.ray.origin,
            pick.ray.direction,
            Number.MAX_VALUE
          ),
          (m) => m === plane
        )
        if (p2?.hit && onPanel(p2.pickedMesh)) uv = p2.getTextureCoordinates()
        if (kind) dbg.repick = p2?.hit ? 'HIT' : 'miss'
      } else if (kind) {
        dbg.repick = uv ? 'n/a (direct)' : 'no ray'
      }
      if (kind) dbg.uv = uv ? `${uv.x.toFixed(2)},${uv.y.toFixed(2)}` : 'none'
      if (uv) {
        // Straight through, matching `b3d-svg-plane`: u across, v flipped
        // (texture space is bottom-up). This used to need `1 - uv.x` to undo a
        // U-flipped texture on a back-facing plane — two compensations for one
        // avoidable cause, and if either had gone missing every right-aligned
        // control (slider track, toggle switch, select arrows) would have mapped
        // to the dead label zone and felt unresponsive.
        vx = uv.x * vb.width
        vy = (1 - uv.y) * vb.height
      }
      /*
      THE GRIP GOES TO THE ORBIT, not to the panel.

      A press in the top strip drags the panel around its rig anchor rather than
      pressing anything — see `panel-orbit`. It is intercepted HERE rather than
      inside `panel3d` because the gesture needs the controller RAY, and the
      panel only ever sees viewBox coordinates.

      The panel is told 'leave' on the way into a drag, so a row that was hovered
      when you grabbed does not stay lit for the whole drag.
      */
      if (kind === 'down' && uv && panelEl.gripHit?.(vx, vy)) {
        dragging = true
        panelEl.handlePointer('leave', 0, 0)
        return
      }
      if (dragging) {
        if (kind === 'up') {
          dragging = false
          releaseOrbit()
          return
        }
        if (kind === 'move') {
          const ray = pi.pickInfo?.ray
          if (ray != null) orbitTo(ray)
          return
        }
      }
      // Route every event; the panel manages press-capture and hover itself.
      if (kind === 'move' && !uv) panelEl.handlePointer('leave', 0, 0)
      else if (kind === 'down' && !uv) return
      else panelEl.handlePointer(kind, vx, vy)
    }
    const obs = scene.onPointerObservable.add(onPanelPointer)
    const obsUi = drawScene.onPointerObservable.add(onPanelPointer)

    return {
      plane,
      get scrollable() {
        return !!panelEl.scrollable
      },
      scrollBy: (dy: number) => panelEl.scrollBy?.(dy),
      /*
      INTO THE SAME PLANE, so it does not blink. A new plane is blank until
      its texture is drawn, which at headset speed is two or three frames of
      scene showing through the panel on every icon press. The texture keeps
      the old picture until the new one is ready; the seat stays.
      */
      rebuild: () => {
        panelEl.handlePointer?.('leave', 0, 0)
        const was = panelEl
        panelEl = build()
        carryScroll(was, panelEl)
        vb = panelEl.viewBox.baseVal
        this._xrPanelEl = panelEl as unknown as { popup?: PanelPopup }
        sy = (PLANE_W * (vb.height / vb.width)) / planeH
        plane.scaling.y = sy
        tex.setElement(panelEl)
        attachSceneLayer({
          svg: panelEl,
          owner: this as unknown as PopupOwner,
          openerMesh: shown,
          planeW: PLANE_W,
          planeH,
        })
        seatPanel(this._xrPanelSeat ?? wanted)
      },
      dispose: () => {
        // A spring mid-flight would keep writing to a disposed plane, once per
        // frame, forever — the leak class this file already carries scars about.
        springOff?.()
        base.sessionManager.onXRFrameObservable.remove(frame)
        base.sessionManager.onXRFrameObservable.remove(edgeFrame)
        edge.dispose()
        scene.onPointerObservable.remove(obs)
        drawScene.onPointerObservable.remove(obsUi)
        offDbg()
        this._liveDebug.xr = [] // its <text> nodes die with the panel
        scene.onBeforeCameraRenderObservable.remove(shownSync)
        tex.dispose()
        mat.dispose()
        shown.dispose()
        plane.dispose()
      },
    }
  }

  disconnectedCallback(): void {
    /*
    DEFER, so a move can cancel it. See `connectedCallback`.

    `super.disconnectedCallback()` still runs immediately — tosijs owns its own
    bookkeeping and a move is normal to it; only OUR teardown (engine, timers,
    XR, the ready flag) waits to find out whether this was a removal or a move.
    */
    super.disconnectedCallback()
    if (this._teardownTimer != null) return
    this._teardownTimer = setTimeout(() => {
      this._teardownTimer = null
      this._teardown()
    }, 0) as unknown as number
  }

  private _teardownTimer: number | null = null
  /** The canvas's context was lost by teardown — see `connectedCallback`. */
  private _canvasSpent = false

  /** True once the scene has first appeared (it dispatches `shown` then). */
  shown = false
  /** The audio held until the scene is first shown (see reveal). */
  private _audioHold: (() => void) | null = null
  private _releaseAudio(): void {
    if (this._audioHold == null) return
    this._audioHold()
    this._audioHold = null
    this._audioUnmute?.()
    this._audioUnmute = null
  }
  private _audioUnmute: (() => void) | null = null
  private _teardown(): void {
    this._toasts?.dispose()
    this._toasts = null
    this._radial?.dispose()
    this._radial = null
    this._radialPointerOn = false
    this._offPadKeys?.()
    this._offPadKeys = null
    this.setPadUi(false)
    this._panelNav = null
    this._releaseAudio()
    // Both presentations' widgets, not just the visible one — an XR panel's
    // rows outlive the session that built them otherwise.
    this._disposeWidgets('flat')
    this._disposeWidgets('xr')
    this._disposeAgentRows()
    this._disposeAriaMirror()
    this._agentOff?.()
    this._agentOff = null
    this._checklistOff?.()
    this._checklistOff = null
    this._navOff?.()
    this._navOff = null
    this._grantedOff?.()
    this._grantedOff = null
    this._originOffset = { x: 0, z: 0 }
    this._errorCaptureOff?.()
    this._errorCaptureOff = null
    this._traceOff?.()
    this._traceOff = null
    window.removeEventListener('pointerup', this._freeTouchSlot, true)
    window.removeEventListener('pointercancel', this._freeTouchSlot, true)
    window.removeEventListener('blur', this._noteWindowBlur)
    this._pauseWatch?.()
    this._pauseWatch = null
    if (B3d._active === this) B3d._active = null
    if (this._qualityOff) {
      this._qualityOff()
      this._qualityOff = null
    }
    this._fullscreenOff?.()
    this._fullscreenOff = null
    this._closeSystemPanels()
    this._sceneBar?.dispose()
    this._sceneBar = null
    // The buttons outlive the scene (they are the shadow root's), so a
    // re-added element would find them "the same" and keep no bar at all.
    this._sceneBarButtons = []
    this._disposeFlatScenePanel()
    this._fullscreenWired = false
    if (this.xrHelper) {
      this._unpickLayers?.()
      this._unpickLayers = null
      this.xrHelper.dispose()
      this.xrHelper = undefined
    }
    // Kill the live-debug timer explicitly. Its self-clear only fires when BOTH row buckets are
    // empty, but `_liveDebug.flat` never empties on its own — so without this a removed scene
    // leaves a 400ms interval calling each debug source's `lines()` closure forever, pinning the
    // whole (disposed) scene from GC. A multi-demo docs page would leak one per visit. See the
    // pre-release review; this is exactly the leak class this project guards against.
    if (this._liveDebugTimer != null) {
      clearInterval(this._liveDebugTimer)
      this._liveDebugTimer = null
    }
    this._liveDebug = { flat: [], xr: [] }
    this._debugSources = []
    this._disposeFlatPanels()
    this._unwatchPixelRatio()
    // Descendant B3dChild components self-dispose via their own
    // disconnectedCallback when this subtree is removed — b3d doesn't dispose them.
    this._sceneReady = false

    /*
    SUBSCRIPTIONS ARE DURABLE; SCENE STATE IS NOT. That is the whole rule.

    `_readyQueue` is deliberately NOT cleared: a callback waiting on a scene
    that got torn down before it was ready is still waiting, and dropping it
    silently is the exact bug shape this file keeps producing. It fires against
    the next scene, or never (garbage with the element), and either way nobody
    is left holding a callback that will not run.

    `pastAdditions` IS cleared, because it is scene state — meshes and lights
    belonging to the scene we just disposed. Replaying those to the next
    `addSceneListener` hands a new listener dead nodes from a dead scene.

    Handlers run BEFORE disposal so they can still read what they are releasing,
    and each is isolated: one consumer throwing must not strand the rest, nor
    abort the engine disposal below it.
    */
    for (const cb of [...this._disposeHandlers]) {
      try {
        cb()
      } catch (err) {
        console.warn('b3d whenDisposed handler failed', err)
      }
    }
    this.pastAdditions = []

    /*
    OBLITERATE THE ENGINE. A WebGL context is not memory — Chrome caps them at
    about sixteen per page and force-loses the OLDEST when you exceed it, so a
    leaked engine doesn't degrade an SPA gradually: it works for a dozen route
    changes and then a scene that was fine goes black. That is #51's symptom
    arriving by a second road, and until now this method released the XR helper,
    the quality subscription and the debug timers but never the engine or the
    scene it holds.

    Safe to be absolute here because this only runs on a GENUINE removal: a
    re-parent (an ancestor moving, which disconnects every descendant as
    collateral) cancels this in `connectedCallback` before it fires. So there is
    one rule — disconnected means gone — and no pooling, no reuse, no engine
    kept warm on the chance somebody comes back.

    Order matters: stop the loop first, or the next frame renders a scene that is
    being disposed underneath it.
    */
    this._ssao?.dispose()
    this._ssao = undefined
    this._projectedAo?.dispose()
    this._projectedAo = undefined
    this._perfMeter?.dispose()
    this._perfMeter = null
    this._ssaoCamObs = undefined
    this.glowLayer = undefined
    this.gui = undefined
    try {
      this.engine?.stopRenderLoop()
      this.scene?.dispose()
      const canvas = this.engine?.getRenderingCanvas()
      if (canvas) releasedCanvases.add(canvas)
      this.engine?.dispose()
      if (this.engine != null) this._canvasSpent = true
    } catch (err) {
      // A half-built scene (disconnected mid-init) can throw on the way down.
      // Never let teardown propagate — the element is going away regardless,
      // and a throw here would strand whatever the caller was doing.
      console.warn('b3d teardown', err)
    }
  }

  /**
   * Bring the SSAO pipeline in line with the `ssao*` attributes, the device
   * tier, the XR state and the active camera. Cheap when nothing changed, so it
   * is called from every place one of those can change.
   */
  private _applySsao(): void {
    if (this.scene == null || this.scene.isDisposed) return
    const a = this as any
    const budgets = qualityBudgets({ xr: this.xrActive })
    if (a.ssao === 'always' && !B3d._warnedSsaoAlways) {
      B3d._warnedSsaoAlways = true
      console.warn('tosi-b3d: ssao="always" is deprecated and means "on".')
    }
    const projected = a.ssaoMethod !== 'screen'
    const active = ssaoActive(a.ssao, {
      xr: this._xrPresenting || this.xrActive,
      budgetAllows: budgets.ssao,
      xrCapable: projected,
    })
    this._ssaoRunning = active
    const params = {
      strength: Number(a.ssaoStrength) || 0,
      radius: Number(a.ssaoRadius) || 2,
      samples: budgets.ssaoSamples,
      ratio: budgets.ssaoRatio,
    }
    // One method at a time: switching tears the other down.
    if (active && projected) {
      this._projectedAo ??= new ProjectedAoController(this.scene)
      this._projectedAo.update({
        ...params,
        active: true,
        rate: Math.max(0, Number(a.ssaoRate) || 0),
      })
    } else {
      this._projectedAo?.dispose()
    }
    const screen = active && !projected
    if (!screen && this._ssao == null) return
    if (this._ssao == null) {
      this._ssao = new SsaoController(this.scene)
      // A pipeline is attached to a CAMERA, and scenes swap cameras (a vehicle's
      // follow camera, a cutscene, XR entry).
      this._ssaoCamObs = this.scene.onActiveCameraChanged.add(() =>
        this._applySsao()
      )
    }
    this._ssao.update({ ...params, active: screen })
  }

  private _panelIconKey: string | null = null
  /*
  THE SETTINGS BUTTON'S ICON: the owl, unless the page names its own
  (`panelIcon`), when its panel is the page's main tool rather than scene
  settings. The bar mirrors this button, so swapping its SVG and title is all.
  */
  private _applyPanelIcon(): void {
    const gear = this.parts?.scenePanelGear as HTMLElement | undefined
    if (gear == null) return
    const icon = this.panelIcon || ''
    const name = icon && this.panelTitle ? this.panelTitle : 'Scene settings'
    const key = `${icon}|${name}`
    if (key === this._panelIconKey) return
    this._panelIconKey = key
    const make = (svgIcons as unknown as Record<string, () => SVGElement>)[icon]
    const glyph =
      icon && typeof make === 'function' ? make() : svgIcons.tosiXr()
    gear.querySelector('svg')?.replaceWith(glyph)
    gear.title = name
  }

  render(): void {
    super.render()
    // The agent registry reads `agent` and the name when it syncs: one that
    // changes after the scene connected (or arrived after it) re-syncs it.
    // The canvas's name follows the scene's title.
    const cv = this.parts?.canvas as HTMLElement | undefined
    const label = `${this._sceneTitle()}, 3D scene`
    if (cv != null && cv.getAttribute('aria-label') !== label)
      cv.setAttribute('aria-label', label)
    this._applyPanelIcon()
    const agentKey = `${this.agent ?? ''}|${this.agentName()}`
    if (agentKey !== this._agentKey) {
      const first = this._agentKey === ''
      this._agentKey = agentKey
      if (!first || this.agent) syncAgents()
    }
    // A render can be queued on rAF and land AFTER teardown disposed the engine.
    // Building a GlowLayer on a disposed scene is how that would surface — as a
    // GL error from a component that looks fine, which is the failure mode this
    // whole area has been generating.
    if (this.scene == null || this.scene.isDisposed) return
    // `pixelRatio` is live: an author changing it re-scales the render.
    const pr = (this as any).pixelRatio
    if (pr !== this._appliedPixelRatio) {
      this._appliedPixelRatio = pr
      this._applyHardwareScaling(this.xrActive)
    }
    const intensity = (this as any).glowLayerIntensity
    if (intensity > 0) {
      if (!this.glowLayer) {
        this.glowLayer = new BABYLON.GlowLayer('glow', this.scene)
        // Bloom only as much as a mesh is visible. Babylon's glow ignores opacity, so a
        // fading full-screen curtain whited out the whole frame (#2742).
        opacityWeightedGlow(this.glowLayer)
        // UI plaques and leaves are emissive but not light sources: keep them out of
        // the bloom. Panels built AFTER this exclude themselves on creation; these are
        // the ones that got here first.
        for (const m of this.scene.meshes) {
          // Neither UI plaques nor leaves are light sources — keep them out of the bloom.
          if (m.name === 'frame-panel' || m.name === 'ambient-leaves')
            this.glowLayer.addExcludedMesh(m as BABYLON.Mesh)
        }
      }
      this.glowLayer.intensity = intensity
    } else if (this.glowLayer) {
      this.glowLayer.dispose()
      this.glowLayer = undefined
    }
    this._applySsao()
  }
}

export const b3d = B3d.elementCreator()

/**
 * Put a pinch-zoomed page back to 1: briefly cap the viewport's scale, which
 * Safari obeys by zooming out, then lift the cap so people can still zoom the
 * page outside the scene.
 */
function resetPageZoom(): void {
  const vv = (window as { visualViewport?: VisualViewport }).visualViewport
  if (vv == null || vv.scale <= 1.01) return
  const meta = document.querySelector(
    'meta[name="viewport"]'
  ) as HTMLMetaElement | null
  if (meta == null) return
  const was = meta.content
  meta.content = `${was.replace(
    /,?\s*maximum-scale=[^,]*/g,
    ''
  )}, maximum-scale=1`
  setTimeout(() => (meta.content = was), 400)
}
