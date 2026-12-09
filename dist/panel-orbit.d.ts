/** A point in the anchor's local space. */
export interface OrbitVec3 {
    x: number;
    y: number;
    z: number;
}
/**
 * A panel's seat on its sphere.
 *
 * `azimuthDeg` is 0 straight ahead and grows to the RIGHT; `elevationDeg` is 0
 * at eye level and grows UP. Degrees, per this library's convention — these are
 * authored and read by people.
 */
export interface Orbit {
    azimuthDeg: number;
    elevationDeg: number;
    radius: number;
}
/**
 * Furthest up a panel may be dragged. From the headset, of a panel seated
 * this high: *"It starts about as high as it should be allowed."* Panels now
 * start lower, under the system bar (`xrBarElevation`).
 */
export declare const ORBIT_MAX_ELEVATION = 60;
/**
 * Furthest down. Deliberately further than the ceiling: looking down is
 * comfortable and looking up is not, so the band is asymmetric on purpose.
 */
export declare const ORBIT_MIN_ELEVATION = -70;
/** Furthest to either side. Short of your shoulder line. */
export declare const ORBIT_MAX_AZIMUTH = 110;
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
export declare const ORBIT_RUBBER_BAND = 18;
/**
 * Where the system bar sits in a headset before the view is measured, in
 * degrees above the horizon. Once it is, the bar sits at the top of the view
 * (`xrBarElevation`), which by default is about here on a Quest 3.
 */
export declare const XR_BAR_NOTICE_DEG = 20;
/** Room kept between a placed thing and the edge of the view, degrees. */
export declare const XR_VIEW_MARGIN_DEG = 3;
/**
 * Where the system bar goes: at the top of the view (degrees above straight
 * ahead, looking level), under it by `XR_VIEW_MARGIN_DEG`. The view is the
 * person's (view-comfort), so the top edge they set in Headset view is where
 * the bar is, and the bar marks where the view ends. Never above the top of
 * the lens (`lensTopDeg`, the view the headset measured): a top set past the
 * lens would put the bar where nothing is drawn. Never below the horizon.
 */
export declare function xrBarElevation(viewTopDeg: number, barHalfDeg: number, lensTopDeg: number): number;
/**
 * The middle of a panel hung under the bar, its top at `topDeg`: lifted (up to
 * `ceilingDeg`, the bar's lower edge) so its bottom stays `XR_VIEW_MARGIN_DEG`
 * above the view's bottom, if it can. A panel taller than the room stays
 * hung from the bar, never over it.
 */
export declare function hangUnder(topDeg: number, halfDeg: number, viewBottomDeg: number, ceilingDeg: number): number;
/**
 * The seat elevation whose panel's middle is at `centreDeg` (the inverse of
 * `orbitCentre`, which names an edge): above the horizon a seat is the top
 * edge, below it the bottom, and every seat within half a panel of the
 * horizon centres it there.
 */
export declare function seatForCentre(centreDeg: number, angularHeightDeg: number): number;
/**
 * Hold a seat inside the reachable band.
 *
 * Radius is clamped positive rather than left alone: a zero or negative radius
 * puts the panel at the anchor's origin — inside your head — where it is both
 * unreadable and unpickable, and nothing downstream would report why.
 */
export declare function clampOrbit(o: Orbit): Orbit;
/**
 * The local position a seat puts the panel at.
 *
 * Forward is +Z, up is +Y, right is +X — the engine's frame, so the result
 * drops straight onto a `TransformNode.position`.
 */
export declare function orbitPosition(o: Orbit): OrbitVec3;
/**
 * The seat a position corresponds to. Inverse of `orbitPosition`.
 *
 * A point at the origin has no direction, so it reports straight ahead rather
 * than whatever `atan2(0, 0)` happens to give — the same rule `windToPolar`
 * follows, and for the same reason: a bearing nobody chose flickers.
 */
export declare function orbitOf(p: OrbitVec3): Orbit;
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
export declare function orbitFromAim(rayOrigin: OrbitVec3, rayDirection: OrbitVec3, current: Orbit): Orbit;
/**
 * One axis of the rubber band: how far past a limit an overshoot SHOWS.
 *
 * `max · (1 - e^(-over/max))`. Three properties earn it over a linear scale
 * with a cap: it starts at 1:1 so small overshoots feel like nothing unusual,
 * it stiffens smoothly rather than hitting a second hard stop, and it asymptotes
 * — pull as far as you like and the panel never runs away.
 */
export declare function rubberBand(over: number, max?: number): number;
/**
 * A seat for LIVE DRAG feedback: inside the band it is exact, outside it
 * stretches and stiffens.
 *
 * Pair it with `clampOrbit` on release — that is what makes it a band rather
 * than a bigger box. A panel must never come to rest out here, because out here
 * is where its own recovery buttons are hard to reach.
 */
export declare function bandOrbit(o: Orbit): Orbit;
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
export declare function orbitFromDirection(dir: OrbitVec3, current: Orbit): Orbit;
/**
 * How tall a panel looks from the anchor, in degrees.
 *
 * A panel's height is metres; a seat is angles. This is the bridge, and it is
 * why the same panel needs more room low down than it does close up.
 */
export declare function angularHeight(height: number, radius: number): number;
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
export declare function orbitCentre(seat: Orbit, angularHeightDeg: number): Orbit;
/**
 * How far a seat had to be clamped — `0` when the drag landed inside the band.
 *
 * Exists so a caller can SAY so: a panel that stops following your hand with no
 * explanation reads as a broken drag rather than a limit, and the fix is a nudge
 * of feedback rather than a wider band.
 */
export declare function orbitClampedBy(wanted: Orbit): number;
/**
 * Where a panel's middle goes so the bar is not over it. A panel brought to
 * your gaze near the bar overlapped it, and the two sit at one distance, so
 * the bar covered it. Where they would overlap side to side, the panel is
 * lowered until its top is under the bar, as one hung from the bar is
 * (`hangUnder`); elsewhere it stays where you look.
 */
export declare function clearOfBar(azimuthDeg: number, elevationDeg: number, halfWideDeg: number, halfDeg: number, bar: {
    elevationDeg: number;
    halfDeg: number;
    halfWideDeg: number;
}, viewBottomDeg: number): number;
/** Room kept inside the view around the headset's layout rectangle, degrees. */
export declare const XR_LAYOUT_MARGIN_DEG = 5;
/** At most this far either side of ahead: past it you turn to read. */
export declare const XR_LAYOUT_HALF_WIDE_DEG = 35;
/** A length in a layout: units, a fraction of the axis, or of the shorter side. */
export type LayoutLength = number | `${number}%` | `${number}vmin`;
/** Where a panel is pinned in a layout (a system panel's `screenAnchor`). */
export interface LayoutPin {
    left?: LayoutLength;
    right?: LayoutLength;
    top?: LayoutLength;
    bottom?: LayoutLength;
    anchorX?: number;
    anchorY?: number;
    anchor?: 'center';
    height?: LayoutLength;
}
/** The headset's stand-in for the canvas (see "One layout, two presentations"). */
export interface XrLayoutRect {
    /** Its size in layout units (a CSS pixel flat, a viewBox unit here). */
    width: number;
    height: number;
    /** Degrees per unit, at the panels' distance. */
    unitDeg: number;
    /** The elevation of its top edge (y = 0), degrees. */
    topDeg: number;
}
/**
 * The headset's layout rectangle. `underBar` is where panels start below the
 * bar on a screen (units): that line goes just under the headset's bar, so
 * the band above it is the bar's, as on a screen. Its sides are the view's
 * (no further than `XR_LAYOUT_HALF_WIDE_DEG`) and its bottom the view's
 * bottom AT those sides, each inset by `XR_LAYOUT_MARGIN_DEG`: a view's edges
 * are straight in tangents, so in angles its bottom rises toward its sides
 * (a -45° bottom is -39° at 35° across).
 */
export declare function xrLayoutRect(o: {
    barElevationDeg: number;
    barHalfDeg: number;
    viewBottomDeg: number;
    viewHalfWideDeg: number;
    underBar: number;
    metresPerUnit: number;
    distance: number;
}): XrLayoutRect;
/**
 * Where a panel `size` units big, pinned by `pin`, sits in the rectangle:
 * its middle's angles and the scale it is drawn at (below 1 when the room
 * under its top is shorter than it, as on a screen). Unpinned, it hangs
 * under the bar, centred. `underBar` is where an unpinned one starts.
 */
export declare function xrLayoutSeat(pin: LayoutPin | undefined, size: {
    width: number;
    height: number;
}, rect: XrLayoutRect, underBar: number): {
    azimuthDeg: number;
    elevationDeg: number;
    scale: number;
};
//# sourceMappingURL=panel-orbit.d.ts.map