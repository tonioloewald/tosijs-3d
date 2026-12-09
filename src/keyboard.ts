/*#
# keyboard

The **on-screen keyboard and text field**: the typing surface for a headset, where
there is no OS keyboard and no DOM `<input>` to fall back on. Both are `Widget3d`s, so
they drop into a [[widget-box]] / [[surface]] panel like any other control and work
identically as a flat overlay and rasterized onto a plane.

## Demo

```js
import { HardwareGamepadSource, ui } from 'tosijs-3d'
const {
  surface,
  widgetBox,
  widgetChild,
  box,
  textBlock,
  inputField,
  keyboard,
  svgPoint,
  gamepadFocus,
} = ui
import { svgElements, elements } from 'tosijs'

const { svg } = svgElements
const { div } = elements
const W = 380
const H = 390

// TWO fields, ONE keyboard — the keyboard is an OVERLAY (a closable panel that
// pops up when a field becomes the receiver), not part of the main UI. The LIT
// caret shows where text lands; the other field's caret stays visible but dim.
let target = null
let kbPanel = null
const use = (f) => {
  target = f
  // nameField, not `name`: shadowing window.name in a loose scope fails silently
  for (const g of [nameField, mottoField]) g.setActive(g === f)
  openKeyboard()
}
const nameField = inputField({ placeholder: 'name…', handleFocus: () => use(nameField) })
const mottoField = inputField({ value: 'hold o for ö', placeholder: 'motto…', handleFocus: () => use(mottoField) })
const kb = keyboard({
  handleKey: (ch) => target?.insert(ch),
  handleAction: (a) => target?.action(a),
  // Hold the SPACEBAR and slide to move the caret (a hold that doesn't move
  // still types the space — headset triggers are slow).
  handleCaretMove: (d) => target?.moveCaret(d),
})
const kbBox = widgetBox({ width: 364, padding: 8, gap: 8, background: '#0e1116' }, [kb])
const openKeyboard = () => {
  if (kbPanel) return
  // Untitled (a keyboard needs no label) and BELOW both fields — an overlay
  // that covers the field you might tap next is an overlay in the way.
  kbPanel = s.openPanel({ x: 8, y: 180 }, kbBox, {
    draggable: true, handleClose: () => { kbPanel = null },
  })
}

const s = surface({ width: W, height: H })
s.setContent(
  box(
    { width: W, height: H, padding: 12, gap: 10, background: '#12151c' },
    textBlock('Two fields, one keyboard', { font: { size: 15, weight: 600 }, color: '#e6e6e6' }),
    textBlock('Tap a field — the keyboard pops up as an overlay (× closes it). The lit caret shows where text lands.', { font: { size: 12 }, color: '#9fb0c3' }),
    widgetChild(nameField),
    widgetChild(mottoField)
  )
)

const svgEl = svg({ viewBox: `0 0 ${W} ${H}`, width: W, height: H, tabindex: 0 }, s.el)
// Hardware keyboard (click the demo once so it has browser focus): printable
// keys type into the receiver, Backspace deletes, arrows walk the on-screen
// keys, Enter presses, and SPACE follows focus — a focused key is PRESSED
// (action-button convention), otherwise it types. preventDefault throughout,
// or the page scrolls.
const dirs = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }
svgEl.addEventListener('keydown', (e) => {
  const kbHasFocus = kbPanel && kbBox.focusIndex() >= 0
  if (dirs[e.key]) { if (kbPanel) kbBox.focusMove(...dirs[e.key]); e.preventDefault() }
  else if (e.key === 'Enter') { if (kbPanel) kbBox.focusActivate(); e.preventDefault() }
  else if (e.key === ' ') {
    if (kbHasFocus) kbBox.focusActivate()
    else target?.insert(' ')
    e.preventDefault()
  }
  else if (e.key === 'Backspace') { target?.action('backspace'); e.preventDefault() }
  else if (e.key === 'Escape') kbPanel?.close()
  else if (e.key.length === 1 && !e.metaKey && !e.ctrlKey && !e.altKey) {
    target?.insert(e.key)
    e.preventDefault()
  }
})
// A hardware pad drives the on-screen keys; `claim: svgEl` scopes it — the
// demo you last clicked owns the pad, so two live demos don't both react.
const pad = new HardwareGamepadSource()
gamepadFocus({ poll: () => pad.poll(), target: kbBox, claim: svgEl })
const at = (e) => {
  // svgPoint, not rect arithmetic: the viewBox is letterboxed when the
  // container's aspect ratio differs, and a linear map drifts as it's resized.
  const p = svgPoint(svgEl, e.clientX, e.clientY)
  return [p.x, p.y]
}
svgEl.addEventListener('pointerdown', (e) => { s.handlePointer('down', ...at(e)); svgEl.setPointerCapture(e.pointerId) })
svgEl.addEventListener('pointermove', (e) => s.handlePointer('move', ...at(e)))
svgEl.addEventListener('pointerup', (e) => s.handlePointer('up', ...at(e)))

preview.append(div({ style: 'padding:16px;background:#0c0e14' }, svgEl))
```

**Two fields, one keyboard.** Tap a field and the keyboard pops up as an **overlay
panel** (close it with ×): it is not part of the main UI, as an on-screen keyboard
should not be. The **lit caret** marks the RECEIVER, the field the keys land in; the
other field's caret stays visible but dim. "Who has the D-pad focus" and "where text
goes" are different facts, so the receiver stays lit even while you tap keys.

Tap the keys. `?123` switches to symbols, `⇧` shifts, and the keyboard key beside
enter puts the keyboard away (as its × does, and as `done` does on the symbols).

**Hold `o`** (or `a e i n s u y z c`) for the accents, and **hold `.`** for
punctuation (`, ? ! ' " : ; - …`): they open as a ring round the key. Two ways to
take one, because touch and pointer want different things: **slide toward it and
release** (the direction picks, however far you go), or **lift your finger**, and the
ring stays up so you can tap the one you want. Tapping the key itself types it plain.
**Hold `?123`** for the digits, the point and the comma, with arithmetic
(`+ − × ÷ * / = % ^ ( ) < > ±`) and the other symbols (`@ # $ & _ - ? ! : ; ~ | \`)
one level down, and **hold ⌫** for forward delete, clear, copy, cut and paste
(copy and cut take what is selected, else the whole field; paste goes in at the
caret). **Hold ⇧** for caps lock. A ring is drawn on a surface of its own,
centred on the key, so near the board's edge it hangs past it. A key's ring is
the same every time, so the hand learns it: near the SCREEN's edge the whole
ring moves over until it fits, and a slide still picks by its direction from
the key. Let go without sliding and it stays, lighting the choice under the
pointer (the middle, or the key, lights when a tap there would type the key
itself), for a tap; a tap anywhere else puts it away and does nothing more.
Where the keyboard is only on the page, the ring is drawn in the board instead,
moved over the same way to stay on it.

**A field's edits** (cut, copy, paste, clear, select word, select all) are a
ring too: hold a pad's B on the field, or hold the trigger on it in a headset.
Clear takes the selection if there is one (it says *clear selection*, else
*clear all*); with the field empty the rest are dimmed, never removed.
What is selected is drawn under the text. A pad's press on a field opens its
keyboard, and the pad then walks the keys with its D-pad.

**Hold the spacebar and slide** to drag the caret through the text. The drag continues
outside the key and outside the keyboard entirely (as iOS does), because a
spacebar-width gesture would only buy you a spacebar of travel.

**D-pad / arrow keys**: the keyboard is one panel row but MANY focus stops. It
implements the inner-focus protocol (`focusMove` returns `false` when a move runs off
the edge), so the D-pad walks key to key, arriving on the edge you entered from and
escaping at the edges rather than trapping focus (the VR demo below shows the escape
onto a sibling field). Clicking a key focuses it too, and **Space presses the focused
key** (the action-button convention). A hardware pad works via `gamepadFocus`
(menu/A presses); a hardware keyboard also just types: printable keys go straight into
the receiver, Backspace deletes, arrows walk, Enter presses. (Click the demo once so it
has browser keyboard focus. With several demos on the page, the one you last touched
claims the gamepad.)

There is no completion or suggestion strip. The open question is not *whether* but
*from what*: a known, relevant word is better **clicked than typed**, so typing's
fallback role points completion at the player's own vocabulary rather than the world's.

## In VR, the case it exists for

The same keyboard rasterized onto a plane in a 3D scene. Press **Enter VR** (top-left)
on a headset and type with the controller ray. That path is the reason this exists:
a WebXR session cannot rely on the system keyboard, and there is no DOM `<input>`
inside an immersive scene.

Also wired here: **a hardware/XR gamepad drives focus** via `gamepadFocus`. The D-pad
walks the keys, **menu** (or A) presses. That is the input a VR controller set leaves
spare, so claiming it does not fight locomotion.

```js
import { b3d, b3dLight, panelScene, HardwareGamepadSource, ui } from 'tosijs-3d'
const {
  surface,
  widgetBox,
  box,
  textBlock,
  inputField,
  keyboard,
  gamepadFocus,
  svgPoint,
} = ui
import { svgElements, elements } from 'tosijs'

const { svg } = svgElements
const { div } = elements
const W = 380
const H = 300

const readout = div({ style: 'margin:8px 4px;color:#8ea;font:13px system-ui' }, 'value: (empty)')
const field = inputField({
  placeholder: 'type with the ray, or a gamepad…',
  handleChange: (v) => { readout.textContent = 'value: ' + (v || '(empty)') },
})
const kb = keyboard({
  handleKey: (ch) => field.insert(ch),
  handleAction: (a) => field.action(a),
  handleCaretMove: (d) => field.moveCaret(d),
})

const s = surface({ width: W, height: H })
s.setContent(box({ width: W, height: H, padding: 12, gap: 8, background: '#12151c' },
  textBlock('Type in VR', { font: { size: 15, weight: 600 }, color: '#e6e6e6' })))
const panel = widgetBox({ width: 364, padding: 8, gap: 8, background: '#0e1116' }, [field, kb])
s.openPanel({ x: 8, y: 44 }, panel, { title: 'Text entry', draggable: true })

// The SAME surface shown flat AND used as the plane's texture (SvgTexture clones it
// each frame), so the two views can't drift — but sameness only covers RENDERING;
// input must be wired per presentation, so the flat copy gets its own pointer
// listeners (through svgPoint, as ever) alongside the scene-pick route below.
const svgEl = svg({ viewBox: `0 0 ${W} ${H}`, width: W, height: H }, s.el)
const at = (e) => { const p = svgPoint(svgEl, e.clientX, e.clientY); return [p.x, p.y] }
svgEl.addEventListener('pointerdown', (e) => { s.handlePointer('down', ...at(e)); svgEl.setPointerCapture(e.pointerId) })
svgEl.addEventListener('pointermove', (e) => s.handlePointer('move', ...at(e)))
svgEl.addEventListener('pointerup', (e) => s.handlePointer('up', ...at(e)))
// panelScene: plane + camera + pick routing + camera-yield, packaged.
const { plane, sceneCreated } = panelScene({ svg: svgEl, target: s, width: 2.2, resolution: 1024 })

// panelScene restates the two contracts the flat overlay gets free from the
// DOM: the camera yields during a panel press (a press on UI is a gesture, not
// an orbit) and an off-plane release still ends the gesture.
const scene = b3d(
  { xrPassthrough: 'on', style: 'border-radius:8px;overflow:hidden', sceneCreated },
  b3dLight({ intensity: 1 }),
  plane
)

const wrap = div({ style: 'display:flex;flex-direction:column;height:100%;background:#0c0e14' },
  div({ style: 'display:flex;gap:20px;flex:1;min-height:0;padding:14px 14px 4px' },
    div({ style: 'color:#9ab;font:12px system-ui;display:flex;flex-direction:column;gap:6px;flex:1;min-width:0' }, 'flat — same surface', svgEl),
    div({ style: 'color:#9ab;font:12px system-ui;display:flex;flex-direction:column;gap:6px;flex:1;min-width:0' }, '3D — Enter VR to type with the ray', scene)),
  readout)
preview.append(wrap)

// A hardware pad drives focus; in a session the XR controllers do the same through
// XrGamepadSource. D-pad walks keys, menu/A presses. `claim: wrap` scopes the pad
// to this demo — click it first; the other keyboard demo on this page claims the
// same pad for itself when you click that one.
const pad = new HardwareGamepadSource()
gamepadFocus({ poll: () => pad.poll(), target: panel, claim: wrap })
```
```css
.preview {
  height: 100%;
}
```

## Long-press for accents

Holding a key that has alternatives (`a c e i n o s u y z`, and `.` for
punctuation) opens them as a [radial menu](/radial-menu/) round the key; **slide
toward one and release** to insert it. A slide counts once it has left the key, and
then only its direction from the ring's middle matters, so it is a flick, not an
aim. Near the edge of the screen the whole ring is drawn moved in to fit, the same
layout as anywhere, and a slide picks what it is over on the ring as drawn. The
ring is its own surface in front of the board, so it can hang past the board's
edge. The whole press is one gesture, the phone convention. A gamepad gets the
same choices by holding **B** on a key (a ring picked with a stick).

That gesture is why `BoxChild.handlePointer` **captures**: by the time you have slid
toward `ö` the pointer is outside the key's own rect, and a hit-test-per-event model
would lose the gesture at the first move.

## Layouts

The keys come from a pure model (no DOM, no Babylon, exported on `ui`): `keyLayout`
says which keys exist in each mode, `keyRects` where each sits, and `accentsFor` what a
long-press offers, so the layout is unit-tested and the view is a straight paint.

| Mode | For |
| --- | --- |
| `alpha` | letters, with `shift` |
| `alphanumeric` | letters plus a digit row |
| `symbols` | punctuation and symbols |
| `numpad` | the classic pad: `− 0 .` under the digits, tall enter; field-driven, no way out (like `dial`) |
| `dial` | a telephone keypad: `*` `0` `#`, `+` for international |
| `email` | letters plus `@ _ - .` and a **`.com`** key; the spacebar shrinks |
| `url` | letters plus `: / ? & . -`; the spacebar shrinks |

A field's `type` picks the mode (`modeForType`). Every mode below, laid out by
`keyRects`: switch modes, toggle shift, and click a letter with alternatives to see
what a long-press offers.

```js
import { ui } from 'tosijs-3d'
const { keyLayout, keyRects, accentsFor, hasAccents } = ui
import { svgElements, elements } from 'tosijs'

const { svg, g, rect, text } = svgElements
const { div, button } = elements

const W = 380
const KH = 36
const GAP = 5
let mode = 'alpha'
let shift = false

const readout = div(
  { style: 'margin:10px 2px;color:#8ea;font:13px system-ui;min-height:1.4em' },
  'Click a key with accents (a c e i n o s u y z).'
)
const sheet = svg({ width: W, height: 220, viewBox: `0 0 ${W} 220`, style: 'max-width:100%' })
const strip = g()

const showAccents = (ch) => {
  const alts = accentsFor(ch)
  strip.replaceChildren()
  if (!alts.length) { readout.textContent = `"${ch}" has no alternatives.`; return }
  readout.textContent = `long-press "${ch}" → ${alts.join('  ')}`
}

const paint = () => {
  const rows = keyLayout(mode, shift)
  const rects = keyRects(rows, { width: W, keyHeight: KH, gap: GAP })
  const kids = rects.map((r) => {
    const isAcc = hasAccents(r.key)
    const cell = g({ style: 'cursor:pointer' },
      rect({ x: r.x, y: r.y, width: r.width, height: r.height, rx: 6,
             fill: r.key.action ? '#3a3f4a' : isAcc ? '#2f3a4a' : '#2a2f3a' }),
      text({ x: r.x + r.width / 2, y: r.y + r.height / 2, 'text-anchor': 'middle',
             'dominant-baseline': 'middle', 'font-size': r.key.action ? 12 : 15,
             'font-family': 'system-ui', fill: isAcc ? '#8ecbff' : '#e6e6e6' }, r.key.label))
    cell.addEventListener('pointerdown', () => {
      if (r.key.value) showAccents(r.key.value)
      else if (r.key.action === 'shift') { shift = !shift; paint() }
      else if (r.key.action === 'mode' && r.key.mode) { mode = r.key.mode; paint() }
    })
    return cell
  })
  const h = rows.length * (KH + GAP) - GAP
  sheet.setAttribute('height', h)
  sheet.setAttribute('viewBox', `0 0 ${W} ${h}`)
  sheet.replaceChildren(...kids, strip)
}
paint()

const pick = (label, fn) => button({ onclick: fn,
  style: 'font:12px system-ui;padding:4px 10px;margin-right:6px;border-radius:6px;border:1px solid #3a4150;background:#20242e;color:#cfe;cursor:pointer' }, label)

preview.append(div({ style: 'padding:16px;background:#0c0e14' },
  div({ style: 'margin-bottom:10px' },
    ...['alpha','alphanumeric','symbols','numpad','dial','email','url'].map((m) => pick(m, () => { mode = m; shift = false; paint() }))),
  sheet, readout))
```

## Editing model

The field edits through a pure model: a plain state object (`edit(text, caret)`) and
functions that return a new one (`insert`, `backspace`, `deleteForward`, `moveCaret`,
`selectAll`, `selectedText`, all on `ui`). It behaves identically in a DOM overlay, on a
texture and in a headset. Below it is driven by buttons, with no field and no keyboard.
The seeded value holds an **emoji and an accented character**: step the caret through
them and watch it move one *code point* at a time, and backspace remove the whole glyph.

```js
import { ui } from 'tosijs-3d'
const { edit, insert, backspace, deleteForward, moveCaret, selectAll, selectedText } = ui
import { elements } from 'tosijs'

const { div, button, span } = elements
let s = edit('schön 😀 ok', 5)

const view = div({ style: 'font:20px/1.6 ui-monospace,monospace;color:#e6e6e6;background:#11141b;padding:12px 14px;border-radius:8px;white-space:pre;min-height:1.6em' })
const info = div({ style: 'margin-top:8px;color:#8ea;font:12px ui-monospace,monospace' })

const paint = () => {
  const chars = Array.from(s.text)
  const [a, b] = s.caret <= s.anchor ? [s.caret, s.anchor] : [s.anchor, s.caret]
  view.replaceChildren(
    span({}, chars.slice(0, a).join('')),
    span({ style: 'background:#39c5ff55;outline:1px solid #39c5ff' }, chars.slice(a, b).join('')),
    span({ style: 'border-left:2px solid #39c5ff;margin-left:-1px' }, ''),
    span({}, chars.slice(b).join(''))
  )
  info.textContent = `caret ${s.caret} · anchor ${s.anchor} · ${chars.length} code points (${s.text.length} UTF-16 units)`
    + (selectedText(s) ? ` · selected "${selectedText(s)}"` : '')
}
const act = (label, fn) => button({ onclick: () => { s = fn(s); paint() },
  style: 'font:12px system-ui;padding:5px 10px;margin:0 6px 6px 0;border-radius:6px;border:1px solid #3a4150;background:#20242e;color:#cfe;cursor:pointer' }, label)

paint()
preview.append(div({ style: 'padding:16px;background:#0c0e14' },
  view, info,
  div({ style: 'margin-top:12px' },
    act('◀ caret', (x) => moveCaret(x, -1)),
    act('caret ▶', (x) => moveCaret(x, 1)),
    act('⇧◀ extend', (x) => moveCaret(x, -1, true)),
    act('⌫ backspace', backspace),
    act('⌦ delete', deleteForward),
    act('insert "é"', (x) => insert(x, 'é')),
    act('select all', selectAll),
    act('reset', () => edit('schön 😀 ok', 5)))))
```

**Code points, not UTF-16 units.** Every operation moves and deletes by code point,
via `Array.from`. A JS `string` is UTF-16, so `'😀'.length === 2`, and a naive
`text.slice(0, caret - 1)` backspace leaves half a surrogate pair: a broken glyph you
then cannot delete. The long-press accents and any emoji both go through this path, so
it is right in the model rather than patched in the view. Full grapheme clustering
(combining marks, ZWJ emoji families, flags) needs `Intl.Segmenter`; code points cover
the keyboard's own output.

**Selection.** `caret` is where you type; `anchor` is where a selection started. They
are equal when there is no selection, so "replace the selection" and "insert at the
caret" are the same code path.
*/
/*{ "parent": "ui-controls", "order": 80 }*/

import { svgElements } from 'tosijs'
import { isTextEntry, setSceneTyping } from './text-entry.js'
import { sendDebug } from './debug-sink.js'
import {
  keyLayout,
  keyRects,
  keyAt,
  holdChoices,
  keyboardHeight,
  fitRingCentre,
  type KeyChoice,
  type KeyboardMode,
  type KeyAction,
  type KeyRect,
  keyIntent,
  modeForType,
  isValidForType,
  commitValueForType,
  type FieldType,
} from './key-layout.js'
import {
  edit,
  insert as editInsert,
  backspace as editBackspace,
  deleteForward as editDeleteForward,
  moveCaret as editMoveCaret,
  moveTo,
  selectAll as editSelectAll,
  selectWord as editSelectWord,
  selectionRange,
  selectedText,
  hasSelection,
  type EditState,
} from './text-edit.js'
import { measureTextWidth, type FontSpec } from './widgets3d-layout.js'
import { nearestInDirection } from './flow-layout.js'
import type { Widget3d, WidgetHost, PointerKind } from './widgets3d.js'
import { iconGlyph } from './svg-icons.js'
import { handlerOf } from './handler-of.js'
import { formatColor, parseColor } from './color.js'
import { w3dTheme } from './w3d-theme.js'
import {
  radialMenuSvg,
  RADIAL_HUB,
  RADIAL_SIZE,
  type RadialItem,
  type RadialMenuSvg,
} from './radial-menu.js'
import { radialPick } from './radial-layout.js'
import type { ControlMenuItem, FocusVia } from './widget-semantics.js'

/*
THE CLIPBOARD for a field's copy, cut and paste (backspace's ring). The
system clipboard when the browser allows it, and always a copy of our own,
since a headset's browser may refuse or never answer. Copy and cut take the
WHOLE field and paste replaces it: selecting text with a ray is hard, so the
field is the unit.
*/
let ownClipboard: string | null = null
function clipboardWrite(text: string): void {
  ownClipboard = text
  try {
    void navigator.clipboard?.writeText(text).catch(() => {})
  } catch {
    // No clipboard here: ours is enough.
  }
}
async function clipboardRead(): Promise<string | null> {
  try {
    const read = navigator.clipboard?.readText()
    if (read != null) {
      const text = await Promise.race([
        read,
        new Promise<null>((done) => setTimeout(() => done(null), 1000)),
      ])
      if (text != null) return text
    }
  } catch {
    // Refused: fall back to ours.
  }
  return ownClipboard
}

/** The accent ring on show: its drawing and where it is (keyboard units). */
interface AccentRing {
  svg: RadialMenuSvg
  /** Where the ring is drawn (its middle): slides and taps are read from here. */
  cx: number
  cy: number
  hub: number
  out: number
  items: RadialItem[]
}

const { g, rect, text } = svgElements

// Theme reads live in ONE module (w3d-theme) — see the review-caught
// triplication; the local names keep this file's paint code readable.

/** A text field driven by the pure edit model. Tap to place the caret. */
export interface InputField extends Widget3d {
  /** Current text. */
  readonly value: string
  /** What this field holds. Drives the keyboard layout, validation and commit. */
  readonly type: FieldType
  /** The keyboard layout this field wants — hand it to `keyboard.setMode`. */
  readonly keyboardMode: KeyboardMode
  /** Is the CURRENT text acceptable while typing? Empty is always valid. */
  isValid: () => boolean
  /**
   * Settle the value: normalise it, or restore the last good one.
   *
   * Returns the value kept. Called on Enter automatically; a host should also
   * call it when focus leaves, since a field abandoned mid-edit must not leave
   * `1.` or `-` sitting in the document.
   */
  commit: () => string
  /** Insert text at the caret (what a key tap calls). */
  insert: (str: string) => void
  /** Apply a non-inserting key. */
  action: (a: KeyAction) => void
  /** Replace the value. */
  setValue: (v: string) => void
  /** Nudge the caret by `delta` code points — what the spacebar trackpad drives. */
  moveCaret: (delta: number) => void
  /**
   * Inner focus traversal (same protocol as the keyboard's). LEFT/RIGHT move the
   * insertion point and are always consumed; UP/DOWN are not, so focus escapes to
   * the neighbouring widget.
   *
   * Horizontal is consumed even at the ends on purpose: a caret that leaps out of
   * the field because you pressed left once too often is disorienting, and vertical
   * already provides a way out — which is the property that matters for not
   * trapping a D-pad.
   */
  focusMove: (dx: number, dy: number) => boolean
  /** D-pad focus left (the `Widget3d` protocol). Does NOT dim the caret — see
   * `setActive`: being the keyboard's target outlives holding the D-pad focus. */
  focusClear: () => void
  /**
   * Whether this field is the RECEIVER — the one the keyboard's output lands in.
   * The caret is the receiver indicator: bright when active, dim (never hidden)
   * when not, so with two fields you can see both carets and which one is live.
   * Activation is one-way from inside (tapping/typing turns it ON); only the
   * host turns it off, by activating another field — which is why the caret
   * stays lit while you're tapping keys on the KEYBOARD (box focus is there,
   * but the text still lands here).
   */
  setActive: (active: boolean) => void
  /** The receiver state — `true` while this field's caret is lit. */
  readonly active: boolean
  /** Host focus reflection (the `Widget3d` protocol): gaining focus activates. */
  setState: (state: {
    hovered: boolean
    pressed: boolean
    focused: boolean
  }) => void
  /** Called whenever the text changes. */
  handleChange?: (value: string) => void
  /**
   * Called whenever this field becomes the receiver — by tap, D-pad arrival or
   * `setActive(true)`.
   *
   * Settable on the OBJECT as well as via config, mirroring `handleChange`, so
   * a manager can learn about focus it did not initiate. Without it a tap and a
   * programmatic focus disagree about who is active, and keys go to the wrong
   * field — silently, and only sometimes.
   */
  handleFocus?: () => void
}

/*
LIVE THEME READS — see the same note in widgets3d.

`const X = w3dTheme.x` at module scope captured the palette at IMPORT, so
`setW3dTheme` could not reach it and a theme editor changed nothing.
*/
const TH = {
  get TEXT() {
    return w3dTheme.text
  },
  get ACCENT() {
    return w3dTheme.accent
  },
  get KEY_BG() {
    return w3dTheme.buttonBg
  },
  get KEY_ACTION_BG() {
    return w3dTheme.track
  },
  get KEY_DOWN() {
    return w3dTheme.buttonActive
  },
  get FIELD_BG() {
    return w3dTheme.rowBg
  },
  get PLACEHOLDER() {
    return w3dTheme.placeholder
  },
  get PANEL_BG() {
    return w3dTheme.panelBg
  },
  get FONT_FAMILY() {
    return w3dTheme.fontFamily
  },
}

/**
 * Pixels of travel before a press becomes a scrub rather than a caret placement.
 *
 * Small, but not zero: a tap on a touchscreen or an XR ray always drifts a
 * pixel or two, and treating that as a scrub would make the field impossible to
 * click into.
 */
const SCRUB_SLOP = 3

export interface InputFieldOptions {
  value?: string
  placeholder?: string
  /**
   * Its accessible name, for agents and screen readers. Without one it takes
   * the label beside it in a row, then its placeholder, then the label above.
   */
  name?: string
  fontSize?: number
  height?: number
  /**
   * Wrap and grow: up to this many lines tall as text is typed, then it keeps
   * the caret's line in view. Default 1 (one line, no wrapping).
   */
  lines?: number
  handleChange?: (value: string) => void
  handleEnter?: (value: string) => void
  /** The field became the receiver (tap, D-pad arrival, or `setActive(true)`)
   * — the host's hook for exclusivity (dim the others) and for summoning the
   * keyboard overlay. */
  handleFocus?: () => void
  /**
   * Take the keyboard as soon as it is shown, its text selected so typing
   * replaces it: a dialog's field (a name to save under), so you can type
   * without clicking it first.
   */
  autofocus?: boolean
  /**
   * Drag across a numeric field to change its value ("scrub"), in units per
   * pixel. `0` (default) disables it.
   *
   * ensemble asked for "a number you can drag OR type" (tosijs-3d#50). Since a
   * typed field already knows it is numeric, scrubbing belongs here rather than
   * in a separate control — otherwise every numeric widget needs its own copy
   * of parse, format and commit.
   */
  scrub?: number
  /** Quantise a scrub (and a commit) to this. `0` = free. */
  step?: number
  /** Clamp a scrubbed value. */
  min?: number
  max?: number
  /**
   * What this field holds — the same idea as HTML's `inputmode`.
   *
   * One property, three jobs: the host raises the matching keyboard layout on
   * focus (`modeForType`), `commit()` normalises or refuses the value, and a
   * host can ask `isValid()` without knowing what kind of field it has. It is
   * why there is no separate `numberField` — a number field is this one,
   * configured (tosijs-3d#37, item 2).
   */
  type?: FieldType
  /**
   * Should tapping this field summon an on-screen keyboard?
   *
   * - `auto` (default) — the AFFORDANCE is always drawn, and a tap auto-opens
   *   on a coarse pointer (touch) and always in a headset. See below for why
   *   those differ.
   * - `always` — auto-open on any pointer. What an XR panel wants.
   * - `never` — no affordance, no auto-open.
   *
   * Needs somewhere to PUT a keyboard — see `openKeyboard`.
   */
  keyboard?: 'auto' | 'always' | 'never'
  /**
   * Where the keyboard goes. Return a closer.
   *
   * **A short panel cannot host one, and this is why the option exists.** The
   * panel-overlay route (`WidgetHost.showPopup`) caps a popup to the panel's own
   * bounds, which is right for a dropdown and wrong for a keyboard: on a 64px
   * panel the keyboard was squeezed to 64px AND placed over the field it types
   * into. Measured, not guessed.
   *
   * So the field asks and the app answers. Flat that might be a positioned
   * sibling; in a scene it wants `openPopup` on the B3d — a plane of its own,
   * unbounded by the panel. Omit it and the field uses the panel overlay only
   * when there is genuinely room below, and otherwise leaves the glyph inert
   * rather than showing you something broken.
   */
  openKeyboard?: (field: InputField) => (() => void) | void
}

/**
 * **One keyboard, many fields.** Owns which field is receiving, so hosts stop
 * doing it by hand.
 *
 * Three jobs that always travel together, and were three separate chores in
 * every consumer (tosijs-3d#37, items 1 and 7):
 *
 * - **Exclusivity.** Focusing one field un-focuses the rest. Two lit fields
 *   both claiming the keyboard is worse than none, because the caret is
 *   somewhere you are not looking.
 * - **Commit on leave.** The field you are leaving settles, so a half-typed
 *   `1.` or `-` never survives as a value. Nobody remembers to do this by hand
 *   until they find a `NaN` in a document.
 * - **Layout.** The incoming field's `type` chooses the keyboard mode, which is
 *   the whole point of having a type — a numeric field raising the numpad
 *   without anyone asking.
 *
 * `handleKey` takes a key NAME plus modifiers rather than an event, so the same
 * routing works from a DOM listener, a synthetic source, or a test. Attaching a
 * real listener stays the host's choice: this library never grabs the document.
 */
export function fieldGroup(config: {
  fields: InputField[]
  /** Told which layout to show when focus moves. Any object with `setMode`. */
  keyboard?: { setMode: (m: KeyboardMode) => void }
}): {
  readonly active: InputField | null
  focus: (field: InputField | null) => void
  /** Route a key. Returns whether it was consumed — so a host can `preventDefault`. */
  handleKey: (
    key: string,
    mods?: { ctrl?: boolean; meta?: boolean; alt?: boolean }
  ) => boolean
  /** Commit and un-focus whatever is active. */
  blur: () => void
  /**
   * Join a field created AFTER the group (tosijs-3d#82). Without it, "collect
   * every field, then build the group" was an ordering the host had to know,
   * and a field made one step too late could be tapped but never typed into.
   * Adding one that is already a member does nothing.
   */
  add: (field: InputField) => void
  /**
   * Route real keyboard events from `target` (default `window`). Returns a
   * function that detaches.
   *
   * Opt-in, and the library still never grabs the document on its own — but
   * without this every flat host writes the same six lines, and a field you can
   * click into that then refuses every character is a bad first impression. It
   * was one: the theme demo shipped with an unusable field because nothing was
   * wired to it.
   */
  attach: (target?: EventTarget) => () => void
} {
  let active: InputField | null = null
  // LIVE, so `add` works — the construction-time list was the trap.
  const fields: InputField[] = []

  const focus = (field: InputField | null): void => {
    if (field === active) return
    const leaving = active
    /*
    Claim `active` BEFORE touching the fields.

    `setActive(true)` makes a field announce its own focus, which routes back
    here — so with the assignment at the end, the re-entrant call still saw the
    old value, recursed, and ran the whole body twice (the keyboard mode was set
    twice per focus change, which a listener counting mode changes would see as
    a flicker). Claiming first makes re-entry hit the guard above and return.
    */
    active = field
    // Settle the outgoing field before the incoming one lights up, so a refused
    // value is restored while the eye is still on it.
    leaving?.commit()
    for (const f of fields) f.setActive(f === field)
    if (field) config.keyboard?.setMode(field.keyboardMode)
  }

  // A field can also be focused by being TAPPED, which the field reports and the
  // group must not miss — otherwise a tap and a programmatic focus disagree
  // about who is active, and the keys go to the wrong one.
  const add = (f: InputField): void => {
    if (fields.includes(f)) return
    fields.push(f)
    const prior = f.handleFocus
    f.handleFocus = (): void => {
      prior?.()
      focus(f)
    }
  }
  for (const f of config.fields) add(f)
  const member: AttachedGroup = {
    has: (f) => fields.includes(f),
    blur: () => focus(null),
  }

  const api = {
    get active() {
      return active
    },
    focus,
    add,
    blur() {
      focus(null)
    },
    attach(target: EventTarget = globalThis.window) {
      // The global listener stands down for THIS group's fields while it is
      // attached — a group does more than type (Tab traversal, mode switching),
      // so it must win, and two handlers would double every character. Fields
      // in NO attached group still reach the global listener (#82).
      attachedGroups.set(member, (attachedGroups.get(member) ?? 0) + 1)
      const onKey = (evt: Event): void => {
        // Same rule as the global listener: a real input wins. A group attached
        // to `window` is the common case, and it must not eat a nav search.
        if (target === globalThis.window && isTextEntry(evt)) return
        if (deliveredKeys.has(evt)) return
        const e = evt as KeyboardEvent
        // Only claim the key if a field consumed it — otherwise Tab still
        // traverses, Escape still closes, and cmd-R still reloads.
        // Map the event's modifier flags explicitly rather than passing the
        // event — `keyIntent` takes a plain shape so it stays testable without
        // a DOM, and a KeyboardEvent does not structurally match it.
        const consumed = api.handleKey(e.key, {
          ctrl: e.ctrlKey,
          meta: e.metaKey,
          alt: e.altKey,
        })
        if (consumed) {
          deliveredKeys.add(evt)
          e.preventDefault()
        }
      }
      target.addEventListener('keydown', onKey)
      return () => {
        const n = (attachedGroups.get(member) ?? 1) - 1
        if (n > 0) attachedGroups.set(member, n)
        else attachedGroups.delete(member)
        target.removeEventListener('keydown', onKey)
      }
    },
    handleKey(
      key: string,
      mods: { ctrl?: boolean; meta?: boolean; alt?: boolean } = {}
    ): boolean {
      if (!active) return false
      const intent = keyIntent(key, mods)
      if (intent == null) return false
      if ('insert' in intent) active.insert(intent.insert)
      else if ('action' in intent) active.action(intent.action)
      else active.moveCaret(intent.move)
      return true
    },
  }
  return api
}

/*
THE ON-SCREEN KEYBOARD PREFERENCE IS SHARED, not per field.

Tonio: _"the glyph might also be treated as a toggle. If you click it, you start
getting the on screen keyboard automatically until you toggle it off."_ — which
is the better model: you are not asking for a keyboard once, you are telling the
app that reaching a real one is inconvenient, and that stays true for the next
field too.

It therefore cannot live on a field. Per-field state would mean toggling it on
for every field you touch, and — worse — two glyphs on one panel showing
contradictory states, which is the same "two things claiming to be the value"
fault as a slider disagreeing with its readout.

In memory for the session, deliberately: `localStorage` is not available
everywhere this renders, and a preference that silently persisted across an app's
own sessions is a decision for the app, not for a text field. `setAutoKeyboard`
is exported so an app that wants to remember it can.
*/
let autoKeyboard: boolean | null = null
/*
HELD WEAKLY (tosijs-3d#96, from ensemble). A plain Set of every field's
repaint closure was never pruned, and each closure reaches its field's SVG,
the component hosting it, and that component's <tosi-b3d>, scene and engine:
every field ever made stayed reachable for the life of the page (ensemble
measured +4000 DOM nodes per editor visit). Each field now keeps its own
repaint closure alive (on the field object), so the WeakRef here dies with
the field, and dead entries are pruned whenever the set is walked.
*/
const autoKeyboardListeners = new Set<WeakRef<() => void>>()

/*
ONE on-screen keyboard, and it FOLLOWS focus.

Tonio: "when I focus a different field with the keyboard [up] I am not getting
the keyboard for that field, so now I need to toggle keyboard off and on."

Two fields each owning their own keyboard is not a second keyboard, it is a
second WRONG keyboard: the layout is chosen per field (a number field wants the
numpad), so the one on screen would type into the wrong place with the wrong
keys. So the open keyboard is module state, and a field taking focus takes it
over — closing the previous one is part of opening yours, not a separate step
the caller has to remember.
*/
let liveKeyboard: { close: () => void } | null = null
/*
A TAKEOVER IS NOT A DISMISSAL.

Moving from the name field to a number field closes one keyboard and opens
another, and that close must not read as "put the keyboard away" — the
preference would go off under a keyboard that is still on screen, darkening
every field's glyph and stopping the next field auto-opening. Module-level
because the keyboard being taken over usually belongs to a DIFFERENT field.
*/
let keyboardTakeover = false

/*
HARDWARE KEYS REACH THE FIELD THAT HAS FOCUS, with no wiring.

A bare `inputField` never heard the keyboard: only `fieldGroup.attach()`
installed a listener, so a field dropped into a `panel3d` — which is what an
adopter does — could be tapped, show a caret, and then ignore every keystroke.
Reproduced on our own kitchen sink: tap the name field, type, nothing happens.
`w3d-theme`'s demo works only because it builds a one-field group by hand.

So: ONE listener, installed on first focus, routing to whichever field is the
receiver. Not per field — N fields would mean N listeners all deciding whether a
key is theirs.

It STANDS DOWN for any field an attached `fieldGroup` owns. A group does more
than type (Tab traversal, keyboard-mode switching), so it must win; two handlers
would double every character, which is worse than the bug being fixed. Fields
in NO attached group still type through here — see `attachedGroups`.
*/
let activeField: InputField | null = null
// While a field has the keys the game's key listeners leave them alone
// (`isTyping` in text-entry): Space typed a space and jumped.
setSceneTyping(() => activeField != null)
let globalKeyListener: ((e: Event) => void) | null = null

/*
WHICH GROUPS ARE ATTACHED, and who is in them (tosijs-3d#82).

This used to be a bare count, and "any group attached" stood the global
listener down for EVERY field. So a field outside the group was worse than
disabled: tapped, it showed a caret, and its keys went to the group's own
active field — a colour typed into a position — or nowhere. Four bugs in one
consumer, three shipped, none with a signal.

Now the listener stands down only for a field that some attached group owns,
and a field outside every group that takes focus makes those groups let go of
theirs, so exactly one thing is receiving.
*/
interface AttachedGroup {
  has: (f: InputField) => boolean
  blur: () => void
}
const attachedGroups = new Map<AttachedGroup, number>()

/*
A KEY IS DELIVERED AT MOST ONCE (tosijs-3d#94). Standing down by ownership
is decided when each listener runs, and a handler can change ownership
mid-event: a `handleChange` that re-renders its panel detaches the field's
group and attaches a new one inside the keydown. The global listener, which
runs after the group's, then sees a field no attached group owns and types
the key a second time (`flagXXship`). So every route marks the event it
consumed and skips one already marked.
*/
const deliveredKeys = new WeakSet<Event>()
const ownedByAttachedGroup = (f: InputField): boolean => {
  for (const g of attachedGroups.keys()) if (g.has(f)) return true
  return false
}

function ensureGlobalKeyListener(): void {
  if (globalKeyListener != null || globalThis.window == null) return
  globalKeyListener = (evt: Event): void => {
    if (activeField == null || ownedByAttachedGroup(activeField)) return
    if (deliveredKeys.has(evt)) return
    /*
    A REAL input wins over an SVG field.

    This listens on `window` so a focused in-scene field types without any DOM
    focus — which is the only way it can work in a headset. On a page that also
    has ordinary inputs (a doc site's nav search, say) that means a keystroke
    meant for the page would be routed into the SVG field and then
    `preventDefault`ed out of the box the person was actually typing in.

    Same fix as `KeyboardGamepad`: ask the event where it came from. See
    `text-entry`.
    */
    if (isTextEntry(evt)) return
    const e = evt as KeyboardEvent
    const intent = keyIntent(e.key, {
      ctrl: e.ctrlKey,
      meta: e.metaKey,
      alt: e.altKey,
    })
    if (intent == null) return
    if ('insert' in intent) activeField.insert(intent.insert)
    else if ('action' in intent) activeField.action(intent.action)
    else activeField.moveCaret(intent.move)
    // Only claim keys a field consumed — Tab still traverses, cmd-R reloads.
    deliveredKeys.add(evt)
    e.preventDefault()
  }
  globalThis.window.addEventListener('keydown', globalKeyListener)
}

/** Is the on-screen keyboard set to appear on its own? */
/**
 * Is an input field's keyboard showing? In a headset the scene points with
 * both hands while it is, so either can type.
 */
export function keyboardShowing(): boolean {
  return liveKeyboard != null
}

/** The field the keys type into now, if any. */
export function activeTextField(): InputField | null {
  return activeField
}

/**
 * Typing stops: the field that has the keys lets them go and its keyboard
 * closes, so the keys reach the game again. With `within`, only a field
 * inside it (the panel that is closing). `<tosi-b3d>` calls it on a press
 * on the scene and when a system panel closes. True if a field let go.
 */
export function releaseTextFocus(within?: Node): boolean {
  const f = activeField
  if (f == null) return false
  if (within != null && !within.contains(f.el)) return false
  f.setActive(false)
  if (activeField === f) activeField = null
  for (const g of attachedGroups.keys()) if (g.has(f)) g.blur()
  return true
}

export function autoKeyboardEnabled(): boolean {
  // Unset means "not decided yet", so fall back to the sniff — a touch device
  // should not need to be told.
  if (autoKeyboard != null) return autoKeyboard
  const mm = (
    globalThis as { matchMedia?: (q: string) => { matches: boolean } }
  ).matchMedia
  if (typeof mm !== 'function') return false
  try {
    return mm('(pointer: coarse)').matches
  } catch {
    return false
  }
}

/** Turn the on-screen keyboard on or off for every field at once. */
export function setAutoKeyboard(on: boolean): void {
  autoKeyboard = on
  for (const ref of autoKeyboardListeners) {
    const fn = ref.deref()
    if (fn == null) autoKeyboardListeners.delete(ref)
    else fn()
  }
}

export function inputField(config: InputFieldOptions = {}): InputField {
  // Both spellings, from BOTH sources: these callbacks are settable on the
  // returned object as well as passed in config, so each has two places a
  // consumer could have written either name.
  const cfg$ = <T>(h: string, o: string): T | undefined =>
    handlerOf<T>(config as unknown as Record<string, unknown>, h, o)
  const api$ = <T>(h: string, o: string): T | undefined =>
    handlerOf<T>(api as unknown as Record<string, unknown>, h, o)
  const H = config.height ?? 40
  const SIZE = config.fontSize ?? 16
  const PAD = 10
  const font: FontSpec = { size: SIZE, family: TH.FONT_FAMILY, weight: '400' }

  const fieldType: FieldType = config.type ?? 'text'
  /*
  A COLOUR FIELD SHOWS ITS COLOUR.

  Most of the value of a picker is SEEING it (tosijs-3d#72), and a swatch costs
  one rect. It shows the value as typed while that parses, and holds the last
  good one while it does not — so a half-typed `#ab` does not blank the swatch
  and imply the value is gone.

  The text simply starts further in. Every x in this field is measured from
  `TEXT_X` rather than `PAD` so the caret, the tap-to-place hit test and the
  label cannot disagree about where the string begins.
  */
  const SWATCH = fieldType === 'color' ? 24 : 0
  const TEXT_X = PAD + SWATCH
  let state: EditState = edit(config.value ?? '')
  let autofocused = false
  /*
  The last value that could stand as an answer.
  
  Kept so a refused commit has somewhere to fall back to. ensemble had to build
  this per field ("reject gibberish by restoring the last good value rather
  than writing NaN into the document"); it belongs to the field, because the
  field is what knows its own type.
  */
  let lastGood = commitValueForType(config.value ?? '', fieldType) ?? ''
  let scrubFrom = 0
  let scrubBase = NaN
  let scrubbing = false
  /**
   * Quantise and clamp a scrubbed value, then render it at the step's own
   * precision — a scrub that produced `2.7000000000000006` would be technically
   * right and useless to read.
   */
  const formatScrub = (raw: number): string => {
    const step = config.step ?? 0
    let v = step > 0 ? Math.round(raw / step) * step : raw
    if (config.min != null) v = Math.max(config.min, v)
    if (config.max != null) v = Math.min(config.max, v)
    if (fieldType === 'integer') v = Math.round(v)
    /*
    Decimals come from the STEP'S OWN precision, not from a log.

    `ceil(-log10(0.25))` is 1, so a correctly-quantised 1.25 was rendered as
    "1.3" — the formatting silently un-did the quantisation, and a grid step of
    0.25 was the exact case ensemble asked for. Reading the digits off the step
    is right for every step anyone writes by hand (0.25, 22.5, 0.125).
    */
    const decimals = (n: number): number => {
      const [, frac] = String(n).split('.')
      // Exponent form (1e-7) has no fractional digits to count; fall back to
      // printing the number as-is rather than rounding it to an integer.
      return String(n).includes('e') ? -1 : frac?.length ?? 0
    }
    const dp = step > 0 ? decimals(step) : -1
    return dp >= 0 ? v.toFixed(dp) : String(v)
  }
  let width = 0
  let focused = false
  const activate = (): void => {
    // A tap makes this the receiver even with no `fieldGroup` in play — that is
    // the case a bare panel3d hits, and it is the whole point of the global
    // listener above.
    activeField = api
    ensureGlobalKeyListener()
    // A field outside every attached group took focus: those groups must let
    // go of theirs, or their listener keeps typing into it (#82).
    for (const g of attachedGroups.keys()) if (!g.has(api)) g.blur()
    if (focused) return
    focused = true
    traceTyping('focus')
    paintRef()
    cfg$<() => void>('handleFocus', 'onFocus')?.()
    api$<() => void>('handleFocus', 'onFocus')?.()
  }
  // paint() is defined below; route through a ref so activate can be declared
  // here beside the state it guards.
  let paintRef: () => void = () => {}

  const bg = rect({ x: 0, y: 0, height: H, rx: 6, fill: TH.FIELD_BG })
  const label = text({
    x: TEXT_X,
    y: H / 2,
    'dominant-baseline': 'middle',
    'font-size': SIZE,
    'font-family': TH.FONT_FAMILY,
    fill: TH.TEXT,
  })
  // The caret gets its own token rather than borrowing TH.ACCENT: it is the one
  // mark that must stay findable against a themed field background, and a theme
  // that tones the accent down for calm should not make the caret vanish.
  const caret = rect({
    y: 8,
    width: w3dTheme.strokeWidth,
    height: H - 16,
    fill: w3dTheme.caret,
  })
  const swatch =
    fieldType === 'color'
      ? rect({
          x: PAD - 4,
          y: Math.round((H - 18) / 2),
          width: 18,
          height: 18,
          rx: 4,
          // Stroked, so a white or fully transparent swatch is still a shape
          // rather than a hole in the field.
          stroke: TH.PLACEHOLDER,
          'stroke-width': 1,
        })
      : null
  // What is selected, drawn under the text while the field has the keys.
  const selection = g({ 'data-w3d': 'selection', 'pointer-events': 'none' })
  const el = g(
    { 'data-w3d': 'input' },
    bg,
    ...(swatch ? [swatch] : []),
    selection,
    label,
    caret
  ) as SVGGElement

  /** x offset of the caret, measured through the same measurer that draws. */
  /**
   * Width of the text up to code-point index `n`.
   *
   * Measured on the RENDERED `<text>` via `getSubStringLength`, not with a canvas
   * measurer. The two disagree — canvas `measureText` and SVG text layout apply
   * kerning, font fallback and sub-pixel advances differently — and because the
   * caret is placed by summing a prefix, the disagreement ACCUMULATES: the caret is
   * right at the start and drifts steadily right toward the end of the string.
   * Asking the element that actually drew the glyphs has no error to accumulate.
   *
   * Note `getSubStringLength` counts UTF-16 units, while our caret is in code
   * points, so the index has to be converted — the same emoji/accent hazard as
   * everywhere else in this pair of files.
   */
  const advanceTo = (line: number, n: number): number => {
    const before = Array.from(state.text)
      .slice(runs[line], runs[line] + n)
      .join('')
    if (before.length === 0) return 0
    // Not rendered yet, or no SVG text metrics (happy-dom in tests) — fall back to
    // the canvas measurer, which is close enough to lay out with and exact enough
    // for a test that only checks ordering.
    const el = lineEls[line - top] as unknown as SVGTextContentElement
    if (
      el == null ||
      typeof el.getSubStringLength !== 'function' ||
      !(el.textContent ?? '').startsWith(before)
    )
      return measureTextWidth(before, font)
    try {
      return el.getSubStringLength(0, before.length)
    } catch {
      return measureTextWidth(before, font)
    }
  }

  /*
  WRAPPING (`lines` > 1). Lines break at the last space that fits, or mid-word
  for a word wider than the field; `runs` holds each line's first code point,
  and the lines cover the text with no gaps, so a caret is on the last line
  starting at or before it. Laid out with the canvas measurer (a line has to
  be chosen before it is drawn); the caret on a line is measured on the drawn
  text, as a single line's is.
  */
  const MAX_LINES = Math.max(1, Math.floor(config.lines ?? 1))
  const LINE_H = Math.round(SIZE * 1.35)
  const lineEls: SVGTextElement[] = [label as unknown as SVGTextElement]
  if (MAX_LINES > 1) label.setAttribute('style', 'white-space:pre')
  let runs: number[] = [0]
  let top = 0
  let height = H
  let laying = false

  const wrapStarts = (chars: string[], avail: number): number[] => {
    const starts = [0]
    if (MAX_LINES === 1 || avail <= 0) return starts
    let start = 0
    let lastSpace = -1
    for (let i = 0; i < chars.length; i++) {
      if (chars[i] === ' ') {
        lastSpace = i
        continue
      }
      if (
        i > start &&
        measureTextWidth(chars.slice(start, i + 1).join(''), font) > avail
      ) {
        start = lastSpace >= start ? lastSpace + 1 : i
        starts.push(start)
        lastSpace = -1
      }
    }
    return starts
  }
  const lineOf = (index: number): number => {
    let line = 0
    while (line + 1 < runs.length && runs[line + 1] <= index) line++
    return line
  }

  const caretX = (): number =>
    TEXT_X +
    advanceTo(lineOf(state.caret), state.caret - runs[lineOf(state.caret)])

  const paint = (): void => {
    const chars = Array.from(state.text)
    const empty = chars.length === 0
    runs = empty
      ? [0]
      : wrapStarts(chars, width - TEXT_X - (kbGlyph ? KB_ZONE : PAD))
    const shown = Math.min(runs.length, MAX_LINES)
    const caretLine = lineOf(state.caret)
    top = Math.max(
      0,
      Math.min(
        runs.length - shown,
        Math.max(top, caretLine - shown + 1),
        caretLine
      )
    )
    while (lineEls.length < shown) {
      const t = label.cloneNode() as SVGTextElement
      lineEls.push(t)
      el.insertBefore(t, caret)
    }
    while (lineEls.length > shown) lineEls.pop()!.remove()
    lineEls.forEach((t, i) => {
      const line = top + i
      t.textContent = empty
        ? config.placeholder ?? ''
        : chars.slice(runs[line], runs[line + 1] ?? chars.length).join('')
      t.setAttribute('fill', empty ? TH.PLACEHOLDER : TH.TEXT)
      t.setAttribute('y', String(H / 2 + i * LINE_H))
    })
    caret.setAttribute('y', String(8 + (caretLine - top) * LINE_H))
    const next = H + (shown - 1) * LINE_H
    if (next !== height) {
      height = next
      bg.setAttribute('height', String(height))
      // A field that grew asks the panel to make room (not while it is laying out).
      if (!laying) host?.relayout()
    }
    caret.setAttribute('x', String(caretX()))
    // Always visible, DIM when unfocused: with two fields on a panel the caret
    // is the focus indicator, and a vanished caret reads as "focus is lost and
    // unrecoverable" rather than "focus is elsewhere".
    caret.setAttribute('opacity', focused ? '1' : '0.35')
    const [selA, selB] = selectionRange(state)
    const marks: SVGElement[] = []
    if (focused && selA !== selB && !empty)
      for (let i = 0; i < shown; i++) {
        const line = top + i
        const from = runs[line]
        const to = runs[line + 1] ?? chars.length
        const s = Math.max(selA, from)
        const e = Math.min(selB, to)
        if (e <= s) continue
        const x0 = TEXT_X + advanceTo(line, s - from)
        const x1 = TEXT_X + advanceTo(line, e - from)
        marks.push(
          rect({
            x: x0,
            y: 6 + i * LINE_H,
            width: Math.max(1, x1 - x0),
            height: H - 12,
            rx: 2,
            fill: w3dTheme.caret,
            opacity: 0.3,
          })
        )
      }
    if (marks.length > 0 || selection.firstChild != null)
      selection.replaceChildren(...marks)
    if (swatch != null) {
      const shown = parseColor(state.text) ?? parseColor(lastGood)
      swatch.setAttribute('fill', shown == null ? 'none' : formatColor(shown))
    }
    // Typing is not a press, so the panel would show it only on its texture
    // timer (400 ms: typing lagged): ask for the next frame. Bubbles to the
    // panel, a frame panel listens.
    const view = el.ownerDocument?.defaultView as
      | (Window & { Event: typeof Event })
      | null
    el.dispatchEvent(
      new (view?.Event ?? Event)('panelrepaint', { bubbles: true })
    )
  }

  paintRef = paint

  const change = (next: EditState): void => {
    const before = state.text
    state = next
    paint()
    if (state.text !== before) {
      cfg$<(v: string) => void>('handleChange', 'onChange')?.(state.text)
      api$<(v: string) => void>('handleChange', 'onChange')?.(state.text)
    }
  }

  /**
   * Settle the value, or put the last good one back.
   *
   * Validation happens HERE rather than per keystroke, because `-` and `1.` are
   * legitimate things to have typed so far and illegitimate things to have
   * meant. Blocking them as you type makes `-5` and `0.5` impossible to enter
   * left to right; that asymmetry is the whole reason this is a separate step.
   */
  const commitField = (): string => {
    const settled = commitValueForType(state.text, fieldType)
    if (settled == null) {
      if (state.text !== lastGood) change(edit(lastGood))
      return lastGood
    }
    if (settled !== state.text) change(edit(settled))
    lastGood = settled
    return settled
  }

  /** Nearest caret index to an x offset — a click places the caret between glyphs. */
  const indexAt = (x: number, y: number): number => {
    const chars = Array.from(state.text)
    const row = Math.floor((y - (H - LINE_H) / 2) / LINE_H)
    const line = top + Math.max(0, Math.min(lineEls.length - 1, row))
    const start = runs[line] ?? 0
    // A line that wraps ends where the next begins, and a caret there is drawn
    // on the next line, so a tap on this one stops just before it.
    const end = line + 1 < runs.length ? runs[line + 1] - 1 : chars.length
    let best = start
    let bestD = Infinity
    for (let i = start; i <= end; i++) {
      // Same measurer as the caret uses, so a tap lands where the caret then draws.
      const d = Math.abs(TEXT_X + advanceTo(line, i - start) - x)
      if (d < bestD) {
        bestD = d
        best = i
      }
    }
    return best
  }

  /*
  A KEYBOARD AFFORDANCE, always drawn — auto-open is the convenience, not the
  feature.

  Auto-opening on touch and never on a mouse is the obvious rule and it is wrong
  at the edges. Tonio: _"if you're playing on a computer plugged into a TV there
  may BE a keyboard but you'd rather not have to get it."_ The device says
  nothing about whether the keyboard is within reach — a games console, a
  laptop docked to a screen across the room, a headset with a desk somewhere
  under it. Sniffing gets those all wrong in the same direction: it decides you
  do not need what you cannot reach.

  So the glyph is always there and always works, and the sniff only chooses
  whether you ALSO get it without asking. That way the guess can be wrong
  without stranding anyone.
  */
  const kbMode = config.keyboard ?? 'auto'
  const KB_ZONE = 26
  let host: WidgetHost | null = null
  let kbOpen: { close: () => void } | null = null
  /** Latched on press: the gesture belongs to where it started. */
  let glyphPress = false
  /**
   * Did THIS gesture start in the field?
   *
   * An outside press dismisses the keyboard on `down` and then the `up` arrives
   * here with the preference switched on — which auto-reopened it, so the
   * keyboard could never be put away. A release with no matching press is not a
   * tap, and must not act.
   */
  let pressedInField = false

  /*
  The glyph SHOWS the shared preference, because it sets it.

  A toggle that does not show its state is a button that lies — and with the
  preference shared, every field's glyph has to agree, so they all repaint when
  any one of them is pressed.
  */
  const kbGlyph =
    kbMode === 'never'
      ? null
      : (svgElements.g({ 'data-kb-toggle': '' }) as SVGGElement)
  if (kbGlyph) el.appendChild(kbGlyph)

  const paintGlyph = (): void => {
    if (kbGlyph == null) return
    while (kbGlyph.firstChild) kbGlyph.removeChild(kbGlyph.firstChild)
    kbGlyph.appendChild(
      iconGlyph('keyboard', {
        color: autoKeyboardEnabled() ? TH.ACCENT : TH.PLACEHOLDER,
        size: 16,
        x: 0,
        y: Math.round((H - 16) / 2),
      })
    )
  }
  paintGlyph()
  if (kbGlyph) autoKeyboardListeners.add(new WeakRef(paintGlyph))

  /** A keyboard needs about this much room, or it is not a keyboard. */
  const KB_MIN_HEIGHT = 150

  /**
   * The glyph's job: flip the shared preference, and make this field match it
   * immediately — turning it on should show you a keyboard now, not next time.
   */
  const toggleAutoKeyboard = (): void => {
    const next = !autoKeyboardEnabled()
    setAutoKeyboard(next)
    if (next && kbOpen == null) openKeyboard()
    else if (!next && kbOpen != null) openKeyboard() // closes, see below
  }

  const openKeyboard = (): void => {
    if (kbMode === 'never') return
    if (kbOpen != null) {
      // Tapping the glyph again puts it away — a summoned panel you cannot
      // dismiss the same way you called it is a panel in your way.
      kbOpen.close()
      kbOpen = null
      return
    }
    // Take it over rather than adding a second: see `liveKeyboard`.
    keyboardTakeover = true
    traceTyping('keyboard')
    try {
      liveKeyboard?.close()
    } finally {
      keyboardTakeover = false
    }
    liveKeyboard = null

    const kb = keyboard({
      mode: api.keyboardMode,
      handleKey: (k) => {
        traceTyping('key')
        api.insert(k)
      },
      handleAction: (a) => api.action(a),
      handleCaretMove: (d) => api.moveCaret(d),
    })

    // The app's own answer wins: it is the only thing that knows whether a
    // plane, a sibling or a surface is right here.
    if (config.openKeyboard != null) {
      const close = config.openKeyboard(api)
      const mine: { close: () => void } = {
        close: () => {
          close?.()
          if (liveKeyboard === mine) liveKeyboard = null
          if (kbOpen === mine) kbOpen = null
        },
      }
      kbOpen = mine
      liveKeyboard = mine
      return
    }

    /*
    Otherwise the panel overlay — but ONLY with room to land below.

    `showPopup` caps to the panel's bounds, so on a short panel this produced a
    keyboard squeezed to the panel's height and placed ON TOP of the field. A
    keyboard covering what it types into is the one placement that cannot be
    allowed, and half a keyboard is not a degraded mode.

    Refusing leaves the glyph visibly doing nothing, which is poor — but it is
    honest, and `openKeyboard` is the documented way out. Sized from the ROOM
    below the field, not from the panel, since that is what it has to fit in.
    */
    if (host == null) return
    /*
    A REAL layer has no bounds to run out of, so the refusal only applies to the
    fallback. Checking regardless would decline in exactly the case that works.
    */
    const roomBelow = host.bounds.height - host.top - height
    if (!host.hasLayer && roomBelow < KB_MIN_HEIGHT) return
    /*
    `mine` FIRST, and `opened` mutable, because the two refer to each other.

    The close handler below names `mine`, and a host that mounts and closes
    synchronously would reach it before a `const` declared after this call had
    been initialised — the temporal-dead-zone trap this repo already carries a
    scar about (see CLAUDE.md on `whenReady`). Declaring the identity up front
    and filling in the handle afterwards removes the question entirely.
    */
    let opened: { close: () => void } | null = null

    /** Clear OUR records. A takeover and a × both need exactly this. */
    const forget = (): void => {
      if (liveKeyboard === mine) liveKeyboard = null
      /*
      CLEAR OUR OWN RECORD TOO.

      A takeover closes the previous owner's keyboard, and without this that
      field still believed it had one — so returning to it did nothing and the
      layout never changed back. Tonio: "if I go from the name field to a number
      field the keyboard changes, but it doesn't change back if I return to the
      text field."
      */
      if (kbOpen === mine) kbOpen = null
    }

    const mine: { close: () => void } = { close: () => opened?.close() }

    opened = host.showLayer(
      {
        anchor: { x: 0, y: 0, width, height },
        side: 'below',
        /*
        THE × MEANS "PUT THE KEYBOARD AWAY", not "close this panel".

        It arrives here however the close started — the layer tells every
        presentation and then tells us — so our record is cleared and the shared
        preference goes off with it.

        Two bugs, one cause. The × closed only the face you pressed, leaving the
        other presentation up: "closing the keyboard using the close button
        doesn't close it in both contexts… it's just closing that particular
        panel, which is kind of weird." And it left the preference on, so the
        glyph stayed LIT over a keyboard that was gone and pressing it flipped
        the preference to false rather than reopening — two presses to do one
        thing: "I have to click it off and click it back on again."

        The glyph SHOWS the preference (see `paintGlyph`), so leaving the two out
        of step is exactly the "button that lies" its own comment warns about.
        */
        handleClose: () => {
          forget()
          if (!keyboardTakeover) setAutoKeyboard(false)
        },
        // Its panel closed and took it along: forget it, the preference stays.
        handleGone: forget,
        // FIT THE HOST, don't ask for a nominal 360: a wider keyboard than the
        // panel is simply clipped at the right edge, so the last column of keys
        // — enter, backspace — becomes unreachable. Measured: 360 in a 320 panel
        // lost a column in both the flat and the textured view.
        width: host.hasLayer ? 360 : Math.min(360, host.bounds.width),
        maxHeight: host.hasLayer ? undefined : roomBelow,
      },
      kb
    )
    kbOpen = mine
    liveKeyboard = mine
  }

  const api: InputField & { _keepGlyphPainter?: () => void } = {
    // Keeps paintGlyph alive exactly as long as this field (see
    // autoKeyboardListeners): the shared set only holds it weakly.
    _keepGlyphPainter: paintGlyph,
    el,
    setHost(h) {
      host = h
      if (config.autofocus && !autofocused) {
        autofocused = true
        // Once it is mounted, so the host it reports focus to is there.
        queueMicrotask(() => {
          state = editSelectAll(state)
          api.setActive(true)
          paint()
        })
      }
    },
    get value() {
      return state.text
    },
    layout(w: number) {
      width = w
      bg.setAttribute('width', String(w))
      kbGlyph?.setAttribute(
        'transform',
        `translate(${Math.round(w - KB_ZONE + 4)}, 0)`
      )
      laying = true
      try {
        paint()
      } finally {
        laying = false
      }
      return height
    },
    handle(kind: PointerKind, x: number, y = H / 2) {
      /*
      DRAG TO SCRUB, TAP TO TYPE — and the difference is a threshold, not a mode.

      A press that never moves places the caret, which is what a text field must
      do; a press that travels scrubs. Deciding on movement rather than on a
      modifier or a separate hit zone means the two never have to be aimed at
      differently, which matters most in XR where aiming is the expensive part.
      */
      /*
      The glyph zone is not the field. A press there must not place a caret and
      must not start a scrub — a numeric field would otherwise leap as you
      reached for the keyboard, which is not something you can undo by letting
      go.

      The gesture belongs to where it BEGAN, so this latches on the press. The
      first version tested the live x and broke scrubbing twice over: a drag that
      merely ENDED near the right edge was swallowed, and before `layout()` ran
      `width` was 0, so `x >= width - KB_ZONE` was true everywhere and the whole
      field became the glyph. Both caught by the existing scrub tests, which is
      the argument for having had them.
      */
      if (kind === 'down') {
        glyphPress = kbGlyph != null && width > 0 && x >= width - KB_ZONE
        if (glyphPress) return
      }
      if (glyphPress) {
        if (kind === 'up') {
          glyphPress = false
          toggleAutoKeyboard()
        } else if (kind === 'leave') {
          glyphPress = false
        }
        return
      }
      if (kind === 'down') {
        pressedInField = true
        scrubFrom = x
        scrubBase = Number(state.text)
        scrubbing = false
        activate()
        change(moveTo(state, indexAt(x, y)))
        return
      }
      const canScrub = (config.scrub ?? 0) > 0 && Number.isFinite(scrubBase)
      if (kind === 'move' && canScrub) {
        const dx = x - scrubFrom
        if (!scrubbing && Math.abs(dx) < SCRUB_SLOP) return
        scrubbing = true
        const raw = scrubBase + dx * (config.scrub as number)
        change(edit(formatScrub(raw)))
        return
      }
      if (kind === 'up' && scrubbing) {
        scrubbing = false
        commitField()
        return
      }
      /*
      A TAP in the field auto-opens — but only where the sniff says a hardware
      keyboard probably is not to hand.

      `always` is what an XR panel passes; `auto` opens on a coarse pointer and
      otherwise leaves it to the glyph. A field that sprouted a keyboard on every
      desktop click would be worse than one that never did, which is why the
      default errs toward not.

      Guarded on `!scrubbing` so a scrub that ends inside the field does not also
      summon a panel over what you were just adjusting.
      */
      if (kind === 'up') {
        const wasTap = pressedInField
        pressedInField = false
        // `always` is what an XR panel passes; `auto` follows the shared
        // preference, which the glyph sets and a touch device seeds.
        /*
        `kbOpen == null` means THIS field has none — another field may still own
        the one on screen, and taking it over is exactly what should happen.
        Guarding on `liveKeyboard` instead would make focus unable to move it,
        which is the bug being fixed.
        */
        /*
        IN A HEADSET a tap always opens it: there is no other way to type
        there, and the preference (seeded by a touch sniff a headset's
        browser does not match, and turned off by closing the keyboard with
        its ×) left a tapped field doing nothing.
        */
        if (
          wasTap &&
          kbOpen == null &&
          (kbMode === 'always' ||
            (kbMode === 'auto' && (headsetTiming || autoKeyboardEnabled())))
        ) {
          openKeyboard()
        }
      }
    },
    insert(str: string) {
      activate()
      change(editInsert(state, str))
    },
    action(a: KeyAction) {
      activate()
      if (a === 'backspace') change(editBackspace(state))
      else if (a === 'deleteForward') change(editDeleteForward(state))
      else if (a === 'clear') change(edit(''))
      // Copy and cut take what is selected, else the whole field; paste goes
      // in at the caret, over what is selected.
      else if (a === 'copy')
        clipboardWrite(hasSelection(state) ? selectedText(state) : state.text)
      else if (a === 'cut') {
        if (hasSelection(state)) {
          clipboardWrite(selectedText(state))
          change(editInsert(state, ''))
        } else {
          clipboardWrite(state.text)
          change(edit(''))
        }
      } else if (a === 'paste')
        void clipboardRead().then((text) => {
          if (text != null) change(editInsert(state, text))
        })
      else if (a === 'selectWord') change(editSelectWord(state))
      else if (a === 'selectAll') change(editSelectAll(state))
      else if (a === 'space') change(editInsert(state, ' '))
      else if (a === 'enter') {
        // Settle BEFORE reporting: a handler receiving `1.` or `-` from a
        // number field would have to re-do this work, and every handler would
        // have to remember to.
        const kept = commitField()
        cfg$<(v: string) => void>('handleEnter', 'onEnter')?.(kept)
      } else if (a === 'done') {
        // The keyboard's own hide key: put it away, as its × does.
        kbOpen?.close()
      }
      // shift / mode / done are the keyboard's own business
    },
    get type() {
      return fieldType
    },
    get keyboardMode() {
      return modeForType(fieldType)
    },
    isValid() {
      return isValidForType(state.text, fieldType)
    },
    // Set as typing would: the new text, reported, then settled as Enter
    // settles it (so a number field never keeps `1.`).
    semantics: () => ({
      role: fieldType === 'color' ? 'colour' : 'textbox',
      name: config.name ?? '',
      value: state.text,
      ...(config.placeholder ? { placeholder: config.placeholder } : {}),
      ...(config.min !== undefined ? { min: config.min } : {}),
      ...(config.max !== undefined ? { max: config.max } : {}),
      set: (v: unknown) => {
        change(edit(String(v ?? '')))
        commitField()
      },
      // Left and right move the caret (a gamepad's D-pad).
      nudge: (dir: number) => {
        activate()
        change(editMoveCaret(state, dir > 0 ? 1 : -1))
      },
      // Enter, from a screen reader's copy or an agent.
      activate: () => api.action('enter'),
      // A pad's press: it has no keys, so the on-screen keyboard opens.
      edit: () => {
        api.setActive(true)
        if (kbOpen == null) openKeyboard()
      },
      /*
      A PAD THAT STEPS ONTO IT opens its keyboard, as a headset does: a pad
      has no keys, so a text box it reaches is one it means to type in.
      Not Tab or an arrow key (there are keys), and not the focus handed
      back when the keyboard goes (its hide key).
      */
      focus: (on: boolean, via?: FocusVia) => {
        if (on && via === 'pad' && kbOpen == null && kbMode !== 'never') {
          api.setActive(true)
          openKeyboard()
        }
      },
      /*
      A pad's B held (a long press in a headset): editing, as a ring. The
      same six every time, in the same places (a ring is learned by the
      hand): with nothing to act on one is dimmed, never gone. Clear takes
      what is selected if anything is, and says which it will do.
      */
      menu: () => {
        const sel = hasSelection(state)
        const empty = state.text.length === 0
        const acts: {
          label: string
          icon?: string
          disabled?: boolean
          run: () => void
        }[] = [
          {
            label: 'cut',
            icon: 'scissors',
            disabled: empty,
            run: () => api.action('cut'),
          },
          {
            label: 'copy',
            icon: 'copy',
            disabled: empty,
            run: () => api.action('copy'),
          },
          { label: 'paste', run: () => api.action('paste') },
          {
            label: sel ? 'clear selection' : 'clear all',
            icon: 'delete',
            disabled: empty,
            run: () => {
              if (!sel) return api.action('clear')
              activate()
              change(editInsert(state, ''))
            },
          },
          {
            label: 'select word',
            disabled: empty,
            run: () => api.action('selectWord'),
          },
          {
            label: 'select all',
            disabled: empty,
            run: () => api.action('selectAll'),
          },
          // The keyboard, put away or brought back (one slot, its label says which).
          {
            label: kbOpen != null ? 'hide keyboard' : 'show keyboard',
            icon: 'keyboard',
            disabled: kbMode === 'never',
            run: () => {
              api.setActive(true)
              openKeyboard()
            },
          },
        ]
        return {
          title: 'Edit',
          items: acts.map(({ label, icon, disabled }) => ({
            label,
            ...(icon ? { icon } : {}),
            ...(disabled ? { disabled } : {}),
          })),
          handleSelect: (i: number) => {
            const act = acts[i]
            if (act != null && !act.disabled) act.run()
          },
        }
      },
    }),
    commit: commitField,
    setValue(v: string) {
      // The same text is no change: the caret and selection stay where they are.
      if (v === state.text) return
      change(edit(v))
    },
    moveCaret(delta: number) {
      activate()
      change(editMoveCaret(state, delta))
    },
    focusMove(dx: number, _dy: number) {
      if (dx === 0) return false // vertical → let focus leave the field
      activate()
      change(editMoveCaret(state, dx > 0 ? 1 : -1))
      return true
    },
    focusClear() {
      // D-pad focus moved on — but the text still lands HERE, so the caret
      // stays lit. Only `setActive(false)` (the host activating another field)
      // dims it: "who has the D-pad" and "where text goes" are different facts.
    },
    setActive(v: boolean) {
      if (v) {
        activate()
        activeField = api
        ensureGlobalKeyListener()
      } else {
        focused = false
        /*
        Text no longer lands here, so a keyboard summoned FOR this field has
        nothing to type into — put it away. Tonio: it was "not disappearing if I
        click the lights checkbox".

        `setActive(false)` and not `focusClear`: the latter means D-pad focus
        moved on, which explicitly does NOT stop text arriving here (tapping the
        keyboard's own keys moves box focus to the keyboard). This one means the
        host made something else the receiver, which is the real end of typing.
        */
        kbOpen?.close()
        // Release the receiver slot, but only if it is OURS — a field being
        // deactivated after another has already taken focus must not clear the
        // new one.
        if (activeField === api) activeField = null
        paint()
      }
    },
    get active() {
      return focused
    },
    setState(s) {
      // Gaining the host's focus makes this the receiver; LOSING it doesn't
      // un-receive (tapping keyboard keys moves box focus to the keyboard while
      // the text keeps landing here).
      if (s.focused) activate()
    },
  }
  void width
  return api
}

/**
 * The on-screen keyboard. Emits `handleKey(text)` for inserting keys and `handleAction()`
 * for the rest; it owns its own `mode` and `shift` state.
 */
export interface Keyboard extends Widget3d {
  readonly mode: KeyboardMode
  setMode: (m: KeyboardMode) => void
  /** The key D-pad focus is on, or `null` — exposed for tests and debug readouts. */
  readonly focusedKey: KeyRect | null
  /**
   * Inner focus traversal (the {@link Widget3d} protocol, concrete here): the
   * keyboard is ONE box child but MANY focus stops. Returns `false` when the move
   * runs off the edge of the keys, so the host box moves focus on to the next
   * widget — otherwise the D-pad would be trapped in here forever.
   */
  focusMove: (dx: number, dy: number) => boolean
  /** Press the focused key (Enter / A). */
  focusActivate: () => void
  /** Drop key focus (the host's focus moved elsewhere). */
  focusClear: () => void
}

export interface KeyboardOptions {
  mode?: KeyboardMode
  keyHeight?: number
  gap?: number
  /** ms to hold before the accent popup opens — and before the spacebar becomes a
   * caret trackpad. */
  holdMs?: number
  /**
   * A choice taken from a ring blinks off and on before it acts, each this
   * long (default a thirtieth of a second, so a fifteenth in all); 0 acts at
   * once.
   */
  pickBlinkMs?: number
  /**
   * Px of travel per caret step once the **spacebar has become a trackpad** (hold
   * it, then slide). Default 12 — about a character width, so the caret tracks
   * your finger instead of racing it.
   */
  caretStepPx?: number
  handleKey?: (text: string) => void
  handleAction?: (action: KeyAction) => void
  /** Caret nudged by the spacebar-as-trackpad gesture (±1 per step). */
  handleCaretMove?: (delta: number) => void
}

/*
A HEADSET'S TRIGGER is a slow tap: an ordinary press often outlasts 350 ms, so
on a letter with accents it opened the strip instead of typing, which read as
a lost key. In a session the hold is longer. \`<tosi-b3d>\` sets this on
entering and leaving a headset session.
*/
/*
A HEADSET'S OWN BROWSER has the slow trigger off a session too: a page shown
flat on a Quest is pressed with the same controller, and there every key
opened its accents instead of typing. So the browser counts, not only the
session.
*/
export function headsetBrowser(
  ua: string = (globalThis as { navigator?: { userAgent?: string } }).navigator
    ?.userAgent ?? ''
): boolean {
  return /OculusBrowser|PicoBrowser|Wolvic|\bVR\b/.test(ua)
}
let headsetTiming = headsetBrowser()
/** Typing in a headset, to the debug sink (no characters): see frame-panel's `xr-panel`. */
function traceTyping(event: string): void {
  if (headsetTiming) sendDebug('xr-type', { event })
}
/** Longer holds for a headset's trigger (set by \`<tosi-b3d>\` in a session). */
/**
 * How big a key's ring is, in the board's units: about 1.35 keys across its
 * middle, grown until each choice has three quarters of a key of arc, and a
 * quarter bigger on a surface of its own (nothing crops it there). The
 * pointer's hold and a pad's hold both draw it this size.
 */
function keyRingSize(
  r: { width: number; height: number },
  choices: number,
  own: boolean
): number {
  const minArc = Math.min(r.width, r.height) * 0.75
  const base =
    Math.max(r.height, r.width) * 1.35 * (RADIAL_SIZE / (2 * RADIAL_HUB))
  const arc = (s: number) =>
    (2 * Math.PI * 132 * (s / RADIAL_SIZE)) / Math.max(1, choices)
  let size = own ? base * 1.25 : base
  for (let n = 0; n < 8 && arc(size) < minArc; n++) size *= 1.15
  return size
}

export function setKeyboardHeadset(on: boolean): void {
  headsetTiming = on || headsetBrowser()
}

/** How much a pressed key grows (drawn in front, and where its release still counts). */
const PRESS_GROW = 1.35

export function keyboard(config: KeyboardOptions = {}): Keyboard {
  const kb$ = <T>(h: string, o: string): T | undefined =>
    handlerOf<T>(config as unknown as Record<string, unknown>, h, o)
  const KH = config.keyHeight ?? 38
  const GAP = config.gap ?? 5
  const holdMs = () => config.holdMs ?? (headsetTiming ? 600 : 350)
  const CARET_STEP = config.caretStepPx ?? 12

  let mode: KeyboardMode = config.mode ?? 'alpha'
  let shift = false
  /*
  CAPS LOCK, engaged by HOLDING shift.

  Tonio: "press and hold on shift should CAPSLOCK." It is the phone gesture, and
  it fits what is already here: a tap is one-shot (type A, carry on in lower
  case), so the only thing missing was a way to say "no, keep it". Hold is the
  natural way to say that, and shift is the one action key whose long-press had
  no other meaning.

  Separate from `shift` rather than a third state of it, because they answer
  different questions: `shift` is "is the NEXT key upper case", `capsLock` is
  "does typing one clear it".
  */
  let capsLock = false
  let width = 0
  let rects: KeyRect[] = []

  const keysLayer = g({ 'data-kb': 'keys' }) as SVGGElement
  // Focus ring in its own layer, between keys and popup, so repainting the keys
  // (mode/shift relayout) doesn't throw it away.
  const focusRing = rect({
    'data-kb-focus': '',
    fill: 'none',
    stroke: TH.ACCENT,
    'stroke-width': 2,
    rx: 8,
    visibility: 'hidden',
  }) as SVGRectElement
  const focusLayer = g({ 'data-kb': 'focus' }, focusRing) as SVGGElement
  /*
  THE PRESSED KEY GROWS: a copy PRESS_GROW times its size, drawn over its
  neighbours, and its release counts anywhere on that copy. A ray drifts as
  the trigger is pulled, and a release a few pixels off the key used to type
  nothing; now what you see under the pointer is what you get.
  */
  const pressLayer = g({ 'data-kb': 'press' }) as SVGGElement
  const popupLayer = g({ 'data-kb': 'popup' }) as SVGGElement
  const el = g(
    { 'data-w3d': 'keyboard' },
    keysLayer,
    focusLayer,
    pressLayer,
    popupLayer
  ) as SVGGElement
  /** Is (x, y) on the pressed key as drawn, grown? */
  const onGrown = (r: KeyRect, x: number, y: number): boolean => {
    const gx = ((PRESS_GROW - 1) * r.width) / 2
    const gy = ((PRESS_GROW - 1) * r.height) / 2
    return (
      x >= r.x - gx &&
      x <= r.x + r.width + gx &&
      y >= r.y - gy &&
      y <= r.y + r.height + gy
    )
  }

  /** Index into `rects` of the D-pad-focused key; -1 = no key focus. */
  let focusIdx = -1

  /** Tint a key while it's held — a key with no down-state feels dead under a finger. */
  const keyTint = (r: KeyRect, on: boolean): void => {
    const i = rects.indexOf(r)
    const cell = keysLayer.children[i] as SVGGElement | undefined
    const bg = cell?.firstChild as SVGRectElement | undefined
    if (!bg) return
    bg.setAttribute(
      'fill',
      on ? TH.KEY_DOWN : r.key.action ? TH.KEY_ACTION_BG : TH.KEY_BG
    )
  }

  const paintFocus = (): void => {
    const r = rects[focusIdx]
    if (!r) {
      focusRing.setAttribute('visibility', 'hidden')
      return
    }
    focusRing.setAttribute('x', String(r.x - 2))
    focusRing.setAttribute('y', String(r.y - 2))
    focusRing.setAttribute('width', String(r.width + 4))
    focusRing.setAttribute('height', String(r.height + 4))
    focusRing.setAttribute('visibility', 'visible')
  }

  /**
   * A popup left open after the finger lifted, waiting to be tapped. Distinct from
   * `press` (which is an in-flight gesture) — this one has no pointer on it.
   */
  let sticky: {
    rect: KeyRect
    accents: KeyChoice[]
    ring: AccentRing | null
  } | null = null

  /** Live spacebar-as-trackpad gesture: where it last was, and sub-step travel. */
  let caretDrag: { lastX: number; accum: number; moved: boolean } | null = null

  /** The key currently pressed-tinted, as an index into `rects`; -1 = none. */
  let pressedVis = -1

  /*
  Pressed-key feedback. On the FLAT overlay a click has ambient confirmation
  (the OS cursor, the field updating in your focal area) — but on a textured
  plane in 3D the field may be small, cropped, or outside where you're looking,
  and a keyboard whose keys don't visibly press reads as a DEAD keyboard even
  while it's typing perfectly (reported from device, and the session's typing
  was sitting in the field the whole time).
  */
  // ONE primitive writes a key's fill (`null` = its resting color); the tint
  // policies below are one-liners over it — the review found three sibling
  // helpers each re-deriving the cell/bg lookup.
  const setKeyFill = (i: number, fill: string | null): void => {
    const r = rects[i]
    const cell = keysLayer.children[i] as SVGGElement | undefined
    const bg = cell?.firstChild as SVGRectElement | undefined
    if (r && bg) bg.setAttribute('fill', fill ?? keyFill(r))
  }

  const pressVis = (i: number, on: boolean): void => {
    setKeyFill(i, on ? TH.KEY_DOWN : null)
    pressLayer.replaceChildren()
    const r = rects[i]
    const cell = keysLayer.children[i] as SVGGElement | undefined
    if (!on || !r || !cell) return
    const grown = cell.cloneNode(true) as SVGGElement
    const cx = r.x + r.width / 2
    const cy = r.y + r.height / 2
    grown.setAttribute(
      'transform',
      `translate(${cx} ${cy}) scale(${PRESS_GROW}) translate(${-cx} ${-cy})`
    )
    grown.setAttribute('pointer-events', 'none')
    pressLayer.append(grown)
  }

  const endPressVis = (): void => {
    if (pressedVis >= 0) {
      pressVis(pressedVis, false)
      pressedVis = -1
    }
  }

  /** Tint the spacebar while it's acting as a trackpad, so the mode is visible. */
  const spaceHint = (on: boolean): void => {
    const i = rects.findIndex((r) => r.key.action === 'space')
    if (i >= 0) setKeyFill(i, on ? TH.ACCENT : null)
  }

  // The in-flight press. `accents` is non-empty once the popup is open.
  let press: {
    rect: KeyRect
    timer: ReturnType<typeof setTimeout> | null
    accents: KeyChoice[]
    pick: number
    ring: AccentRing | null
    /** The hold engaged caps lock, so the release must not also fire the key. */
    caps: boolean
  } | null = null

  const keyFill = (r: KeyRect): string =>
    r.key.action ? TH.KEY_ACTION_BG : TH.KEY_BG

  const paintKeys = (): void => {
    keysLayer.replaceChildren()
    for (const r of rects) {
      const bg = rect({
        x: r.x,
        y: r.y,
        width: r.width,
        height: r.height,
        rx: 6,
        fill: keyFill(r),
      })
      const lbl = text({
        x: r.x + r.width / 2,
        y: r.y + r.height / 2,
        'text-anchor': 'middle',
        'dominant-baseline': 'middle',
        'font-size': r.key.action ? 13 : 16,
        'font-family': TH.FONT_FAMILY,
        fill: TH.TEXT,
      })
      lbl.textContent = r.key.icon ? '' : r.key.label
      const cell = g({ 'data-key': r.key.label }, bg, lbl) as SVGGElement
      if (r.key.icon) {
        // Geometry rather than a codepoint: a rasterised texture is its own
        // document with its own font fallback, so `⏎` could arrive as a box.
        const size = Math.min(20, Math.round(r.height * 0.45))
        const ix = r.x + (r.width - size) / 2
        const iy = r.y + (r.height - size) / 2
        const glyph = iconGlyph(r.key.icon, {
          // Caps lock is a MODE, and a mode you cannot see is a mode you will be
          // surprised by — the accent tint is how every other latched state in
          // this UI reads (selection, the keyboard toggle glyph).
          color: r.key.action === 'shift' && capsLock ? TH.ACCENT : TH.TEXT,
          size,
          x: ix,
          y: iy,
        })
        cell.appendChild(glyph)
      }
      /*
      Discoverability signifier: hold-capable keys carry a faint glyph in the
      corner — ▾ for a long-press accent strip, ↔ for the spacebar's
      hold-to-drag caret. Without it the gestures are pure folklore: nothing
      distinguishes `o` from `q`, and nothing at all suggests holding SPACE.
      Faint on purpose — it should read at a glance you aim at it, not add
      noise to the whole board. (`spaceHint`'s accent tint while the trackpad
      is ACTIVE is separate — this is the invitation, that's the confirmation.)
      */
      const hint =
        holdChoices(r.key).length > 0
          ? '▾'
          : r.key.action === 'space' && kb$('handleCaretMove', 'onCaretMove')
          ? '↔'
          : ''
      if (hint) {
        const h = text({
          'data-kb-hint': hint,
          x: r.x + r.width - 8,
          y: r.y + r.height - 6,
          'text-anchor': 'middle',
          'font-size': 12,
          'font-family': TH.FONT_FAMILY,
          fill: TH.TEXT,
          opacity: 0.5,
        })
        h.textContent = hint
        cell.append(h)
      }
      keysLayer.append(cell)
    }
  }

  const relayout = (): void => {
    rects = keyRects(keyLayout(mode, shift), {
      width,
      keyHeight: KH,
      gap: GAP,
    })
    paintKeys()
    // A mode switch can shrink the key count; keep focus on a real key (same
    // index ≈ same place on the board, which is what a D-pad user expects).
    if (focusIdx >= rects.length) focusIdx = rects.length - 1
    paintFocus()
  }

  /** Where the keyboard is mounted: it may show a ring on a surface of its own. */
  let host: WidgetHost | null = null
  /** The ring's own surface, while one is up. */
  let overlay: { close: () => void } | null = null
  const closeOverlay = (): void => {
    const o = overlay
    overlay = null
    // After the event that closed it: it may be the ring's own press.
    if (o != null) queueMicrotask(() => o.close())
  }

  const closePopup = (): void => {
    popupLayer.replaceChildren()
    closeOverlay()
    if (press) {
      press.accents = []
      press.ring = null
    }
  }

  /*
  THE RING ON A SURFACE OF ITS OWN, when the keyboard's host can show one:
  whole, centred on the key, in front of the board and not cropped by it.
  It takes the pointer itself (hover lights a choice, a tap picks), handing
  it to the keyboard in the keyboard's own units, so every gesture has one
  definition; while a key is held, the board's own press has the pointer.
  Null when there is no such surface: the ring is drawn in the board.
  */
  const ringSurface = (
    r: KeyRect,
    items: RadialItem[],
    size: number,
    centre: { x: number; y: number },
    stay = false
  ): AccentRing | null => {
    if (host?.showOver == null) return null
    const cx = centre.x
    const cy = centre.y
    const scale = size / RADIAL_SIZE
    const ox = cx - size / 2
    const oy = cy - size / 2
    // Larger names: a key's choices are single characters, drawn small.
    // The middle is the key itself: a tap there types its plain character.
    // At the keys' own weight, not the menus' bold.
    const svg = radialMenuSvg(items, {
      centre: r.key.label ?? '',
      fontScale: 1.25,
      fontWeight: w3dTheme.textWeight,
    })
    svg.setAttribute('width', String(size))
    svg.setAttribute('height', String(size))
    ;(
      svg as unknown as {
        handlePointer: (k: PointerKind, x: number, y: number) => void
      }
    ).handlePointer = (kind, x, y) => {
      if (kind === 'leave' || (press != null && kind === 'move')) return
      api.handle?.(kind, ox + x * scale, oy + y * scale)
    }
    const ring: AccentRing = {
      svg,
      cx,
      cy,
      hub: RADIAL_HUB * scale,
      out: 190 * scale,
      items,
    }
    let mine: { close: () => void } | null = null
    mine = host.showOver(
      svg,
      { x: ox, y: oy, width: size, height: size },
      {
        pickable: true,
        dismissOutside: true,
        // A press anywhere off it (the board included) only puts it away.
        spendDismiss: true,
        // Fitted to the screen here, so not moved again.
        stay,
        // Gone by a press elsewhere: the keyboard forgets it too.
        handleClosed: () => {
          if (overlay !== mine) return
          overlay = null
          if (sticky?.ring === ring) sticky = null
          if (press?.ring === ring) {
            press.accents = []
            press.ring = null
          }
        },
      }
    )
    if (mine == null) return null
    popupLayer.replaceChildren()
    closeOverlay()
    overlay = mine
    return ring
  }

  /*
  THE ACCENTS ARE A RING round the held key (a radial menu, drawn small):
  slide toward one and let go, or lift and tap it. Direction is what picks,
  so a slide anywhere that way takes it; the ring's middle is the key itself
  (a tap there types the plain character).

  ONE LAYOUT PER KEY, WHEREVER IT SITS. A radial menu is worth having for the
  muscle memory, so its choices never move round it, come and go, or squeeze
  into an arc: near an edge the whole ring is drawn moved over until it fits
  (`fitRingCentre`). A slide and a tap are both read on the ring as drawn, so
  what lights is what the pointer is over. On its own surface the room is the
  screen (none in a headset); drawn in the board, the board.
  */
  const openPopup = (r: KeyRect, accents: KeyChoice[]): AccentRing => {
    const kx = r.x + r.width / 2
    const ky = r.y + r.height / 2
    const items: RadialItem[] = accents.map((c) => ({
      label: c.label,
      ...(c.items ? { items: [] } : {}),
    }))
    if (host?.showOver != null) {
      // A little bigger than in the board: nothing crops it here.
      const size = keyRingSize(r, accents.length, true)
      const room = host.overRoom?.() ?? null
      const at =
        room != null
          ? fitRingCentre(kx, ky, size / 2, room, 4)
          : { x: kx, y: ky }
      const own = ringSurface(r, items, size, at, room != null)
      if (own != null) {
        if (press) {
          press.accents = accents
          press.ring = own
          press.pick = -1
        }
        return own
      }
    }
    // In the board, which crops what is past its edge: moved over to stay on it.
    const kbH = keyboardHeight(keyLayout(mode, shift).length, KH, GAP)
    const size = keyRingSize(r, accents.length, false)
    const at = fitRingCentre(
      kx,
      ky,
      size / 2,
      { left: 0, top: 0, right: width, bottom: kbH },
      0
    )
    const scale = size / RADIAL_SIZE
    const out = 190 * scale
    const hub = RADIAL_HUB * scale
    const svg = radialMenuSvg(items, {
      centre: r.key.label ?? '',
      fontScale: 1.15,
      fontWeight: w3dTheme.textWeight,
    })
    svg.setAttribute('x', String(at.x - size / 2))
    svg.setAttribute('y', String(at.y - size / 2))
    svg.setAttribute('width', String(size))
    svg.setAttribute('height', String(size))
    svg.setAttribute('pointer-events', 'none')
    popupLayer.replaceChildren(svg)
    const ring: AccentRing = {
      svg,
      cx: at.x,
      cy: at.y,
      hub,
      out,
      items,
    }
    if (press) {
      press.accents = accents
      press.ring = ring
      press.pick = -1
    }
    return ring
  }

  /*
  A PICK BLINKS: the choice is lit, goes off, comes on, then acts, a
  thirtieth of a second each (a fifteenth in all: a menu's blink, kept short
  because typing waits on it). A press during it finishes it first, so fast
  typing loses nothing.
  */
  let blinking: {
    timer: ReturnType<typeof setTimeout>
    then: () => void
  } | null = null
  const flushBlink = (): void => {
    const b = blinking
    if (b == null) return
    blinking = null
    clearTimeout(b.timer)
    b.then()
  }
  const blinkThen = (ring: AccentRing | null, i: number, then: () => void) => {
    const ms = config.pickBlinkMs ?? 1000 / 30
    if (ring == null || i < 0 || !(ms > 0)) return then()
    ring.svg.highlight(i)
    let phase = 0
    const step = () => {
      phase++
      if (phase >= 2) {
        blinking = null
        return then()
      }
      ring.svg.highlight(i)
      blinking = { timer: setTimeout(step, ms), then }
    }
    ring.svg.highlight(-1)
    blinking = { timer: setTimeout(step, ms), then }
  }

  /*
  A CHOICE TAKEN from a held key's ring: text is typed, an action is the
  keyboard's `handleAction`, and a sub-ring (the symbols under ?123) opens in
  its place round the same key, waiting for a tap. True when it opened one.
  */
  const choose = (r: KeyRect, c: KeyChoice): boolean => {
    if (c.items) {
      const ring = openPopup(r, c.items)
      sticky = { rect: r, accents: c.items, ring }
      return true
    }
    typeChoice(c)
    return false
  }
  /** A choice that types or acts (not a sub-ring). */
  const typeChoice = (c: KeyChoice): void => {
    if (c.text != null) kb$<(t: string) => void>('handleKey', 'onKey')?.(c.text)
    else if (c.action)
      kb$<(a: KeyAction) => void>('handleAction', 'onAction')?.(c.action)
  }
  /** A key's choices as a control's ring (a pad's B held on it), sub-rings and all. */
  const menuItem = (c: KeyChoice): ControlMenuItem =>
    c.items
      ? { label: c.label, items: c.items.map(menuItem) }
      : { label: c.label, handleSelect: () => typeChoice(c) }

  /*
  The accent ring's hit mapping, in ONE place, on the ring as drawn. A slide
  picks by DIRECTION from its middle, however far past it (`bounded` false:
  Fitts' unbounded targets); a tap after the finger lifted must land on the
  ring (plus slack), or it is a tap elsewhere that dismisses.
  */
  const ACCENT_SLACK = 10
  const accentIndexAt = (
    ring: AccentRing | null,
    x: number,
    y: number,
    bounded: boolean
  ): number => {
    if (ring == null) return -1
    const p = { x: x - ring.cx, y: y - ring.cy }
    const d = Math.hypot(p.x, p.y)
    if (d < ring.hub) return -1
    if (bounded && d > ring.out + ACCENT_SLACK) return -1
    return radialPick(p, ring.items, { deadzone: 0 })
  }
  /** In the ring's middle, which is the key: a tap there types it. */
  const inHub = (ring: AccentRing | null, x: number, y: number): boolean =>
    ring != null && Math.hypot(x - ring.cx, y - ring.cy) < ring.hub

  const trackPopup = (x: number, y: number): void => {
    if (!press || press.accents.length === 0) return
    // A slide counts once it has left the key by the hub's size: a ray's
    // drift on the held key (whose ring may sit off it, near an edge) is not a pick.
    const r = press.rect
    const ring = press.ring
    const away =
      ring != null &&
      Math.hypot(x - (r.x + r.width / 2), y - (r.y + r.height / 2)) > ring.hub
    const pick = away ? accentIndexAt(ring, x, y, false) : -1
    /*
    THE MIDDLE LIGHTS while the press is on the key or over the middle, as
    it does on a waiting ring: it is the key. Letting go there leaves the
    ring waiting (a tap in the middle then types the key). Lit only once
    the finger had lifted, it read as a middle that did nothing while held.
    */
    const middle =
      pick < 0 &&
      ring != null &&
      (inHub(ring, x, y) || keyAt(rects, x, y) === r)
    ring?.svg.hubLit(middle ? 'pick' : null)
    if (pick === press.pick) return
    press.pick = pick
    press.ring?.svg.highlight(pick)
  }

  const fireKey = (r: KeyRect): void => {
    const k = r.key
    if (k.value !== undefined) {
      kb$<(t: string) => void>('handleKey', 'onKey')?.(k.value)
      // A shift is one-shot, like a phone: type A, then keep typing lower case.
      // Caps lock is precisely the exception — it survives typing.
      if (shift && !capsLock) {
        shift = false
        relayout()
      }
      return
    }
    if (k.action === 'shift') {
      // A tap RELEASES caps lock rather than dropping to one-shot shift: having
      // held to lock it, the obvious way to unlock is to press the same key.
      if (capsLock) {
        capsLock = false
        shift = false
      } else {
        shift = !shift
      }
      relayout()
      return
    }
    if (k.action === 'mode' && k.mode) {
      mode = k.mode
      shift = false
      relayout()
      return
    }
    if (k.action)
      kb$<(a: KeyAction) => void>('handleAction', 'onAction')?.(k.action)
  }

  const clearTimer = (): void => {
    if (press?.timer) {
      clearTimeout(press.timer)
      press.timer = null
    }
  }

  const api: Keyboard = {
    // Its keys type into a field; an agent sets the field instead. A pad
    // walks its keys with its own D-pad focus and presses the one it is on.
    semantics: () => ({
      role: 'editor',
      name: 'keyboard',
      activate: () => api.focusActivate(),
      move: (dx: number, dy: number) => api.focusMove(dx, dy),
      focus: (on: boolean) => {
        if (!on) api.focusClear()
        else if (focusIdx < 0) api.focusMove(0, 0)
      },
      // B held on a key: its choices (accents, punctuation, ?123's digits)
      // as a ring, picked with a stick, as the pointer's hold shows them.
      menu: () => {
        const r = rects[focusIdx]
        const alts = r != null ? holdChoices(r.key) : []
        if (r == null || alts.length === 0) return null
        return {
          title: r.key.label ?? '',
          items: alts.map(menuItem),
          // Each choice acts itself (a sub-ring's choices too).
          handleSelect: () => {},
          // Drawn as the pointer's hold draws it: the key in the middle,
          // its choices at the keys' weight.
          look: {
            centre: r.key.label ?? '',
            fontScale: 1.25,
            fontWeight: w3dTheme.textWeight,
          },
          // As big as the pointer's ring on its own surface, in board units,
          // and on the key (the board's box is the whole board).
          size: keyRingSize(r, alts.length, true),
          at: { x: r.x + r.width / 2, y: r.y + r.height / 2 },
        }
      },
    }),
    el,
    setHost(h: WidgetHost) {
      host = h
    },
    get mode() {
      return mode
    },
    setMode(m: KeyboardMode) {
      mode = m
      relayout()
    },
    layout(w: number) {
      width = w
      relayout()
      return keyboardHeight(keyLayout(mode, shift).length, KH, GAP)
    },
    handle(kind: PointerKind, x: number, y: number) {
      // A pick still blinking acts now, before this press.
      if (kind === 'down') flushBlink()
      else if (blinking != null) return
      if (kind === 'down') {
        /*
        SELF-HEAL FIRST: a fresh down while a gesture is still "live" means the
        previous up never arrived (observed with scene-picked input — a lost up
        left a key tinted, and worse, an orphaned SPACE press had become a caret
        drag, so the NEXT click's up read as "end of drag: type nothing" — the
        mystifying first-click-dead). Flush the stale gesture and process this
        down normally, so a lost up costs nothing rather than wedging the board.
        (`sticky` is not stale state — it is deliberately waiting for this tap.)
        */
        if (press || caretDrag) {
          clearTimer()
          endPressVis()
          if (caretDrag) {
            spaceHint(false)
            caretDrag = null
          }
          closePopup()
          press = null
        }
        // A ring left open by a lifted finger takes the next tap, before any key
        // does — otherwise the accents would be sitting there un-tappable, with the
        // keys behind them stealing the press. A tap on the ring picks by
        // direction (slice gaps included), so a ray's tap on ö is never the key behind.
        if (sticky) {
          // A choice where it is drawn; the middle means the key itself.
          const middle = inHub(sticky.ring, x, y)
          const i = middle ? -1 : accentIndexAt(sticky.ring, x, y, true)
          if (i >= 0) {
            const was = sticky
            const c = was.accents[i]
            sticky = null
            blinkThen(was.ring, i, () => {
              if (!choose(was.rect, c)) closePopup()
            })
            return
          } else {
            // Tapping the key that OPENED the strip types its plain character —
            // you held for the alternatives, changed your mind, and asked for
            // the base letter. Dismiss-only here read as "nothing happens" on a
            // real device. Anywhere ELSE the tap is spent on dismissing rather
            // than also typing whatever was under it, as a popup ought to.
            if (middle || keyAt(rects, x, y) === sticky.rect)
              fireKey(sticky.rect)
          }
          closePopup()
          sticky = null
          return
        }
        const r = keyAt(rects, x, y)
        if (!r) return
        // Focus follows the press, as the table does: the ring lands where you
        // clicked, so Space/Enter or a D-pad can immediately act on it. (First
        // shipped as relocate-only to keep rings out of pointer typing, but on
        // a real device the missing ring read as "focus is broken", and it
        // orphaned the click-then-Space flow — visible beats quiet.)
        focusIdx = rects.indexOf(r)
        paintFocus()
        press = {
          rect: r,
          timer: null,
          accents: [],
          pick: -1,
          ring: null,
          caps: false,
        }
        pressedVis = rects.indexOf(r)
        pressVis(pressedVis, true)
        const alts = holdChoices(r.key)
        if (alts.length > 0) {
          press.timer = setTimeout(() => {
            if (press == null) return
            // Opened under a press still on the key: its middle, the key, is lit.
            openPopup(r, alts)
            press?.ring?.svg.hubLit('pick')
          }, holdMs())
        } else if (r.key.action === 'shift') {
          press.timer = setTimeout(() => {
            if (!press) return
            capsLock = true
            shift = true
            // Mark it so the release does NOT then run `fireKey`, which would
            // read the lock as a tap and turn it straight back off.
            press.caps = true
            relayout()
          }, holdMs())
        } else if (
          r.key.action === 'space' &&
          kb$('handleCaretMove', 'onCaretMove')
        ) {
          /*
          Hold the SPACEBAR and it becomes a caret trackpad — slide to move the
          insertion point. Space is the right home for it: it's the widest key (so
          there's room to travel) and the only one whose long-press has no other
          meaning, unlike a letter's accents.

          It also solves a problem the field can't: tapping to place a caret works
          well with a mouse but is fiddly with a fingertip, and impossible to do
          precisely with a VR ray at distance. Dragging is precise at any scale.

          THE DRAG DELIBERATELY CONTINUES OUTSIDE THE KEY — and outside the keyboard
          entirely — which is how iOS does it and is most of why it feels good: a
          spacebar-width gesture would give you a spacebar's worth of travel. That
          works because `move` is handled off the accumulated dx WITHOUT
          hit-testing, and because a raw `BoxChild` CAPTURES the pointer (see
          widget-box) — the same mechanism the accent picker needed, since its popup
          also opens away from the key you pressed.
          */
          press.timer = setTimeout(() => {
            if (press) {
              caretDrag = { lastX: x, accum: 0, moved: false }
              spaceHint(true)
            }
          }, holdMs())
        }
        return
      }
      if (!press) {
        // A ring left open by a lifted finger lights what the pointer is over.
        if (kind === 'move' && sticky?.ring) {
          // Over the middle (or the key, off the ring), the middle lights:
          // a tap there types the key.
          const i = inHub(sticky.ring, x, y)
            ? -1
            : accentIndexAt(sticky.ring, x, y, true)
          const onKey =
            i < 0 &&
            (inHub(sticky.ring, x, y) || keyAt(rects, x, y) === sticky.rect)
          sticky.ring.svg.hubLit(onKey ? 'pick' : null)
          sticky.ring.svg.highlight(i)
        }
        return
      }
      if (kind === 'move' && caretDrag) {
        // Accumulate travel and emit whole steps, so slow movement still tracks
        // rather than being rounded away.
        caretDrag.accum += x - caretDrag.lastX
        caretDrag.lastX = x
        while (Math.abs(caretDrag.accum) >= CARET_STEP) {
          const dir = caretDrag.accum > 0 ? 1 : -1
          kb$<(d: number) => void>('handleCaretMove', 'onCaretMove')?.(dir)
          caretDrag.accum -= dir * CARET_STEP
          caretDrag.moved = true
        }
        return
      }
      if (kind === 'move') {
        if (press.accents.length > 0) trackPopup(x, y)
        // Sliding off the key before the popup opens cancels the hold — otherwise a
        // scroll-ish drag would pop an accent picker you didn't ask for.
        else if (!onGrown(press.rect, x, y)) clearTimer()
        return
      }
      if (kind === 'up' || kind === 'leave') keyTint(press.rect, false)
      if (kind === 'up' && caretDrag) {
        clearTimer()
        endPressVis()
        spaceHint(false)
        /*
        A drag that MOVED the caret does not also type a space. But a hold that
        never moved it is just a SLOW TAP — and on a headset trigger, an
        ordinary press routinely outlasts the hold timer, so treating it as "a
        drag that went nowhere: type nothing" made the spacebar feel broken
        (space appearing only sometimes, reported from device). No movement, no
        drag — the space types.
        */
        const wasTap = !caretDrag.moved && press && onGrown(press.rect, x, y)
        caretDrag = null
        if (wasTap && press) fireKey(press.rect)
        press = null
        return
      }
      if (kind === 'up') {
        clearTimer()
        // Restore BEFORE fireKey — a shift/mode key relayouts, which rebuilds
        // the cells this index points into.
        endPressVis()
        if (press.accents.length > 0) {
          if (press.pick >= 0) {
            // Slid onto an accent and released — the mouse/VR-ray gesture.
            const was = press
            const c = was.accents[was.pick]
            press = null
            blinkThen(was.ring, was.pick, () => {
              if (!choose(was.rect, c)) closePopup()
            })
            return
          } else {
            /*
            Released WITHOUT having slid onto one — so the popup STAYS OPEN and the
            next tap picks from it.

            On touch this is the whole gesture: you press, the strip appears under
            your fingertip where you cannot see it, and you lift to look. Closing on
            release (and typing the plain letter) made the accents unreachable by
            finger — reported from a real device. Sticky costs nothing for pointer
            users, who slide and never land here.

            Deliberately NOT typing the base character on this release either: you
            asked for the alternatives, so inserting `o` and closing would be
            answering a question you didn't ask. Tap the key again for the plain one.
            */
            sticky = {
              rect: press.rect,
              accents: press.accents,
              ring: press.ring,
            }
          }
        } else if (press.caps) {
          // The hold already did the work; releasing is not also a tap.
        } else if (onGrown(press.rect, x, y)) {
          // A tap RELOCATES focus that is already active, so switching pointer →
          // D-pad resumes from what you touched. It does NOT summon the ring when
          // focus is absent: typing is a stream of taps, and a ring chasing every
          // keystroke is noise. Press feedback (keyTint) is what a tap gets instead.
          if (focusIdx >= 0) {
            focusIdx = rects.indexOf(press.rect)
            paintFocus()
          }
          fireKey(press.rect)
        }
        press = null
        return
      }
      // leave — the gesture was cancelled outright (pointer left the surface, or the
      // host took the capture away). End the caret drag too, or the spacebar stays
      // tinted and the next press resumes a gesture the user abandoned.
      clearTimer()
      endPressVis()
      if (caretDrag) {
        spaceHint(false)
        caretDrag = null
      }
      closePopup()
      press = null
    },
    get focusedKey() {
      return rects[focusIdx] ?? null
    },
    focusMove(dx: number, dy: number) {
      if (focusIdx < 0) {
        // Entering: seed focus at the edge matching the direction of travel —
        // arriving downward (from the field) lands on the top row, not wherever
        // focus happened to be last.
        const kbH = keyboardHeight(keyLayout(mode, shift).length, KH, GAP)
        const ex = dx > 0 ? 0 : dx < 0 ? width : width / 2
        const ey = dy > 0 ? 0 : dy < 0 ? kbH : kbH / 2
        let bestD = Infinity
        for (let i = 0; i < rects.length; i++) {
          const cx = rects[i].x + rects[i].width / 2 - ex
          const cy = rects[i].y + rects[i].height / 2 - ey
          const d = cx * cx + cy * cy
          if (d < bestD) {
            bestD = d
            focusIdx = i
          }
        }
        paintFocus()
        return focusIdx >= 0
      }
      // KeyRects are structurally FlowBoxes, so the box's own D-pad geometry
      // applies unchanged. Null = ran off the edge.
      const next = nearestInDirection(rects, focusIdx, { dx, dy })
      if (next != null) {
        focusIdx = next
        paintFocus()
        return true
      }
      /*
      Off the LEFT or RIGHT edge → wrap within the row rather than escaping.

      Vertical escape is the useful one (up from the top row reaches the field), but
      horizontal escape isn't: rows are ragged, so running off the end of `asdfghjkl`
      would drop you somewhere arbitrary in a neighbouring row — or out of the
      keyboard entirely, which is never what you meant by "right". Wrapping keeps a
      row a closed loop, so holding right walks it and comes back round.
      */
      if (dx !== 0) {
        const row = rects.filter((r) => r.y === rects[focusIdx].y)
        if (row.length > 1) {
          const wrapped = dx > 0 ? row[0] : row[row.length - 1]
          focusIdx = rects.indexOf(wrapped)
          paintFocus()
          return true
        }
      }
      return false
    },
    focusActivate() {
      const r = rects[focusIdx]
      if (r) fireKey(r)
    },
    focusClear() {
      focusIdx = -1
      paintFocus()
    },
  }
  return api
}
