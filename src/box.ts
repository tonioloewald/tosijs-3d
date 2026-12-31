/*#
# box

The **flow `box`** — the first-class SVG UI container built on [[flow-layout]]. A
`box` paints its children (blocks + inline items + wrapped text) to an SVG `<g>`,
gives itself a background / border, **resizes** (re-flowing text and inline wrap),
and becomes a **scroll region** when its content outgrows a fixed height. It
renders identically as a DOM node and — via `.el.outerHTML` — on a 3D texture
([[svg-icons|iconGlyph]] children bake explicit colours for exactly that), so one
surface serves flat and VR.

Input is coordinate-based: one `handlePointer(kind, x, y)` for mouse, touch and a VR
ray alike, plus `focusMove` / `focusActivate` for D-pad and keyboard traversal. Menus
and floating panels live on a [[surface]], which holds a box.

## Demo — the same box in the DOM and on a 3D texture

```js
import { b3d, b3dLight, panelScene, ui } from 'tosijs-3d'
const { box, textBlock, button, svgPoint } = ui
import { svgElements, elements } from 'tosijs'

const { svg } = svgElements
const { div } = elements
const W = 240

const readout = div(
  { style: 'margin:6px 16px 16px;color:#8ea;font:13px system-ui' },
  'Activate a button: click it, arrow-key + Enter, or click the 3D panel.'
)
const act = (label) => () => {
  readout.textContent = 'Activated: ' + label
}

const makePanel = () => {
  // No `height` → the box HUGS its content; the svg takes the measured height,
  // so there's no dead space below the last button.
  const p = box(
    { width: W, padding: 14, gap: 10, background: '#161a22', border: '#2a3140', radius: 12 },
    textBlock('Flow box', { font: { size: 18, weight: 600 }, color: '#e6e6e6' }),
    textBlock(
      'Blocks stack, text wraps, buttons flow and focus — one surface, DOM and 3D.',
      { font: { size: 13 }, color: '#9fb0c3' }
    ),
    button('Talk', { handleActivate: act('Talk') }),
    button('Trade', { handleActivate: act('Trade') }),
    button('Leave', { handleActivate: act('Leave') })
  )
  p.focusMove(1, 0) // focus the first button so the ring shows
  return p
}

// ONE panel, shown in the DOM AND textured on the plane (SvgTexture clones the
// live element each frame), so DOM and 3D stay in sync — a click or arrow-key in
// either view drives the same box.
const panel = makePanel()
const H = panel.contentHeight
const svgEl = svg({ viewBox: `0 0 ${W} ${H}`, width: W, height: H }, panel.el)
svgEl.setAttribute('tabindex', '0')
const toBox = (e) => {
  // svgPoint, not rect arithmetic: the viewBox is letterboxed when the
  // container's aspect ratio differs, and a linear map drifts as it's resized.
  const p = svgPoint(svgEl, e.clientX, e.clientY)
  return [p.x, p.y]
}
svgEl.addEventListener('pointerdown', (e) => panel.handlePointer('down', ...toBox(e)))
svgEl.addEventListener('pointerup', (e) => panel.handlePointer('up', ...toBox(e)))
svgEl.addEventListener('keydown', (e) => {
  const m = { ArrowRight: [1, 0], ArrowLeft: [-1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }
  if (m[e.key]) { panel.focusMove(...m[e.key]); e.preventDefault() }
  else if (e.key === 'Enter' || e.key === ' ') { panel.focusActivate(); e.preventDefault() }
})

// 3D side — panelScene packages the plane + camera + pick routing (uv → box
// coords → the SAME panel's handlePointer, the path a VR ray takes), with the
// camera yielding during panel presses and off-plane releases ending gestures.
const { plane, sceneCreated } = panelScene({ svg: svgEl, target: panel })

const scene = b3d(
  {
    xrPassthrough: 'on',
    // No fixed size: b3d's :host is already display:block / height:100%, so it
    // CLEAVES TO ITS CONTAINER. Pinning it to px means the resize path is never
    // exercised, which is exactly how resize bugs survive to production.
    style: 'border-radius:8px;overflow:hidden',
    sceneCreated,
  },
  b3dLight({ intensity: 1 }),
  plane
)

preview.append(
  div(
    { style: 'display:flex;flex-direction:column;height:100%;background:#0c0e14' },
    div(
      { style: 'display:flex;gap:24px;flex:1;min-height:0;padding:16px 16px 4px' },
      div({ style: 'color:#9ab;font:12px system-ui;display:flex;flex-direction:column;gap:6px;flex:1;min-width:0' }, 'DOM', svgEl),
      div({ style: 'color:#9ab;font:12px system-ui;display:flex;flex-direction:column;gap:6px;flex:1;min-width:0' }, '3D texture', scene)
    ),
    readout
  )
)
```
```css
.preview { height: 100%; }
```

`box.el` is an SVG `<g>`; wrap it in an `<svg>` to show it flat, or hand it to a
`b3dSvgPlane` to rasterize it onto a plane. Same object, both surfaces.

> Click a button in either pane, or move between them with the arrow keys. The
> two are not copies of each other — they are ONE box rendered twice, so
> whatever you do to one, the other already knows.

## Resizable — drag to re-wrap, then scroll (flat AND in 3D)

Drag the corner grip — in the DOM **or on the 3D plane**: `box.resize(w, h)`
re-flows, the paragraph re-wraps to the new width, and once the content is taller
than the box it becomes a **scroll region** (spin the wheel, flat). One
**coordinate-based** drag handler serves both presentations — mouse events and
scene picks feed the same `(kind, x, y)` path a VR ray takes. On the 3D side,
dragging the grip resizes and dragging anywhere ELSE still orbits the camera: the
camera only yields while the gesture is genuinely the box's. The PLANE resizes
with the box — the mesh rescales (anchored top-left) so the panel is the whole
surface, not a patch on a dead slab. And because the visual mesh rescales under
the pointer, the drag itself is collected by an invisible **stable catcher quad**
(pickable only mid-gesture): the resizing thing can never be its own pick target,
or growing fails outright and shrinking jitters.

```js
import { b3d, b3dLight, panelScene, iconGlyph, ui } from 'tosijs-3d'
const { box, textBlock, svgPoint } = ui
import { svgElements, elements } from 'tosijs'

const { svg, rect, g } = svgElements
const { div } = elements

// Reference size — the plane's world dimensions correspond to a VW×VH box at
// scale 1; the mesh rescales as the box resizes, so the plane IS the box (no
// dead texture area around a shrinking panel).
const VW = 320
const VH = 170
const PW = 2.4
const PH = (PW * VH) / VW
let W = 320
let H = 170
const long =
  'This paragraph re-wraps as the box gets narrower, so its height grows. Shrink the box below the content height and it turns into a scroll region — spin the wheel (flat) to scroll. One box: resize, re-flow, and scroll, in the DOM and on the plane.'
const panel = box(
  { width: W, height: H, padding: 14, gap: 8, background: '#161a22', border: '#2a3140', radius: 10 },
  textBlock('Resizable box', { font: { size: 16, weight: 600 }, color: '#e6e6e6' }),
  textBlock(long, { font: { size: 13 }, color: '#9fb0c3' })
)

const svgEl = svg({ viewBox: `0 0 ${W} ${H}`, width: W, height: H, style: 'touch-action:none' })
svgEl.append(panel.el)
// The grip lives INSIDE the corner — the affordance is part of the box, not a
// wart on it. An invisible pad gives it a finger-sized hit area; the visible
// part is the resize glyph (the same icon set the rest of the UI draws from).
const GRIP = 20
const grip = g(
  { style: 'cursor:nwse-resize' },
  rect({ width: GRIP, height: GRIP, fill: '#fff', 'fill-opacity': 0, 'pointer-events': 'all' }),
  iconGlyph('resize', { color: '#5fb0ff', size: 14, x: 3, y: 3 })
)
svgEl.append(grip)
// The svg HUGS the box (flat and as the texture) and the MESH rescales to
// match, anchored at its top-left like the flat copy. Anchoring also makes the
// uv → box mapping invariant while the mesh changes under a mid-drag pointer,
// which is what keeps the 3D gesture stable.
const applySize = () => {
  const vh = panel.viewportHeight
  grip.setAttribute('transform', `translate(${W - GRIP - 2} ${vh - GRIP - 2})`)
  svgEl.setAttribute('viewBox', `0 0 ${W} ${vh}`)
  svgEl.setAttribute('width', W)
  svgEl.setAttribute('height', vh)
  if (plane.mesh) {
    const sx = W / VW
    const sy = vh / VH
    plane.mesh.scaling.x = sx
    plane.mesh.scaling.y = sy
    plane.mesh.position.x = ((sx - 1) * PW) / 2
    plane.mesh.position.y = ((1 - sy) * PH) / 2
  }
}

// ONE coordinate-based handler. The flat listeners AND the scene picks feed it,
// so the 3D plane resizes with the same code — nothing here is DOM-event-bound.
let drag = null
const overGrip = (x, y) =>
  x >= W - GRIP - 2 && x <= W - 2 &&
  y >= panel.viewportHeight - GRIP - 2 && y <= panel.viewportHeight - 2
const handle = (kind, x, y) => {
  if (kind === 'down' && overGrip(x, y)) drag = { x, y, w: W, h: H }
  else if (kind === 'move' && drag) {
    W = Math.max(140, Math.min(400, drag.w + (x - drag.x)))
    H = Math.max(70, Math.min(260, drag.h + (y - drag.y)))
    panel.resize(W, H)
    applySize()
  } else if (kind === 'up' || kind === 'leave') drag = null
}

const at = (e) => { const p = svgPoint(svgEl, e.clientX, e.clientY); return [p.x, p.y] }
svgEl.addEventListener('pointerdown', (e) => { handle('down', ...at(e)); svgEl.setPointerCapture(e.pointerId) })
svgEl.addEventListener('pointermove', (e) => handle('move', ...at(e)))
svgEl.addEventListener('pointerup', (e) => handle('up', ...at(e)))
svgEl.addEventListener('wheel', (e) => { panel.scrollBy(e.deltaY); e.preventDefault() })

// panelScene with a CLAIM predicate: only a grip press is the box's gesture —
// dragging the panel body still orbits — and the claimed drag rides
// panelScene's built-in catcher: stable coordinates in the gesture-start
// frame, collected via the pick RAY, so the same drag works with a mouse flat
// AND a controller ray in VR (screen coordinates don't exist in a headset).
const { plane, sceneCreated } = panelScene({
  svg: svgEl,
  target: { handlePointer: handle },
  claim: overGrip,
  width: PW,
})
applySize()
const scene = b3d(
  { xrPassthrough: 'on', style: 'border-radius:8px;overflow:hidden', sceneCreated },
  b3dLight({ intensity: 1 }),
  plane
)

preview.append(
  div(
    { style: 'display:flex;flex-direction:column;height:100%;background:#0c0e14' },
    div(
      { style: 'display:flex;gap:20px;flex:1;min-height:0;padding:14px' },
      div(
        { style: 'color:#9ab;font:12px system-ui;display:flex;flex-direction:column;gap:6px;flex:1;min-width:0' },
        'DOM — drag the grip; wheel scrolls',
        // FIXED footprint at the max clamp — the svg resizes INSIDE it, so the
        // page layout (and the 3D scene beside it) never moves during a drag.
        div({ style: 'width:400px;height:260px' }, svgEl)
      ),
      div({ style: 'color:#9ab;font:12px system-ui;display:flex;flex-direction:column;gap:6px;flex:1;min-width:0' }, '3D texture', scene)
    )
  )
)
```
```css
.preview { height: 100%; }
```

> Drag the corner grip to resize; drag anywhere else on the plane to orbit. The
> text re-wraps as the box narrows and then scrolls once it runs out of room —
> the same layout pass in both panes.

## Children

A `BoxChild` is `{ el, kind, measure, paint? }`:

- **block** — fills the content width, `measure(width) → { height }`, stacks.
- **inline** — `measure() → { width, height }`, flows left-to-right and wraps.
- **placed** — any child with `at: { x, y }`: drawn at that offset over the
  flowed child before it, taking no space in the flow and hit first (sockets
  on a schematic sit on its art this way).

Helpers build the common ones: `textBlock` (wraps text to the width via
the real glyph measurer in [[widgets3d]]), `inlineIcon` (an `iconGlyph`), and
`blockItem` / `inlineItem` to drop in any SVG element at a known size.
*/
/*{ "parent": "ui-containers", "order": 10 }*/

import { svgElements } from 'tosijs'
import { handlerOf } from './handler-of.js'
import {
  flowLayout,
  nearestInDirection,
  type FlowItem,
  type FlowBox,
} from './flow-layout.js'
import {
  measureTextWrap,
  measureTextWidth,
  clampScroll,
  type FontSpec,
} from './widgets3d-layout.js'
import { iconGlyph } from './svg-icons.js'

/**
 * A child of a {@link box}. `el` is the SVG element to place (the box wraps it in
 * a positioning `<g>`, so the child's own transform is preserved). `measure` is
 * asked for the child's size at a given content width; `paint` (optional) is
 * called with the resolved width so width-dependent children (wrapped text)
 * re-render on resize.
 */
/** Interaction flags a child can reflect visually (hover/press/focus). */
export interface BoxChildState {
  hovered: boolean
  pressed: boolean
  focused: boolean
}

/**
 * A child's activation callback. `BoxChild` is a contract other modules
 * implement, so an implementation still carrying the removed `onActivate` is
 * reported here, once, instead of silently never activating.
 */
const activateOf = (c: BoxChild): (() => void) | undefined =>
  handlerOf<() => void>(
    c as unknown as Record<string, unknown>,
    'handleActivate',
    'onActivate'
  )

export interface BoxChild {
  el: SVGElement
  kind: 'block' | 'inline'
  measure: (availWidth: number) => { width?: number; height: number }
  paint?: (width: number) => void
  /** Reachable by pointer hit-test and focus-traversal (D-pad / Tab). */
  focusable?: boolean
  /** Called when the child is activated (pointer up-over, or focus + menu/Enter). */
  handleActivate?: () => void
  /** The box calls this when the child's hover/press/focus state changes. */
  setState?: (state: BoxChildState) => void
  /**
   * Take the pointer **raw**, in child-local coords, instead of the box's
   * press→activate semantics. For controls that need the whole gesture — a slider
   * tracks `move` between `down` and `up`, which `handleActivate` can't express.
   *
   * A child that defines this **captures**: once pressed it keeps receiving `move`
   * and `up` even when the pointer leaves its rect, so a drag doesn't die the moment
   * you slip off the track. It also never fires `handleActivate` (it owns the gesture),
   * and is implicitly focusable.
   */
  handlePointer?: (kind: PointerKind, x: number, y: number) => void
  /**
   * Whether child-local (x,y) is on the *interactive control* rather than dead row
   * space. Everything else stays scroll-drag surface — which is what lets you grab
   * "between" two sliders to scroll, important when pointing with a VR ray. Omit to
   * treat the whole rect as the control.
   */
  hitTest?: (x: number, y: number) => boolean
  /**
   * Inner focus traversal — for a child that manages focus WITHIN itself (a
   * keyboard's keys, a table's rows). While this child holds the box's focus,
   * D-pad moves are delegated here. Return `true` if the move landed on something
   * inside; `false` means focus escaped in that direction and the box moves on to
   * the next child — the same escape contract as `table.focusMove`, which is what
   * keeps a D-pad from being trapped inside a composite control forever.
   *
   * The box also calls this once on ENTRY (with the direction of travel) so the
   * child can seed focus at the matching edge — arriving downward should land on
   * the top row, not wherever focus last was.
   *
   * A child with inner focus draws its own focus indicator; the box hides its
   * whole-child ring (a ring around an entire keyboard says nothing).
   */
  focusMove?: (dx: number, dy: number) => boolean
  /** Activate the inner-focused item (Enter / A). Pairs with `focusMove`. */
  focusActivate?: () => void
  /** Drop inner focus — the box's focus left this child. */
  focusClear?: () => void
  /**
   * PLACED rather than flowed: drawn at this offset from the top-left of the
   * last flowed child before it, taking no space in the flow. Sockets on a
   * schematic are this (the art flows; the sockets sit where the art says).
   * Placed children are hit before flowed ones, last first, as they paint.
   */
  at?: { x: number; y: number }
  /**
   * STAYS PUT while the rest scrolls: a heading, a drop target. Only the
   * LEADING children can be sticky (a run at the top, before anything that
   * scrolls); the scrolling content passes under them.
   */
  sticky?: boolean
}

/** Pointer phase fed to {@link Box.handlePointer}. */
export type PointerKind = 'down' | 'move' | 'up' | 'leave'

/** Inline style every drag-driven SVG surface wears (box, surface, panel3d). */
export const NO_SELECT_STYLE =
  'user-select:none;-webkit-user-select:none;-webkit-tap-highlight-color:transparent'

export interface BoxOptions {
  /** Outer width in layout units. */
  width: number
  /** Fixed outer height → a scroll region if content overflows. Omit to hug content. */
  height?: number
  /** Uniform inner padding. Default 0. */
  padding?: number
  /** Gap between rows/inline items. Default 0. */
  gap?: number
  background?: string
  border?: string
  borderWidth?: number
  radius?: number
  align?: 'top' | 'middle' | 'bottom'
}

export interface Box {
  /** The painted `<g>` — append to the DOM, or serialize for an SvgTexture. */
  el: SVGGElement
  /** Re-flow at a new width (and optionally height); re-wraps text, re-positions. */
  resize: (width: number, height?: number) => void
  /** Scroll the content to an absolute offset (clamped to the overflow). */
  scrollTo: (offset: number) => void
  /** Scroll by a delta (clamped). */
  scrollBy: (delta: number) => void
  /** Current outer width. */
  readonly width: number
  /** Laid-out content height (may exceed the viewport). */
  contentHeight: number
  /** Visible height (the scroll viewport). */
  viewportHeight: number
  /**
   * A child's rect in the box's OWN local coords (padding-offset, pre-scroll), or
   * `null`. Used to anchor a cascade submenu to a menu item.
   */
  childRect: (i: number) => FlowBox | null

  /**
   * Feed a pointer event in box-local coords (mouse, touch, or a VR ray's
   * texture-UV → box coords). `down` presses the hit child; `up` over the same
   * child activates it; a pressed child captures until `up`.
   */
  handlePointer: (kind: PointerKind, x: number, y: number) => void
  /**
   * Is (x, y) over an INTERACTIVE child (vs static text / dead space)? Hosts
   * use it to decide gesture policy — `panelScene`'s default claim asks this,
   * so pressing a button claims the gesture while pressing prose orbits the
   * camera (Tonio's cross-demo report: which parts orbit must not depend on
   * which demo you're in).
   */
  interactiveAt: (x: number, y: number) => boolean
  /** Move focus to the nearest focusable child in a cardinal direction (D-pad). */
  focusMove: (dx: number, dy: number) => void
  /** Activate the focused child (menu button / Enter). */
  focusActivate: () => void
  /** Clear focus (B / back — a hook the popup layer will use). */
  focusBack: () => void
  /** The focused child's index, or -1. */
  focusIndex: () => number
  /**
   * Focus child `i` (-1 clears), scrolled into view. `ring: false` leaves the
   * ring to the host (a scene draws one ring across all its panels).
   */
  focusTo: (i: number, opts?: { ring?: boolean }) => void
  /** Child `i`'s rect as drawn now, scroll applied (it may be out of sight: `focusTo` brings it in). */
  visibleRect: (i: number) => FlowBox | null
  /**
   * The child nearest a point and within `reach` of it: its index, how far
   * off it is (0 when the point is on it) and a point just inside it, or
   * null. For a pointer that should land on a target it just missed (a drop
   * let go beside a socket). Only children a pointer can reach count, as
   * much of each as shows; `want` narrows them further.
   */
  nearest: (
    x: number,
    y: number,
    reach: number,
    want?: (child: BoxChild, i: number) => boolean
  ) => { index: number; x: number; y: number; distance: number } | null
}

let boxSeq = 0

export function box(opts: BoxOptions, ...children: BoxChild[]): Box {
  const {
    padding = 0,
    gap = 0,
    background,
    border,
    borderWidth = 1,
    radius = 0,
    align = 'top',
  } = opts

  const clipId = `box_clip_${++boxSeq}`
  const el = svgElements.g({ 'data-box': '' }) as unknown as SVGGElement
  // Dragging (scroll, slider, spacebar-caret) must not select the text nodes —
  // SVG text is selectable by default and a drag paints every label blue.
  el.setAttribute('style', NO_SELECT_STYLE)
  const bgRect = svgElements.rect({ 'data-box-bg': '', rx: radius, ry: radius })
  const clip = svgElements.clipPath({ id: clipId })
  // Rounded as the box is: the pinned strip and what scrolls are clipped to
  // its corners, or a square strip covered the rounded top (Tonio: "the bag
  // column in the inventory is not rounded but the loadout panel is").
  const clipRect = svgElements.rect({ x: 0, y: 0, rx: radius, ry: radius })
  clip.append(clipRect)
  const clipped = svgElements.g({ 'clip-path': `url(#${clipId})` })
  const content = svgElements.g({ 'data-box-content': '' })
  // Sticky children, over the scrolling content, on a strip of the box's own
  // background so what scrolls under them is hidden.
  const pinned = svgElements.g({ 'data-box-pinned': '' })
  const pinnedBg = svgElements.rect({ x: 0, y: 0 })
  clipped.append(content, pinned)
  el.append(svgElements.defs({}, clip), bgRect, clipped)
  /*
  A SCROLLBAR, when the content is taller than a fixed height. A wheel scrolls
  a box on a page, but a panel in a scene gets no wheel and a headset has none
  at all, so a list longer than its panel was cut off with no way to reach the
  rest (Tonio: "the list pushes below the edge, crops, and doesn't scroll").
  A thumb on the right edge works with a mouse, a finger and a controller ray
  alike: drag it, or press the track above or below it to page. It sits in the
  box's right padding, so it takes nothing from the children.
  */
  const BAR_W = 5
  const BAR_HIT = 12
  const BAR_M = 4
  const track = svgElements.rect({
    'data-box-track': '',
    width: BAR_W,
    rx: BAR_W / 2,
    fill: 'rgba(255,255,255,0.08)',
    visibility: 'hidden',
  })
  const thumb = svgElements.rect({
    'data-box-thumb': '',
    width: BAR_W,
    rx: BAR_W / 2,
    fill: 'rgba(200,214,235,0.55)',
    visibility: 'hidden',
  })
  el.append(track, thumb)
  let barDrag: { y: number; scroll: number } | null = null

  // Focus ring — lives INSIDE content so it scrolls with the focused child.
  const focusRing = svgElements.rect({
    'data-box-focus': '',
    fill: 'none',
    stroke: '#5fb0ff',
    'stroke-width': '2',
    rx: '4',
    ry: '4',
    visibility: 'hidden',
  })

  let laidBoxes: FlowBox[] = []
  let focused = -1
  // Focus given by `focusTo(i, { ring: false })`: the host draws the ring.
  let quietRing = false
  let downTarget = -1
  let hoverIdx = -1
  let pressedIdx = -1
  const isFocusable = (i: number): boolean =>
    i >= 0 &&
    i < children.length &&
    !!(
      children[i].focusable ||
      activateOf(children[i]) ||
      children[i].handlePointer
    )
  const firstFocusable = (): number => {
    for (let i = 0; i < children.length; i++) if (isFocusable(i)) return i
    return -1
  }
  // Tell a child its current hover/press/focus so it can restyle (button, etc.).
  const applyState = (i: number): void => {
    if (i < 0) return
    children[i].setState?.({
      hovered: i === hoverIdx,
      pressed: i === pressedIdx,
      focused: i === focused,
    })
  }

  let width = opts.width
  let fixedHeight = opts.height
  let contentHeight = 0
  let viewportHeight = 0
  let scroll = 0
  // How far down the sticky run reaches (content coords), 0 with none.
  let stickyBottom = 0
  const isSticky = (i: number) => {
    for (let k = 0; k <= i; k++) if (!children[k]?.sticky) return false
    return true
  }

  const state = {
    contentHeight: 0,
    viewportHeight: 0,
  }

  const relayout = (): void => {
    const contentW = Math.max(0, width - 2 * padding)

    // measure → flow items (placed children are left out of the flow)
    const sizes = children.map((c) => c.measure(contentW))
    const flowed = children.flatMap((c, i) => (c.at ? [] : [i]))
    const items: FlowItem[] = flowed.map((i) => {
      const m = sizes[i]
      return children[i].kind === 'block'
        ? { kind: 'block', height: m.height }
        : { kind: 'inline', width: m.width ?? 0, height: m.height }
    })
    const laid = flowLayout(items, { width: contentW, gap, align })
    laidBoxes = new Array(children.length)
    flowed.forEach((i, k) => (laidBoxes[i] = laid.boxes[k]))
    let bottom = laid.height
    let anchor: FlowBox = { x: 0, y: 0, width: 0, height: 0 }
    children.forEach((c, i) => {
      if (!c.at) {
        anchor = laidBoxes[i]
        return
      }
      const m = sizes[i]
      const b = {
        x: anchor.x + c.at.x,
        y: anchor.y + c.at.y,
        width: m.width ?? contentW,
        height: m.height,
      }
      laidBoxes[i] = b
      bottom = Math.max(bottom, b.y + b.height)
    })
    contentHeight = bottom + 2 * padding
    viewportHeight = fixedHeight ?? contentHeight

    // (re)build the positioned children
    content.textContent = ''
    pinned.textContent = ''
    stickyBottom = 0
    children.forEach((c, i) => {
      const b = laidBoxes[i]
      c.paint?.(c.kind === 'block' && !c.at ? contentW : b.width)
      const wrap = svgElements.g({
        transform: `translate(${padding + b.x} ${padding + b.y})`,
      })
      wrap.append(c.el)
      if (isSticky(i)) {
        pinned.append(wrap)
        stickyBottom = Math.max(stickyBottom, b.y + b.height + gap)
      } else content.append(wrap)
    })
    if (stickyBottom > 0) {
      pinnedBg.setAttribute('width', String(width))
      pinnedBg.setAttribute('height', String(padding + stickyBottom))
      pinnedBg.setAttribute('fill', background ?? 'none')
      pinned.prepend(pinnedBg)
    }
    content.append(focusRing) // last → on top of the children
    positionRing()

    // frame + clip
    const inset = background || border ? borderWidth / 2 : 0
    bgRect.setAttribute('x', String(inset))
    bgRect.setAttribute('y', String(inset))
    bgRect.setAttribute('width', String(Math.max(0, width - 2 * inset)))
    bgRect.setAttribute(
      'height',
      String(Math.max(0, viewportHeight - 2 * inset))
    )
    bgRect.setAttribute('fill', background ?? 'none')
    if (border) {
      bgRect.setAttribute('stroke', border)
      bgRect.setAttribute('stroke-width', String(borderWidth))
    } else {
      bgRect.removeAttribute('stroke')
    }
    clipRect.setAttribute('width', String(width))
    clipRect.setAttribute('height', String(viewportHeight))

    state.contentHeight = contentHeight
    state.viewportHeight = viewportHeight
    applyScroll()
  }

  const scrollable = () => contentHeight > viewportHeight + 0.5
  const bar = () => {
    const trackH = Math.max(0, viewportHeight - 2 * BAR_M)
    const thumbH = Math.min(
      trackH,
      Math.max(24, (trackH * viewportHeight) / Math.max(1, contentHeight))
    )
    const range = Math.max(1, contentHeight - viewportHeight)
    return {
      trackH,
      thumbH,
      thumbY: BAR_M + ((trackH - thumbH) * scroll) / range,
      perPx: range / Math.max(1, trackH - thumbH),
    }
  }
  const applyScroll = (): void => {
    scroll = clampScroll(scroll, contentHeight, viewportHeight)
    content.setAttribute('transform', `translate(0 ${-scroll})`)
    const show = scrollable() ? 'visible' : 'hidden'
    track.setAttribute('visibility', show)
    thumb.setAttribute('visibility', show)
    if (show === 'visible') {
      const b = bar()
      const x = String(width - BAR_M - BAR_W)
      track.setAttribute('x', x)
      track.setAttribute('y', String(BAR_M))
      track.setAttribute('height', String(b.trackH))
      thumb.setAttribute('x', x)
      thumb.setAttribute('y', String(b.thumbY))
      thumb.setAttribute('height', String(b.thumbH))
    }
  }

  // The ring lives in `content` (already -scroll-translated), so position it in
  // CONTENT space and it tracks the child through scrolling for free.
  const positionRing = (): void => {
    const b = laidBoxes[focused]
    // A child with inner focus draws its own indicator — a box ring around the
    // whole child (an entire keyboard!) reads as noise, not focus.
    if (focused < 0 || !b || children[focused].focusMove || quietRing) {
      focusRing.setAttribute('visibility', 'hidden')
      return
    }
    focusRing.setAttribute('x', String(padding + b.x - 2))
    focusRing.setAttribute('y', String(padding + b.y - 2))
    focusRing.setAttribute('width', String(b.width + 4))
    focusRing.setAttribute('height', String(b.height + 4))
    focusRing.setAttribute('visibility', 'visible')
  }

  // Scroll just enough to bring child `i` fully into the viewport.
  const ensureVisible = (i: number): void => {
    const b = laidBoxes[i]
    if (!b || isSticky(i)) return
    // Below the sticky strip, which covers the top of the viewport.
    const top = padding + b.y - stickyBottom
    const bot = padding + b.y + b.height
    if (top < scroll) {
      scroll = top
      applyScroll()
    } else if (bot > scroll + viewportHeight) {
      scroll = bot - viewportHeight
      applyScroll()
    }
  }

  // (x,y) in box-local screen coords → child-local coords for child `i`.
  const toChild = (
    i: number,
    x: number,
    y: number
  ): { x: number; y: number } => {
    const b = laidBoxes[i]
    if (!b) return { x, y }
    const s = isSticky(i) ? 0 : scroll
    return { x: x - (padding + b.x), y: y + s - (padding + b.y) }
  }

  // (x,y) in box-local screen coords → the focusable child under it, or -1.
  const hitTest = (x: number, y: number): number => {
    if (x < 0 || x > width || y < 0 || y > viewportHeight) return -1
    const cy = y + scroll // screen → content space
    // Placed children first, last first (they paint over the flow).
    const order = laidBoxes.map((_, i) => i)
    order.sort(
      (a, b) =>
        Number(!!children[b].at) - Number(!!children[a].at) ||
        (children[a].at ? b - a : a - b)
    )
    const underPins = stickyBottom > 0 && y < padding + stickyBottom
    for (const i of order) {
      if (!isFocusable(i)) continue
      const stuck = isSticky(i)
      // Scrolled content under the sticky strip is hidden, so not hit.
      if (underPins && !stuck) continue
      const b = laidBoxes[i]
      const bx = padding + b.x
      const by = padding + b.y
      const py = stuck ? y : cy
      if (x >= bx && x <= bx + b.width && py >= by && py <= by + b.height) {
        // A child may claim only part of its row as the control; the rest stays
        // scroll surface (grab "between" two sliders to scroll).
        const ht = children[i].hitTest
        if (ht) {
          const p = toChild(i, x, y)
          if (!ht(p.x, p.y)) continue
        }
        return i
      }
    }
    return -1
  }

  relayout()

  return {
    el,
    get width() {
      return width
    },
    get contentHeight() {
      return state.contentHeight
    },
    get viewportHeight() {
      return state.viewportHeight
    },
    childRect(i: number) {
      const b = laidBoxes[i]
      if (!b) return null
      return {
        x: padding + b.x,
        y: padding + b.y,
        width: b.width,
        height: b.height,
      }
    },
    resize(w: number, h?: number) {
      width = w
      if (h !== undefined) fixedHeight = h
      relayout()
    },
    scrollTo(offset: number) {
      scroll = offset
      applyScroll()
    },
    scrollBy(delta: number) {
      scroll += delta
      applyScroll()
    },
    handlePointer(kind: PointerKind, x: number, y: number) {
      // The scrollbar owns a gesture that starts on it.
      if (barDrag) {
        if (kind === 'move') {
          scroll = barDrag.scroll + (y - barDrag.y) * bar().perPx
          applyScroll()
        } else barDrag = null
        if (kind !== 'leave') return
      } else if (
        kind === 'down' &&
        scrollable() &&
        x >= width - BAR_HIT &&
        x <= width &&
        y >= 0 &&
        y <= viewportHeight
      ) {
        const b = bar()
        if (y >= b.thumbY && y <= b.thumbY + b.thumbH) barDrag = { y, scroll }
        else {
          scroll += (y < b.thumbY ? -1 : 1) * viewportHeight * 0.85
          applyScroll()
        }
        return
      }
      if (kind === 'leave') {
        const p = pressedIdx
        const h = hoverIdx
        // Tell a capturing child the gesture ended, or it stays stuck mid-drag.
        if (p >= 0) children[p].handlePointer?.('leave', 0, 0)
        pressedIdx = -1
        hoverIdx = -1
        downTarget = -1
        if (p >= 0) applyState(p)
        if (h >= 0) applyState(h)
        return
      }
      // SELF-HEAL: a down while a press is still outstanding means the previous
      // up never arrived (scene-picked input can lose one). Tell the stale child
      // its gesture is over and reset, then process this down normally — a lost
      // up must cost nothing, not wedge the box in a phantom capture.
      if (kind === 'down' && downTarget >= 0) {
        children[downTarget].handlePointer?.('leave', 0, 0)
        const was = pressedIdx
        pressedIdx = -1
        downTarget = -1
        if (was >= 0) applyState(was)
      }
      const hit = hitTest(x, y)
      // A child taking the pointer RAW owns the whole gesture: once pressed it keeps
      // move/up even off its own rect (a slider drag must survive slipping off the
      // track), so route to the captured child rather than to whatever is under the
      // pointer now.
      const captured =
        kind !== 'down' &&
        downTarget >= 0 &&
        children[downTarget]?.handlePointer
          ? downTarget
          : -1
      // Hover bookkeeping runs for EVERY un-captured move — the raw-child path
      // below returns early, and skipping this left the previous child wearing
      // its hover tint forever (in VR that highlight IS the pointer feedback).
      // During a captured drag hover is frozen deliberately: the gesture owns
      // the pointer, and flicking highlights under a drag reads as noise.
      if (kind === 'move' && captured < 0 && hit !== hoverIdx) {
        const old = hoverIdx
        hoverIdx = hit
        if (old >= 0) applyState(old)
        if (hit >= 0) applyState(hit)
      }
      const raw =
        captured >= 0
          ? captured
          : hit >= 0 && children[hit].handlePointer
          ? hit
          : -1
      if (raw >= 0) {
        const p = toChild(raw, x, y)
        children[raw].handlePointer!(kind, p.x, p.y)
        if (kind === 'down') {
          downTarget = raw
          pressedIdx = raw
          applyState(raw)
        } else if (kind === 'up') {
          const was = pressedIdx
          pressedIdx = -1
          downTarget = -1
          if (was >= 0) applyState(was)
          // Focus follows the press, as with an activated child — so D-pad
          // traversal resumes from where you last touched.
          const old = focused
          focused = raw
          positionRing()
          if (old >= 0 && old !== raw) applyState(old)
          applyState(raw)
        }
        return
      }
      if (kind === 'down') {
        downTarget = hit
        if (hit >= 0) {
          pressedIdx = hit
          applyState(hit)
        }
      } else if (kind === 'up') {
        const p = pressedIdx
        pressedIdx = -1
        if (p >= 0) applyState(p)
        // Activate only if up lands on the same child the press started on.
        if (hit >= 0 && hit === downTarget) {
          const old = focused
          focused = hit
          positionRing()
          if (old >= 0 && old !== hit) applyState(old)
          applyState(hit)
          activateOf(children[hit])?.()
        }
        downTarget = -1
      }
    },
    interactiveAt(x: number, y: number) {
      return hitTest(x, y) >= 0
    },
    focusMove(dx: number, dy: number) {
      quietRing = false
      const old = focused
      // A focused child with inner traversal gets the move first; only when it
      // says the focus ESCAPED (returns false) does the box's own focus move on.
      if (focused >= 0 && children[focused].focusMove) {
        if (children[focused].focusMove!(dx, dy)) {
          ensureVisible(focused)
          return
        }
      }
      if (focused < 0) {
        focused = firstFocusable()
      } else {
        const next = nearestInDirection(
          laidBoxes,
          focused,
          { dx, dy },
          isFocusable
        )
        if (next != null) focused = next
      }
      if (old !== focused) {
        // Leaving an inner-focus child clears its indicator; entering one seeds
        // it at the edge matching the direction of travel.
        if (old >= 0) children[old].focusClear?.()
        if (focused >= 0) children[focused].focusMove?.(dx, dy)
      }
      if (focused >= 0) ensureVisible(focused)
      positionRing()
      if (old !== focused) {
        if (old >= 0) applyState(old)
        if (focused >= 0) applyState(focused)
      }
    },
    focusActivate() {
      if (focused < 0) return
      const c = children[focused]
      if (c.focusActivate) c.focusActivate()
      else activateOf(c)?.()
    },
    focusBack() {
      const old = focused
      focused = -1
      if (old >= 0) children[old].focusClear?.()
      positionRing()
      if (old >= 0) applyState(old)
    },
    focusIndex() {
      return focused
    },
    focusTo(i: number, o: { ring?: boolean } = {}) {
      const next = isFocusable(i) ? i : -1
      quietRing = o.ring === false
      const old = focused
      focused = next
      if (old !== next && old >= 0) children[old].focusClear?.()
      if (next >= 0) ensureVisible(next)
      positionRing()
      if (old !== next) applyState(old)
      applyState(next)
    },
    visibleRect(i: number) {
      const b = laidBoxes[i]
      if (!b) return null
      const y = padding + b.y - (isSticky(i) ? 0 : scroll)
      return { x: padding + b.x, y, width: b.width, height: b.height }
    },
    nearest(x, y, reach, want) {
      let best: {
        index: number
        x: number
        y: number
        distance: number
      } | null = null
      for (let i = 0; i < children.length; i++) {
        const b = laidBoxes[i]
        if (!b || !isFocusable(i) || (want && !want(children[i], i))) continue
        const stuck = isSticky(i)
        // What shows of it: inside the viewport, and below the sticky strip.
        const top = padding + b.y - (stuck ? 0 : scroll)
        const t = Math.max(
          top,
          !stuck && stickyBottom > 0 ? padding + stickyBottom : 0
        )
        const bt = Math.min(top + b.height, viewportHeight)
        const l = Math.max(padding + b.x, 0)
        const r = Math.min(padding + b.x + b.width, width)
        if (bt <= t || r <= l) continue
        const d = Math.hypot(
          x - Math.min(r, Math.max(l, x)),
          y - Math.min(bt, Math.max(t, y))
        )
        if (d > reach || (best && d >= best.distance)) continue
        // A point INSIDE it, not on its edge (a neighbour may share the edge).
        const ix = Math.min(1, (r - l) / 2)
        const iy = Math.min(1, (bt - t) / 2)
        best = {
          index: i,
          x: Math.min(r - ix, Math.max(l + ix, x)),
          y: Math.min(bt - iy, Math.max(t + iy, y)),
          distance: d,
        }
      }
      return best
    },
  }
}

// --- child helpers ---------------------------------------------------------

/**
 * A **text block**: wraps `text` to the box width with the real glyph measurer,
 * painting one `<tspan>` per line. Height tracks the wrapped line count, so it
 * re-flows taller when the box narrows.
 */
export function textBlock(
  text: string,
  opts: {
    font?: FontSpec
    color?: string
    lineHeight?: number
  } = {}
): BoxChild {
  const font: FontSpec = opts.font ?? { size: 14 }
  const color = opts.color ?? '#000'
  const lineHeight = opts.lineHeight ?? Math.round(font.size * 1.35)
  const el = svgElements.text({
    fill: color,
    'font-family': font.family ?? 'system-ui, sans-serif',
    'font-size': String(font.size),
    'font-weight': font.weight != null ? String(font.weight) : undefined,
    'font-style': font.style,
  }) as unknown as SVGTextElement

  // One-entry wrap cache keyed by width: the box measures then paints at the
  // SAME width every relayout, so the naive version ran the glyph measurer
  // twice per frame — at pointer frequency during a resize drag.
  let wrapW = -1
  let wrapLines: string[] = []
  const wrap = (width: number): string[] => {
    if (width !== wrapW) {
      wrapW = width
      wrapLines = measureTextWrap(text, width, font)
    }
    return wrapLines
  }

  const render = (width: number): number => {
    const lines = wrap(width)
    el.textContent = ''
    lines.forEach((line, i) => {
      el.append(
        svgElements.tspan(
          { x: 0, y: i * lineHeight + Math.round(font.size * 0.82) },
          line
        )
      )
    })
    return lines.length * lineHeight
  }

  return {
    el,
    kind: 'block',
    measure: (w) => ({
      height: wrap(w).length * lineHeight,
    }),
    paint: render,
  }
}

/**
 * Convert a client (mouse/touch) point into an SVG element's own user space.
 *
 * **Use this instead of doing the arithmetic off `getBoundingClientRect`.** The
 * obvious version —
 *
 * ```js
 * const r = svgEl.getBoundingClientRect()
 * const x = ((e.clientX - r.left) / r.width) * VIEWBOX_W   // WRONG
 * ```
 *
 * — assumes the viewBox is stretched to exactly fill the element. With
 * `preserveAspectRatio` (the default, `xMidYMid meet`) the content is **letterboxed**:
 * scaled uniformly and centred, with slack on one axis. The linear map is then off by
 * that slack, and the error grows as the container's aspect ratio diverges from the
 * viewBox's — so it looks fine at the authored size and drifts badly once the view is
 * resized or maximized. The symptom is maddening rather than obvious: clicks land on
 * the wrong row, and presses on chrome fall through onto the content beneath.
 *
 * `getScreenCTM()` already encodes the viewBox, the aspect-ratio fitting and any
 * ancestor transform, so inverting it is correct by construction at any size.
 */
export function svgPoint(
  el: SVGGraphicsElement,
  clientX: number,
  clientY: number
): { x: number; y: number } {
  // For the root <svg>, ownerSVGElement is null — it IS the owner.
  const owner = (el.ownerSVGElement ?? el) as SVGSVGElement
  const ctm = el.getScreenCTM?.()
  if (!ctm || typeof owner.createSVGPoint !== 'function')
    return { x: clientX, y: clientY }
  const pt = owner.createSVGPoint()
  pt.x = clientX
  pt.y = clientY
  const p = pt.matrixTransform(ctm.inverse())
  return { x: p.x, y: p.y }
}

/** An **inline icon** — an `iconGlyph` sized `size×size`, tinted `color`. */
export function inlineIcon(
  name: string,
  opts: { size?: number; color?: string } = {}
): BoxChild {
  const size = opts.size ?? 24
  const el = iconGlyph(name, {
    size,
    color: opts.color ?? '#000',
  }) as SVGElement
  return { el, kind: 'inline', measure: () => ({ width: size, height: size }) }
}

/** Drop any SVG element in as a full-width **block** of known height. */
export function blockItem(el: SVGElement, height: number): BoxChild {
  return { el, kind: 'block', measure: () => ({ height }) }
}

/** Drop any SVG element in as an **inline** item of known size. */
export function inlineItem(
  el: SVGElement,
  width: number,
  height: number
): BoxChild {
  return { el, kind: 'inline', measure: () => ({ width, height }) }
}

/**
 * A **button** — a focusable, inline pill (rounded rect + centred label) that
 * fires `handleActivate` on pointer up-over or focus + activate. Width hugs the label;
 * it flows and wraps like any inline item.
 */
export function button(
  label: string,
  opts: {
    handleActivate?: () => void
    font?: FontSpec
    color?: string
    background?: string
    hoverBackground?: string
    pressBackground?: string
    paddingX?: number
    height?: number
    /** Full-width stacked row (menu item) instead of a hugging inline pill. */
    block?: boolean
    align?: 'left' | 'center'
  } = {}
): BoxChild {
  const font: FontSpec = opts.font ?? { size: 14, weight: 600 }
  const color = opts.color ?? '#e6e6e6'
  const background = opts.background ?? '#2a3140'
  const paddingX = opts.paddingX ?? 14
  const height = opts.height ?? Math.round(font.size * 2.2)
  const block = !!opts.block
  const align = opts.align ?? (block ? 'left' : 'center')
  const hugWidth = Math.ceil(measureTextWidth(label, font) + 2 * paddingX)

  const hoverBg = opts.hoverBackground ?? '#38414f'
  const pressBg = opts.pressBackground ?? '#52627d'
  const bg = svgElements.rect({
    x: 0,
    y: 0,
    width: hugWidth,
    height,
    rx: 6,
    ry: 6,
    fill: background,
  })
  const txt = svgElements.text(
    {
      y: Math.round(height / 2 + font.size * 0.34),
      fill: color,
      'font-family': font.family ?? 'system-ui, sans-serif',
      'font-size': String(font.size),
      'font-weight': font.weight != null ? String(font.weight) : undefined,
    },
    label
  ) as unknown as SVGTextElement
  const el = svgElements.g(
    { 'data-box-button': '' },
    bg,
    txt
  ) as unknown as SVGGElement

  // Size the rect + place the label for a given width.
  const lay = (w: number): void => {
    bg.setAttribute('width', String(w))
    if (align === 'left') {
      txt.setAttribute('x', String(paddingX))
      txt.setAttribute('text-anchor', 'start')
    } else {
      txt.setAttribute('x', String(w / 2))
      txt.setAttribute('text-anchor', 'middle')
    }
  }
  lay(hugWidth)

  return {
    el,
    kind: block ? 'block' : 'inline',
    measure: () => (block ? { height } : { width: hugWidth, height }),
    paint: block ? (w) => lay(w) : undefined,
    focusable: true,
    handleActivate: handlerOf<() => void>(opts, 'handleActivate', 'onActivate'),
    setState: (st) => {
      bg.setAttribute(
        'fill',
        st.pressed ? pressBg : st.hovered || st.focused ? hoverBg : background
      )
    },
  }
}
