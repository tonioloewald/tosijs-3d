/*#
# view-comfort

In a headset, panels are laid out inside the view and fold to a tab at its
edge (see edge-tab). How far out of view a panel may go before it folds, and
where the edge of the view is, are the person's to set, because the view a
headset reports is where it draws, which is not quite what a person sees
comfortably: the bottom of the lens is hard to look at, and at the sides one
eye still sees past where both eyes do.

- **fold**: how much of a panel, as a percentage of it, may be out of view
  before it folds (70 by default: a panel stays open while a good third of
  it can still be seen, so looking past it, or down at a table, does not
  fold it).
- **sides**: degrees added to the view on the left and the right (6 by
  default: a little past where both eyes see, which on a Quest 3 is 40°
  either side while each eye sees 54° outward).
- **top**: degrees added at the top (-18 by default). The system bar sits at
  the top of the view, so this is also where the bar is: about 20° up on a
  Quest 3, whose lens reaches 44°.

No edge goes past what either eye draws (the top and bottom of the lens, and
at the sides each eye's outer edge), whatever the number says.
- **bottom**: degrees added at the bottom (-10 by default: the layout keeps
  panels higher, and one low in the view folds sooner).

For the three edges, a positive number gives more room and a negative one
less. In a headset, the settings panel's header has a **Headset view** button
(the corners icon). It shows the view as a box ahead of you, the rest dimmed
and the headset's own edges as thin lines, and you drag the box's edges to
where you see comfortably (the left and right move together). A card in the
middle sets the fold point. A change shows at once, on the edge tabs, the
system bar and where system panels are laid out, and is kept only when you
press **Save**. **Cancel** (or leaving the session) puts back what you had,
and **Restore defaults** shows the defaults, kept on Save. The box holds still
where you were looking when it opened: turn your head to reach an edge at the
side, then look at the card to judge it. **Face this way** turns the box, and
the scene's headset UI, to where you are facing now (the settings panel's
re-seat).

The setting belongs to the person, not the page: it is kept in this browser
for the whole site (localStorage), so it follows them from scene to scene.
Only what they changed is kept, so the defaults still reach the rest.

```javascript
import { viewComfort, setViewComfort } from 'tosijs-3d/view-comfort'

setViewComfort({ bottom: -15 })
viewComfort() // { fold: 70, sides: 6, top: -18, bottom: -15 }
```

`editViewComfort()` is the editor's way in: an edit whose `set` and
`restoreDefaults` show at once (in `viewComfort()` and to every listener),
`save` keeps and `cancel` puts back. Nothing is stored until `save`.

`comfortView(view, comfort)` applies the edges to a view given as tangents
(an edge-tab `TangentBounds`); `onViewComfort(cb)` is told of each change and
returns a function that stops it.
*/
/*{ "parent": "b3d-panel", "order": 45 }*/

import { tangentBounds, unionBounds, type TangentBounds } from './edge-tab.js'

/**
 * How much of a panel may leave the view before it folds, and degrees added
 * to the measured view on each side (negative takes away).
 */
export interface ViewComfort {
  /** Percent of a panel past an edge before it folds to a tab. */
  fold: number
  sides: number
  top: number
  bottom: number
}

/*
THE DEFAULTS WERE TOO NARROW (Tonio, in a headset: "the default frustum in VR
is too narrow so the panels end up crowded and disappear into radar traces
too easily"). They were a fold at 50% and no more than the view both eyes
share. What he set for himself when trying the editor on a Quest 3 was a fold
at 70 to 75% and 5° to 7° more at the sides, which is what these are now.
*/
export const DEFAULT_VIEW_COMFORT: Readonly<ViewComfort> = Object.freeze({
  fold: 70,
  sides: 6,
  top: -18,
  bottom: -10,
})

/** How far each edge can move, degrees. */
export const VIEW_COMFORT_RANGE = { min: -25, max: 15 } as const
/** How far the fold point can go, percent of the panel. */
export const VIEW_FOLD_RANGE = { min: 10, max: 90 } as const

/*
VERSIONED: what the key holds changed while it was unreleased (every field,
defaults included, then only what the person changed), and values from then
outranked new defaults on the one headset that ran it. A key whose meaning
changes gets a new name; the old one is removed when it is read.
*/
const STORE_KEY = 'tosijs-3d:view-comfort/2'
const OLD_KEYS = ['tosijs-3d:view-comfort']
const DEG = Math.PI / 180

const KEYS = ['fold', 'sides', 'top', 'bottom'] as const
const rangeOf = (k: keyof ViewComfort) =>
  k === 'fold' ? VIEW_FOLD_RANGE : VIEW_COMFORT_RANGE
const valid = (v: unknown): v is number =>
  typeof v === 'number' && Number.isFinite(v)
const clampTo = (k: keyof ViewComfort, v: number) =>
  Math.min(rangeOf(k).max, Math.max(rangeOf(k).min, v))

/** Only the valid numbers of a stored or given value, clamped. */
const chosenOf = (value: unknown): Partial<ViewComfort> => {
  const v = (
    value != null && typeof value === 'object' ? value : {}
  ) as Partial<Record<keyof ViewComfort, unknown>>
  const out: Partial<ViewComfort> = {}
  for (const k of KEYS) {
    const n = v[k]
    if (valid(n)) out[k] = clampTo(k, n)
  }
  return out
}

/** A stored or given value made valid: missing or wrong numbers take the default. */
export function readViewComfort(value: unknown): ViewComfort {
  return { ...DEFAULT_VIEW_COMFORT, ...chosenOf(value) }
}

const storage = (): Storage | null => {
  try {
    return (globalThis as { localStorage?: Storage }).localStorage ?? null
  } catch {
    return null
  }
}

// What the person changed (kept), and that over the defaults (used).
let chosen: Partial<ViewComfort> | null = null
let current: ViewComfort | null = null
const listeners = new Set<(c: ViewComfort) => void>()

const tell = (c: ViewComfort) => {
  for (const cb of [...listeners]) {
    try {
      cb({ ...c })
    } catch (err) {
      console.warn('view-comfort listener failed', err)
    }
  }
}

/** This person's setting (the defaults until they change it). */
export function viewComfort(): ViewComfort {
  if (current == null) {
    let stored: unknown
    try {
      for (const k of OLD_KEYS) storage()?.removeItem(k)
    } catch {
      // A storage that refuses removal still has the current key to read.
    }
    try {
      stored = JSON.parse(storage()?.getItem(STORE_KEY) ?? 'null')
    } catch {
      stored = null
    }
    chosen = chosenOf(stored)
    current = readViewComfort(chosen)
  }
  return { ...current }
}

// An edit in progress (Headset view): shown at once, kept only when saved.
let draft: Partial<ViewComfort> | null = null
let editing = 0

const keep = (value: Partial<ViewComfort>) => {
  try {
    if (Object.keys(value).length === 0) storage()?.removeItem(STORE_KEY)
    else storage()?.setItem(STORE_KEY, JSON.stringify(value))
  } catch {
    // No storage (a private window): it still applies for this visit.
  }
}

/** Change some of it; kept for the site, applied at once. */
export function setViewComfort(changes: Partial<ViewComfort>): ViewComfort {
  viewComfort()
  chosen = { ...chosen, ...chosenOf(changes) }
  keep(chosen)
  if (draft != null) draft = { ...draft, ...chosenOf(changes) }
  const next = readViewComfort(draft ?? chosen)
  current = next
  tell(next)
  return { ...next }
}

/** Back to the defaults (nothing kept, so a change to them reaches this person). */
export function resetViewComfort(): ViewComfort {
  viewComfort()
  chosen = {}
  keep(chosen)
  draft = null
  editing++
  current = { ...DEFAULT_VIEW_COMFORT }
  tell(current)
  return { ...current }
}

/** An edit of the setting that is shown at once and kept only when saved. */
export interface ViewComfortEdit {
  /** Change some of it: applied at once, kept on `save`. */
  set(changes: Partial<ViewComfort>): ViewComfort
  /** Show the defaults; kept on `save` (as nothing stored). */
  restoreDefaults(): ViewComfort
  /** Keep what is shown, and end the edit. */
  save(): ViewComfort
  /** Put back what was kept, and end the edit. */
  cancel(): ViewComfort
}

/**
 * Start an edit: `viewComfort()` (and every listener) shows its changes at
 * once, and nothing is kept until `save`. Starting another edit cancels this
 * one; an ended edit does nothing.
 */
export function editViewComfort(): ViewComfortEdit {
  viewComfort()
  if (draft != null) {
    draft = null
    current = readViewComfort(chosen)
    tell(current)
  }
  const id = ++editing
  draft = { ...chosen }
  const open = () => id === editing && draft != null
  const show = () => {
    current = readViewComfort(draft ?? chosen)
    tell(current)
    return { ...current }
  }
  return {
    set(changes) {
      if (!open()) return viewComfort()
      draft = { ...draft, ...chosenOf(changes) }
      return show()
    },
    restoreDefaults() {
      if (!open()) return viewComfort()
      draft = {}
      return show()
    },
    save() {
      if (!open()) return viewComfort()
      chosen = draft ?? {}
      keep(chosen)
      draft = null
      return show()
    },
    cancel() {
      if (!open()) return viewComfort()
      draft = null
      return show()
    },
  }
}

/** Told of every change; returns a function that stops it. */
export function onViewComfort(cb: (c: ViewComfort) => void): () => void {
  listeners.add(cb)
  return () => listeners.delete(cb)
}

/**
 * A view (tangents of its half-angles) with the setting's edges applied: each edge
 * turned out by its number of degrees (in by a negative one). An edge moves in
 * by at most 60% of its measured angle, so a small window (see-through glasses,
 * ±15°) keeps a view on both sides of ahead; every edge stays within 85° of
 * ahead and each axis keeps at least 10° across, so no setting can leave a view
 * that nothing fits in.
 */
export function comfortView(
  view: TangentBounds,
  comfort: ViewComfort = viewComfort()
): TangentBounds {
  const LIMIT = 85
  const MIN_SPAN = 10
  const deg = (t: number) => Math.atan(t) / DEG
  const KEEP = 0.4
  const axis = (lo: number, hi: number, outLo: number, outHi: number) => {
    let a = Math.max(-LIMIT, deg(lo) - outLo)
    let b = Math.min(LIMIT, deg(hi) + outHi)
    if (deg(lo) < 0) a = Math.min(a, deg(lo) * KEEP)
    if (deg(hi) > 0) b = Math.max(b, deg(hi) * KEEP)
    if (b - a < MIN_SPAN) {
      const mid = Math.min(
        LIMIT - MIN_SPAN / 2,
        Math.max(-LIMIT + MIN_SPAN / 2, (a + b) / 2)
      )
      a = mid - MIN_SPAN / 2
      b = mid + MIN_SPAN / 2
    }
    return [Math.tan(a * DEG), Math.tan(b * DEG)]
  }
  const [left, right] = axis(
    view.left,
    view.right,
    comfort.sides,
    comfort.sides
  )
  const [bottom, top] = axis(view.bottom, view.top, comfort.bottom, comfort.top)
  return { left, right, bottom, top }
}

/** An edge of the view, as the Headset view editor drags it. */
export type ViewEdge = 'left' | 'right' | 'top' | 'bottom'

/**
 * The edge of `view` (tangents) that a point (tangents) is on, within
 * `toleranceDeg`, or null. Nearest wins; a point must also be alongside the
 * edge (between its ends, give or take the tolerance).
 */
export function viewEdgeAt(
  p: { x: number; y: number },
  view: TangentBounds,
  toleranceDeg = 4
): ViewEdge | null {
  const deg = (t: number) => Math.atan(t) / DEG
  const ax = deg(p.x)
  const ay = deg(p.y)
  const within = (a: number, lo: number, hi: number) =>
    a >= deg(lo) - toleranceDeg && a <= deg(hi) + toleranceDeg
  let best: ViewEdge | null = null
  let bestD = toleranceDeg
  const consider = (edge: ViewEdge, d: number, alongside: boolean) => {
    if (alongside && d <= bestD) {
      best = edge
      bestD = d
    }
  }
  const besideY = within(ay, view.bottom, view.top)
  const besideX = within(ax, view.left, view.right)
  consider('left', Math.abs(ax - deg(view.left)), besideY)
  consider('right', Math.abs(ax - deg(view.right)), besideY)
  consider('top', Math.abs(ay - deg(view.top)), besideX)
  consider('bottom', Math.abs(ay - deg(view.bottom)), besideX)
  return best
}

/**
 * The setting that puts `edge` where the point is, against the view the
 * headset measured: whole degrees of room past the measured edge (negative
 * inside it), clamped. The left and right edges are one setting (`sides`).
 */
export function dragViewEdge(
  edge: ViewEdge,
  p: { x: number; y: number },
  measured: TangentBounds
): Partial<ViewComfort> {
  const deg = (t: number) => Math.atan(t) / DEG
  const room =
    edge === 'left'
      ? deg(measured.left) - deg(p.x)
      : edge === 'right'
      ? deg(p.x) - deg(measured.right)
      : edge === 'top'
      ? deg(p.y) - deg(measured.top)
      : deg(measured.bottom) - deg(p.y)
  const key = edge === 'left' || edge === 'right' ? 'sides' : edge
  return { [key]: clampTo(key, Math.round(room)) }
}

/**
 * The person's view from a headset's eyes (tangents, each eye's bounds): the
 * view both eyes share with the setting applied (`comfortView`), and never
 * past what either eye draws, so nothing is placed where it cannot be seen.
 * The edge tabs, the system bar, the panel layout and the Headset view box
 * all use it. `comfortView` alone does not cap.
 */
export function comfortViewOf(
  eyes: TangentBounds[],
  comfort: ViewComfort = viewComfort(),
  into: TangentBounds = { left: 0, right: 0, bottom: 0, top: 0 }
): TangentBounds {
  const v = comfortView(tangentBounds(eyes), comfort)
  const u = unionBounds(eyes)
  into.left = Math.max(v.left, u.left)
  into.right = Math.min(v.right, u.right)
  into.bottom = Math.max(v.bottom, u.bottom)
  into.top = Math.min(v.top, u.top)
  return into
}
