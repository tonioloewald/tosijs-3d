/*#
# notifications

**Tell the player something without putting a panel in their way.**
`scene.postNotification('Saved')` shows a short message a little above their
eyeline. It stays a moment, then floats up into the system bar, where a bell
keeps what is still active: open it to read them again and to dismiss one, or
all of them. Flat and in a headset it is the same thing, and the flight is
what shows a newcomer where the bar is: a scene says so on the way into VR
with one of these.

## Demo

```js
import { b3d, b3dLight, b3dGround, b3dSphere, button3d } from 'tosijs-3d'

let saves = 0
const scene = b3d(
  {
    style: 'width: 100%; height: 100%',
    panelTitle: 'Notifications',
    scenePanel: (host) => [
      button3d({ label: 'saved', handleClick: () => host.postNotification({ message: `Saved (${++saves})`, type: 'success', duration: 20 }) }),
      button3d({ label: 'a warning that stays', handleClick: () => host.postNotification({ message: 'The reactor is running hot', type: 'warn' }) }),
      button3d({ label: 'an error', handleClick: () => host.postNotification({ message: 'Could not reach the server', type: 'error' }) }),
      button3d({ label: 'a long one', handleClick: () => host.postNotification('The ferry leaves from the north pier at dawn, and it does not wait for anybody.') }),
      button3d({ label: 'dismiss all', handleClick: () => host.dismissNotifications() }),
    ],
  },
  b3dLight({ intensity: 1 }),
  b3dGround({ width: 20, height: 20, texture: 'checker', textureTiles: 10 }),
  b3dSphere({ y: 1, diameter: 1.2, color: '#d9663a' })
)
preview.append(scene)
scene.postNotification({ message: 'Open the owl for more', type: 'info' })
```
```css
.preview { height: 100%; }
```

Open the owl's panel and post a few. Each appears above the middle of the
view, waits, and rises into the bell on the bar; the bell opens the list. A
row in the list dismisses that one, and **dismiss all** clears it.

## Posting one

`scene.postNotification(spec)` takes a message, or what tosijs-ui's
`postNotification` takes, and returns a function that dismisses it:

| Field | Default | Description |
| --- | --- | --- |
| `message` | | what it says |
| `type` | `'info'` | or `'success'`, `'log'`, `'warn'`, `'error'`, `'progress'`: its colour and mark |
| `icon` | the type's mark | an `svgIcons` name |
| `duration` | none | seconds it stays active; with none, until it is dismissed |
| `progress` | | `() => 0…100`, read every frame: the list shows it, and at 100 it is done |
| `close` | | called when it goes, however it went |
| `color` | the type's | its accent |

`scene.notifications` is what is active, oldest first, and
`scene.dismissNotifications()` clears them.

## The model

`notificationCenter()` is the part with no scene in it: what is active, when
each expires, and each one's flight (`fly(now)`: up to three in view at once,
each in a slot of its own, the rest waiting their turn). Time is whatever the
caller says it is, in seconds, so it runs in a test. `toastPose(age, hold)` is
the flight itself: how far up it has gone and how big it is drawn.
*/
/*{ "parent": "b3d-panel", "order": 35 }*/

export type NotificationType =
  | 'success'
  | 'info'
  | 'log'
  | 'warn'
  | 'error'
  | 'progress'

export interface NotificationSpec {
  message: string
  type?: NotificationType
  /** An `svgIcons` name, in place of the type's mark. */
  icon?: string
  /** Seconds it stays active; none: until it is dismissed. */
  duration?: number
  /** 0 to 100, read every frame; at 100 it is done. */
  progress?: () => number
  /** Called when it goes, however it went. */
  close?: () => void
  /** Its accent colour, in place of the type's. */
  color?: string
}

/** A notification that has been posted and has not gone. */
export interface PostedNotification {
  id: number
  message: string
  type: NotificationType
  icon?: string
  color?: string
  /** When it was posted (the caller's clock, seconds). */
  posted: number
  /** 0 to 100 while it reports progress. */
  progress?: number
}

/** A notification in view: where its flight has got to. */
export interface ToastFlight {
  note: PostedNotification
  /** Which of the places in view it has (0 is the nearest the eyeline). */
  slot: number
  pose: ToastPose
}

export interface ToastPose {
  /** 0 where it appeared, 1 at the system bar. */
  rise: number
  /** How big it is drawn (1 at rest; it grows in and shrinks into the bar). */
  scale: number
}

/** Seconds a toast takes to appear. */
export const TOAST_IN = 0.25
/** Seconds the shortest toast stays before it rises. */
export const TOAST_HOLD = 2.5
/** Seconds it takes to rise to the bar. */
export const TOAST_RISE = 0.8
/** Seconds longer each place below the first stays, so a group rises in turn. */
export const TOAST_STAGGER = 0.15
/** How many are in view at once; the rest wait. */
export const TOAST_TOGETHER = 3
/** The most kept active; the oldest goes when another is posted. */
export const NOTIFICATIONS_KEPT = 50

/** How long a message stays before it rises: longer for a longer one. */
export function toastHold(message: string): number {
  return Math.min(6, TOAST_HOLD + Math.max(0, message.length - 30) * 0.04)
}

const smooth = (t: number) => t * t * (3 - 2 * t)

/**
 * Where a toast is `age` seconds after it appeared, given how long it holds:
 * it grows in, stays, then rises and shrinks into the bar. Null once it is
 * there.
 */
export function toastPose(age: number, hold: number): ToastPose | null {
  if (age < 0) return { rise: 0, scale: 0.7 }
  if (age < TOAST_IN)
    return { rise: 0, scale: 0.7 + 0.3 * smooth(age / TOAST_IN) }
  const up = (age - TOAST_IN - hold) / TOAST_RISE
  if (up <= 0) return { rise: 0, scale: 1 }
  if (up >= 1) return null
  const rise = smooth(up)
  return { rise, scale: 1 - 0.7 * rise }
}

export interface NotificationCenter {
  /** Post one at `now` (seconds). Returns what dismisses it. */
  post: (spec: NotificationSpec | string, now: number) => () => void
  /** Let time pass: durations run out, progress is read. */
  step: (now: number) => void
  /** What is active, oldest first. */
  readonly active: PostedNotification[]
  /** Those in view at `now`, starting the ones whose turn it is. */
  fly: (now: number) => ToastFlight[]
  dismiss: (id: number) => void
  dismissAll: () => void
  /** Told whenever the active ones change. Returns what stops it. */
  subscribe: (fn: () => void) => () => void
}

/** What is posted, what is still active and what is in flight. No scene. */
export function notificationCenter(): NotificationCenter {
  interface Item {
    note: PostedNotification
    spec: NotificationSpec
    expires: number
  }
  interface Flight {
    note: PostedNotification
    slot: number
    hold: number
    /** When it appeared; null while it waits its turn. */
    start: number | null
  }
  let items: Item[] = []
  let flights: Flight[] = []
  const listeners = new Set<() => void>()
  let nextId = 1
  const changed = () => listeners.forEach((fn) => fn())
  /*
  GONE FROM WHAT IS ACTIVE. Dismissed, it leaves the view at once. Run out
  (its duration, or its progress done at `now`), it is shown out: one still
  waiting its turn is dropped, and one in view rises from now, not when its
  hold would have ended.
  */
  const remove = (gone: Item[], now?: number) => {
    if (gone.length === 0) return
    items = items.filter((i) => !gone.includes(i))
    const went = (f: Flight) => gone.some((g) => g.note === f.note)
    if (now == null) flights = flights.filter((f) => !went(f))
    else {
      flights = flights.filter((f) => !(went(f) && f.start == null))
      for (const f of flights)
        if (went(f) && f.start != null)
          f.hold = Math.max(0, Math.min(f.hold, now - f.start - TOAST_IN))
    }
    changed()
    for (const g of gone) g.spec.close?.()
  }
  return {
    post(given, now) {
      const spec = typeof given === 'string' ? { message: given } : given
      const note: PostedNotification = {
        id: nextId++,
        message: spec.message,
        type: spec.type ?? (spec.progress ? 'progress' : 'info'),
        posted: now,
        ...(spec.icon ? { icon: spec.icon } : {}),
        ...(spec.color ? { color: spec.color } : {}),
      }
      const item: Item = {
        note,
        spec,
        expires:
          spec.duration != null && spec.duration > 0
            ? now + spec.duration
            : Infinity,
      }
      items.push(item)
      flights.push({
        note,
        slot: -1,
        hold: toastHold(note.message),
        start: null,
      })
      if (items.length > NOTIFICATIONS_KEPT)
        remove(items.slice(0, items.length - NOTIFICATIONS_KEPT))
      else changed()
      return () => remove(items.filter((i) => i === item))
    },
    step(now) {
      const gone: Item[] = []
      for (const i of items) {
        if (i.spec.progress) {
          const p = Math.max(0, Math.min(100, Number(i.spec.progress()) || 0))
          if (p !== i.note.progress) i.note.progress = p
          if (p >= 100) gone.push(i)
        }
        if (now >= i.expires && !gone.includes(i)) gone.push(i)
      }
      remove(gone, now)
    },
    get active() {
      return items.map((i) => i.note)
    },
    fly(now) {
      const out: ToastFlight[] = []
      // Those already up: where each has got to, or gone.
      flights = flights.filter((f) => {
        if (f.start == null) return true
        const pose = toastPose(now - f.start, f.hold)
        if (pose == null) return false
        out.push({ note: f.note, slot: f.slot, pose })
        return true
      })
      // Then whoever is waiting, into the free places, in the order posted.
      for (const f of flights) {
        if (f.start != null) continue
        const taken = new Set(
          flights.filter((o) => o.start != null).map((o) => o.slot)
        )
        let slot = 0
        while (taken.has(slot)) slot++
        if (slot >= TOAST_TOGETHER) break
        f.slot = slot
        f.start = now
        // Two posted together go up one after the other.
        f.hold += slot * TOAST_STAGGER
        out.push({ note: f.note, slot, pose: toastPose(0, f.hold)! })
      }
      return out
    },
    dismiss(id) {
      remove(items.filter((i) => i.note.id === id))
    },
    dismissAll() {
      remove(items.slice())
    },
    subscribe(fn) {
      listeners.add(fn)
      return () => listeners.delete(fn)
    },
  }
}
