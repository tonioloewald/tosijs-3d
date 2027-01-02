/*
# panel-orbit

**Where a spatial panel sits, and how dragging moves it.** Pure — no Babylon, no
DOM — so the placement rule can be tested without a headset.

A panel in a headset is parented to a reference frame at a fixed local offset:
rock-steady relative to you, and something you can point at. What it has not had
is a way to *move* it, so a panel seated above your eyeline had to be read by
looking up while you edited something below you.

## It rides a sphere

Tonio: *"Panel dragging seems simple enough. Drag it on the surface of a sphere
around its rig anchor."* That is the whole model, and it is worth saying why it
is better than the obvious alternative of dragging it on a plane:

| | on a sphere | free in space |
| --- | --- | --- |
| distance | **constant** — it cannot be shoved into your face or out of reach | drifts every drag |
| facing | falls out — it always looks back at the centre | needs its own billboard rule |
| what you control | two angles | six degrees of freedom, by accident |
| losing it | bounded by the clamps below | trivial |

So the state is two angles and a radius, the radius does not change while you
drag, and the panel re-aims at the anchor after every move. Nothing needs to
remember a pose.

## A limit you can feel, not one you hit

A hard stop is the right RESTING behaviour and the wrong LIVE one. The panel
simply stops following your hand, and in a headset — where the only feedback is
what you can see — that reads as a dropped drag rather than a limit. Tonio: *"It
could follow you and rubber band back."*

So a drag past a limit keeps following you and stiffens (`bandOrbit`,
`rubberBand`), and letting go springs back to the clamp (`clampOrbit`). The two
together are what make it a band rather than simply a bigger box: the panel may
PASS a limit, and may never come to REST past one.

`rubberBand` is `max · (1 - e^(-over/max))`, which earns its place over a linear
scale with a cap three times over — it starts at 1:1 so a small overshoot feels
like nothing unusual, it stiffens smoothly rather than arriving at a second hard
stop, and it asymptotes, so pulling harder never takes the panel anywhere new.

## The clamps exist because you cannot chase what you cannot see

`elevationDeg` stops short of straight up and well short of straight down, and
`azimuthDeg` stops before the panel goes behind you.

That is not tidiness. **The controls for recovering a lost panel are ON the
panel** — Exit VR and Re-seat live in its header — so a panel dragged behind
your shoulder is one you cannot reach the recovery button of. A clamp you
occasionally notice is much cheaper than a session you have to end by taking the
headset off.

Straight up is excluded for a second reason: azimuth is undefined at the pole,
so a drag through it would spin the panel around a direction you did not choose.

## One layout, two presentations

A page places its system panels once, with the pins it uses on a screen
(`screenAnchor`: edges, gaps, `%`, an anchor point). Flat, they are solved in
the canvas, in CSS pixels. In a headset they are solved in a RECTANGLE that
stands in for the canvas: the safe frustum, what is in view ahead without
turning, from just under the system bar to the bottom of the view and as wide
as the view, each inset by a margin (`xrLayoutRect`). The view is the
person's (view-comfort: by default a little past where both eyes see). A page
whose layout wants more or less room across says so with
`<tosi-b3d xr-layout-wide="100">`, degrees all the way across: wider than the
view, its outer columns are reached by turning the head. It is measured in the
units a panel is drawn in there (a viewBox unit is 1.8 mm at 1.4 m), laid on
the sphere the panels ride so that equal units are equal angles.

So the same solve runs in both (`xrLayoutSeat`): two columns stay two columns,
a gap stays a gap, a panel taller than the room below its top is drawn smaller,
as it is on a screen, and nothing that does not overlap on a screen overlaps in
the headset. Seating each panel on its own from its pin, as before, did not
keep the gaps between panels of different heights, and a column ran into
itself.

One thing differs. The rectangle's bottom is the view's bottom at its SIDES,
and a view's bottom is lower ahead of you than at its sides, so a panel pinned
to the bottom that does not reach the sides (a status line in the middle) would
sit well above the bottom of the view. Panels pinned to the bottom therefore go
lower, to the view's bottom where the widest of them ends (`xrBottomDrop`), all
by the same amount, so a stack built up from the bottom keeps its gaps.
*/

import {
  anchorLayout,
  anchorLength,
  type AnchorLength,
} from './anchor-layout.js'

/** A point in the anchor's local space. */
export interface OrbitVec3 {
  x: number
  y: number
  z: number
}

/**
 * A panel's seat on its sphere.
 *
 * `azimuthDeg` is 0 straight ahead and grows to the RIGHT; `elevationDeg` is 0
 * at eye level and grows UP. Degrees, per this library's convention — these are
 * authored and read by people.
 */
export interface Orbit {
  azimuthDeg: number
  elevationDeg: number
  radius: number
}

/**
 * Furthest up a panel may be dragged. From the headset, of a panel seated
 * this high: *"It starts about as high as it should be allowed."* Panels now
 * start lower, under the system bar (`xrBarElevation`).
 */
export const ORBIT_MAX_ELEVATION = 60
/**
 * Furthest down. Deliberately further than the ceiling: looking down is
 * comfortable and looking up is not, so the band is asymmetric on purpose.
 */
export const ORBIT_MIN_ELEVATION = -70
/** Furthest to either side. Short of your shoulder line. */
export const ORBIT_MAX_AZIMUTH = 110

/**
 * How far past a limit a drag may VISIBLY stretch before it springs back.
 *
 * A hard stop is the right resting behaviour and the wrong live one: the panel
 * simply stops following your hand, which reads as a dropped drag rather than a
 * limit — and in a headset, where the only feedback is what you can see, there
 * is nothing else to tell you which it was. Tonio: *"It could follow you and
 * rubber band back."*
 *
 * So the band is feedback, not a wider clamp. It never becomes a place the
 * panel can rest.
 */
export const ORBIT_RUBBER_BAND = 18

/**
 * Where the system bar sits in a headset before the view is measured, in
 * degrees above the horizon. Once it is, the bar sits at the top of the view
 * (`xrBarElevation`), which by default is about here on a Quest 3.
 */
export const XR_BAR_NOTICE_DEG = 20
/** Room kept between a placed thing and the edge of the view, degrees. */
export const XR_VIEW_MARGIN_DEG = 3

/**
 * Where the system bar goes: at the top of the view (degrees above straight
 * ahead, looking level), under it by `XR_VIEW_MARGIN_DEG`. The view is the
 * person's (view-comfort), so the top edge they set in Headset view is where
 * the bar is, and the bar marks where the view ends. Never above the top of
 * the lens (`lensTopDeg`, the view the headset measured): a top set past the
 * lens would put the bar where nothing is drawn. Never below the horizon.
 */
export function xrBarElevation(
  viewTopDeg: number,
  barHalfDeg: number,
  lensTopDeg: number
): number {
  return Math.max(
    0,
    Math.min(viewTopDeg, lensTopDeg) - barHalfDeg - XR_VIEW_MARGIN_DEG
  )
}

/**
 * The middle of a panel hung under the bar, its top at `topDeg`: lifted (up to
 * `ceilingDeg`, the bar's lower edge) so its bottom stays `XR_VIEW_MARGIN_DEG`
 * above the view's bottom, if it can. A panel taller than the room stays
 * hung from the bar, never over it.
 */
export function hangUnder(
  topDeg: number,
  halfDeg: number,
  viewBottomDeg: number,
  ceilingDeg: number
): number {
  let centre = topDeg - halfDeg
  const short = viewBottomDeg + XR_VIEW_MARGIN_DEG - (centre - halfDeg)
  if (short > 0)
    centre += Math.min(short, Math.max(0, ceilingDeg - (centre + halfDeg)))
  return centre
}

/**
 * The seat elevation whose panel's middle is at `centreDeg` (the inverse of
 * `orbitCentre`, which names an edge): above the horizon a seat is the top
 * edge, below it the bottom, and every seat within half a panel of the
 * horizon centres it there.
 */
export function seatForCentre(
  centreDeg: number,
  angularHeightDeg: number
): number {
  const half = angularHeightDeg / 2
  if (centreDeg > 0) return centreDeg + half
  if (centreDeg < 0) return centreDeg - half
  return 0
}

const DEG = Math.PI / 180
const clamp = (v: number, lo: number, hi: number) =>
  v < lo ? lo : v > hi ? hi : v

/**
 * Hold a seat inside the reachable band.
 *
 * Radius is clamped positive rather than left alone: a zero or negative radius
 * puts the panel at the anchor's origin — inside your head — where it is both
 * unreadable and unpickable, and nothing downstream would report why.
 */
export function clampOrbit(o: Orbit): Orbit {
  return {
    azimuthDeg: clamp(o.azimuthDeg, -ORBIT_MAX_AZIMUTH, ORBIT_MAX_AZIMUTH),
    elevationDeg: clamp(
      o.elevationDeg,
      ORBIT_MIN_ELEVATION,
      ORBIT_MAX_ELEVATION
    ),
    radius: Math.max(0.1, o.radius),
  }
}

/**
 * The local position a seat puts the panel at.
 *
 * Forward is +Z, up is +Y, right is +X — the engine's frame, so the result
 * drops straight onto a `TransformNode.position`.
 */
export function orbitPosition(o: Orbit): OrbitVec3 {
  const az = o.azimuthDeg * DEG
  const el = o.elevationDeg * DEG
  const horiz = Math.cos(el) * o.radius
  return {
    x: Math.sin(az) * horiz,
    y: Math.sin(el) * o.radius,
    z: Math.cos(az) * horiz,
  }
}

/**
 * The seat a position corresponds to. Inverse of `orbitPosition`.
 *
 * A point at the origin has no direction, so it reports straight ahead rather
 * than whatever `atan2(0, 0)` happens to give — the same rule `windToPolar`
 * follows, and for the same reason: a bearing nobody chose flickers.
 */
export function orbitOf(p: OrbitVec3): Orbit {
  const radius = Math.hypot(p.x, p.y, p.z)
  if (radius < 1e-9) return { azimuthDeg: 0, elevationDeg: 0, radius: 0 }
  const horiz = Math.hypot(p.x, p.z)
  return {
    azimuthDeg: Math.atan2(p.x, p.z) / DEG,
    elevationDeg: Math.atan2(p.y, horiz) / DEG,
    radius,
  }
}

/**
 * Where a POINTING RAY lands on the sphere — the drag, done properly.
 *
 * ⚠️ NOT the ray's direction. The direction belongs to the CONTROLLER and the
 * sphere is centred on your HEAD, so applying one to the other treats your hand
 * as if it were at your eyes. The panel then sits where the arithmetic says
 * rather than where you are pointing, and every wobble of your hand swings it
 * by the whole offset between the two — which is what "jittery, and doesn't
 * track the cursor" was.
 *
 * The question is "where on my sphere am I pointing", so: take a point along
 * the ray at the sphere's radius, and ask which way THAT lies from the centre.
 * Both arguments are in the anchor's own space; the caller does the transform,
 * and must transform the origin as a POINT and the direction as a VECTOR —
 * using the same one for both is the same class of error again.
 */
export function orbitFromAim(
  rayOrigin: OrbitVec3,
  rayDirection: OrbitVec3,
  current: Orbit
): Orbit {
  const len = Math.hypot(rayDirection.x, rayDirection.y, rayDirection.z)
  if (!Number.isFinite(len) || len < 1e-9) return { ...current }
  const k = current.radius / len
  return orbitFromDirection(
    {
      x: rayOrigin.x + rayDirection.x * k,
      y: rayOrigin.y + rayDirection.y * k,
      z: rayOrigin.z + rayDirection.z * k,
    },
    current
  )
}

/**
 * One axis of the rubber band: how far past a limit an overshoot SHOWS.
 *
 * `max · (1 - e^(-over/max))`. Three properties earn it over a linear scale
 * with a cap: it starts at 1:1 so small overshoots feel like nothing unusual,
 * it stiffens smoothly rather than hitting a second hard stop, and it asymptotes
 * — pull as far as you like and the panel never runs away.
 */
export function rubberBand(over: number, max = ORBIT_RUBBER_BAND): number {
  if (!(max > 0) || !Number.isFinite(over)) return 0
  const sign = over < 0 ? -1 : 1
  return sign * max * (1 - Math.exp(-Math.abs(over) / max))
}

/**
 * A seat for LIVE DRAG feedback: inside the band it is exact, outside it
 * stretches and stiffens.
 *
 * Pair it with `clampOrbit` on release — that is what makes it a band rather
 * than a bigger box. A panel must never come to rest out here, because out here
 * is where its own recovery buttons are hard to reach.
 */
export function bandOrbit(o: Orbit): Orbit {
  const soften = (v: number, lo: number, hi: number) =>
    v > hi ? hi + rubberBand(v - hi) : v < lo ? lo + rubberBand(v - lo) : v
  return {
    azimuthDeg: soften(o.azimuthDeg, -ORBIT_MAX_AZIMUTH, ORBIT_MAX_AZIMUTH),
    elevationDeg: soften(
      o.elevationDeg,
      ORBIT_MIN_ELEVATION,
      ORBIT_MAX_ELEVATION
    ),
    radius: Math.max(0.1, o.radius),
  }
}

/**
 * Where a pointing direction puts the panel, at the radius it already has.
 *
 * This is the drag: the panel goes where you point, and the radius comes from
 * where it already was rather than from how far away you happened to aim. The
 * direction need not be unit-length; a zero direction leaves the seat alone,
 * because a controller reporting nothing should not fling the panel to a corner.
 *
 * ⚠️ RAW — neither clamped nor banded, because only the caller knows which it
 * wants. `bandOrbit` while the hand is down, `clampOrbit` when it lets go.
 */
export function orbitFromDirection(dir: OrbitVec3, current: Orbit): Orbit {
  const len = Math.hypot(dir.x, dir.y, dir.z)
  if (!Number.isFinite(len) || len < 1e-9) return { ...current }
  const seat = orbitOf(dir)
  return {
    azimuthDeg: seat.azimuthDeg,
    elevationDeg: seat.elevationDeg,
    radius: current.radius,
  }
}

/**
 * How tall a panel looks from the anchor, in degrees.
 *
 * A panel's height is metres; a seat is angles. This is the bridge, and it is
 * why the same panel needs more room low down than it does close up.
 */
export function angularHeight(height: number, radius: number): number {
  if (!(radius > 0) || !(height > 0)) return 0
  return (2 * Math.atan(height / 2 / radius)) / DEG
}

/**
 * The CENTRE a seat puts the panel's centre at, given how tall it looks.
 *
 * A seat names the edge FURTHEST from the equator, and the panel extends back
 * TOWARD eye level. Tonio, from the headset: *"Panels below the equator should
 * be bottom relative."*
 *
 * The reason generalises to both halves. Centre-anchoring makes a tall panel
 * grow in BOTH directions, so half of it goes somewhere worse than where you
 * put it: a panel seated at −40° trails down past −70° into the floor, and one
 * seated at the 60° ceiling pushes its top above the ceiling it was clamped to.
 * Pinning the far edge means the extra height always lands somewhere more
 * comfortable, and the seat you dragged to is the extreme rather than the
 * middle.
 *
 * At the equator the two halves agree at centred, so there is no discontinuity
 * to feel as you drag through it.
 */
export function orbitCentre(seat: Orbit, angularHeightDeg: number): Orbit {
  const half = angularHeightDeg / 2
  /*
  BLENDED ACROSS THE HORIZON, not switched at it.

  A hard `elevation >= 0 ? -half : +half` is fully top-pinned just above the
  equator and fully bottom-pinned just below, so dragging through eye level
  moved the panel by its ENTIRE height in one frame. Tonio: "the pinning getting
  offset when it switches from bottom to top pin at horizon, but that's kind of
  acceptable." It is not, and it is a one-line fix.

  Ramping over the panel's own half-height keeps every property the hard switch
  had — fully pinned by the time you are half a panel from the horizon, so the
  ceiling and floor cases are unchanged — and adds the one it lacked. At the
  equator the shift is zero, which is also just right: a panel at eye level
  should be centred on eye level, not hanging off one edge of it.
  */
  const blend = Math.max(1e-6, half)
  const t = Math.max(-1, Math.min(1, seat.elevationDeg / blend))
  const shift = -half * t
  return {
    azimuthDeg: seat.azimuthDeg,
    elevationDeg: seat.elevationDeg + shift,
    radius: seat.radius,
  }
}

/**
 * How far a seat had to be clamped — `0` when the drag landed inside the band.
 *
 * Exists so a caller can SAY so: a panel that stops following your hand with no
 * explanation reads as a broken drag rather than a limit, and the fix is a nudge
 * of feedback rather than a wider band.
 */
export function orbitClampedBy(wanted: Orbit): number {
  const held = clampOrbit(wanted)
  return Math.max(
    Math.abs(held.azimuthDeg - wanted.azimuthDeg),
    Math.abs(held.elevationDeg - wanted.elevationDeg)
  )
}

/**
 * Where a panel's middle goes so the bar is not over it. A panel brought to
 * your gaze near the bar overlapped it, and the two sit at one distance, so
 * the bar covered it. Where they would overlap side to side, the panel is
 * lowered until its top is under the bar, as one hung from the bar is
 * (`hangUnder`); elsewhere it stays where you look.
 */
export function clearOfBar(
  azimuthDeg: number,
  elevationDeg: number,
  halfWideDeg: number,
  halfDeg: number,
  bar: { elevationDeg: number; halfDeg: number; halfWideDeg: number },
  viewBottomDeg: number
): number {
  if (Math.abs(azimuthDeg) >= bar.halfWideDeg + halfWideDeg) return elevationDeg
  const ceiling = bar.elevationDeg - bar.halfDeg - 0.5
  if (elevationDeg + halfDeg <= ceiling) return elevationDeg
  return hangUnder(ceiling - 1, halfDeg, viewBottomDeg, ceiling)
}

/** Room kept inside the view around the headset's layout rectangle, degrees. */
export const XR_LAYOUT_MARGIN_DEG = 5
/**
 * At most this far either side of ahead, unless the page says otherwise. It
 * was 35, which left the rectangle 70° across in a headset that shows 108°:
 * an editor's two columns crowded into the middle of the view.
 */
export const XR_LAYOUT_HALF_WIDE_DEG = 50

/** The widest a page may make it, all the way across: past this it is behind you. */
export const XR_LAYOUT_MAX_WIDE_DEG = 160

/** A length in a layout: units, a fraction of the axis, or of the shorter side. */
export type LayoutLength = number | `${number}%` | `${number}vmin`

/** Where a panel is pinned in a layout (a system panel's `screenAnchor`). */
export interface LayoutPin {
  left?: LayoutLength
  right?: LayoutLength
  top?: LayoutLength
  bottom?: LayoutLength
  anchorX?: number
  anchorY?: number
  anchor?: 'center'
  height?: LayoutLength
}

/** The headset's stand-in for the canvas (see "One layout, two presentations"). */
export interface XrLayoutRect {
  /** Its size in layout units (a CSS pixel flat, a viewBox unit here). */
  width: number
  height: number
  /** Degrees per unit, at the panels' distance. */
  unitDeg: number
  /** The elevation of its top edge (y = 0), degrees. */
  topDeg: number
}

/**
 * The headset's layout rectangle. `underBar` is where panels start below the
 * bar on a screen (units): that line goes just under the headset's bar, so
 * the band above it is the bar's, as on a screen. Its sides are the view's
 * (no further than `XR_LAYOUT_HALF_WIDE_DEG`) and its bottom the view's
 * bottom AT those sides, each inset by `XR_LAYOUT_MARGIN_DEG`: a view's edges
 * are straight in tangents, so in angles its bottom rises toward its sides
 * (a -45° bottom is -39° at 35° across). `wideDeg` is the page's own width
 * for it, all the way across: used as given, whatever the view (wider than
 * the view, its outer columns are reached by turning the head).
 */
export function xrLayoutRect(o: {
  barElevationDeg: number
  barHalfDeg: number
  viewBottomDeg: number
  viewHalfWideDeg: number
  underBar: number
  metresPerUnit: number
  distance: number
  wideDeg?: number
}): XrLayoutRect {
  const unitDeg = o.metresPerUnit / o.distance / DEG
  const under = o.barElevationDeg - o.barHalfDeg - 0.5
  const topDeg = under + o.underBar * unitDeg
  const halfWide =
    o.wideDeg != null && o.wideDeg > 0
      ? Math.max(10, Math.min(XR_LAYOUT_MAX_WIDE_DEG, o.wideDeg) / 2)
      : Math.max(
          10,
          Math.min(
            XR_LAYOUT_HALF_WIDE_DEG,
            o.viewHalfWideDeg - XR_LAYOUT_MARGIN_DEG
          )
        )
  const atSides =
    Math.atan(Math.tan(o.viewBottomDeg * DEG) * Math.cos(halfWide * DEG)) / DEG
  const bottomDeg = Math.min(under - 10, atSides + XR_LAYOUT_MARGIN_DEG)
  return {
    width: (2 * halfWide) / unitDeg,
    height: (topDeg - bottomDeg) / unitDeg,
    unitDeg,
    topDeg,
  }
}

/**
 * Where a panel `size` units big, pinned by `pin`, sits in the rectangle:
 * its middle's angles and the scale it is drawn at (below 1 when the room
 * under its top is shorter than it, as on a screen). Unpinned, it hangs
 * under the bar, centred. `underBar` is where an unpinned one starts. One
 * pinned to the bottom sits `bottomDropDeg` lower (`xrBottomDrop`).
 */
export function xrLayoutSeat(
  pin: LayoutPin | undefined,
  size: { width: number; height: number },
  rect: XrLayoutRect,
  underBar: number,
  /** How much lower a panel pinned to the bottom goes (`xrBottomDrop`). */
  bottomDropDeg = 0
): {
  azimuthDeg: number
  elevationDeg: number
  scale: number
  /** Half of what it covers side to side, seated there (degrees). */
  halfWideDeg: number
} {
  const p: LayoutPin = pin ?? { left: '50%', anchorX: 0.5, top: underBar }
  const vmin = Math.min(rect.width, rect.height)
  const len = (v: LayoutLength | undefined): AnchorLength | undefined =>
    typeof v === 'string' && v.endsWith('vmin')
      ? (parseFloat(v) / 100) * vmin
      : (v as AnchorLength | undefined)
  // As a screen fits it: a stated height, else no taller than the room
  // below its top (and never under 80).
  const top = typeof p.top === 'number' ? p.top : underBar
  const scale =
    p.height != null
      ? anchorLength(len(p.height)!, rect.height) / size.height
      : Math.min(1, Math.max(80, rect.height - top - 8) / size.height)
  const w = size.width * scale
  const h = size.height * scale
  const [box] = anchorLayout(
    [
      {
        left: len(p.left),
        right: len(p.right),
        top: len(p.top),
        bottom: len(p.bottom),
        anchorX: p.anchorX,
        anchorY: p.anchorY,
        anchor: p.anchor,
        width: w,
        height: h,
      },
    ],
    { width: rect.width, height: rect.height }
  ).boxes
  const elevationDeg =
    rect.topDeg -
    (box.y + box.height / 2) * rect.unitDeg -
    (pinnedToBottom(p) ? bottomDropDeg : 0)
  /*
  ITS PINNED EDGE STAYS PUT. Off the horizon a panel facing you covers more
  azimuth than on it (1 / cos of its elevation), while the view's sides are
  at one azimuth all the way down. So the point a pin places (its left edge
  for a left pin, right for a right pin) goes at its azimuth in the layout
  and the panel grows away from it: a column's outer edge stays straight and
  in view.
  */
  const ax =
    p.anchor === 'center'
      ? 0.5
      : p.anchorX ?? (p.left == null && p.right != null ? 1 : 0)
  const pointAz = (box.x + ax * box.width - rect.width / 2) * rect.unitDeg
  const halfTan = (box.width / 2) * rect.unitDeg * DEG
  const halfAz =
    Math.atan(halfTan / Math.max(0.2, Math.cos(elevationDeg * DEG))) / DEG
  const azimuthDeg = pointAz + (1 - 2 * ax) * halfAz
  return { azimuthDeg, elevationDeg, scale, halfWideDeg: halfAz }
}

/** Pinned by its bottom edge alone (a top pin as well stretches it). */
function pinnedToBottom(pin: LayoutPin | undefined): boolean {
  return pin?.bottom != null && pin.top == null
}

/**
 * How much lower than the layout rectangle the panels pinned to the bottom
 * go, in degrees (`xrLayoutSeat`'s `bottomDropDeg`). The rectangle's bottom
 * is the view's bottom at the rectangle's sides; ahead of you the view goes
 * lower (its edges are straight in tangents). Each such panel could go down
 * to the view's bottom at its own far edge, `XR_LAYOUT_MARGIN_DEG` above it;
 * all of them take the least of those, so they move together and a stack
 * built up from the bottom keeps its gaps. `panels` are the page's panels
 * (others are ignored); none pinned to the bottom gives 0.
 */
export function xrBottomDrop(
  panels: {
    pin: LayoutPin | undefined
    size: { width: number; height: number }
  }[],
  rect: XrLayoutRect,
  underBar: number,
  viewBottomDeg: number
): number {
  const rectBottom = rect.topDeg - rect.height * rect.unitDeg
  let least = Infinity
  for (const { pin, size } of panels) {
    if (!pinnedToBottom(pin)) continue
    // Twice: lower down a panel covers more from side to side, so the
    // second pass measures it where the first would put it, and its answer
    // (the smaller one) leaves it inside that.
    let own = 0
    for (let pass = 0; pass < 2; pass++) {
      const s = xrLayoutSeat(pin, size, rect, underBar, own)
      const far = Math.min(89, Math.abs(s.azimuthDeg) + s.halfWideDeg)
      const floor =
        Math.atan(Math.tan(viewBottomDeg * DEG) * Math.cos(far * DEG)) / DEG +
        XR_LAYOUT_MARGIN_DEG
      own = Math.max(0, rectBottom - floor)
    }
    least = Math.min(least, own)
  }
  return Number.isFinite(least) ? least : 0
}
