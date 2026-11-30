/*
RADIAL LAYOUT, pure: where a radial menu's items go, which one a direction
picks, and whether a D-pad press was a tap or a hold. No DOM, no Babylon.

Picking is by ANGLE alone, past a small deadzone: each item owns a slice of
the circle out to infinity, so a target is as wide as the screen allows and
a flick in roughly the right direction lands on it (Fitts' law with
unbounded targets). The first item is at the top; they go clockwise. An
item set apart (`apart`) is the exception, on purpose: narrower, with dead
space round it, opposite the rest.
*/
/** Each side of an `apart` item, as a share of an ordinary slice. */
export const RADIAL_APART_GAP = 0.3;
const TAU = Math.PI * 2;
/** Set apart or gated: an empty gap either side. */
const spaced = (s) => !!(s.apart || s.gated);
/**
 * Where each item's slice goes. A count is that many equal slices with item 0
 * at the top; shapes may differ in weight and be set apart (see `RadialShape`).
 */
export function radialLayout(items) {
    const shapes = typeof items === 'number'
        ? Array.from({ length: Math.max(0, items) }, () => ({}))
        : items;
    if (shapes.length === 0)
        return [];
    const w = (s) => Math.max(0, s.weight ?? (s.gated ? 0.6 : 1));
    const units = shapes.reduce((t, s) => t + w(s) + (spaced(s) ? RADIAL_APART_GAP * 2 : 0), 0);
    const unit = units > 0 ? TAU / units : 0;
    let at = 0;
    const arcs = shapes.map((s) => {
        if (spaced(s))
            at += RADIAL_APART_GAP * unit;
        const from = at;
        at += w(s) * unit;
        const to = at;
        if (spaced(s))
            at += RADIAL_APART_GAP * unit;
        return { from, to, mid: (from + to) / 2 };
    });
    // Turn the ring: an item with `toward` points there, else the first item
    // set apart points down, else item 0 up.
    const t = shapes.findIndex((s) => s.toward != null);
    const k = shapes.findIndex((s) => s.apart);
    const turn = t >= 0
        ? shapes[t].toward - arcs[t].mid
        : k >= 0
            ? Math.PI - arcs[k].mid
            : -arcs[0].mid;
    return arcs.map((a) => ({
        from: a.from + turn,
        to: a.to + turn,
        mid: a.mid + turn,
    }));
}
/**
 * The item a direction picks, or -1 inside the deadzone (or in the gap beside
 * an item set apart). `items` is a count (item 0 straight up, the rest
 * clockwise, equal slices) or shapes (see `radialLayout`).
 */
export function radialPick(dir, items, options = {}) {
    const arcs = radialLayout(items);
    if (arcs.length === 0)
        return -1;
    const len = Math.hypot(dir.x, dir.y);
    if (!(len > (options.deadzone ?? 0.5)))
        return -1;
    // Clockwise from up: atan2 of (x, -y).
    const a = Math.atan2(dir.x, -dir.y);
    for (let i = 0; i < arcs.length; i++) {
        const { from, to } = arcs[i];
        const d = (((a - from) % TAU) + TAU) % TAU;
        if (d < to - from) {
            const s = typeof items === 'number' ? null : items[i];
            return s?.spacer ? -1 : i;
        }
    }
    return -1;
}
export const gateState = () => ({
    last: null,
    armed: -1,
    confirmed: false,
});
/**
 * `radialPick` with gates (one frame; mutates `state`). A gated item is a
 * two-part gesture, like a car's reverse gear: pull STRAIGHT OUT from the
 * middle into it (that arms it, and still picks nothing), then move SIDEWAYS,
 * either way, out past its edge to confirm (how far does not matter; it stays
 * confirmed until the pointer goes back to the middle). Arriving on it from another slice
 * never arms it, so no sweep round the ring can land on it by accident. Back
 * to the middle starts again.
 */
export function gatedPick(state, dir, items, options = {}) {
    const len = Math.hypot(dir.x, dir.y);
    if (!(len > (options.deadzone ?? 0.5))) {
        state.last = null;
        state.armed = -1;
        state.confirmed = false;
        return { pick: -1, blocked: false, armed: -1 };
    }
    const pick = radialPick(dir, items, options);
    const last = state.last;
    state.last = pick;
    if (state.armed >= 0) {
        const k = state.armed;
        // Sideways out of it, any distance, confirms; kept until the middle.
        if (pick !== k || state.confirmed) {
            state.confirmed = true;
            return { pick: k, blocked: false, armed: k };
        }
        return { pick: -1, blocked: true, armed: k };
    }
    if (pick < 0 || !items[pick]?.gated)
        return { pick, blocked: false, armed: -1 };
    if (last == null) {
        state.armed = pick;
        return { pick: -1, blocked: true, armed: pick };
    }
    return { pick: -1, blocked: true, armed: -1 };
}
/** Item `i`: its angle (radians clockwise from up) and unit position (+y down). */
export function radialSlot(i, items) {
    const angle = radialLayout(items)[i]?.mid ?? 0;
    return { angle, x: Math.sin(angle), y: -Math.cos(angle) };
}
/** A slice's edges, radians clockwise from up. */
export function radialSlice(i, items) {
    const a = radialLayout(items)[i];
    return a ? { from: a.from, to: a.to } : { from: 0, to: 0 };
}
/** How long a D-pad press must be held to be a hold (a menu), ms. */
export const DPAD_HOLD_MS = 300;
export const pressState = () => ({ since: -1, held: false });
/**
 * One frame of a button that taps or holds: `'tap'` on a release before the
 * hold time, `'hold'` once when the hold time passes while down, `'release'`
 * on letting go after a hold, else null. Mutates `state`.
 */
export function pressStep(state, down, now, holdMs = DPAD_HOLD_MS) {
    if (down) {
        if (state.since < 0) {
            state.since = now;
            state.held = false;
            return null;
        }
        if (!state.held && now - state.since >= holdMs) {
            state.held = true;
            return 'hold';
        }
        return null;
    }
    if (state.since < 0)
        return null;
    const was = state.held;
    state.since = -1;
    state.held = false;
    return was ? 'release' : 'tap';
}
//# sourceMappingURL=radial-layout.js.map