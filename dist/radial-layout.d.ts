/** Screen-style direction: +x right, +y DOWN (a stick's y is flipped by the caller). */
export interface RadialDirection {
    x: number;
    y: number;
}
export interface RadialPickOptions {
    /** Below this length the direction picks nothing (0…1 for a stick; pixels for a pointer). */
    deadzone?: number;
}
/**
 * What the layout needs to know of an item. `weight` is its share of the
 * circle (default 1). `apart` sets it apart: a narrow empty gap either side
 * that picks nothing, and the ring turns so it points straight DOWN, opposite
 * the rest. That is for an item you should not pick by accident (drop, delete):
 * a smaller target with dead space round it, Fitts' law used backwards.
 */
export interface RadialShape {
    weight?: number;
    apart?: boolean;
    /**
     * Gated, like reverse gear: pull straight out into it, then sideways (either
     * way) to confirm; arriving from another slice never counts. Like `apart`, it
     * has a narrow empty gap either side (the sideways move goes there), but it
     * does not turn the ring. See `gatedPick`.
     */
    gated?: boolean;
    /**
     * Empty space, never drawn or picked: with `toward`, a ring that fans its
     * items over part of the circle (a ring near an edge, round a key).
     */
    spacer?: boolean;
    /** Turn the ring so this item's middle points here (radians clockwise from up). */
    toward?: number;
}
/** Each side of an `apart` item, as a share of an ordinary slice. */
export declare const RADIAL_APART_GAP = 0.3;
/** A slice's edges and middle, radians clockwise from up (`from` may be negative). */
export interface RadialArc {
    from: number;
    to: number;
    mid: number;
}
/**
 * Where each item's slice goes. A count is that many equal slices with item 0
 * at the top; shapes may differ in weight and be set apart (see `RadialShape`).
 */
export declare function radialLayout(items: number | readonly RadialShape[]): RadialArc[];
/**
 * The item a direction picks, or -1 inside the deadzone (or in the gap beside
 * an item set apart). `items` is a count (item 0 straight up, the rest
 * clockwise, equal slices) or shapes (see `radialLayout`).
 */
export declare function radialPick(dir: RadialDirection, items: number | readonly RadialShape[], options?: RadialPickOptions): number;
/** What `gatedPick` remembers between frames. */
export interface GateState {
    /** Last frame's raw pick (-1 a gap), or null when the pointer was in the middle. */
    last: number | null;
    /** The gated item pulled straight out into from the middle, else -1. */
    armed: number;
    /** The armed item has had its sideways move. */
    confirmed: boolean;
}
export declare const gateState: () => GateState;
/** One frame of `gatedPick`. */
export interface GatedPickResult {
    /** The item to light and pick on release, -1 for none. */
    pick: number;
    /** Pointing at a gated item that is not confirmed: light nothing. */
    blocked: boolean;
    /** The gated item pulled into from the middle, waiting for its sideways move, else -1. */
    armed: number;
}
/**
 * `radialPick` with gates (one frame; mutates `state`). A gated item is a
 * two-part gesture, like a car's reverse gear: pull STRAIGHT OUT from the
 * middle into it (that arms it, and still picks nothing), then move SIDEWAYS,
 * either way, out past its edge to confirm (how far does not matter; it stays
 * confirmed until the pointer goes back to the middle). Arriving on it from another slice
 * never arms it, so no sweep round the ring can land on it by accident. Back
 * to the middle starts again.
 */
export declare function gatedPick(state: GateState, dir: RadialDirection, items: readonly RadialShape[], options?: RadialPickOptions): GatedPickResult;
/** Item `i`: its angle (radians clockwise from up) and unit position (+y down). */
export declare function radialSlot(i: number, items: number | readonly RadialShape[]): {
    angle: number;
    x: number;
    y: number;
};
/** A slice's edges, radians clockwise from up. */
export declare function radialSlice(i: number, items: number | readonly RadialShape[]): {
    from: number;
    to: number;
};
/** How long a D-pad press must be held to be a hold (a menu), ms. */
export declare const DPAD_HOLD_MS = 300;
export interface PressState {
    /** When the press began (ms), or -1 while up. */
    since: number;
    /** The hold has fired for this press. */
    held: boolean;
}
export declare const pressState: () => PressState;
/**
 * One frame of a button that taps or holds: `'tap'` on a release before the
 * hold time, `'hold'` once when the hold time passes while down, `'release'`
 * on letting go after a hold, else null. Mutates `state`.
 */
export declare function pressStep(state: PressState, down: boolean, now: number, holdMs?: number): 'tap' | 'hold' | 'release' | null;
//# sourceMappingURL=radial-layout.d.ts.map