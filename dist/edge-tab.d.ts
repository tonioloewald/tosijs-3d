/** A direction in the head's frame: x right, y up, z ahead. */
export interface HeadVec {
    x: number;
    y: number;
    z: number;
}
/**
 * The view as tangents of its half-angles: a direction (x, y, 1) in the
 * head's frame is in view when `left <= x <= right` and `bottom <= y <= top`.
 */
export interface TangentBounds {
    left: number;
    right: number;
    bottom: number;
    top: number;
}
/** Where a panel is, in the head's view (tangents, as `TangentBounds`). */
export interface PanelExtent extends TangentBounds {
    /** Its middle: tangents when ahead, and when behind, the side it is on. */
    cx: number;
    cy: number;
    /** A corner is beside or behind the eye: the extent says nothing. */
    behind: boolean;
}
/**
 * How much of a panel (a fraction of its own width or height) may be past an
 * edge before it becomes a tab: until its middle leaves the view. In a headset
 * the person's `fold` setting (view-comfort) takes its place.
 */
export declare const EDGE_TAB_OVERHANG = 0.5;
/**
 * Room to spare, as a fraction of the view, that a tab needs before it opens
 * again; also how far a tab sits in from the edge.
 */
export declare const EDGE_TAB_MARGIN = 0.04;
/**
 * How much further in from the TOP edge a tab stands, as a fraction of the
 * view. None: the top of the view is the person's (view-comfort), set well
 * under the top of the lens, where the system bar is.
 */
export declare const EDGE_TAB_TOP_INSET = 0;
/** A tab's height, in radians of view (about 2.6°). */
export declare const EDGE_TAB_HEIGHT = 0.045;
/** The view both eyes share: the narrower bound on each side. */
export declare function tangentBounds(eyes: TangentBounds[]): TangentBounds;
/** What either eye draws: the wider bound on each side. */
export declare function unionBounds(eyes: TangentBounds[]): TangentBounds;
/**
 * A panel's corners (head frame) as an extent in the view. A corner less
 * than 3° ahead of the side of your head makes it `behind`: its tangent is
 * meaningless there.
 */
export declare function panelExtent(corners: HeadVec[]): PanelExtent;
/**
 * Is the panel a tab this frame? `collapsed` is what it was last frame, so
 * opening takes more room than closing (see the page).
 */
export declare function edgeCollapsed(p: PanelExtent, view: TangentBounds, collapsed: boolean, overhang?: number, margin?: number): boolean;
/**
 * The least turn, in degrees (right and up are positive), that brings a panel
 * into the view with `margin` (a fraction of the view) to spare on every
 * side. A panel that opens out of view moves by this much and no more, so it
 * stays as near as it can to where it was put. Null when it cannot fit: it is
 * behind or beside you, or bigger than the view on either axis.
 */
export declare function turnIntoView(p: PanelExtent, view: TangentBounds, margin?: number): {
    azimuthDeg: number;
    elevationDeg: number;
} | null;
/** Where a tab goes, in tangents, and which way it points. */
export interface EdgeTabSpot {
    x: number;
    y: number;
    /** Toward the panel: 0 is right, 90 up (degrees). */
    angleDeg: number;
    /** The edge it is against. */
    side: 'left' | 'right' | 'bottom' | 'top';
}
/**
 * Put a tab `halfW` by `halfH` (tangents) at the edge of the view, on the
 * line from the middle of the view toward the panel's middle, inset by
 * `margin` of the view.
 */
export declare function edgeTabSpot(p: PanelExtent, view: TangentBounds, halfW: number, halfH: number, margin?: number): EdgeTabSpot;
/** A tab already placed this frame (its middle and half sizes, tangents). */
export interface PlacedTab {
    x: number;
    y: number;
    halfW: number;
    halfH: number;
}
/**
 * Move a tab along its edge until it overlaps none already placed, toward
 * its own panel, and keep it in the view. Returns where it ends up.
 */
export declare function edgeTabAvoid(spot: EdgeTabSpot, halfW: number, halfH: number, placed: PlacedTab[], view: TangentBounds, margin?: number): {
    x: number;
    y: number;
};
/**
 * Where the corners of a tab facing the eye fall in the view: its middle in
 * direction (x, y, 1), `halfW` and `halfH` its half sizes over its distance,
 * upright. Off the axis a tab covers more tangent than its size says.
 */
export declare function tabRect(x: number, y: number, halfW: number, halfH: number): TangentBounds;
/**
 * Nudge a tab at (x, y) until all of it is inside the view, `margin` of the
 * view in from every edge, by its real corners (`tabRect`).
 */
export declare function fitTab(x: number, y: number, halfW: number, halfH: number, view: TangentBounds, margin?: number): {
    x: number;
    y: number;
};
//# sourceMappingURL=edge-tab.d.ts.map