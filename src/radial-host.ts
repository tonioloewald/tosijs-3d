/*
THE RADIAL MENU IN A SCENE: `<tosi-b3d>`'s `setDpad` and `openRadialMenu`
(the doc is radial-menu's). One per scene, ticked once a frame.

It reads the pad itself (raw, as the pad UI does), takes what it needs into
`padMenuOwns` so the game reads those controls as up, and gives them back the
moment it is done with them. Shown through the scene's modal presentation
(centred flat, ahead in a headset), without being a modal: nothing goes inert.
*/

import { mergeGamepads, type VirtualGamepad } from './virtual-gamepad.js'
import { HardwareGamepadSource, padMenuOwns } from './hardware-gamepad.js'
import { realNow } from './clock.js'
import { isTyping } from './text-entry.js'
import {
  pressState,
  gatedPick,
  gateState,
  type GatedPickResult,
  pressStep,
  DPAD_HOLD_MS,
  radialLayout,
  radialPick,
  type GateState,
  type PressState,
} from './radial-layout.js'
import {
  radialMenuSvg,
  RADIAL_HUB,
  RADIAL_SIZE,
  type RadialHubZone,
  type RadialItem,
  type RadialLook,
  type RadialMenuSvg,
} from './radial-menu.js'

export type DpadDirection = 'down' | 'left' | 'right'

export interface DpadAction {
  /** A quick press. */
  tap?: () => void
  /** What a hold opens: read each time. Empty or absent: a hold is a tap. */
  menu?: () => RadialItem[]
  /** Shown in the middle of the ring. */
  title?: string
  /** An item was picked from the ring. */
  handleSelect?: (item: RadialItem, index: number) => void
}

export interface HoldAction extends DpadAction {
  /** A keyboard key (a `KeyboardEvent.code`) that does the same. */
  key?: string
  /**
   * A mouse button that does the same, pressed on the scene's canvas (1 is
   * the middle one): the mouse then points at the ring it holds open.
   */
  mouse?: number
}

/** The keys that work a hold: its keyboard key and its mouse button. */
const holdCodes = (action: HoldAction): string[] => [
  ...(action.key != null ? [action.key] : []),
  ...(action.mouse != null ? [`Mouse${action.mouse}`] : []),
]

export interface RadialMenuOptions {
  items: RadialItem[]
  title?: string
  /**
   * How the ring is drawn: a key's ring passes its character as the
   * `centre`, as the keyboard's own ring draws it, so a pad's hold on a key
   * shows the ring a pointer's hold does.
   */
  look?: RadialLook
  /**
   * Flat, its height on screen in CSS pixels (default `RADIAL_SIZE`): a key's
   * ring is drawn the size of the pointer's ring on that key.
   */
  size?: number
  handleSelect?: (item: RadialItem, index: number) => void
  /** Told when it closes, picked or not. */
  handleClose?: () => void
  /**
   * Opened by a pointer press (its client x, y): the ring stays open while the
   * pointer is held, the direction you drag from this point lights a slice,
   * and letting go picks it. Pass it from a `pointerdown` handler.
   */
  pointer?: { x: number; y: number }
}

/** What holds a ring open: letting go of it picks. */
export interface RadialHold {
  button?: keyof VirtualGamepad
  /** A key's `KeyboardEvent.code` (or several; `Mouse1` is a mouse button). */
  key?: string | string[]
  /** The pointer (a mouse button, a finger, a headset's trigger). */
  pointer?: boolean
  /** Anything else that holds it (a headset's two grips): read each frame. */
  test?: () => boolean
}

/**
 * What a press and hold on a mesh does: a tap, and a ring on a hold. Each is
 * told the mesh pressed, so one action can serve many meshes (every piece in
 * an editor, rebuilt on each edit).
 */
export interface MeshHoldAction<M = unknown> {
  /** A quick press on `mesh`. */
  tap?: (mesh: M) => void
  /** What a hold on `mesh` opens: read when it opens. Empty or absent: a tap. */
  menu?: (mesh: M) => RadialItem[]
  /** Shown in the middle of the ring (or worked out from the mesh held). */
  title?: string | ((mesh: M) => string | undefined)
  /** An item was picked from the ring opened on `mesh`. */
  handleSelect?: (item: RadialItem, index: number, mesh: M) => void
}

/** What the host needs from its scene. */
export interface RadialScene {
  readonly hasInputFocus: boolean
  readonly xrActive: boolean
  /**
   * Does the panels' gamepad UI own this button now? Then a hold on it waits:
   * the D-pad moves the focus in a panel, and must not also cycle weapons.
   */
  uiOwns(button: keyof VirtualGamepad): boolean
  /**
   * Show an SVG over the scene, centred on `at` (client x, y) when given, else
   * in the middle; returns its close.
   */
  present(
    svg: SVGSVGElement,
    height: number,
    at?: { x: number; y: number } | null,
    xrAt?: unknown
  ): (() => void) | null
  /**
   * In a headset: where a ring not opened by a press is drawn (a hold, a
   * grips chord, code): straight ahead of the eyes as it opens, so it is in
   * view however the rig is turned. Opaque to this module, like `xrAt`.
   */
  xrGazePoint?: () => unknown
  /**
   * In a headset: where the press that is opening a ring landed (opaque to
   * the host, handed back to `present`), or null to hang it ahead.
   */
  xrPressPoint?(): unknown
  /**
   * In a headset, the pressing controller's ray where it meets the ring on
   * show, in the ring's drawing units from its middle (+y down), or null.
   */
  xrPointer?(): { x: number; y: number } | null
  /**
   * In a headset, is a controller's trigger down? The press that opens a ring
   * on a panel goes to the panel's layer, so the scene never hears its
   * release: the trigger itself is the only reliable word.
   */
  xrTriggerHeld?(): boolean
  /** The canvas (pointer picking, flat). */
  canvas(): HTMLCanvasElement | null
  /** The headset's controllers' gamepads (either thumbstick points). */
  xrGamepads(): Gamepad[]
  /**
   * In a headset, the controllers as a pad (A/B on the right, X/Y on the
   * left, grips as bumpers), with the buttons a ring owns still down: what a
   * button's hold reads there (a headset has no D-pad).
   */
  xrPad?(): VirtualGamepad | null
  /**
   * The scene's on-screen pads as one pad, with the buttons a ring owns still
   * down, or null when it has none: the only pad a phone has.
   */
  touchPad?(): VirtualGamepad | null
  rumble(name: 'tick'): void
}

const PAD_KEY: Record<DpadDirection, keyof VirtualGamepad> = {
  down: 'dpadDown',
  left: 'dpadLeft',
  right: 'dpadRight',
}
const DIR_KEY: Record<DpadDirection, string> = {
  down: 'KeyM',
  left: 'KeyJ',
  right: 'KeyK',
}
/*
WHAT AN OPEN RING HOLDS: the RIGHT stick, which points, and the buttons that
pick. EITHER stick points (a ring held open by B leaves only the left thumb
free); the left one stays the player's until it is pushed past the deadzone,
then the ring takes it until it closes (`LEFT_OWNS`).
*/
const OPEN_OWNS: (keyof VirtualGamepad)[] = [
  'rightStickX',
  'rightStickY',
  'buttonA',
  'buttonB',
  'rightStickPress',
  'leftStickPress',
]
const LEFT_OWNS: (keyof VirtualGamepad)[] = ['leftStickX', 'leftStickY']
/** How long resting on a sub-ring item opens it (or on back goes back), ms. */
export const RADIAL_DWELL_MS = 500

/** Is this a sub-ring's back slice (added by the host)? */
export const isRadialBack = (item: RadialItem | undefined): boolean =>
  item?.radialBack === true

/*
A SUB-RING'S WAY BACK is a slice at twelve o'clock: picked the way any
slice is, so going up a level is the same gesture as everything else. It
goes in at the gap nearest the top of the ring's own layout, so an item set
apart still points (about) down, and the ring turns to put it at the top.
*/
export function withBack(items: RadialItem[]): RadialItem[] {
  const back: RadialItem = {
    label: 'back',
    icon: 'cornerUpLeft',
    weight: 0.7,
    toward: 0,
    radialBack: true,
  }
  if (items.some((it) => it.toward != null)) return [back, ...items]
  const arcs = radialLayout(items)
  const TAU = Math.PI * 2
  const off = (a: number) =>
    Math.abs(((((a + Math.PI) % TAU) + TAU) % TAU) - Math.PI)
  let at = 0
  arcs.forEach((a, i) => {
    if (off(a.from) < off(arcs[at].from) - 1e-9) at = i
  })
  return [...items.slice(0, at), back, ...items.slice(at)]
}
/** A slice unlit by the stick springing back this recently still picks on release, ms. */
const RELEASE_GRACE_MS = 150
/*
A PICK BLINKS, as a Mac menu's chosen item did. It is lit when picked, then
off, on, off, on, a thirtieth of a second each (4/30 in all), and then the
ring goes or moves to the next level: "that one", before the menu is gone.
*/
export const RADIAL_BLINK_MS = 1000 / 30
const BLINK_PHASES = 4

interface Open {
  svg: RadialMenuSvg
  close: (() => void) | null
  opts: RadialMenuOptions
  /** The level on show: the ring's items, or a sub-ring's. */
  items: RadialItem[]
  /** The levels above it, top first (empty at the top). */
  trail: { items: RadialItem[]; title?: string }[]
  title?: string
  /** What holds it open (let go to pick), or null (a click or A picks). */
  heldBy: RadialHold | null
  /** What opened it (a button or key): pressed again, it holds a level that waits. */
  opener: RadialHold | null
  /** A and B must be let go of before they pick (the press that opened it). */
  armed: boolean
  /** Where it is drawn (client x, y), or null: the middle of the canvas. */
  centre: { x: number; y: number } | null
  /** In a headset, where the press landed (the ring is drawn there), or null. */
  xrAt: unknown
  /** Where it is drawn in a headset: `xrAt`, else ahead of the eyes. */
  xrPlace: unknown
  /** Gates, for the stick and the mouse each. */
  stickGate: GateState
  pointerGate: GateState
  /** What has been pointed at, and since when (a hold on it opens or goes back). */
  dwell: { target: number; since: number } | null
  /** The slice lit until the pointing came back to the middle, and when (release grace). */
  lastLit: number
  unlitAt: number
  /**
   * Opened or left by a rest: the slice the pointing is on as it opens does
   * not light until the pointing moves off it (`skip`, read on the next tick).
   */
  needCentre: boolean
  skip: number | null
}

interface Hold {
  button: keyof VirtualGamepad
  action: HoldAction
  press: PressState
}

export class RadialHost {
  private holds: Hold[] = []
  private keys = new Set<string>()
  private src: HardwareGamepadSource | null = null
  private open: Open | null = null
  private pointer: { x: number; y: number } | null = null
  private offWindow: (() => void) | null = null
  /** Is the pointer pressed (any button, a finger, a headset's trigger)? */
  private pointerHeld = false
  /** The pointer's last client position (flat). */
  private client: { x: number; y: number } | null = null
  /** Where a pointer-held ring was opened (client): it picks by the drag from here. */
  private origin: { x: number; y: number } | null = null
  private meshHolds: {
    test: (mesh: unknown) => boolean
    action: MeshHoldAction
  }[] = []
  /** Did a ring take the latest press (opened by it, or pressed on it)? */
  private tookPress = false
  /** A press on a mesh with a hold, waiting to become a tap or a ring. */
  private pending: {
    action: MeshHoldAction
    mesh: unknown
    since: number
    at: { x: number; y: number } | null
  } | null = null

  constructor(private scene: RadialScene) {}

  /**
   * Give `button` a tap and, on a hold, a ring (`menu`). While set, the game
   * reads the button as up. Returns its undo.
   */
  setHold(button: keyof VirtualGamepad, action: HoldAction): () => void {
    this.holds = this.holds.filter((h) => h.button !== button)
    const hold: Hold = { button, action, press: pressState() }
    this.holds.push(hold)
    padMenuOwns.add(button)
    this.listen()
    return () => {
      if (!this.holds.includes(hold)) return
      this.holds = this.holds.filter((h) => h !== hold)
      padMenuOwns.delete(button)
    }
  }

  setDpad(dir: DpadDirection, action: DpadAction): () => void {
    if (!(dir in PAD_KEY)) {
      console.warn(
        `setDpad: '${dir}' is not down, left or right (up is the system bar's)`
      )
      return () => {}
    }
    return this.setHold(PAD_KEY[dir], { key: DIR_KEY[dir], ...action })
  }

  /**
   * A press and hold on a mesh (any for which `test` is true) opens a ring
   * held by the pointer: drag toward a slice and let go. A quick press is
   * `tap`; a press that moves first is left alone (it is turning the view).
   * Returns its undo.
   */
  setMeshHold(test: (mesh: unknown) => boolean, action: MeshHoldAction) {
    const hold = { test, action }
    this.meshHolds.push(hold)
    this.listen()
    return () => {
      this.meshHolds = this.meshHolds.filter((h) => h !== hold)
    }
  }

  /** The scene's pointer: a press (on `mesh`, if any) or a release. */
  scenePointer(
    kind: 'down' | 'up',
    mesh: unknown = null,
    at: { x: number; y: number } | null = null
  ): void {
    if (kind === 'up') {
      this.pointerHeld = false
      return
    }
    this.pointerHeld = true
    // A flat press was counted by the window's listener, which hears it first.
    if (this.scene.xrActive) this.tookPress = this.open != null
    // In a headset a ring waiting for a press (a sub-ring) is held again by
    // this one: aim, let go to pick.
    const open = this.open
    if (open != null && open.heldBy == null && this.scene.xrActive) {
      open.heldBy = { pointer: true }
      return
    }
    if (open != null || mesh == null) return
    const hold = this.meshHolds.find((h) => h.test(mesh))
    if (hold) this.pending = { action: hold.action, mesh, since: realNow(), at }
  }

  /** Open a ring held by the pointer pressed now: it picks by the drag from here. */
  openAtPointer(opts: RadialMenuOptions): () => void {
    const close = this.openMenu(opts, { pointer: true }, this.client)
    this.pointerHeld = true
    return close
  }

  /**
   * Open a ring; `at` (client x, y) is where a pointer opened it: it is drawn
   * there. `opener` is what opened it, when nothing holds it (two grips let go
   * at once): pressed again, it holds the ring, and letting go picks.
   */
  openMenu(
    opts: RadialMenuOptions,
    heldBy: RadialHold | null = null,
    at: { x: number; y: number } | null = null,
    opener: RadialHold | null = heldBy
  ) {
    this.close()
    if (opts.items.length === 0) return () => {}
    this.listen()
    if (opts.pointer != null) {
      heldBy = { ...heldBy, pointer: true }
      at = { ...opts.pointer }
      this.pointerHeld = true
    }
    this.origin = heldBy?.pointer ? at : null
    const centre = this.scene.xrActive ? null : at
    const xrAt =
      this.scene.xrActive && heldBy?.pointer
        ? this.scene.xrPressPoint?.() ?? null
        : null
    const open: Open = {
      svg: null as unknown as RadialMenuSvg,
      centre,
      xrAt,
      // A ring a controller ray did not open is drawn where you look and
      // pointed at with a stick: a resting ray must not light a slice that
      // letting go would pick.
      xrPlace:
        xrAt ??
        (this.scene.xrActive ? this.scene.xrGazePoint?.() ?? null : null),
      close: null,
      opts,
      items: opts.items,
      trail: [],
      title: opts.title,
      heldBy,
      opener:
        opener?.button != null || opener?.key != null || opener?.test != null
          ? { button: opener.button, key: opener.key, test: opener.test }
          : null,
      armed: false,
      stickGate: gateState(),
      pointerGate: gateState(),
      dwell: null,
      needCentre: false,
      skip: null,
      lastLit: -1,
      unlitAt: -Infinity,
    }
    this.show(open)
    this.open = open
    if (heldBy?.pointer) this.tookPress = true
    for (const k of OPEN_OWNS) padMenuOwns.add(k)
    this.pointer = null
    return () => {
      if (this.open === open) this.close()
    }
  }

  /** Draw `open`'s level (in place of what showed), where it was. */
  private show(open: Open): void {
    open.close?.()
    const svg = radialMenuSvg(open.items, {
      title: open.title,
      ...open.opts.look,
    })
    open.svg = svg
    open.close =
      this.scene.present(
        svg,
        open.opts.size ?? RADIAL_SIZE,
        open.centre,
        open.xrPlace
      ) ?? this.domFallback(svg)
    open.stickGate = gateState()
    open.pointerGate = gateState()
    open.armed = false
    open.dwell = null
    open.lastLit = -1
    open.unlitAt = -Infinity
  }

  /*
  HIERARCHY: an item with `items` opens them in its place, a SUB-RING, with
  a way back at twelve o'clock (`withBack`).

  In a ring opened by a HOLD, the hold lasts the whole way down, as in a
  marking menu: rest on a sub-ring item for `RADIAL_DWELL_MS` and it opens,
  still held; rest on back and it goes back up. Letting go picks the lit
  choice or closes (on a chevron or back too: they are not choices). A
  stick click on a chevron opens it at once. After a level opens, the slice
  the pointing is on does not light until the pointing moves off it, so the
  push that opened it does not also pick in the new ring, and the next
  choice is one move away (it used to wait for the middle: Tonio had to pass
  over the centre to reach the dagger).

  In a ring nothing holds (opened from code, or clicked), picking a chevron
  opens its sub-ring the same way; press what opened it again (or A),
  point, and let go. B goes back, unless B opened it. A click picks.
  */
  private descend(open: Open, item: RadialItem, byHold = false): void {
    const items = typeof item.items === 'function' ? item.items() : item.items
    if (items == null || items.length === 0) return this.close()
    open.trail.push({ items: open.items, title: open.title })
    open.items = withBack(items)
    open.title = item.label
    if (!byHold) {
      open.heldBy = null
      this.origin = null
    }
    open.needCentre = byHold
    this.show(open)
    this.scene.rumble('tick')
  }

  /** Back up a level (at the top: dismiss). `released`: what held it was let go. */
  back(released = false): void {
    const open = this.open
    if (open == null) return
    const up = open.trail.pop()
    if (up == null) return this.close()
    open.items = up.items
    open.title = up.title
    if (released) {
      open.heldBy = null
      this.origin = null
    }
    open.needCentre = !released
    this.show(open)
    this.scene.rumble('tick')
  }

  /** Has a page given `button` a hold (`setHold`, `setDpad`, `holdMenu`)? */
  claims(button: keyof VirtualGamepad): boolean {
    return this.holds.some((h) => h.button === button)
  }

  /** Is a ring open? */
  get isOpen(): boolean {
    return this.open != null
  }

  /**
   * Did a ring take the latest press? True when the press opened one (a hold
   * on a mesh, a hold on a panel control) or landed on one already open, until
   * the next press. A host that acts on a release reads it there and stands
   * down. A quick press on a `meshMenu` target is its `tap`, not taken.
   */
  get pressTaken(): boolean {
    return this.tookPress
  }

  /** Is the ring on show held open by the pointer (let go to pick)? */
  get heldByPointer(): boolean {
    return this.open?.heldBy?.pointer === true
  }

  /** A pick blinking before it acts (input waits). */
  private blink: { open: Open; pick: number; since: number } | null = null

  /**
   * Close the ring, picking item `pick` (-1: nothing) of the level on show.
   * A pick blinks first (`RADIAL_BLINK_MS`); nothing picked closes at once.
   */
  close(pick = -1): void {
    const open = this.open
    if (open == null) return
    const item = open.items[pick]
    if (item != null && !item.disabled && this.blink == null) {
      this.blink = { open, pick, since: realNow() }
      open.svg.highlight(pick)
      return
    }
    this.blink = null
    this.act(open, pick)
  }

  /** What a pick does (or closing with none): a sub-ring, back, or the choice. */
  private act(open: Open, pick: number): void {
    const item = open.items[pick]
    // Still held (a stick click on a chevron while the hold lasts): the next
    // level stays held too.
    const held = open.heldBy != null && this.holding
    if (isRadialBack(item)) return this.back(!held)
    if (item?.items != null && !item.disabled)
      return this.descend(open, item, held)
    this.open = null
    open.close?.()
    for (const k of [...OPEN_OWNS, ...LEFT_OWNS])
      if (!this.holds.some((h) => h.button === k)) padMenuOwns.delete(k)
    // The ring's own handleSelect hears its top level (the index is into its
    // items); a sub-ring's choices call their own.
    if (item != null && !item.disabled) {
      item.handleSelect?.()
      if (open.trail.length === 0) open.opts.handleSelect?.(item, pick)
    }
    open.opts.handleClose?.()
  }

  /** Was a headset trigger down last frame (a new press re-holds a sub-ring)? */
  private xrHeldBefore = false

  /** Was a stick clicked last frame (a click picks what is lit)? */
  private clickedBefore = false
  /** Is what holds the open ring still down (read each frame)? */
  private holding = false

  /** Once a frame. */
  tick(): void {
    // A pick blinking: lit, then off, on, off, on, then it acts. Input waits.
    const bl = this.blink
    if (bl != null) {
      if (this.open !== bl.open) this.blink = null
      else {
        const phase = Math.floor((realNow() - bl.since) / RADIAL_BLINK_MS)
        if (phase >= BLINK_PHASES) {
          this.blink = null
          this.act(bl.open, bl.pick)
        } else bl.open.svg.highlight(phase % 2 === 0 ? -1 : bl.pick)
        return
      }
    }
    if (!this.scene.hasInputFocus) return
    // In a headset its controllers are the pad.
    const pad = this.scene.xrActive
      ? this.scene.xrPad?.() ?? null
      : this.readPad()
    const now = realNow()
    // In a headset the pointer is held while a trigger is.
    const xrHeld =
      this.scene.xrActive && this.scene.xrTriggerHeld != null
        ? this.scene.xrTriggerHeld()
        : null
    if (xrHeld != null) this.pointerHeld = xrHeld
    const xrPressed = xrHeld === true && !this.xrHeldBefore
    this.xrHeldBefore = xrHeld === true
    const keyDown = (key: string | string[] | undefined) =>
      key != null &&
      (typeof key === 'string'
        ? this.keys.has(key)
        : key.some((k) => this.keys.has(k)))
    const isDown = (h: RadialHold) =>
      (h.button != null && (pad?.[h.button] ?? 0) > 0.5) ||
      keyDown(h.key) ||
      (h.pointer === true && this.pointerHeld) ||
      (h.test?.() ?? false)
    // A press on a mesh: a tap if let go soon, nothing if it moved (turning
    // the view), a ring held by the pointer once held long enough.
    const pending = this.pending
    if (pending != null) {
      const moved =
        pending.at != null &&
        this.client != null &&
        Math.hypot(this.client.x - pending.at.x, this.client.y - pending.at.y) >
          8
      if (!this.pointerHeld) {
        this.pending = null
        if (!moved) pending.action.tap?.(pending.mesh)
      } else if (moved) this.pending = null
      else if (now - pending.since >= DPAD_HOLD_MS) {
        this.pending = null
        const { action, mesh } = pending
        const items = action.menu?.(mesh) ?? []
        if (items.length === 0) action.tap?.(mesh)
        else {
          this.openMenu(
            {
              items,
              title:
                typeof action.title === 'function'
                  ? action.title(mesh)
                  : action.title,
              handleSelect:
                action.handleSelect &&
                ((item, i) => action.handleSelect?.(item, i, mesh)),
            },
            { pointer: true },
            pending.at
          )
        }
      }
    }
    // In a headset too: a held button is the one ring opened without aiming
    // at anything (a headset has no D-pad, so `setDpad` holds wait there).
    for (const hold of this.holds) {
      const { action } = hold
      const codes = holdCodes(action)
      // The panels own the pad's button: only its keyboard key still counts.
      const owned = this.scene.uiOwns(hold.button)
      // A press the panels took over mid-way is dropped, not read as a tap
      // (the D-pad down that opened the loadout would close it again).
      if (owned && hold.press.since >= 0 && !keyDown(codes)) {
        hold.press = pressState()
        continue
      }
      const ev = pressStep(
        hold.press,
        isDown({ button: owned ? undefined : hold.button, key: codes }),
        now
      )
      if (ev === 'tap') action.tap?.()
      else if (ev === 'hold') {
        const items = action.menu?.() ?? []
        if (items.length === 0) action.tap?.()
        else
          this.openMenu(
            {
              items,
              title: action.title,
              handleSelect: action.handleSelect,
            },
            { button: hold.button, key: codes }
          )
      }
    }
    const open = this.open
    if (open == null) return
    // In a headset a ring waiting for a press (a sub-ring) is held again by
    // a new trigger press: aim, let go to pick.
    if (xrPressed && open.heldBy == null) open.heldBy = { pointer: true }
    // Let go of what held it open: pick what is lit. A pointer let go with
    // nothing lit (a click, not a drag) leaves it open, to click a slice.
    /*
    In a headset, a controller's ray where it meets the ring: on a ring a
    press opened, and on one drawn where you look while nothing holds it or
    a trigger does (a tap on a slice picks it). Not while two grips hold
    it: letting go of them must not pick what a resting ray is on.
    */
    const gazeRing = this.scene.xrActive && open.xrAt == null
    if (this.scene.xrActive) {
      const rayPoints =
        open.xrAt != null || open.heldBy == null || open.heldBy.pointer === true
      const p = rayPoints ? this.scene.xrPointer?.() ?? null : null
      if (p != null) this.pointer = p
      else if (gazeRing) this.pointer = null
    }
    this.holding = open.heldBy != null && isDown(open.heldBy)
    if (open.heldBy != null && !this.holding) {
      // A stick springing back reaches the middle a moment before the button
      // is let go: what was lit just now still counts.
      const lit =
        open.svg.lit >= 0
          ? open.svg.lit
          : now - open.unlitAt < RELEASE_GRACE_MS
          ? open.lastLit
          : -1
      /*
      A RING OPENED BY A HOLD LASTS AS LONG AS THE HOLD: letting go picks
      the lit choice, or closes. A chevron or back is not a choice (resting
      on it opens the level, still held), so letting go there closes too.
      It used to open the sub-ring to wait for another press, and letting
      go of D-pad up without losing the ring was hard (Tonio).
      */
      const structural =
        lit >= 0 &&
        (isRadialBack(open.items[lit]) || open.items[lit]?.items != null)
      // A pointer let go on nothing leaves the ring open to click, except in
      // a headset, where letting go in the middle is the way out.
      if (!(open.heldBy.pointer && lit < 0) || this.scene.xrActive)
        return this.close(structural ? -1 : lit)
      open.heldBy = null
      this.origin = null
      this.pointer = null
      open.armed = false
    }
    // Either stick points (either thumbstick in a headset); else the
    // mouse, from the middle.
    const items = open.items
    let at: GatedPickResult = { pick: -1, blocked: false, armed: -1 }
    const stick = this.stick(pad)
    if (stick != null)
      at = gatedPick(open.stickGate, stick, items, { deadzone: 0.5 })
    // Clicked rather than dragged, the hub is a target: the deadzone is its
    // size. So it is for a ray tapping a ring drawn where you look.
    const dz = open.heldBy?.pointer && !gazeRing ? 30 : RADIAL_HUB
    if (at.pick < 0 && !at.blocked && this.pointer != null)
      at = gatedPick(open.pointerGate, this.pointer, items, { deadzone: dz })
    // Just opened by a rest: what the pointing is on now waits for it to
    // move off.
    if (open.needCentre) {
      open.needCentre = false
      open.skip = at.pick
    }
    if (open.skip != null) {
      if (at.pick === open.skip) at = { pick: -1, blocked: false, armed: -1 }
      else open.skip = null
    }
    // The middle lights (a click there dismisses) only when nothing holds
    // the ring: held, letting go there picks nothing, and the centre keeps
    // showing what is current (it turned the accent blue over a red box).
    const zone =
      open.heldBy == null && at.pick < 0 && !at.blocked
        ? this.hubZone(dz)
        : null
    open.svg.hubLit(zone)
    // Resting on a sub-ring item opens it; on back, goes back (still held).
    const litItem = items[open.svg.lit]
    const target =
      (litItem?.items != null || isRadialBack(litItem)) && !litItem?.disabled
        ? open.svg.lit
        : null
    if (target !== (open.dwell?.target ?? null))
      open.dwell = target == null ? null : { target, since: now }
    else if (
      open.dwell != null &&
      target != null &&
      now - open.dwell.since >= RADIAL_DWELL_MS
    ) {
      open.dwell = null
      if (isRadialBack(items[target])) return this.back()
      return this.descend(open, items[target], true)
    }
    const pick = at.pick
    // Pushed straight at a gated slice: nothing lit, so letting go picks nothing.
    if (at.blocked) open.svg.highlight(-1, at.armed)
    else if (pick >= 0 && pick !== open.svg.lit) {
      open.svg.highlight(pick)
      if (open.svg.lit === pick) this.scene.rumble('tick')
    }
    // Back in the middle (a stick let go): nothing lit, so letting go of the
    // hold picks nothing. That is the way out, and out of a gate too.
    else if (pick < 0 && open.svg.lit >= 0) {
      open.lastLit = open.svg.lit
      open.unlitAt = now
      open.svg.highlight(-1)
    }
    /*
    A CLICK OF A THUMBSTICK picks what is lit and closes, held or not; with
    nothing lit it dismisses. Either stick: with a thumb on B, the left one
    is the one pointing.
    */
    const clicked =
      (pad?.rightStickPress ?? 0) > 0.5 ||
      (pad?.leftStickPress ?? 0) > 0.5 ||
      (this.scene.xrActive &&
        this.scene.xrGamepads().some((g) => g.buttons?.[3]?.pressed === true))
    const click = clicked && !this.clickedBefore
    this.clickedBefore = clicked
    if (click) return this.close(open.svg.lit)
    /*
    NOTHING HOLDS IT (a sub-ring, or one opened from code): a new press of
    what opened it, or of A, holds it again, so letting go picks what is
    lit, as in the ring above. B goes back (at the top, dismisses) unless B
    is what opened it.
    */
    if (open.heldBy != null) return
    const opener = open.opener
    const openerDown = opener != null && isDown(opener)
    const a = (pad?.buttonA ?? 0) > 0.5
    const b = (pad?.buttonB ?? 0) > 0.5
    if (!a && !b && !openerDown) open.armed = true
    else if (open.armed) {
      open.armed = false
      if (openerDown) open.heldBy = { ...opener }
      else if (a) open.heldBy = { button: 'buttonA' }
      else this.back()
    }
  }

  /** Is the pointer over the hub (within `radius` of the middle)? A click there dismisses. */
  private hubZone(radius = RADIAL_HUB): RadialHubZone {
    const p = this.pointer
    if (p == null || Math.hypot(p.x, p.y) >= radius) return null
    return 'close'
  }

  dispose(): void {
    this.close()
    for (const h of this.holds) padMenuOwns.delete(h.button)
    this.holds = []
    this.meshHolds = []
    this.pending = null
    this.offWindow?.()
    this.offWindow = null
  }

  /** The hardware pad and the scene's on-screen pads, as one. */
  private readPad(): VirtualGamepad | null {
    const touch = this.scene.touchPad?.() ?? null
    if (typeof navigator === 'undefined' || !navigator.getGamepads) return touch
    this.src ??= new HardwareGamepadSource()
    const pad = this.src.poll(true)
    return touch == null ? pad : mergeGamepads(pad, touch)
  }

  /** The pointing stick as a screen direction (+y down): either stick, the one pushed furthest. */
  private stick(pad: VirtualGamepad | null): { x: number; y: number } | null {
    const all: { x: number; y: number }[] = []
    if (pad != null) {
      all.push({ x: pad.rightStickX, y: -pad.rightStickY })
      const left = { x: pad.leftStickX, y: -pad.leftStickY }
      if (Math.hypot(left.x, left.y) > 0.5)
        for (const k of LEFT_OWNS) padMenuOwns.add(k)
      all.push(left)
    }
    if (this.scene.xrActive)
      // xr-standard: the thumbstick is axes 2 and 3 (+y is down already).
      for (const gp of this.scene.xrGamepads())
        all.push({ x: gp.axes[2] ?? 0, y: gp.axes[3] ?? 0 })
    all.sort((a, b) => Math.hypot(b.x, b.y) - Math.hypot(a.x, a.y))
    return all[0] ?? null
  }

  private listen(): void {
    if (this.offWindow != null || typeof window === 'undefined') return
    const down = (e: KeyboardEvent) => {
      if (isTyping(e) || !this.scene.hasInputFocus) return
      if (this.holds.some((h) => h.action.key === e.code)) this.keys.add(e.code)
    }
    const up = (e: KeyboardEvent) => this.keys.delete(e.code)
    // A hold's mouse button, pressed on the scene's own canvas.
    const mouseDown = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse') return
      if (!this.holds.some((h) => h.action.mouse === e.button)) return
      const canvas = this.scene.canvas()
      if (canvas != null && e.composedPath?.()[0] === canvas)
        this.keys.add(`Mouse${e.button}`)
    }
    const mouseUp = (e: PointerEvent, all: boolean) => {
      for (const k of [...this.keys])
        if (k.startsWith('Mouse') && (all || k === `Mouse${e.button}`))
          this.keys.delete(k)
    }
    const move = (e: PointerEvent) => {
      this.client = { x: e.clientX, y: e.clientY }
      const open = this.open
      if (open == null) return
      // A ring held by the pointer picks by the drag from where it opened;
      // the drag is the ring's, so the view does not turn with it.
      if (open.heldBy?.pointer && this.origin != null) {
        e.stopPropagation()
        this.pointer = {
          x: e.clientX - this.origin.x,
          y: e.clientY - this.origin.y,
        }
        return
      }
      // Else from the ring's middle: where it opened, or the canvas's.
      if (open.centre != null) {
        this.pointer = {
          x: e.clientX - open.centre.x,
          y: e.clientY - open.centre.y,
        }
        return
      }
      const c = this.scene.canvas()
      if (c == null) return
      const r = c.getBoundingClientRect()
      this.pointer = {
        x: e.clientX - (r.left + r.width / 2),
        y: e.clientY - (r.top + r.height / 2),
      }
    }
    const release = (e: PointerEvent) => {
      this.pointerHeld = false
      mouseUp(e, e.type === 'pointercancel')
    }
    const press = (e: PointerEvent) => {
      mouseDown(e)
      this.pointerHeld = true
      this.client = { x: e.clientX, y: e.clientY }
      // Heard before the page's own listeners: a press while a ring is open
      // is the ring's (a pick, the hub, a click outside that closes it).
      this.tookPress = this.open != null
      const open = this.open
      if (open == null || open.heldBy != null) return
      move(e)
      e.stopPropagation()
      e.preventDefault()
      // The hub dismisses.
      if (this.hubZone() === 'close') return this.close()
      const at =
        this.pointer == null
          ? -1
          : radialPick(this.pointer, open.items, { deadzone: RADIAL_HUB })
      // A gated slice is picked only once lit (out into it, then sideways).
      if (open.items[at]?.gated && open.svg.lit !== at) return
      this.close(at)
    }
    const blur = () => this.keys.clear()
    window.addEventListener('keydown', down, true)
    window.addEventListener('keyup', up, true)
    window.addEventListener('pointermove', move, true)
    window.addEventListener('pointerdown', press, true)
    window.addEventListener('pointerup', release, true)
    window.addEventListener('pointercancel', release, true)
    window.addEventListener('blur', blur)
    this.offWindow = () => {
      window.removeEventListener('keydown', down, true)
      window.removeEventListener('keyup', up, true)
      window.removeEventListener('pointermove', move, true)
      window.removeEventListener('pointerdown', press, true)
      window.removeEventListener('pointerup', release, true)
      window.removeEventListener('pointercancel', release, true)
      window.removeEventListener('blur', blur)
    }
  }

  /** `flat-ui="dom"`: the drawing over the canvas, centred. */
  private domFallback(svg: SVGSVGElement): (() => void) | null {
    const c = this.scene.canvas()
    const host = c?.parentElement
    if (host == null) return null
    const box = document.createElement('div')
    box.style.cssText =
      'position:absolute;inset:0;display:flex;align-items:center;' +
      'justify-content:center;pointer-events:none;z-index:10'
    svg.style.width = 'min(60%, 60vh)'
    svg.style.height = 'auto'
    box.append(svg)
    host.append(box)
    return () => box.remove()
  }
}
