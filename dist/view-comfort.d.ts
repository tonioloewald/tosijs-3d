import { type TangentBounds } from './edge-tab.js';
/**
 * How much of a panel may leave the view before it folds, and degrees added
 * to the measured view on each side (negative takes away).
 */
export interface ViewComfort {
    /** Percent of a panel past an edge before it folds to a tab. */
    fold: number;
    sides: number;
    top: number;
    bottom: number;
}
export declare const DEFAULT_VIEW_COMFORT: Readonly<ViewComfort>;
/** How far each edge can move, degrees. */
export declare const VIEW_COMFORT_RANGE: {
    readonly min: -25;
    readonly max: 15;
};
/** How far the fold point can go, percent of the panel. */
export declare const VIEW_FOLD_RANGE: {
    readonly min: 10;
    readonly max: 90;
};
/** A stored or given value made valid: missing or wrong numbers take the default. */
export declare function readViewComfort(value: unknown): ViewComfort;
/** This person's setting (the defaults until they change it). */
export declare function viewComfort(): ViewComfort;
/** Change some of it; kept for the site, applied at once. */
export declare function setViewComfort(changes: Partial<ViewComfort>): ViewComfort;
/** Back to the defaults (nothing kept, so a change to them reaches this person). */
export declare function resetViewComfort(): ViewComfort;
/** An edit of the setting that is shown at once and kept only when saved. */
export interface ViewComfortEdit {
    /** Change some of it: applied at once, kept on `save`. */
    set(changes: Partial<ViewComfort>): ViewComfort;
    /** Show the defaults; kept on `save` (as nothing stored). */
    restoreDefaults(): ViewComfort;
    /** Keep what is shown, and end the edit. */
    save(): ViewComfort;
    /** Put back what was kept, and end the edit. */
    cancel(): ViewComfort;
}
/**
 * Start an edit: `viewComfort()` (and every listener) shows its changes at
 * once, and nothing is kept until `save`. Starting another edit cancels this
 * one; an ended edit does nothing.
 */
export declare function editViewComfort(): ViewComfortEdit;
/** Told of every change; returns a function that stops it. */
export declare function onViewComfort(cb: (c: ViewComfort) => void): () => void;
/**
 * A view (tangents of its half-angles) with the setting's edges applied: each edge
 * turned out by its number of degrees (in by a negative one). An edge moves in
 * by at most 60% of its measured angle, so a small window (see-through glasses,
 * ±15°) keeps a view on both sides of ahead; every edge stays within 85° of
 * ahead and each axis keeps at least 10° across, so no setting can leave a view
 * that nothing fits in.
 */
export declare function comfortView(view: TangentBounds, comfort?: ViewComfort): TangentBounds;
/** An edge of the view, as the Headset view editor drags it. */
export type ViewEdge = 'left' | 'right' | 'top' | 'bottom';
/**
 * The edge of `view` (tangents) that a point (tangents) is on, within
 * `toleranceDeg`, or null. Nearest wins; a point must also be alongside the
 * edge (between its ends, give or take the tolerance).
 */
export declare function viewEdgeAt(p: {
    x: number;
    y: number;
}, view: TangentBounds, toleranceDeg?: number): ViewEdge | null;
/**
 * The setting that puts `edge` where the point is, against the view the
 * headset measured: whole degrees of room past the measured edge (negative
 * inside it), clamped. The left and right edges are one setting (`sides`).
 */
export declare function dragViewEdge(edge: ViewEdge, p: {
    x: number;
    y: number;
}, measured: TangentBounds): Partial<ViewComfort>;
/**
 * The person's view from a headset's eyes (tangents, each eye's bounds): the
 * view both eyes share with the setting applied (`comfortView`), and never
 * past what either eye draws, so nothing is placed where it cannot be seen.
 * The edge tabs, the system bar, the panel layout and the Headset view box
 * all use it. `comfortView` alone does not cap.
 */
export declare function comfortViewOf(eyes: TangentBounds[], comfort?: ViewComfort, into?: TangentBounds): TangentBounds;
//# sourceMappingURL=view-comfort.d.ts.map