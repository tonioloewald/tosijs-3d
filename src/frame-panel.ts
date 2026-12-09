/*#
# frame-panel

A spatial UI panel pinned to an XR reference frame (see [xr-frames](?xr-frames.ts)).
You give it a frame, a position (or a preset), and a placeholder title or your own
SVG; it renders the panel there and reveals it as you look toward it (`gazeReveal`).

This is the substrate for body-anchored UI — a waist "quick access / holster"
panel revealed by looking down, inventory panels over either shoulder revealed by
glancing back. The panel is FIXED in its frame (it doesn't billboard); the frame
itself moves (e.g. `body` follows your torso), so the panel rides with you and is
oriented once to face your head.

Anchor presets are angular (`azimuthDeg` / `elevationDeg` / `distance` from the
eye, in the rig frame): `waist`, `left-shoulder`, `right-shoulder`, `overhead`,
`wrist`, and `system-bar` (which a `<tosi-b3d>` puts under its system bar).

## Using it

The declarative wrapper is [<tosi-b3d-panel>](?b3d-panel.ts), which has the live
demo. Prefer it; this is the imperative version.

`attachFramePanel(scene, camera, frame, spec)` returns `{ mesh, drawn, el,
setSvg, update, dispose, debug }`. In a headset it pins the panel to the frame
and reveals it as you look toward it. Flat, it shows only when asked:
`flatAnchor` (a spot in front of the camera) or `screenAnchor` (pinned to the
screen's edges, placed by [anchor-layout](?anchor-layout.ts)), which is how
system panels work. `setSvg` swaps the content on the same plane without a
blink.

A panel's texture is redrawn on a timer (400 ms) and at once on a press. Content
that changes by itself, not through a press, dispatches `panelrepaint` on its
SVG to be drawn on the next frame (a radial menu's highlight does).

## Which way a panel faces

A plane's visible face is its local −Z, so a panel is aimed by pointing −Z at
the viewer. Aiming +Z shows its back, mirrored. Every panel in the library aims
itself with the same function, so they agree.

## Dialogs are placed in the world

A camera-parented dialog is the obvious implementation and the wrong one. Depth
and collision are XR's window frame: a dialog drawn on top of everything paints
in front of the terrain and cannot be touched, because picking is geometric and
does not care what was drawn last. So a dialog is a thing at a place. It
occludes and is occluded like anything else, and it does not jitter with your
head.

It still follows you. If it has been outside a generous cone of your gaze for a
couple of seconds, it picks a new spot in front of you and eases there. Eased,
never snapped: a dialog that teleports reads as a glitch.

## Dragging a panel

A dragged panel rides a sphere around its anchor. The state is two angles and a
radius, and the radius does not change while you drag.

| | on a sphere | free in space |
| --- | --- | --- |
| distance | **constant** — it cannot be shoved into your face or out of reach | drifts every drag |
| facing | falls out — it always looks back at the centre | needs its own billboard rule |
| what you control | two angles | six degrees of freedom, by accident |
| losing it | bounded by the clamps below | trivial |

**The limits are felt, not hit.** A drag past a limit keeps following your hand
and stiffens (`bandOrbit`, `rubberBand`), and letting go springs back to the
limit (`clampOrbit`). A hard stop mid-drag reads, in a headset, as a dropped
drag. `rubberBand` is `max · (1 - e^(-over/max))`: 1:1 for a small overshoot,
stiffening smoothly, and never past `max` however hard you pull.

**The limits exist because the recovery controls are on the panel.** Elevation
stops short of straight up and well short of straight down
(`ORBIT_MAX_ELEVATION`, `ORBIT_MIN_ELEVATION`), and azimuth stops before the
panel goes behind you (`ORBIT_MAX_AZIMUTH`). Exit VR and Re-seat live in a
panel's header, so a panel behind your shoulder is one whose recovery button you
cannot reach. Straight up is also excluded because azimuth is undefined at the
pole.

## Translucent, and still in order

A panel is a flat plane, and its SVG gives it its shape: rounded corners and
a translucent theme are both the picture's alpha. Babylon does not write a
blended mesh to the depth buffer; it sorts blended meshes by distance each
frame, and panels a centimetre apart can swap as the camera moves (in a
headset, differently in each eye). So the order is never left to that sort.
Screen panels in one layer are ranked, and so are seats that ask (`stack:
'rank'`, a headset's system panels): each sits a hair nearer than the ones
below it, with `alphaIndex` from the same rank, the newest and the last
pressed in front. `stack: 'top'` is in front of all of them (the system bar),
and popups use [b3d-svg-plane](/b3d-svg-plane/)'s `transparent="depth"`,
which blends and still writes depth, with the empty corners discarded, so the
z-buffer orders them.

For a plane that should be opaque, `roundedRectGeometry({ width, height,
radius })` cuts the corners as triangles instead (`transparent="off"` with
`cornerRadius` on b3d-svg-plane, and `make.roundedPlane`). It returns
`{ positions, indices, uvs, normals }` in the XY plane facing +Z, centred, like
`MeshBuilder.CreatePlane`, with UVs over the bounding box, so a texture made
for a plain plane lands the same.

## Popups from a panel

A popup inside its panel's SVG is cropped by it: a `select3d` menu squeezed into
the room below the control, a keyboard that refuses to open on a short panel.
On a plane, a panel's popups go on their own surface in front of it instead,
bounded by nothing. Both `panelScene` and the in-scene settings panel use this.
See [popup-surface](?popup-surface.ts).
*/
/*{ "parent": "b3d-panel", "order": 10 }*/

import * as BABYLON from '@babylonjs/core'
import {
  anchorLayout,
  anchorLength,
  type AnchorLength,
} from './anchor-layout.js'
import { SvgTexture } from './svg-texture.js'
import { markUiMesh, freshWorldMatrix } from './b3d-utils.js'
import { gazeReveal, type FrameName } from './xr-frames.js'
import { faceViewer } from './dialog-placement.js'
import { panelRim } from './panel-rim.js'
import { orbitFromAim } from './panel-orbit.js'
import { attachEdgeTab } from './edge-tab-babylon.js'
import { EDGE_TAB_MARGIN } from './edge-tab.js'
import { sendDebug } from './debug-sink.js'

const XR_FORWARD = new BABYLON.Vector3(0, 0, 1)
const DEG = Math.PI / 180

export type { FrameName }
export type AnchorPreset =
  | 'system-bar'
  | 'waist'
  | 'left-shoulder'
  | 'right-shoulder'
  | 'overhead'
  | 'wrist'

export interface AnchorSpec {
  /** Explicit local position in the frame (metres). */
  position?: [number, number, number]
  /** Or place it by angle off the focus: azimuth (+right/−left from forward),
   * elevation (+up/−down), at `distance` metres. The natural way to say
   * "70° to the side and 20° up". */
  azimuthDeg?: number
  elevationDeg?: number
  distance?: number
  /** Point the panel turns to face (default the head ≈ (0, 1.6, 0)). Also the
   * origin angular placement is measured from. */
  focus?: [number, number, number]
  /** Roll about the panel's normal (deg) — e.g. 180 to flip an upside-down pin. */
  rollDeg?: number
  /**
   * Tip it about its own horizontal axis after it faces the viewer (deg):
   * positive brings its TOP toward you, as a sign hung above eye level is
   * tilted down to be read. Its place does not change; `focus` would move it.
   */
  tiltDeg?: number
  /**
   * Parallel to the frame's own view plane ("flat on") instead of turned to
   * face the eye: on a head-locked frame (`face`), square to the screen, so an
   * off-centre panel is not foreshortened. `rollDeg`/`tiltDeg` still apply.
   */
  flatOn?: boolean
  /** Gaze half-angle (deg) where the reveal begins / completes. */
  revealStartDeg?: number
  revealFullDeg?: number
}

/** The order UI is drawn and picked in: the world, then ui, then modal. */
export type PanelLayer = 'world' | 'ui' | 'modal'

const layers = new WeakMap<
  BABYLON.Scene,
  Record<'ui' | 'modal', BABYLON.UtilityLayerRenderer>
>()

/**
 * The scene a `ui` or `modal` panel lives in: a utility layer over `scene`,
 * drawn after it with its own depth and given the pointer first (a press that
 * hits it never reaches the world). Made in pairs, ui before modal, because a
 * newer layer is drawn later and asked first: so modal is over ui.
 */
/*
A LAYER OVER THE SCENE, with its own depth.
*/
function makeLayer(
  scene: BABYLON.Scene,
  handleEvents: boolean
): BABYLON.UtilityLayerRenderer {
  const u = new BABYLON.UtilityLayerRenderer(scene, handleEvents)
  // Moves and releases reach it as well as presses (a drag that leaves
  // the panel must still end on it).
  u.onlyCheckPointerDownEvents = true
  u.utilityLayerScene.autoClearDepthAndStencil = true
  /*
  OVER THE WORLD IN A HEADSET TOO. The layer clears depth once, into
  whatever is bound when it starts: the canvas's framebuffer. A headset
  draws each eye into the session's own framebuffer, and Babylon clears
  that one only for a scene with `autoClear`, which a layer drawn over
  another cannot have. So panels were depth-tested against the world and
  stood inside planets on a Quest. In the emulated headset the session's
  framebuffer IS the canvas's, so it never showed there. Each eye's
  framebuffer is bound by the time this runs.
  */
  const layerScene = u.utilityLayerScene
  layerScene.onBeforeCameraRenderObservable.add((cam) => {
    if (cam.outputRenderTarget != null)
      layerScene.getEngine().clear(null, false, true, true)
  })
  pickTopmost(layerScene)
  return u
}

/*
A LAYER'S OWN PICKS GO TO WHAT IT DRAWS ON TOP (`topmostHit`). Babylon's
utility layer picks its scene itself for every pointer event (`pickWithRay`
for a controller, `pick` for a mouse) and takes the nearest hit, which in a
layer drawn by `alphaIndex` can be a plane drawn underneath.
*/
function pickTopmost(layerScene: BABYLON.Scene): void {
  const pickWithRay = layerScene.pickWithRay.bind(layerScene)
  const pick = layerScene.pick.bind(layerScene)
  // A single pick carries its ray and a multi-pick's hits do not; a panel's
  // press needs it (its title strip drags along the controller's ray).
  layerScene.pickWithRay = (ray, predicate, fastCheck, trianglePredicate) => {
    if (!fastCheck) {
      const hits = layerScene.multiPickWithRay(
        ray,
        predicate,
        trianglePredicate
      )
      const top = topmostHit((hits ?? []).filter((h) => h.hit))
      if (top) {
        top.ray = ray
        return top
      }
    }
    return pickWithRay(ray, predicate, fastCheck, trianglePredicate)
  }
  layerScene.pick = (x, y, predicate, fastCheck, camera, trianglePredicate) => {
    if (!fastCheck) {
      const hits = layerScene.multiPick(
        x,
        y,
        predicate,
        camera ?? undefined,
        trianglePredicate
      )
      const top = topmostHit((hits ?? []).filter((h) => h.hit))
      if (top) {
        top.ray = layerScene.createPickingRay(
          x,
          y,
          BABYLON.Matrix.Identity(),
          camera ?? null
        )
        return top
      }
    }
    return pick(x, y, predicate, fastCheck, camera, trianglePredicate)
  }
}

const pointerLayers = new WeakMap<BABYLON.Scene, BABYLON.UtilityLayerRenderer>()

/**
 * The scene a headset's laser pointers are drawn in: a layer over `modal`,
 * so a pointer shows over the panel it points at (drawn with the world, it
 * went under every panel). Nothing in it is picked. Give it to the XR
 * pointer as `xrPointerOptions` does.
 */
export function pointerLayerScene(scene: BABYLON.Scene): BABYLON.Scene {
  let u = pointerLayers.get(scene)
  if (u == null) {
    // The panels' layers first: a layer made later is drawn later.
    panelLayerScene(scene, 'modal')
    const made = makeLayer(scene, false)
    u = made
    pointerLayers.set(scene, made)
    scene.onDisposeObservable.addOnce(() => {
      made.dispose()
      pointerLayers.delete(scene)
    })
  }
  return u.utilityLayerScene
}

/**
 * Babylon's XR pointer options with the lasers in `pointerLayerScene` (and
 * the right hand pointing first: otherwise a first press is lost).
 */
export function xrPointerOptions(scene: BABYLON.Scene): object {
  return {
    preferredHandedness: 'right',
    useUtilityLayer: true,
    customUtilityLayerScene: pointerLayerScene(scene),
  }
}

/** Screen anchors a person has dragged a panel by (see `screenAnchorDragged`). */
const draggedAnchors = new WeakSet<object>()
/**
 * Has a person moved a panel by this anchor (its title bar, flat)? A host that
 * re-anchors its panels leaves those where they were put.
 */
export function screenAnchorDragged(a: ScreenAnchor): boolean {
  return draggedAnchors.has(a)
}
/** Count `a` as put there by a person (a spot remembered from before). */
export function markScreenAnchorDragged(a: ScreenAnchor): void {
  draggedAnchors.add(a)
}

/**
 * How much of the world `c` shows at distance `d` in front of it, in metres,
 * for a view `W` by `H` pixels. An orthographic camera shows the same at
 * every distance (its ortho box; Babylon's default is a pixel a unit), so a
 * panel placed for a perspective one would shrink to a stamp under it.
 */
export function viewSpanAt(
  c: BABYLON.Camera,
  d: number,
  W: number,
  H: number
): { w: number; h: number } {
  if (c.mode === BABYLON.Camera.ORTHOGRAPHIC_CAMERA)
    return {
      w: (c.orthoRight ?? W / 2) - (c.orthoLeft ?? -W / 2),
      h: (c.orthoTop ?? H / 2) - (c.orthoBottom ?? -H / 2),
    }
  const t = 2 * d * Math.tan(c.fov / 2)
  return c.fovMode === BABYLON.Camera.FOVMODE_HORIZONTAL_FIXED
    ? { w: t, h: (t * H) / W }
    : { w: (t * W) / H, h: t }
}

/**
 * Where a `'top'` panel's draw order starts: after anything else in the
 * layer that sets its own (a headset's settings panel draws at 500).
 */
const TOP_ALPHA = 1000
/** One ranked panel: raised by a press, placed again when its rank changes. */
type StackEntry = { raise: () => void; top: boolean; restack: () => void }
/** Ranked panels per drawing scene, bottom first (see "STACKED"). */
const screenStacks = new WeakMap<BABYLON.Scene, StackEntry[]>()
/**
 * `'top'` panels after the rest (keeping each group's order), then every
 * ranked panel placed again at its rank.
 */
function settleStack(s: StackEntry[]): void {
  const order = [...s.filter((e) => !e.top), ...s.filter((e) => e.top)]
  for (let i = 0; i < order.length; i++) s[i] = order[i]
  for (const e of s) e.restack()
}
/** How much nearer each screen panel is than the one below, as a fraction. */
const STACK_STEP = 0.002

export function panelLayerScene(
  scene: BABYLON.Scene,
  layer: 'ui' | 'modal'
): BABYLON.Scene {
  let pair = layers.get(scene)
  if (pair == null) {
    const make = () => makeLayer(scene, true)
    pair = { ui: make(), modal: make() }
    layers.set(scene, pair)
    layerOfScene.set(pair.ui.utilityLayerScene, 'ui')
    layerOfScene.set(pair.modal.utilityLayerScene, 'modal')
    scene.onDisposeObservable.addOnce(() => {
      pair!.ui.dispose()
      pair!.modal.dispose()
      layers.delete(scene)
    })
  }
  return pair[layer].utilityLayerScene
}

const layerOfScene = new WeakMap<BABYLON.Scene, 'ui' | 'modal'>()

/** World-layer panel planes per scene, for `setPanelsHidden`. */
const worldPanels = new WeakMap<BABYLON.Scene, Set<BABYLON.AbstractMesh>>()

/**
 * HIDE EVERY PANEL for a frame or two, and put them back: the `ui` and
 * `modal` layers stop drawing, and world-layer panels are disabled (each
 * restored to what it was). For a picture of the scene alone, such as the
 * scene panel's screenshot "scene only". Returns the undo.
 */
export function setPanelsHidden(scene: BABYLON.Scene): () => void {
  const pair = layers.get(scene)
  const was = pair
    ? { ui: pair.ui.shouldRender, modal: pair.modal.shouldRender }
    : null
  if (pair) {
    pair.ui.shouldRender = false
    pair.modal.shouldRender = false
  }
  const off: BABYLON.AbstractMesh[] = []
  for (const m of worldPanels.get(scene) ?? []) {
    if (m.isDisposed() || !m.isEnabled(false)) continue
    m.setEnabled(false)
    off.push(m)
  }
  return () => {
    if (pair && was) {
      pair.ui.shouldRender = was.ui
      pair.modal.shouldRender = was.modal
    }
    for (const m of off) if (!m.isDisposed()) m.setEnabled(true)
  }
}

const claimed = new WeakSet<Event>()
/**
 * Did a panel in the scene take this pointer event? For DOM listeners that
 * act on presses "on the background" (closing an overlay): a press on a
 * frame panel is not one. (`defaultPrevented` cannot say: Babylon cancels
 * every press on its canvas.)
 */
export function pointerClaimedByPanel(e: Event): boolean {
  return claimed.has(e)
}

/** Mark a pointer event as taken by a panel in the scene (any in-scene UI
 * that is pressed, not only frame panels: a popup is a `b3dSvgPlane`). */
export function claimPointer(e: Event | null | undefined): void {
  if (e != null) claimed.add(e)
}

/** Which layer a mesh is in: a popup takes its opener's. */
export function panelLayerOf(
  mesh: BABYLON.Node | null | undefined
): PanelLayer {
  return (mesh && layerOfScene.get(mesh.getScene())) || 'world'
}

/*
A PRESS GOES TO WHAT IS DRAWN ON TOP, not to what is nearest. A panel layer
draws its blended planes by rendering group, then `alphaIndex`, then farthest
first, so the one you see where planes overlap is the highest group, then the
highest `alphaIndex`, then the nearest, among the planes drawn at all
(visibility above 0). Picking the nearest instead gave a
press to a plane drawn underneath: the settings panel (drawn over an app's
panels) lost its close button to the panel behind it, which sat a few
millimetres nearer.
*/
export function topmostHit<
  T extends {
    distance: number
    pickedMesh: {
      renderingGroupId: number
      alphaIndex: number
      visibility?: number
    } | null
  }
>(hits: readonly T[]): T | null {
  let best: T | null = null
  for (const h of hits) {
    // Not drawn at all, so never the one on top (Babylon's own pick asks
    // only isVisible, and a gaze-hidden panel keeps that).
    if (h.pickedMesh == null || h.pickedMesh.visibility === 0) continue
    if (best == null) {
      best = h
      continue
    }
    const a = h.pickedMesh
    const b = best.pickedMesh!
    const order =
      a.renderingGroupId - b.renderingGroupId ||
      (Number.isFinite(a.alphaIndex) ? a.alphaIndex : 0) -
        (Number.isFinite(b.alphaIndex) ? b.alphaIndex : 0) ||
      best.distance - h.distance
    if (order > 0) best = h
  }
  return best
}

/**
 * What a ray hits in the panel LAYERS of `scene`, top first (modal, then ui),
 * or null: for an XR controller ray, which Babylon picks against the world
 * and its own default layer only. Within a layer, the plane drawn on top
 * where they overlap (`topmostHit`). Never makes a layer that does not exist.
 */
export function pickPanelLayers(
  scene: BABYLON.Scene,
  ray: BABYLON.Ray
): BABYLON.PickingInfo | null {
  const pair = layers.get(scene)
  if (pair == null) return null
  for (const name of ['modal', 'ui'] as const) {
    // The layer's own pick, which takes what it draws on top (`pickTopmost`).
    const pick = pair[name].utilityLayerScene.pickWithRay(
      ray,
      (m) => m.isPickable && m.isEnabled() && m.visibility > 0.5
    )
    if (pick?.hit) return pick
  }
  return null
}

/** A length on screen: pixels, a fraction of the axis, or of the shorter side. */
export type ScreenLength = number | `${number}%` | `${number}vmin`

export interface ScreenAnchor {
  left?: ScreenLength
  right?: ScreenLength
  top?: ScreenLength
  bottom?: ScreenLength
  /** The point of the panel a pin places (0 left … 1 right); default 0. */
  anchorX?: number
  /** The same, top to bottom; default 0. */
  anchorY?: number
  /** `'center'` is both at 0.5. */
  anchor?: 'center'
  /** Its height on screen; default its `width` at `distance`. */
  height?: ScreenLength
  /** Metres in front of the eye (pushed past the near plane). Default 1. */
  distance?: number
}

export interface FramePanelSpec {
  /** Which reference frame to pin to. Default `body`. */
  frame?: FrameName
  /**
   * Where the panel exists: `'xr'` (default — only in an immersive session) or
   * `'both'` (also in the flat view, on frames derived from the flat camera).
   * tosijs-3d#81.
   */
  presence?: 'xr' | 'both'
  /**
   * The frame to use in the FLAT view, when it should differ from `frame`.
   *
   * Two jobs. The HANDS have no flat analogue: a wrist palette in VR is
   * usually a screen-edge palette flat, which is the author's call to write
   * down, not the library's to guess (without one, a hand panel stays VR-only
   * and says so once). And on a monitor the camera's PITCH is the designer's,
   * not the viewer's: the flat `eye` frame takes only the view's yaw, so
   * elevation is measured from the horizon, and under the default 30°-down
   * orbit camera elevation 0 is off the top of the screen. `flatFrame:
   * 'face'` measures from the view itself, so a menu at elevation 0 is
   * centred (tosijs-3d#92).
   */
  flatFrame?: FrameName
  /** A preset, or an explicit anchor. */
  anchor: AnchorPreset | AnchorSpec
  /** `gaze` (default): show as you look toward it. `always`: always visible
   * (reticles, persistent HUD). */
  reveal?: 'gaze' | 'always'
  /** Restrict to a camera view: `first` (fpv/cockpit), `third` (chase), or
   * `both` (default). Hidden when the active view doesn't match. */
  view?: 'first' | 'third' | 'both'
  /** Hide beyond this distance (metres) from the head — e.g. NPC nameplates that
   * shouldn't clutter the view at range. A HARD cliff; prefer `fadeFrom`/`fadeTo`. */
  maxDistance?: number
  /**
   * Soft distance falloff: full strength within `fadeFrom` m, gone by `fadeTo` m.
   *
   * A hard `maxDistance` was tried and removed — it snapped nameplates out of existence, and
   * the cutoff that felt right on a monitor was wrong in a headset (you stand further away).
   * A fade degrades instead of switching, which is the same lesson the fog and the underwater
   * bubbles already taught us.
   */
  fadeFrom?: number
  fadeTo?: number
  /**
   * **Measure gaze against THIS, not against the panel.** A nameplate floats above its NPC's
   * head, so looking straight AT the NPC leaves the plate well outside a tight cone — and you
   * cannot summon the thing by looking at the thing. The workaround was to widen the cone to
   * 70°, which is most of your field of view, so the plates then never went away.
   *
   * The honest fix is to point the cone at what the user is actually looking AT (the subject),
   * and let the panel hang wherever it likes. Then a tight, well-behaved cone works.
   */
  gazeTarget?: BABYLON.TransformNode
  /**
   * Offset from `gazeTarget`'s origin to the point you'd actually LOOK at (metres, world axes).
   *
   * A character's node origin is at their FEET. Aim a tight cone there and, standing near
   * someone in VR, their feet are 40° below your gaze — so looking them in the eye reveals
   * nothing, forever. (Flat hides this: a chase camera looks down at the scene, so the feet
   * land near screen centre. It reads fine on a monitor and is dead in a headset.) Aim at the
   * chest.
   */
  gazeOffset?: [number, number, number]
  /** `composite` (default): alpha-over, for dialogs/panels. `add`: additive, for
   * glowing HUD glyphs like reticles (dark pixels vanish, bright ones add). */
  blend?: 'composite' | 'add'
  /**
   * Where the panel goes while its content asks for FOCUS: front and centre
   * by default (straight ahead, a little low, 0.75 m). Content asks by dispatching a `panelfocus` event on its SVG
   * with `detail: { focus: boolean }` (an inventory dock does as it opens and
   * closes); the panel comes here, enlarged by `focusScale`, always revealed,
   * and goes back to its anchor when focus ends. Content that keeps its focus
   * also marks its SVG `data-focus="true"` while it has it, so a panel made
   * later (entering or leaving a headset rebuilds them) starts focused: an
   * event is missed by a panel that did not exist yet.
   */
  focusAnchor?: AnchorPreset | AnchorSpec
  /** How much bigger a focused panel is drawn. Default 1.9. */
  focusScale?: number
  /**
   * Where it goes in the FLAT view, in place of `anchor` (with `presence:
   * 'both'`): the shoulder a headset turns to is off a monitor's edge, so a
   * panel pinned there in VR names a place in view flat (e.g. up and left in
   * the `face` frame).
   */
  flatAnchor?: AnchorPreset | AnchorSpec
  /**
   * Where it goes in the FLAT view in SCREEN terms, which wins over
   * `flatAnchor`: pinned to the view's edges like an `anchorLayout` item, in
   * pixels, a fraction of that axis (`'5%'`), or of the shorter side
   * (`'3vmin'`), with an anchor point on the panel (default its top left).
   * `height` sets its size on screen the same way (default: its `width` in
   * metres at `distance`). Square to the screen, re-solved every frame, so a
   * resize or a different shape of screen keeps it where you put it. Degrees
   * are for a headset, where the panel is around you; a monitor is a rectangle.
   */
  screenAnchor?: ScreenAnchor
  /**
   * Which LAYER it is drawn and picked in. `'world'` (default): in the scene
   * like anything else, so a nearer wall hides it and takes the press. `'ui'`:
   * over the whole world, and pressed first (what used to be a page overlay:
   * the corner controls, the scene panel, the loadout). `'modal'`: over even
   * the ui (pause, death, a dialog). Drawn AND picked in that order, because a
   * dialog drawn in front of a hill that the pointer still hits behind it is
   * worse than one honestly buried (see b3d-svg-plane).
   */
  layer?: PanelLayer
  /** Placeholder title (ignored if `svg`/`url` is supplied). */
  title?: string
  /**
   * `false`: ignore `panelfocus` from its content (stay where it is placed).
   * Default true.
   */
  focusable?: boolean
  /**
   * Its button on the scene's system bar (an `svgIcons` name), for a panel
   * whose anchor is `'system-bar'`: the button opens it under the bar.
   */
  icon?: string
  /**
   * A system panel wears the settings panel's title bar (move, its `title`,
   * ×) unless this is `'none'`, for content with chrome of its own.
   */
  chrome?: 'none'
  /**
   * A system panel: `false` lets it stay open beside other system panels
   * (an app's main chrome: tools, properties). Default true, one at a time
   * (an inventory, a journal).
   */
  exclusive?: boolean
  /** A system panel: open when the scene starts. */
  open?: boolean
  /**
   * In a headset, drawn as its header at the edge of the view while it would
   * be out of view (see [edge-tab](?edge-tab.ts)). `title` and `icon` default
   * to the panel's; a tap brings it to where you are looking unless
   * `handleTap` says otherwise.
   */
  edgeTab?: { title?: string; icon?: string; handleTap?: () => void }
  /**
   * Where it goes when brought to your gaze (a tap on its edge tab, or
   * opening out of view), given where you look: its middle's angles in its
   * frame. The host keeps it clear of what it would hide behind (the bar).
   */
  gazeSeat?: (aim: { azimuthDeg: number; elevationDeg: number }) => {
    azimuthDeg: number
    elevationDeg: number
  }
  /** Custom panel SVG element (live/dynamic content). */
  svg?: SVGSVGElement
  /** Or fetch a static SVG from this URL (e.g. a reticle). */
  url?: string
  /** Plane aspect (height/width) when using `url` (no element to measure). 1. */
  aspect?: number
  /** Panel width in metres (height follows the aspect). Default 0.26. */
  width?: number
  /**
   * UI SIZE: drawn `widthDeg` wide in view at any distance, as text on a
   * screen is, so a name over someone far off is as readable as one close
   * by (a comic's speech balloons do not shrink with distance). Its anchor
   * says where; `pin` which point of it sits there: `'centre'` (default) or
   * `'bottom'` (it grows upward, clear of a head). `width` is then only the
   * shape's starting size.
   */
  viewSize?: { widthDeg: number; pin?: 'centre' | 'bottom' }
  /**
   * IN ORDER with the other panels of its layer, in a headset as on a
   * screen: `'rank'` (the newest and the last pressed in front, a hair
   * nearer and drawn later, the same for both eyes) or `'top'`, always in
   * front of the ranked ones (the system bar). A screen panel
   * (`screenAnchor`) is always ranked.
   */
  stack?: 'rank' | 'top'
  /**
   * Content that grows or shrinks keeps its TOP edge where it was placed
   * (it grows downward), instead of growing about its centre. A panel under
   * a bar uses it, or growing content climbed over the bar.
   */
  keepTop?: boolean
  /** A person moved it (a drag let go, flat or in a headset). */
  handleMoved?: () => void
  /** Called on every press that lands on the panel (a press on it is the
   * panel you are using: `<tosi-b3d>` gives it the keyboard and pad focus). */
  handlePress?: () => void
  /**
   * Texture resolution in pixels (square). Default 384, which suits a
   * reticle, the job frame panels were first built for. A MENU wants more:
   * a ~1100 device-px panel on a 2× display at 384 upscales text ~2.9× and
   * reads soft (tosijs-3d#92). Costs VRAM as the square, so ask for what the
   * panel's on-screen size needs.
   */
  resolution?: number
}

// Angular presets measured from the mean-eye point, all at the same comfortable
// distance (≈ the overhead menu's). Placed in the RIG frame so they're stable
// regardless of standing/sitting and don't chase the live head pose.
const PANEL_DISTANCE = 1.4

const PRESETS: Record<AnchorPreset, AnchorSpec> = {
  // Not a rig spot: a `<tosi-b3d>` puts a system-bar panel under its system
  // bar. This is only where one lands if mounted as a pin by something else.
  'system-bar': {
    azimuthDeg: 0,
    elevationDeg: 40,
    distance: PANEL_DISTANCE,
  },
  // Quick access: 45° down (faces up at you — the opposite tilt of the overhead).
  waist: {
    azimuthDeg: 0,
    elevationDeg: -45,
    distance: PANEL_DISTANCE,
    revealStartDeg: 38,
    revealFullDeg: 16,
  },
  // Inventory: 45° up, 60° to the side.
  'left-shoulder': {
    azimuthDeg: -60,
    elevationDeg: 45,
    distance: PANEL_DISTANCE,
    revealStartDeg: 44,
    revealFullDeg: 22,
  },
  'right-shoulder': {
    azimuthDeg: 60,
    elevationDeg: 45,
    distance: PANEL_DISTANCE,
    revealStartDeg: 44,
    revealFullDeg: 22,
  },
  // Overhead/global menu: 60° up.
  overhead: {
    azimuthDeg: 0,
    elevationDeg: 60,
    distance: PANEL_DISTANCE,
    revealStartDeg: 90,
    revealFullDeg: 90,
  },
  // Watch-style, on a hand frame: sat on the back of the wrist (grip space: +Z
  // points up the forearm toward the wrist, +Y out the back of the hand), facing
  // up so you turn your wrist to read it. Starting offsets — tune in-visor.
  wrist: {
    position: [0, 0.04, -0.06],
    focus: [0, 0.5, -0.06],
    rollDeg: 180, // grip space lands it upside down without this
    revealStartDeg: 55,
    revealFullDeg: 30,
  },
}

// Eye frame origin (the head). Presets place by angle from here and face it.
const DEFAULT_FOCUS: [number, number, number] = [0, 0, 0]

/** A simple titled placeholder panel SVG (rounded card + centred label). */
export function placeholderPanelSvg(
  title: string,
  w = 320,
  h = 200
): SVGSVGElement {
  const NS = 'http://www.w3.org/2000/svg'
  const svg = document.createElementNS(NS, 'svg')
  svg.setAttribute('viewBox', `0 0 ${w} ${h}`)
  svg.setAttribute('width', String(w))
  svg.setAttribute('height', String(h))
  const rect = document.createElementNS(NS, 'rect')
  rect.setAttribute('x', '0')
  rect.setAttribute('y', '0')
  rect.setAttribute('width', String(w))
  rect.setAttribute('height', String(h))
  rect.setAttribute('rx', '18')
  rect.setAttribute('fill', 'rgba(18,22,31,0.82)')
  svg.appendChild(rect)
  // The outline every panel wears. (It once had no border because a thin
  // stroke aliased at a distance; the shared rim is drawn heavier for that.)
  svg.appendChild(panelRim(w, h, 18))
  const text = document.createElementNS(NS, 'text')
  text.setAttribute('x', String(w / 2))
  text.setAttribute('y', String(h / 2))
  text.setAttribute('text-anchor', 'middle')
  text.setAttribute('dominant-baseline', 'middle')
  text.setAttribute('fill', '#cfe0ff')
  text.setAttribute('font-size', '34')
  text.setAttribute('font-family', 'system-ui, sans-serif')
  text.textContent = title
  svg.appendChild(text)
  return svg as SVGSVGElement
}

/**
 * Make a glow layer bloom a mesh only as much as the mesh is actually visible.
 *
 * **Babylon's glow ignores opacity.** Its default emissive pick never reads
 * `mesh.visibility`, and it passes `material.alpha` through without weighting the
 * colour by it. So a full-screen emissive quad at 30% alpha (a fade-to-white
 * curtain on the way in) blooms at FULL strength, and the frame goes white while
 * the quad itself is barely there. Measured in manta-recon (board #2742): the
 * curtain at alpha 0.3 is a dim wash without glow, and with glow the background
 * goes white, the carrier washes out and the planet bleaches. The same rule is
 * why an emissive mesh hidden with `visibility = 0` still glowed.
 *
 * This installs an emissive selector that scales the colour by
 * `material.alpha × mesh.visibility`. It keeps Babylon's emissive-texture level
 * and `emissiveIntensity`, so an opaque, fully visible mesh glows exactly as before.
 * `<tosi-b3d>` applies it to the glow layer it builds; call it yourself on one you
 * build.
 */
export function opacityWeightedGlow(layer: BABYLON.GlowLayer): void {
  layer.customEmissiveColorSelector = (mesh, _subMesh, material, result) => {
    const m = material as any
    const e = m?.emissiveColor as BABYLON.Color3 | undefined
    if (!e) {
      result.copyFrom(layer.neutralColor)
      return
    }
    const alpha = m.alpha ?? 1
    const k =
      (m.emissiveTexture?.level ?? 1) *
      (m.emissiveIntensity ?? 1) *
      alpha *
      (mesh.visibility ?? 1)
    result.set(e.r * k, e.g * k, e.b * k, alpha)
  }
}

/**
 * Keep a mesh out of every glow layer in the scene.
 *
 * A glow layer `<tosi-b3d>` builds weights glow by opacity (`opacityWeightedGlow`),
 * so a mesh hidden with `visibility = 0` no longer glows there. A plain Babylon
 * `GlowLayer` ignores `mesh.visibility` entirely, so under one of those an emissive
 * mesh whose visibility you animate (a gaze-revealed panel, a fading fragment) still
 * has to opt out of glow or it cannot actually hide. Exclusion is also right for
 * things that are emissive but are not light sources, like UI plaques.
 */
export function excludeFromGlow(
  scene: BABYLON.Scene,
  mesh: BABYLON.AbstractMesh
): void {
  for (const layer of scene.effectLayers ?? []) {
    if (layer.getClassName() === 'GlowLayer') {
      ;(layer as BABYLON.GlowLayer).addExcludedMesh(mesh as BABYLON.Mesh)
    }
  }
}

/**
 * The spec for ONE presentation of a panel that exists in both. Flat, a
 * `flatAnchor` stands in for the anchor and the screen pins apply; in a
 * headset the screen pins do NOT (there is no screen to pin to: they put the
 * loadout a metre ahead, sized from the flat canvas, instead of on your
 * shoulder, found by the 0.10.6 review). One rule, used by every attach site.
 */
export function presentationSpec(
  spec: FramePanelSpec,
  flat: boolean
): FramePanelSpec {
  if (flat)
    return spec.flatAnchor != null ? { ...spec, anchor: spec.flatAnchor } : spec
  // Layers apply in a headset too: B3d puts its controller rays' picks in
  // layer order (pickLayersFirst in tosi-b3d).
  return spec.screenAnchor != null ? { ...spec, screenAnchor: undefined } : spec
}

/**
 * Mount a panel on a frame node. Call `update()` each XR frame (drives the gaze
 * reveal from the camera) and `dispose()` to tear down. Returns those handles.
 */
/**
 * The last press on any frame panel of a scene: where it landed (world) and
 * on which frame. A ring opened by a press and hold on a panel in a headset
 * is drawn there.
 */
export const panelPresses = new WeakMap<
  BABYLON.Scene,
  { point: BABYLON.Vector3; frame: number }
>()

export function attachFramePanel(
  scene: BABYLON.Scene,
  cam: BABYLON.TargetCamera,
  frame: BABYLON.TransformNode,
  spec: FramePanelSpec
): {
  update: (ctx?: { firstPerson?: boolean }) => void
  dispose: () => void
  /** The plane itself — so a consumer never has to find it by diffing the
   * frame's children around the call (tosijs-3d#92). */
  readonly mesh: BABYLON.Mesh
  /** The mesh actually DRAWN: `mesh` itself, or its copy in a panel layer
   * (what a popup hangs from, which must be in the same scene). */
  readonly drawn: BABYLON.Mesh
  /** Its SVG (null for a `url` panel). `panelfocus` on it brings it front and centre. */
  readonly el: SVGSVGElement | null
  /**
   * Show other content on the same plane: the texture keeps the old picture
   * until the new one is drawn, so nothing blinks, and the next press goes to
   * the new content. A gesture already in the old content ends there. Its
   * size can differ (the plane scales, as it does for content that grows).
   * Nothing for a `url` panel.
   */
  setSvg: (next: SVGSVGElement) => void
  /** Last computed gaze state. Exposed for `addDebugSource` — in a headset this is
   * the ONLY way to see why a panel is (or isn't) revealing. */
  readonly debug: {
    reveal: number
    cosine: number
    distance: number
    updates: number
    camera: string
  }
  /**
   * Where a point of its SVG (viewBox units) is on the page, in client
   * pixels: what a test, or Haltija, clicks to press it as a person would
   * (#113). Through the drawn plane, so a drag, a scale and the camera are all
   * in it. Null when it is not shown, or in a headset (no page to click).
   */
  toClient: (x: number, y: number) => { x: number; y: number } | null
  /**
   * Move it: the given fields go into its anchor (its own, not a named
   * preset's) and it is placed there now.
   */
  /**
   * Move it (and, given `size`, draw it that many times the size it was
   * attached at), in place: the same plane and texture, so nothing blinks.
   */
  setAnchor: (next: Partial<AnchorSpec>, size?: number) => void
  /** Drawn as its header at the edge of the view (`edgeTab`), this frame. */
  readonly folded: boolean
  /** That header's plane (with `edgeTab`), shown while `folded`. */
  readonly tab: BABYLON.Mesh | null
} {
  const anchor: AnchorSpec =
    typeof spec.anchor === 'string' ? PRESETS[spec.anchor] : spec.anchor
  const startDeg = anchor.revealStartDeg ?? 50
  const fullDeg = anchor.revealFullDeg ?? 25
  const cosStart = Math.cos(startDeg * DEG)
  const cosFull = Math.cos(fullDeg * DEG)
  const alwaysOn = spec.reveal === 'always'

  /** A ranked seat's nearness (see "SEATS TOO"): 1 unless ranked. */
  let seatScale = 1
  /** Its size against the width it was attached at (`setAnchor`'s `size`). */
  let sizeK = 1
  // Resolve position: explicit, or by azimuth/elevation/distance off the focus.
  const resolve = (a: AnchorSpec): [number, number, number] => {
    if (a.position != null) return a.position
    const f = a.focus ?? DEFAULT_FOCUS
    const az = (a.azimuthDeg ?? 0) * DEG
    const el = (a.elevationDeg ?? 0) * DEG
    const d = (a.distance ?? 0.5) * (a === anchor ? seatScale : 1)
    const horiz = d * Math.cos(el)
    return [
      f[0] + horiz * Math.sin(az),
      f[1] + d * Math.sin(el),
      f[2] + horiz * Math.cos(az),
    ]
  }

  // `let`: `setSvg` swaps the content into the same plane and texture.
  let el = spec.svg ?? (spec.url ? null : placeholderPanelSvg(spec.title ?? ''))
  // A panel that rebuilds itself (a section folded) is swapped in here, unless
  // whoever gave it to us (a `<tosi-b3d-panel>`) takes the replacement.
  const adopt = (svg: SVGSVGElement | null) => {
    const p = svg as any
    if (p != null && p.handleReplace == null)
      p.handleReplace = (n: SVGSVGElement) => {
        if (el === svg) swapSvg(n)
      }
  }
  adopt(el)
  const aspect = el
    ? el.viewBox.baseVal.height / el.viewBox.baseVal.width || 1
    : spec.aspect ?? 1
  const width = spec.width ?? 0.26
  // The viewBox it was built at: content that grows (a dock opening) grows
  // the plane by the same ratio, so its units keep their size.
  const baseVb = el
    ? { w: el.viewBox.baseVal.width || 1, h: el.viewBox.baseVal.height || 1 }
    : null

  const plane = BABYLON.MeshBuilder.CreatePlane(
    'frame-panel',
    { width, height: width * aspect, sideOrientation: BABYLON.Mesh.DOUBLESIDE },
    scene
  )
  plane.parent = frame
  // Pointer-pickable, collision-invisible. This panel rides a head/body frame,
  // so in cockpit view it sits right in front of the airframe — and the
  // aircraft's impact sweep crashed on it. See markUiMesh.
  markUiMesh(plane)
  plane.billboardMode = BABYLON.Mesh.BILLBOARDMODE_NONE
  /*
  A LAYERED PANEL (ui, modal) is drawn in a utility layer's scene, which cannot
  hold a child of this scene's frame nodes. So `plane` stays here, invisible,
  riding its frame and doing every bit of placement as before, and `shown`,
  in the layer, takes its world pose each frame (`sync`).
  */
  const layer = spec.layer ?? 'world'
  const drawScene = layer === 'world' ? scene : panelLayerScene(scene, layer)
  const shown =
    layer === 'world'
      ? plane
      : BABYLON.MeshBuilder.CreatePlane(
          'frame-panel',
          {
            width,
            height: width * aspect,
            sideOrientation: BABYLON.Mesh.DOUBLESIDE,
          },
          drawScene
        )
  if (shown === plane) {
    let set = worldPanels.get(scene)
    if (set == null) worldPanels.set(scene, (set = new Set()))
    set.add(plane)
    plane.onDisposeObservable.addOnce(() => set!.delete(plane))
  }
  if (shown !== plane) {
    plane.isVisible = false
    plane.isPickable = false
    shown.rotationQuaternion = new BABYLON.Quaternion()
    markUiMesh(shown)
  }
  const sync = () => {
    if (shown === plane) return
    freshWorldMatrix(plane)
    plane
      .getWorldMatrix()
      .decompose(shown.scaling, shown.rotationQuaternion!, shown.position)
    shown.visibility = plane.visibility
  }
  /*
  A LAYERED COPY IS PLACED AGAIN JUST BEFORE THE FRAME IS DRAWN.

  `update()` runs in the XR frame observer, before the scene's own
  before-render work, and that is where a vehicle moves: its chase anchor,
  and the rig and frames riding it, move after the copy was placed. The
  original is parented and so is drawn where it belongs; the copy, in its
  own layer scene, was left a frame of the vehicle's travel behind (most of
  a metre at flying speed), so the system bar jumped about in an aircraft.
  */
  const resync =
    shown === plane
      ? null
      : scene.onBeforeCameraRenderObservable.add(() => sync())
  // Orient to face the focus point (your head), tilted to its height. The
  // panel doesn't rotate after this — the frame carries it (until focus moves
  // it, which places it again).
  //
  // `faceViewer` and not a local atan2: a plane's visible face is local -Z, so
  // aiming +Z at your head shows its BACK, which a double-sided plane renders
  // MIRRORED rather than not at all. This used to do exactly that and cancel it
  // with `tex.uScale = -1`; two wrongs that read correctly are still a trap for
  // the next panel, and the next panel (the world dialog) duly shipped mirrored.
  // Roll goes THROUGH faceViewer, which flips its sense — turning the panel
  // around reverses how a roll reads, so `rollDeg` keeps meaning what it meant.
  // (`rollDeg: 180`, which rights the grip-space anchors, is symmetric and
  // agrees either way — which is exactly why this needed a test rather than an
  // argument.)
  // Where it was placed and how tall it was then (`keepTop`).
  let placed: { pos: BABYLON.Vector3; sy: number } | null = null
  const contentSy = () =>
    el && baseVb ? (el.viewBox.baseVal.height || baseVb.h) / baseVb.h : 1
  const placeAt = (a: AnchorSpec) => {
    const pos = resolve(a)
    const f = a.focus ?? DEFAULT_FOCUS
    plane.position.set(pos[0], pos[1], pos[2])
    placed = { pos: plane.position.clone(), sy: contentSy() }
    // Flat on: oriented as a panel straight ahead of the eye would be.
    const { yaw, pitch, roll } = a.flatOn
      ? faceViewer(
          { x: 0, y: 0, z: 1 },
          { x: 0, y: 0, z: 0 },
          (a.rollDeg ?? 0) * DEG
        )
      : faceViewer(
          { x: pos[0], y: pos[1], z: pos[2] },
          { x: f[0], y: f[1], z: f[2] },
          (a.rollDeg ?? 0) * DEG
        )
    plane.rotationQuaternion = BABYLON.Quaternion.RotationYawPitchRoll(
      yaw,
      pitch + (a.tiltDeg ?? 0) * DEG,
      roll
    )
  }
  placeAt(anchor)
  const focusAnchor: AnchorSpec =
    typeof spec.focusAnchor === 'string'
      ? PRESETS[spec.focusAnchor]
      : spec.focusAnchor ?? { azimuthDeg: 0, elevationDeg: -6, distance: 0.75 }
  const focusScale = spec.focusScale ?? 1.9
  let focused = false
  // A focused panel nearer than the camera's near plane would be clipped away
  // (a flat follow camera's is often a metre): push it out past the plane and
  // scale it by the same ratio, so it looks the same size.
  let pushed = 1
  const focusPlace = (): AnchorSpec => {
    const near = ((scene.activeCamera ?? cam) as BABYLON.Camera).minZ ?? 0
    const d = focusAnchor.distance ?? 0.5
    pushed =
      focusAnchor.position == null && d < near * 1.25 ? (near * 1.25) / d : 1
    // A screen-pinned panel comes to the middle of the SCREEN, square to it:
    // the tilt a focus anchor below eye level gives reads as a mistake on a
    // monitor (Tonio: expand "to a flat pinned position and not the slightly
    // tilted view").
    if (spec.screenAnchor) return { position: [0, 0, d * pushed], flatOn: true }
    return pushed === 1 ? focusAnchor : { ...focusAnchor, distance: d * pushed }
  }
  /*
  UI SIZE (`viewSize`): the scale that makes it `widthDeg` wide seen from the
  camera at its anchor, in its frame's units (a frame may be scaled: a
  headset's frames take the session's world scale). Pinned by its bottom, it
  moves up by half its height, so it grows away from what it labels.
  */
  const viewAt = new BABYLON.Vector3()
  const viewK = (sy: number): number => {
    const vs = spec.viewSize!
    const c = (scene.activeCamera ?? cam) as BABYLON.Camera
    const pw = frame.computeWorldMatrix(true)
    BABYLON.Vector3.TransformCoordinatesToRef(placed!.pos, pw, viewAt)
    const dist = BABYLON.Vector3.Distance(viewAt, c.globalPosition)
    const frameScale =
      BABYLON.Vector3.TransformNormal(BABYLON.Axis.X, pw).length() || 1
    const want = 2 * dist * Math.tan((vs.widthDeg * DEG) / 2)
    const k = want / (width * frameScale)
    if (vs.pin === 'bottom' && plane.rotationQuaternion) {
      const up = BABYLON.Vector3.TransformNormal(
        BABYLON.Vector3.Up(),
        BABYLON.Matrix.FromQuaternionToRef(
          plane.rotationQuaternion,
          BABYLON.Matrix.Identity()
        )
      )
      plane.position
        .copyFrom(placed!.pos)
        .addInPlace(up.scale((k * sy * width * aspect) / 2))
    }
    return k
  }
  // The focused scale, fitted once (see below); cleared on every focus change.
  let fitted: { key: string; k: number } | null = null
  const fit = () => {
    if (!el || !baseVb) return
    const vb = el.viewBox.baseVal
    const sx = (vb.width || baseVb.w) / baseVb.w
    const sy = (vb.height || baseVb.h) / baseVb.h
    let k = focused ? focusScale * pushed : screenK * seatScale * sizeK
    // Focused, it fits the view (90% of it at its distance) rather than being
    // cropped by it: a monitor sees far less than a headset.
    /*
    ONCE PER FOCUS (and per content size), not per frame. The fit reads
    where the panel sits in the camera's view, and a head is never still:
    refitted every frame, a focused panel in a headset swelled and shrank
    with every small head movement. Tonio: "jiggling in scale in vr".
    */
    const c = (scene.activeCamera ?? cam) as BABYLON.Camera
    const fitKey = `${sx}|${sy}|${pushed}`
    if (focused && fitted != null && fitted.key === fitKey) {
      k = fitted.k
    } else if (focused) {
      /*
      Room either side of its centre, less how far off-centre it sits, IN THE
      CAMERA'S VIEW. It used the panel's position in its frame, which is level
      while a follow camera looks down: the panel then sat lower on screen than
      the sum said, and its bottom (the end of the bag list) went off the edge.
      */
      plane.computeWorldMatrix(true)
      const p = BABYLON.Vector3.TransformCoordinates(
        plane.getAbsolutePosition(),
        c.getViewMatrix()
      )
      const d = Math.max(0.01, p.z)
      const eng = scene.getEngine()
      const span = viewSpanAt(c, d, eng.getRenderWidth(), eng.getRenderHeight())
      const halfTall = (span.h / 2) * 0.92
      const halfWide = (span.w / 2) * 0.92
      const tall = 2 * Math.max(0.01, halfTall - Math.abs(p.y))
      const wide = 2 * Math.max(0.01, halfWide - Math.abs(p.x))
      const w = width * sx
      const h = width * aspect * sy
      k = Math.min(k, tall / h, wide / w)
      fitted = { key: fitKey, k }
    }
    if (spec.viewSize != null && !focused && placed != null) {
      k = viewK(sy)
    }
    plane.scaling.x = k * sx
    plane.scaling.y = k * sy
    // Grown since it was placed: down, its top edge held.
    if (
      spec.keepTop &&
      !focused &&
      placed != null &&
      plane.rotationQuaternion
    ) {
      const up = BABYLON.Vector3.TransformNormal(
        BABYLON.Vector3.Up(),
        BABYLON.Matrix.FromQuaternionToRef(
          plane.rotationQuaternion,
          BABYLON.Matrix.Identity()
        )
      )
      const grew = k * (sy - placed.sy) * width * aspect
      plane.position.copyFrom(placed.pos).addInPlace(up.scale(-grew / 2))
    }
  }
  /*
  SCREEN PLACEMENT (flat): solve the panel's rectangle on screen with the
  anchored layout at its current pixel size, then put its centre at that pixel
  on a plane `distance` in front of the eye. The frame is the head-locked
  `face` one (local +x right, +y up, +z ahead), so a pixel is a fixed offset.
  */
  let screenK = 1
  /*
  STACKED, so the panel drawn on top is the panel you press (tosijs-3d#115).
  Every screen panel sat at the same distance, and on a tie Babylon draws the
  LATER mesh on top while a pick keeps the FIRST it finds. So where two
  overlapped, presses went to the one underneath. It surfaced as a panel whose
  content was swapped for something taller: reopened, it was the newest and
  drawn over its neighbour, and every row over the neighbour was dead. Each
  screen panel in a layer now sits a hair nearer than the ones below it (its
  size follows the distance, so nothing moves on screen); the newest is on
  top, and a press brings a panel to the front. The pick follows the depth
  and the drawing follows `alphaIndex`, both from the same rank.
  */
  /*
  SEATS TOO (a headset's system panels, the bar): every one at 1.4 m was
  left to Babylon's per-eye sort by distance to each centre, so overlapping
  panels drew in a different order in each eye and swapped as the head
  moved (z-chasing). Ranked like screen panels, a seat sits a hair nearer
  per rank (scaled with it, so its angles and size hold) and draws by
  `alphaIndex`. The bar is `'top'`: in front of every panel, and pressed
  first where they overlap, however they are moved.
  */
  const stackKey = drawScene
  const ranked = spec.screenAnchor != null || spec.stack != null
  const stacked: StackEntry = {
    raise: () => {},
    top: spec.stack === 'top',
    restack: () => {},
  }
  if (ranked) {
    let stack = screenStacks.get(stackKey)
    if (stack == null) screenStacks.set(stackKey, (stack = []))
    const s = stack
    s.push(stacked)
    settleStack(s)
    stacked.raise = () => {
      const i = s.indexOf(stacked)
      if (i >= 0 && i < s.length - 1) {
        s.splice(i, 1)
        s.push(stacked)
        settleStack(s)
      }
    }
  }
  const stackRank = (): number =>
    ranked ? screenStacks.get(stackKey)?.indexOf(stacked) ?? 0 : 0
  // A seat placed again at its rank (a screen panel reads it every frame).
  if (ranked && spec.screenAnchor == null) {
    stacked.restack = () => {
      const rank = Math.max(0, stackRank())
      seatScale = 1 - Math.min(0.2, STACK_STEP * rank)
      shown.alphaIndex = stacked.top ? TOP_ALPHA + rank : rank
      if (!focused) placeAt(anchor)
      fit()
    }
    stacked.restack()
  }
  // Where it last went on screen, in CSS pixels, for a drag to start from.
  let lastBox: {
    x: number
    y: number
    w: number
    h: number
    W: number
    H: number
  } | null = null
  const placeScreen = () => {
    const sa = spec.screenAnchor
    const c = (scene.activeCamera ?? cam) as BABYLON.Camera
    const canvas = scene.getEngine().getRenderingCanvas()
    if (!sa || !c || !canvas) return
    const W = canvas.clientWidth || scene.getEngine().getRenderWidth()
    const H = canvas.clientHeight || scene.getEngine().getRenderHeight()
    if (!W || !H) return
    const vmin = Math.min(W, H)
    const px = (v: ScreenLength | undefined) =>
      typeof v === 'string' && v.endsWith('vmin')
        ? (parseFloat(v) / 100) * vmin
        : (v as AnchorLength | undefined)
    const rank = Math.max(0, stackRank())
    const d =
      Math.max(sa.distance ?? 1, (c.minZ ?? 0) * 1.25) *
      (1 - Math.min(0.2, STACK_STEP * rank))
    // Drawn in the same order: blended meshes sort by the distance to their
    // CENTRE, which an off-centre panel loses whatever its depth.
    shown.alphaIndex = stacked.top ? TOP_ALPHA + rank : rank
    // Metres per pixel at that distance (the same at every distance, for an
    // orthographic camera).
    const perPx = viewSpanAt(c, d, W, H).h / H
    const vb = el?.viewBox.baseVal
    const sx = el && baseVb ? (vb!.width || baseVb.w) / baseVb.w : 1
    const sy = el && baseVb ? (vb!.height || baseVb.h) / baseVb.h : 1
    const baseW = width * sx
    const baseH = width * aspect * sy
    screenK =
      sa.height != null
        ? (anchorLength(px(sa.height) as AnchorLength, H) * perPx) / baseH
        : 1
    const { boxes } = anchorLayout(
      [
        {
          left: px(sa.left),
          right: px(sa.right),
          top: px(sa.top),
          bottom: px(sa.bottom),
          anchorX: sa.anchorX,
          anchorY: sa.anchorY,
          anchor: sa.anchor,
          width: (baseW * screenK) / perPx,
          height: (baseH * screenK) / perPx,
        },
      ],
      { width: W, height: H }
    )
    const b = boxes[0]
    lastBox = { x: b.x, y: b.y, w: b.width, h: b.height, W, H }
    placeAt({
      position: [
        (b.x + b.width / 2 - W / 2) * perPx,
        (H / 2 - (b.y + b.height / 2)) * perPx,
        d,
      ],
      flatOn: true,
    })
  }
  const onFocus = (e: Event) => {
    focused = !!(e as CustomEvent<{ focus?: boolean }>).detail?.focus
    fitted = null
    placeAt(focused ? focusPlace() : anchor)
    fit()
  }
  // A panel the scene places itself (a system-bar panel, under its bar)
  // does not fly front and centre when its content asks to.
  const focusable = spec.focusable !== false
  if (focusable) el?.addEventListener('panelfocus', onFocus)
  // Content already focused before this panel existed (a session change
  // rebuilt it): start where it is. Without this the dock stayed open on a
  // small, unfocused panel, and its tap-to-open did nothing (it was open).
  if (focusable && el?.getAttribute('data-focus') === 'true')
    onFocus(new CustomEvent('panelfocus', { detail: { focus: true } }))

  const tex = el
    ? new SvgTexture({
        scene: drawScene,
        element: el,
        resolution: spec.resolution ?? 384,
        updateInterval: 400,
        // No dark fringe at its rounded corners (see SvgTexture).
        premultiplied: spec.blend !== 'add',
      })
    : new SvgTexture({
        scene: drawScene,
        url: spec.url,
        resolution: spec.resolution ?? 384,
      })
  /*
  CONTENT THAT CHANGES ITSELF asks to be drawn: a `panelrepaint` event on its
  SVG draws it on the next frame instead of on the texture's 400 ms timer (a
  press repaints at once anyway). A radial menu's highlight does, so its pick
  blink, 1/30 s a step, is seen at all.
  */
  let repaintAsked = false
  const onRepaintAsk = () => {
    if (repaintAsked) return
    repaintAsked = true
    scene.onBeforeRenderObservable.addOnce(() => {
      repaintAsked = false
      tex.render()
    })
  }
  el?.addEventListener('panelrepaint', onRepaintAsk)
  const mat = new BABYLON.StandardMaterial('frame-panel-mat', drawScene)
  mat.backFaceCulling = false
  mat.emissiveTexture = tex.texture
  mat.opacityTexture = tex.texture
  mat.diffuseColor = BABYLON.Color3.Black()
  mat.disableLighting = true
  // Additive for glowing HUD glyphs (reticle): dark pixels add nothing, bright
  // ones glow over the scene; don't occlude. Default composite (alpha-over).
  if (spec.blend === 'add') {
    mat.alphaMode = BABYLON.Constants.ALPHA_ADD
    mat.disableDepthWrite = true
  } else if (el) {
    // Premultiplied blending, SRC + DST(1 - a): not ALPHA_PREMULTIPLIED, whose
    // shader multiplies by alpha again (the texture already has been).
    mat.alphaMode = BABYLON.Constants.ALPHA_SRC_DSTONEMINUSSRCALPHA
  }
  shown.material = mat
  plane.visibility = alwaysOn ? 1 : 0
  // ⚠️ THE GLOW LAYER DOES NOT RESPECT `mesh.visibility` — Babylon's effect-layer code never
  // reads it. And this material is PURE EMISSIVE (black diffuse, lighting off, emissive =
  // the SVG), which is exactly what glow harvests. So a gaze-hidden panel keeps being drawn
  // by the glow pass, BEHIND visibility's back: the reveal computes perfectly and the plate
  // never goes away. It reads as a soft bloom on a monitor (easy to miss) and as a plainly
  // visible floating plaque in a headset. Exclude it — a UI plaque shouldn't bloom anyway.
  excludeFromGlow(drawScene, shown)

  const head = new BABYLON.Vector3()
  const fwd = new BABYLON.Vector3()
  const toAnchor = new BABYLON.Vector3()
  const toSubject = new BABYLON.Vector3()
  const viewMode = spec.view ?? 'both'
  const maxDist = spec.maxDistance ?? Infinity
  const gazeTarget = spec.gazeTarget ?? null
  const gazeOffset = spec.gazeOffset ?? [0, 0, 0]
  const fadeFrom = spec.fadeFrom ?? Infinity
  const fadeTo = spec.fadeTo ?? Infinity
  // `updates` is the load-bearing one: if it doesn't ADVANCE in a session, the
  // reveal isn't broken — it's simply never running, and the panel is stuck at
  // whatever visibility it was born with.
  const debug = {
    reveal: alwaysOn ? 1 : 0,
    cosine: 0,
    distance: 0,
    updates: 0,
    camera: '—',
  }

  /*
  POINTERS, so a panel of controls is a panel you can USE (tosijs-3d#92).

  A `panel3d` SVG exposes `handlePointer(kind, x, y)` in viewBox coordinates,
  and b3d-svg-plane has always routed scene picks into it — mouse, touch and
  XR rays alike, through the one scene pointer observable. This marked its
  plane pickable and routed nothing, so a menu here drew working-looking
  buttons that ignored every click, with no error: the worst failure a menu
  can have. Same routing as b3d-svg-plane: a press must land ON the plane, and
  once pressed the panel owns the gesture until release (so a slider drag
  survives leaving the track).

  A gaze-hidden panel does not take presses: it is not there for the user.

  And REPAINT NOW on a press or release, instead of waiting for the texture's
  400 ms timer. Otherwise a button's pressed state lags by up to that, which
  does not matter for a reticle and matters a lot for a menu. A move repaints
  at most once per frame.
  */
  type Target = {
    handlePointer?: (k: string, x: number, y: number) => void
    gripHit?: (x: number, y: number) => boolean
  } | null
  let target = el as unknown as Target
  // Ends a gesture in progress on the old content (set by the pointer wiring).
  let endGesture = (): void => {}
  /*
  DRAGGED BY ITS TITLE BAR, on screen. A screen-anchored panel whose SVG
  says where its grip is (`gripHit`, from `panel3d({ grip })`) moves with the
  pointer, in pixels, and stays on screen. It writes `left`/`top` into the
  spec's own `screenAnchor`, so a host that hands the same object to the
  next build keeps the spot across a rebuild.
  */
  let screenDrag: { cx: number; cy: number; x: number; y: number } | null = null
  const dragScreen = (e: PointerEvent | undefined) => {
    const sa = spec.screenAnchor
    if (screenDrag == null || sa == null || lastBox == null || e == null) return
    const { w, W, H } = lastBox
    // Keep the bar reachable: at least 48px of it on screen, top never above.
    const left = screenDrag.x + (e.clientX - screenDrag.cx)
    const top = screenDrag.y + (e.clientY - screenDrag.cy)
    draggedAnchors.add(sa)
    sa.left = Math.round(Math.max(48 - w, Math.min(W - 48, left)))
    sa.top = Math.round(Math.max(0, Math.min(H - 32, top)))
    sa.right = sa.bottom = undefined
    sa.anchorX = sa.anchorY = undefined
    sa.anchor = undefined
  }
  /*
  A PRESS ON THE PANEL IS NOT A PRESS ON THE WORLD. Flat, the camera's own
  controls take the same pointer, so dragging a thing across a panel orbited
  the view behind it. Hold the camera's controls for the gesture and give
  them back on release. (A headset's camera has none attached; nothing to do.)
  */
  let held: BABYLON.Camera | null = null
  const holdCamera = () => {
    const c = scene.activeCamera as BABYLON.Camera | null
    if (c && (c.inputs as any)?.attachedToElement) {
      c.detachControl()
      held = c
    }
  }
  const releaseCamera = () => {
    if (held == null) return
    ;(held as any).attachControl(scene.getEngine().getRenderingCanvas(), true)
    held = null
  }
  /*
  DRAGGED BY ITS TITLE BAR, in space (a headset, or any panel not pinned to
  the screen): the panel slides over the sphere it sits on, to where the ray
  points. A point along the ray at the sphere's radius, not the ray's
  direction from your eyes, because the ray starts at your hand (the
  settings panel's drag learnt this; `orbitFromAim`). Only for an anchor of
  its own given by angles: a named preset is shared, and an explicit
  `position` is the author's. It writes the anchor's angles, so a host that
  hands the same anchor to the next open keeps the spot.
  */
  const aimable =
    spec.screenAnchor == null &&
    typeof spec.anchor !== 'string' &&
    anchor.position == null
  let aimDrag = false
  // Where the ray pointed when the bar was grabbed, against the anchor: the
  // panel keeps that offset rather than jumping its centre onto the ray.
  let grab = { az: 0, el: 0 }
  const aimOf = (ray: BABYLON.Ray) => {
    const inv = new BABYLON.Matrix()
    frame.getWorldMatrix().invertToRef(inv)
    const f = anchor.focus ?? DEFAULT_FOCUS
    const o = BABYLON.Vector3.TransformCoordinates(ray.origin, inv)
    const d = BABYLON.Vector3.TransformNormal(ray.direction, inv)
    return orbitFromAim(
      { x: o.x - f[0], y: o.y - f[1], z: o.z - f[2] },
      { x: d.x, y: d.y, z: d.z },
      {
        azimuthDeg: anchor.azimuthDeg ?? 0,
        elevationDeg: anchor.elevationDeg ?? 0,
        radius: anchor.distance ?? 0.5,
      }
    )
  }
  const aimGrab = (ray: BABYLON.Ray) => {
    const a = aimOf(ray)
    grab = {
      az: (anchor.azimuthDeg ?? 0) - a.azimuthDeg,
      el: (anchor.elevationDeg ?? 0) - a.elevationDeg,
    }
  }
  const aimAt = (ray: BABYLON.Ray) => {
    const a = aimOf(ray)
    anchor.azimuthDeg = a.azimuthDeg + grab.az
    anchor.elevationDeg = Math.max(-80, Math.min(80, a.elevationDeg + grab.el))
    placeAt(anchor)
  }
  let pointerObs: BABYLON.Nullable<BABYLON.Observer<BABYLON.PointerInfo>> = null
  let stopWheel = (): void => {}
  // A gesture in progress on the panel (set by the pointer wiring).
  let gesture = () => aimDrag
  if (target != null && typeof target.handlePointer === 'function' && el) {
    scene.constantlyUpdateMeshUnderPointer = true
    const { POINTERDOWN, POINTERUP, POINTERMOVE } = BABYLON.PointerEventTypes
    let pressing = false
    let hovering = false
    gesture = () => pressing || aimDrag
    endGesture = () => {
      if (pressing || hovering) target?.handlePointer?.('leave', 0, 0)
      pressing = false
      hovering = false
    }
    let lastX = 0
    let lastY = 0
    let repaintQueued = false
    const repaint = (now: boolean) => {
      if (now) return tex.render()
      if (repaintQueued) return
      repaintQueued = true
      scene.onAfterRenderObservable.addOnce(() => {
        repaintQueued = false
        tex.render()
      })
    }
    pointerObs = drawScene.onPointerObservable.add((info) => {
      const kind =
        info.type === POINTERDOWN
          ? 'down'
          : info.type === POINTERUP
          ? 'up'
          : info.type === POINTERMOVE
          ? 'move'
          : ''
      if (!kind) return
      const pick = info.pickInfo
      const onPlane =
        !!pick?.hit && pick.pickedMesh === shown && plane.visibility > 0.5
      const uv = onPlane && pick ? pick.getTextureCoordinates() : null
      if (uv) {
        const vb = el!.viewBox.baseVal
        lastX = uv.x * (vb.width || 1)
        lastY = (1 - uv.y) * (vb.height || 1)
      }
      if (screenDrag != null) {
        if (kind === 'move') dragScreen(info.event as PointerEvent)
        else if (kind === 'up') {
          screenDrag = null
          releaseCamera()
          spec.handleMoved?.()
        }
        return
      }
      if (aimDrag) {
        if (kind === 'move') {
          const ray = info.pickInfo?.ray
          if (ray != null) aimAt(ray)
        } else if (kind === 'up') {
          aimDrag = false
          releaseCamera()
          // Let go, it is kept clear of what it would hide (the bar), as
          // one brought to your gaze is.
          const a = {
            azimuthDeg: anchor.azimuthDeg ?? 0,
            elevationDeg: anchor.elevationDeg ?? 0,
          }
          const clear = spec.gazeSeat?.(a)
          if (
            clear != null &&
            (clear.azimuthDeg !== a.azimuthDeg ||
              clear.elevationDeg !== a.elevationDeg)
          ) {
            anchor.azimuthDeg = clear.azimuthDeg
            anchor.elevationDeg = Math.max(
              -80,
              Math.min(80, clear.elevationDeg)
            )
            placeAt(anchor)
          }
          spec.handleMoved?.()
        }
        return
      }
      /*
      WHAT A HEADSET PRESS ON A PANEL DID, to the debug sink (as the bar's
      presses are): a drag by its grip, or a press its content was given.
      Typing in a headset broke on a device while every emulated press
      landed, and nothing said which way a real one went. Rare, and only in
      a session with the sink set.
      */
      const trace = (path: string) => {
        if (scene.activeCamera?.getClassName?.() !== 'WebXRCamera') return
        sendDebug('xr-panel', {
          kind,
          path,
          x: Math.round(lastX),
          y: Math.round(lastY),
        })
      }
      if (kind === 'down') {
        if (!uv) return
        if (pick?.pickedPoint)
          panelPresses.set(scene, {
            point: pick.pickedPoint.clone(),
            frame: scene.getFrameId(),
          })
        spec.handlePress?.()
        const ev = info.event as PointerEvent | undefined
        if (
          spec.screenAnchor != null &&
          !focused &&
          lastBox != null &&
          ev != null &&
          target!.gripHit?.(lastX, lastY)
        ) {
          stacked.raise()
          screenDrag = {
            cx: ev.clientX,
            cy: ev.clientY,
            x: lastBox.x,
            y: lastBox.y,
          }
          holdCamera()
          ev.preventDefault?.()
          claimPointer(ev as unknown as Event)
          target!.handlePointer!('leave', 0, 0)
          trace('screen-drag')
          return
        }
        const pressRay = info.pickInfo?.ray
        if (
          aimable &&
          !focused &&
          pressRay != null &&
          target!.gripHit?.(lastX, lastY)
        ) {
          aimGrab(pressRay)
          aimDrag = true
          stacked.raise()
          holdCamera()
          ;(info.event as PointerEvent | undefined)?.preventDefault?.()
          claimPointer(info.event as unknown as Event)
          target!.handlePointer!('leave', 0, 0)
          trace('grip-drag')
          return
        }
        pressing = true
        stacked.raise()
        holdCamera()
        /*
        THE PANEL HAS THIS PRESS, so the game does not also get it. The
        biped's controls read MOUSE events (Mouse0 is the A button, a jump),
        so every press on the loadout also jumped, or worse with a weapon up.
        Cancelling the pointerdown is the web's own rule for this: the browser
        then sends no compatibility mousedown/mouseup for it, while the scene's
        pointer picking (pointer events) carries on.
        */
        ;(info.event as PointerEvent | undefined)?.preventDefault?.()
        // …and say so: Babylon cancels every canvas press itself, so being
        // cancelled cannot tell a panel's press from a press on the world.
        claimPointer(info.event as unknown as Event)
        target!.handlePointer!('down', lastX, lastY)
        trace('press')
        repaint(true)
      } else if (kind === 'move') {
        if (pressing || uv) {
          hovering = true
          target!.handlePointer!('move', lastX, lastY)
          repaint(false)
        } else if (hovering) {
          // Off the plane: clear the hover, or a highlighted row stays lit.
          hovering = false
          target!.handlePointer!('leave', 0, 0)
          repaint(false)
        }
      } else if (pressing) {
        pressing = false
        releaseCamera()
        target!.handlePointer!('up', lastX, lastY)
        trace('press')
        repaint(true)
      }
    })
    /*
    THE WHEEL OVER A PANEL IS THE PANEL'S (tosijs-3d#114). The camera's own
    wheel input listens on the canvas, so a wheel over a scrolling list zoomed
    the scene behind it while drag-scroll worked. Caught on the canvas's
    parent in the capture phase, which runs before anything on the canvas
    itself: if the pointer is on this panel (the nearest thing in its layer),
    the panel scrolls, and the camera never sees it. A panel that cannot
    scroll still swallows it: the pointer is plainly on the UI. Trackpad
    two-finger scroll arrives as the same event.
    */
    const canvas = scene.getEngine().getRenderingCanvas()
    const wheelHost = canvas?.parentElement ?? canvas
    const scrollTarget = () =>
      el as unknown as { scrollBy?: (dy: number) => void }
    const onWheel = (e: WheelEvent) => {
      if (canvas == null || plane.visibility <= 0.5) return
      const r = canvas.getBoundingClientRect()
      const pick = drawScene.pick(e.clientX - r.left, e.clientY - r.top)
      if (!pick?.hit || pick.pickedMesh !== shown) return
      e.preventDefault()
      e.stopPropagation()
      const vb = el!.viewBox.baseVal
      // Viewbox units per CSS pixel, where the panel says how big it is drawn.
      const perPx =
        lastBox != null && lastBox.h > 0 ? (vb.height || 1) / lastBox.h : 1
      const px =
        e.deltaMode === 1
          ? e.deltaY * 16
          : e.deltaMode === 2
          ? e.deltaY * r.height
          : e.deltaY
      if (typeof scrollTarget().scrollBy === 'function') {
        scrollTarget().scrollBy!(px * perPx)
        repaint(false)
      }
    }
    wheelHost?.addEventListener('wheel', onWheel, {
      capture: true,
      passive: false,
    })
    stopWheel = () =>
      wheelHost?.removeEventListener('wheel', onWheel, { capture: true })
  }

  /*
  OUT OF VIEW, A HEADER AT THE EDGE (`edgeTab`, in a session only). Hidden
  with `setEnabled`, so the popups hanging from it go too. Never in the middle
  of a gesture on it: a drag carries it out of view and it folds on release.
  */
  const bringHere = () => {
    const c = scene.activeCamera
    if (c == null) return
    const ahead = c.getDirection(
      new BABYLON.Vector3(0, 0, scene.useRightHandedSystem ? -1 : 1)
    )
    const aim = aimOf(new BABYLON.Ray(c.globalPosition.clone(), ahead, 100))
    const a = spec.gazeSeat?.(aim) ?? aim
    anchor.azimuthDeg = a.azimuthDeg
    anchor.elevationDeg = Math.max(-80, Math.min(80, a.elevationDeg))
    placeAt(anchor)
  }
  const edge =
    spec.edgeTab != null
      ? attachEdgeTab(scene, {
          title: spec.edgeTab.title ?? spec.title,
          icon: spec.edgeTab.icon ?? spec.icon,
          drawScene,
          handleTap:
            spec.edgeTab.handleTap ?? (aimable ? bringHere : undefined),
        })
      : null
  let tabbed = false
  /*
  A PANEL NEVER OPENS OUT OF VIEW. Opened while its place is off to the side
  (from a ring summoned after a skewed reseat, say), it comes into view
  instead of opening as a tab you then have to find. Not one whose tab does
  something else (`edgeTab.handleTap`): it keeps its place.

  BY THE LEAST TURN, NOT TO YOUR GAZE. A HUD seated low in the view, opened
  while you looked a little up (entering a session before the scene had
  loaded), came to the middle of the view and the gaze seat put it just
  under the bar, where it stayed. Turned in only as far as it must, it opens
  at the bottom of what you see. Only one that cannot fit (behind you, or
  bigger than the view) comes to your gaze. The margin is a little more than
  a tab needs to open, since the turn is worked out in the head's tangents.
  Across first, then measured again for up or down: far to the side a
  panel's vertical tangents are stretched, and turned in both at once it
  went far higher than it needed to.
  */
  const comesToGaze = aimable && spec.edgeTab?.handleTap == null
  const turnIntoView = (): boolean => {
    if (edge == null) return false
    for (const axis of ['azimuthDeg', 'elevationDeg'] as const) {
      const turn = edge.intoView(EDGE_TAB_MARGIN * 1.5)
      if (turn == null) return false
      const a = {
        azimuthDeg: anchor.azimuthDeg ?? 0,
        elevationDeg: anchor.elevationDeg ?? 0,
      }
      a[axis] += turn[axis]
      const s = spec.gazeSeat?.(a) ?? a
      anchor.azimuthDeg = s.azimuthDeg
      anchor.elevationDeg = Math.max(-80, Math.min(80, s.elevationDeg))
      placeAt(anchor)
      edge.update(plane)
    }
    return true
  }
  let seenOpen = false
  const edgeCheck = () => {
    if (edge == null) return
    const c = scene.activeCamera as BABYLON.Camera | null
    const xr = c?.getClassName() === 'WebXRCamera'
    let now = false
    if (xr && !focused && !gesture() && plane.visibility > 0.5) {
      now = edge.update(plane)
      if (now && !seenOpen && comesToGaze) {
        const turned = turnIntoView()
        if (turned) now = edge.update(plane)
        if (!turned || now) {
          bringHere()
          now = edge.update(plane)
        }
      }
      seenOpen = true
    } else edge.hide()
    if (now !== tabbed) {
      tabbed = now
      shown.setEnabled(!now)
    }
  }

  // Where it goes and how visible, this frame (the layered copy follows in sync).
  const place = (ctx?: { firstPerson?: boolean }) => {
    placeShown(ctx)
    edgeCheck()
  }
  const placeShown = (ctx?: { firstPerson?: boolean }) => {
    debug.updates++
    if (spec.screenAnchor && !focused) placeScreen()
    fit()
    // Focused content is in front of you because you asked for it.
    if (focused) {
      plane.visibility = 1
      debug.reveal = 1
      return
    }
    const fp = ctx?.firstPerson ?? true
    if ((viewMode === 'first' && !fp) || (viewMode === 'third' && fp)) {
      plane.visibility = 0
      debug.reveal = 0
      return
    }
    if (alwaysOn) {
      plane.visibility = 1
      debug.reveal = 1
      return
    }
    // Gaze-reveal off whatever camera is currently rendering — the flat orbit/
    // follow camera on a monitor, the headset camera in a session. This is what
    // lets frame panels (nameplates, HUD) work in NON-VR too, not just XR.
    const active = (scene.activeCamera as BABYLON.TargetCamera) ?? cam
    head.copyFrom(active.globalPosition)
    active.getDirectionToRef(XR_FORWARD, fwd)
    plane.getAbsolutePosition().subtractToRef(head, toAnchor)
    // Aim the cone at the SUBJECT (the NPC), not at the plate hovering above their head —
    // otherwise looking straight at someone doesn't reveal their name, and the only way to
    // fix THAT is a cone so wide it never hides anything. Distance is still measured to the
    // panel, which is what "how far away is this label" actually means.
    if (gazeTarget != null) {
      gazeTarget.getAbsolutePosition().subtractToRef(head, toSubject)
      toSubject.x += gazeOffset[0]
      toSubject.y += gazeOffset[1]
      toSubject.z += gazeOffset[2]
    } else {
      toSubject.copyFrom(toAnchor)
    }
    let v = gazeReveal(fwd, toSubject, cosStart, cosFull)

    // Soft distance falloff — fade, never cliff.
    const dist = toAnchor.length()
    if (v > 0 && dist > fadeFrom && fadeTo > fadeFrom) {
      v *= Math.max(0, 1 - (dist - fadeFrom) / (fadeTo - fadeFrom))
    }
    plane.visibility = dist > maxDist ? 0 : v

    debug.reveal = plane.visibility
    debug.camera = active.getClassName()
    debug.distance = dist
    const fl = fwd.length() || 1
    const sl = toSubject.length() || 1
    debug.cosine = BABYLON.Vector3.Dot(fwd, toSubject) / (fl * sl)
  }

  function swapSvg(next: SVGSVGElement) {
    if (el == null || next === el) return
    endGesture()
    /*
    THE OLD CONTENT'S MENU GOES WITH IT. A select's list is kept on its
    panel's root (`__anchored`, widgets3d's `showPopup`), which is how a panel
    allows one at a time. Swapped out with it still open, the list stayed in
    the scene at its old offset from the plane (off screen once the new
    content changed the panel's height, out of reach of its own close) and
    the new root knew nothing of it, so the select opened a second.
    */
    const old = el as unknown as { __anchored?: { close: () => void } }
    old.__anchored?.close()
    old.__anchored = undefined
    el.removeEventListener('panelfocus', onFocus)
    el.removeEventListener('panelrepaint', onRepaintAsk)
    el = next
    el.addEventListener('panelrepaint', onRepaintAsk)
    adopt(next)
    target = next as unknown as Target
    if (focusable) el.addEventListener('panelfocus', onFocus)
    // The texture keeps the old picture until the new one is drawn.
    tex.setElement(next)
  }
  return {
    debug,
    mesh: plane,
    drawn: shown,
    // Its SVG (null for a `url` panel): send it `panelfocus` to bring the
    // panel front and centre, as the scene's VR toolbar does.
    get el() {
      return el
    },
    setSvg: swapSvg,
    setAnchor(next: Partial<AnchorSpec>, size?: number) {
      if (typeof spec.anchor === 'string') return
      if (size != null && size > 0) sizeK = size
      Object.assign(anchor, next)
      if (!focused) placeAt(anchor)
      fit()
    },
    get folded() {
      return tabbed
    },
    tab: edge?.mesh ?? null,
    // `ctx.firstPerson` is the active camera view (fpv/cockpit vs chase), so a
    // panel can be limited to one. Defaults to visible if no context is given.
    update(ctx?: { firstPerson?: boolean }) {
      place(ctx)
      sync()
    },
    toClient(x: number, y: number) {
      const canvas = scene.getEngine().getRenderingCanvas()
      const c = scene.activeCamera
      if (el == null || canvas == null || c == null) return null
      if (plane.visibility <= 0.5) return null
      if ((c as any).getClassName?.() === 'WebXRCamera') return null
      const vb = el.viewBox.baseVal
      // The plane is built at its first viewBox and grows by scaling, so a
      // viewBox fraction is a fraction of the built plane.
      const u = x / (vb.width || 1)
      const v = y / (vb.height || 1)
      const local = new BABYLON.Vector3(
        (u - 0.5) * width,
        (0.5 - v) * width * aspect,
        0
      )
      sync()
      shown.computeWorldMatrix(true)
      const world = BABYLON.Vector3.TransformCoordinates(
        local,
        shown.getWorldMatrix()
      )
      const e = scene.getEngine()
      const p = BABYLON.Vector3.Project(
        world,
        BABYLON.Matrix.IdentityReadOnly,
        scene.getTransformMatrix(),
        c.viewport.toGlobal(e.getRenderWidth(), e.getRenderHeight())
      )
      const r = canvas.getBoundingClientRect()
      const k = r.width / (e.getRenderWidth() || 1)
      return { x: r.left + p.x * k, y: r.top + p.y * k }
    },
    dispose() {
      if (resync != null) scene.onBeforeCameraRenderObservable.remove(resync)
      edge?.dispose()
      releaseCamera()
      el?.removeEventListener('panelfocus', onFocus)
      el?.removeEventListener('panelrepaint', onRepaintAsk)
      if (pointerObs != null) drawScene.onPointerObservable.remove(pointerObs)
      stopWheel()
      const stack = screenStacks.get(stackKey)
      if (stack != null) {
        const i = stack.indexOf(stacked)
        if (i >= 0) {
          stack.splice(i, 1)
          settleStack(stack)
        }
      }
      tex.dispose()
      mat.dispose()
      if (shown !== plane) shown.dispose()
      plane.dispose()
    },
  }
}
