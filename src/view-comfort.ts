/*#
# view-comfort

In a headset, panels are laid out inside the view and fold to a tab at its
edge (see edge-tab). The view a headset reports is where it draws, which is
not quite what a person sees comfortably: the bottom of the lens is hard to
look at, and at the sides one eye still sees past where both eyes do. So the
measured view is adjusted on each side by a number of degrees, and a person
can set those numbers for themselves.

- **sides**: degrees added on the left and the right (5 by default: a panel
  can go a little past where both eyes see before it folds).
- **top**: degrees added at the top (0 by default).
- **bottom**: degrees added at the bottom (-10 by default: a panel low in
  the view folds sooner, and the layout keeps panels higher).

A positive number gives more room, a negative one less. In a headset, the
settings panel's header has a **Headset view** button (the corners icon)
that shows the three as sliders; a change applies at once, to the edge tabs
and to where system panels are laid out.

The setting belongs to the person, not the page: it is kept in this browser
for the whole site (localStorage), so it follows them from scene to scene.

```javascript
import { viewComfort, setViewComfort } from 'tosijs-3d/view-comfort'

setViewComfort({ bottom: -15 })
viewComfort() // { sides: 5, top: 0, bottom: -15 }
```

`comfortView(view, comfort)` applies it to a view given as tangents (an
edge-tab `TangentBounds`); `onViewComfort(cb)` is told of each change and
returns a function that stops it.
*/
/*{ "parent": "b3d-panel", "order": 45 }*/

import type { TangentBounds } from './edge-tab.js'

/** Degrees added to the measured view on each side (negative takes away). */
export interface ViewComfort {
  sides: number
  top: number
  bottom: number
}

export const DEFAULT_VIEW_COMFORT: Readonly<ViewComfort> = Object.freeze({
  sides: 5,
  top: 0,
  bottom: -10,
})

/** How far each number can go, degrees. */
export const VIEW_COMFORT_RANGE = { min: -25, max: 15 } as const

const STORE_KEY = 'tosijs-3d:view-comfort'
const DEG = Math.PI / 180

const clampDeg = (v: unknown, fallback: number): number =>
  typeof v === 'number' && Number.isFinite(v)
    ? Math.min(VIEW_COMFORT_RANGE.max, Math.max(VIEW_COMFORT_RANGE.min, v))
    : fallback

/** A stored or given value made valid: missing or wrong numbers take the default. */
export function readViewComfort(value: unknown): ViewComfort {
  const v = (value ?? {}) as Partial<Record<keyof ViewComfort, unknown>>
  return {
    sides: clampDeg(v.sides, DEFAULT_VIEW_COMFORT.sides),
    top: clampDeg(v.top, DEFAULT_VIEW_COMFORT.top),
    bottom: clampDeg(v.bottom, DEFAULT_VIEW_COMFORT.bottom),
  }
}

const storage = (): Storage | null => {
  try {
    return (globalThis as { localStorage?: Storage }).localStorage ?? null
  } catch {
    return null
  }
}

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
      stored = JSON.parse(storage()?.getItem(STORE_KEY) ?? 'null')
    } catch {
      stored = null
    }
    current = readViewComfort(stored)
  }
  return { ...current }
}

/** Change some of it; kept for the site, applied at once. */
export function setViewComfort(changes: Partial<ViewComfort>): ViewComfort {
  const next = readViewComfort({ ...viewComfort(), ...changes })
  current = next
  try {
    storage()?.setItem(STORE_KEY, JSON.stringify(next))
  } catch {
    // No storage (a private window): it still applies for this visit.
  }
  tell(next)
  return { ...next }
}

/** Back to the defaults (nothing kept, so a change to them reaches this person). */
export function resetViewComfort(): ViewComfort {
  try {
    storage()?.removeItem(STORE_KEY)
  } catch {
    // As above.
  }
  current = { ...DEFAULT_VIEW_COMFORT }
  tell(current)
  return { ...current }
}

/** Told of every change; returns a function that stops it. */
export function onViewComfort(cb: (c: ViewComfort) => void): () => void {
  listeners.add(cb)
  return () => listeners.delete(cb)
}

/**
 * A view (tangents of its half-angles) with the setting applied: each edge
 * turned out by its number of degrees (in by a negative one). Every edge stays
 * within 85° of ahead and each axis keeps at least 10° across, so no setting
 * can leave a view that nothing fits in.
 */
export function comfortView(
  view: TangentBounds,
  comfort: ViewComfort = viewComfort()
): TangentBounds {
  const LIMIT = 85
  const MIN_SPAN = 10
  const deg = (t: number) => Math.atan(t) / DEG
  const axis = (lo: number, hi: number, outLo: number, outHi: number) => {
    let a = Math.max(-LIMIT, deg(lo) - outLo)
    let b = Math.min(LIMIT, deg(hi) + outHi)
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
