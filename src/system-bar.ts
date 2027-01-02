/*#
# system-bar

**The scene's system bar: one row of buttons, flat and in a headset.** Flat it
sits centred at the top of the screen; in a headset, ahead of you at the top
of your view (about 20° above the horizon on a Quest 3), where you notice it
without looking for it. The top of the view is yours to set (Headset view, see
view-comfort), and the bar moves with it. It opens the scene's settings panel (the owl),
the panels you put on it (a `<tosi-b3d-panel icon="personStanding" title="Inventory">`
with what it shows inside: it opens centred under the bar, and a bar menu drops
from its own button), and carries Enter or Exit VR and
full screen. One UI, arranged a little differently on each.

It does not re-implement its buttons. It MIRRORS a list of real HTML buttons:
a button that is hidden (by its `hidden` attribute or by a style, such as
`::part(enterVrButton) { display: none }`) is not drawn, one that is disabled
is drawn dimmed and ignores a press, one with `aria-pressed="true"` or
`aria-expanded="true"` is drawn lit (the scene sets it on a panel's button,
the owl included, while that panel shows), its icon and title come along, and a press
calls that button's own `click()` (held for `HOLD_MS`, it gets a `systemhold`
event instead: the scene puts that button's panel back where it started). So entering VR and going full screen keep
their one definition, and both still run inside the press the browser requires
for them. `<tosi-b3d flat-ui="dom">` keeps the HTML ones flat.

## Demo

```js
import { b3d, b3dPanel, barMenu, b3dLight, b3dGround, fitPanel, label3d, select3d } from 'tosijs-3d'
import { tosi } from 'tosijs'

// A phone is narrow enough to run out of room by itself. A wider screen is
// not, so there the bar starts with a limit.
const narrow = window.innerWidth < 500
const { barDemo } = tosi({ barDemo: { most: narrow ? 0 : 4 } })

const panel = (title, icon) => {
  const p = b3dPanel({ icon, title })
  p.svg = fitPanel([label3d({ text: title })], { width: 200 }).svg
  return p
}
const say = document.createElement('p')
say.textContent = 'The weather is clear.'
preview.append(
  b3d(
    {
      barMax: barDemo.most,
      panelTitle: 'System bar',
      scenePanel: () => [
        select3d({
          label: 'buttons',
          value: barDemo.most,
          options: [
            { label: 'as many as fit', value: 0 },
            { label: 'at most 4', value: 4 },
            { label: 'at most 5', value: 5 },
          ],
        }),
      ],
    },
    b3dLight({ intensity: 1 }),
    b3dGround({ width: 20, height: 20, texture: 'checker', textureTiles: 10 }),
    panel('Inventory', 'copy'),
    panel('Map', 'map'),
    panel('Snapshots', 'camera'),
    panel('Clock', 'clock'),
    panel('Links', 'link'),
    panel('Tools', 'scissors'),
    barMenu({
      icon: 'sun',
      title: 'Weather',
      layout: 'list',
      value: 'clear',
      options: ['clear', 'rain', 'storm'],
      handleChange: (v) => {
        say.textContent = `The weather is ${v}.`
      },
    })
  ),
  say
)
```
```css
.preview { display: flex; flex-direction: column; }
tosi-b3d { flex: 1; }
p { margin: 4px 8px; }
```

This scene has six panels and a weather menu as well as its own buttons, more
than its bar has room for, so the rest are under **More** (the three dots).
Press it, open a panel from the list, and pick the weather from the submenu
beside it. On a phone the bar shows as many as fit; on a wider screen, where
they all would, it is allowed four. The owl's panel changes the limit.

## When they do not all fit

A bar has room for so many buttons: as many as the canvas is wide (eight on
a phone held upright), as many as the view is wide in a headset, or the
scene's own limit, `<tosi-b3d bar-max="5">`, for a bar that should read as a
native tab bar does. Past that, the bar shows the ones that fit and a
**More** button (three dots) in place of the first that did not. More opens
a list of the rest, each with its icon and name: a panel's row opens it (and
is ticked while it shows), an action's row does it, and a bar menu's row
opens its choices beside the list, as a submenu.

The buttons are kept in their order, so a page decides what matters by what
it puts first. The scene's own way into its settings and into or out of VR
stay on the bar whatever else has to go (`data-bar-keep` on a button says
so). A button under More that asks for a look (a notification arriving at
the bell) lights More. Holding D-pad up still opens every button as a ring.

```javascript
import { systemBar } from 'tosijs-3d/system-bar'

const bar = systemBar([gearButton, vrButton, fullscreenButton])
// bar.svg: give it to a frame panel (its handlePointer is on it)
// bar.dispose(): stop watching the buttons

// With a limit: `fit` is how many it has room for now, `more` the button
// that stands for the rest (made when first needed), and `bar.overflow` the
// buttons it left out. Call `bar.refit()` when the room changes.
const few = systemBar(buttons, { fit: () => 5, more: () => moreButton })
```

`barOverflow(keep, fit)` is the rule alone, pure: which buttons show, which
do not, and where More goes. `barRoom(width)` is how many buttons a bar that
wide has room for.
*/
/*{ "parent": "b3d-panel", "order": 30 }*/

import { svgElements } from 'tosijs'
import type { PointerKind } from './box.js'
import { panelRim } from './panel-rim.js'
import { iconExists, iconGlyph } from './svg-icons.js'

/** Is `b` set to `display: none` by a style (its own, or the page's)? */
function styledAway(b: HTMLElement): boolean {
  if (!b.isConnected) return b.style.display === 'none'
  return getComputedStyle(b).display === 'none'
}

/** Does the bar show `b` (not hidden by its attribute or a style)? */
export function barShows(b: HTMLElement): boolean {
  return !b.hidden && !styledAway(b)
}

/*
A button, the space between two, and the space between the outline and the
buttons: the same space, so the row reads as one even strip. Tonio: "halve
the space between the icon buttons … but add the same between the border
and the buttons". PAD starts inside the outline, which is drawn inset.
*/
export const BAR_BUTTON = 40
export const BAR_GAP = 3
// The room a 4-unit rim took, kept when the rim thinned, so the bar and every
// layout under it keep their size.
export const BAR_PAD = 4 + BAR_GAP
/** The bar's height in its own units (a CSS pixel each, flat). */
export const BAR_HEIGHT = BAR_PAD * 2 + BAR_BUTTON
const SIZE = BAR_BUTTON
const GAP = BAR_GAP
const PAD = BAR_PAD
/** How long a press is held before it is a `systemhold` instead of a click (ms). */
export const HOLD_MS = 600
/**
 * A button asking to be looked at: its `data-attention` attribute (the scene
 * blinks it for `panel.attention()`), drawn in this fill on both bars.
 */
export const ATTENTION_FILL = 'rgba(255,190,60,0.8)'

/** Which buttons a bar with too little room shows (`barOverflow`). */
export interface BarOverflow {
  /** The buttons it shows, as indices, in order. */
  shown: number[]
  /** The ones it leaves to More, in order. */
  rest: number[]
  /** Where More goes among `shown` (an index into it), or -1: all fit. */
  moreAt: number
}

/**
 * Which of a bar's buttons show when it has room for `fit` of them. `keep`
 * has one entry per button, in order: true for one that stays on the bar
 * whatever else has to go.
 *
 * All of them, when they fit. Otherwise one place is More's, the kept ones
 * take theirs first, and the others fill what is left IN ORDER, so what a
 * page puts first is what stays (a native tab bar's rule: the first four,
 * then More). More stands where the first button that did not fit was, so
 * the ones after it (Enter VR, at the end) keep their place.
 */
export function barOverflow(keep: readonly boolean[], fit: number): BarOverflow {
  const n = keep.length
  const all = Array.from({ length: n }, (_, i) => i)
  if (!(n > fit)) return { shown: all, rest: [], moreAt: -1 }
  const room = Math.max(0, Math.floor(fit) - 1)
  const take = new Set<number>()
  for (const wanted of [true, false])
    for (const i of all)
      if (keep[i] === wanted && take.size < room) take.add(i)
  const shown = all.filter((i) => take.has(i))
  const rest = all.filter((i) => !take.has(i))
  return { shown, rest, moreAt: shown.filter((i) => i < rest[0]).length }
}

/**
 * How many buttons a bar `across` units wide has room for (its own units: a
 * CSS pixel flat). The bar's to say, since it is the bar's drawing: a caller
 * measures the room it has and asks.
 */
export function barRoom(across: number): number {
  return Math.max(0, Math.floor((across - 2 * PAD + GAP) / (SIZE + GAP)))
}

export interface SystemBarOptions {
  /** How many buttons the bar has room for, read on each build. Default: all. */
  fit?: () => number
  /**
   * The button that stands for the ones that do not fit (More), asked for
   * when first needed. It is not one of the bar's `buttons`, and is drawn
   * only while some do not fit. Without it nothing is left out.
   */
  more?: () => HTMLButtonElement | null
  /** Told which buttons do not fit, each time that changes. */
  handleOverflow?: (rest: HTMLButtonElement[]) => void
}

export interface SystemBar {
  /** The toolbar's SVG, with `handlePointer` for a frame panel to route to. */
  svg: SVGSVGElement
  /** How many buttons it is showing (0: nothing to show). */
  readonly count: number
  /** The buttons that did not fit: More's list. */
  readonly overflow: readonly HTMLButtonElement[]
  /** The room may have changed (`fit`): draw again if it has. True if it did. */
  refit: () => boolean
  /** The button a gamepad has focus on (-1: none). */
  readonly padFocus: number
  /** Give the gamepad's focus to button `i` (-1 clears it). */
  setPadFocus: (i: number) => void
  /** Step the gamepad's focus along the bar; false off either end. */
  padMove: (dx: number) => boolean
  /** Press the focused button, as a click. */
  padActivate: () => void
  /**
   * Where `button` is drawn along the bar: the middle of its circle, in the
   * bar's own units from its left (its viewBox, one unit a CSS pixel flat);
   * null when the bar is not showing it. A bar menu opens under it.
   */
  buttonCentre: (button: HTMLButtonElement) => number | null
  dispose: () => void
}

/** The attributes of a button the bar draws from: a change to one draws it again. */
const WATCHED = {
  attributes: true,
  attributeFilter: [
    'hidden',
    'disabled',
    'title',
    'aria-label',
    'style',
    'class',
    'part',
    'data-attention',
    'aria-pressed',
    'aria-expanded',
    'data-bar-keep',
  ],
  childList: true,
}

/** Mirror `buttons` as an SVG toolbar: what shows, what is enabled, and a press is their click. */
export function systemBar(
  buttons: HTMLButtonElement[],
  options: SystemBarOptions = {}
): SystemBar {
  const { svg, g, rect, title } = svgElements
  const root = svg({
    xmlns: 'http://www.w3.org/2000/svg',
    // Hover lights a button and goes: the texture keeps its pictures.
    'data-texture-cache': '',
  }) as unknown as SVGSVGElement
  let shown: HTMLButtonElement[] = []
  let overflow: HTMLButtonElement[] = []
  let fitWas = Infinity
  let moreWatched: HTMLButtonElement | null = null
  let pressed = -1
  let hover = -1
  let padFocus = -1

  // What shows, what is enabled and the icon all live on the HTML buttons.
  // (`build` is a function declaration below: an observer may call it at once.)
  const watch = new MutationObserver(() => build())

  const indexAt = (x: number, y: number) => {
    if (y < PAD || y > PAD + SIZE) return -1
    const i = Math.floor((x - PAD) / (SIZE + GAP))
    const within = x - PAD - i * (SIZE + GAP)
    return i >= 0 && i < shown.length && within <= SIZE ? i : -1
  }

  function build(): void {
    // Hidden by the attribute, or by the page's own styling (a
    // `::part(enterVrButton) { display: none }` should hide it here too).
    shown = buttons.filter(barShows)
    // More of them than there is room for: the rest are More's.
    fitWas = options.fit?.() ?? Infinity
    let rest: HTMLButtonElement[] = []
    if (shown.length > fitWas) {
      const more = options.more?.() ?? null
      if (more != null) {
        const all = shown
        const plan = barOverflow(
          all.map((b) => b.hasAttribute('data-bar-keep')),
          fitWas
        )
        shown = plan.shown.map((i) => all[i])
        rest = plan.rest.map((i) => all[i])
        shown.splice(plan.moreAt, 0, more)
        // Lit while its list shows, as any button: watched like the others.
        if (more !== moreWatched) {
          moreWatched = more
          watch.observe(more, WATCHED)
        }
      }
    }
    if (
      rest.length !== overflow.length ||
      rest.some((b, i) => b !== overflow[i])
    ) {
      overflow = rest
      options.handleOverflow?.(rest)
    }
    const w = shown.length
      ? PAD * 2 + shown.length * SIZE + (shown.length - 1) * GAP
      : 1
    const h = PAD * 2 + SIZE
    root.setAttribute('viewBox', `0 0 ${w} ${h}`)
    root.setAttribute('width', String(w))
    root.setAttribute('height', String(h))
    root.textContent = ''
    // The lozenge behind them, and the outline every panel wears (heavier
    // than the HTML lozenge's hairline: it is drawn into a texture and seen
    // smaller than its pixels).
    root.append(
      rect({
        x: 0,
        y: 0,
        width: w,
        height: h,
        rx: h / 2,
        fill: 'rgba(20,24,32,0.72)',
      }),
      panelRim(w, h, h / 2)
    )
    shown.forEach((b, i) => {
      const x = PAD + i * (SIZE + GAP)
      const lit = !b.disabled && (i === pressed || i === hover)
      const ringed = i === padFocus
      // A toggle that is on (its panel showing): lit until it is off.
      const on =
        !b.disabled &&
        (b.getAttribute('aria-pressed') === 'true' ||
          b.getAttribute('aria-expanded') === 'true')
      /*
      A NAMED ICON IS DRAWN BY NAME (a system panel's button says which in
      `data-icon`): a composed one (`rotateCcw` is `rotateCw` flipped) carries
      its turn as a CSS transform, which a texture's copy does not keep, and
      it drew empty. `iconGlyph` applies the turn as an SVG transform.
      */
      const named = b.dataset.icon
      const glyph =
        named && iconExists(named)
          ? iconGlyph(named, {
              color: '#e8eef8',
              size: SIZE - 16,
              x: x + 8,
              y: PAD + 8,
            })
          : null
      const icon =
        glyph == null
          ? (b.querySelector('svg')?.cloneNode(true) as SVGSVGElement)
          : null
      if (icon) {
        icon.setAttribute('x', String(x + 8))
        icon.setAttribute('y', String(PAD + 8))
        icon.setAttribute('width', String(SIZE - 16))
        icon.setAttribute('height', String(SIZE - 16))
        // The page's stylesheet does not reach a texture: say the colour here.
        icon.setAttribute('color', '#e8eef8')
        icon.style.removeProperty('height')
      }
      // Icons first, but never nameless: the button's name rides along as
      // the SVG's own <title> (a texture does not draw it; everything else
      // reads it). See UI-DESIGN-NOTES → "Icons first".
      const name = b.title || b.getAttribute('aria-label') || ''
      root.append(
        g(
          { opacity: b.disabled ? '0.35' : '1' },
          ...(name ? [title(name)] : []),
          rect({
            x,
            y: PAD,
            width: SIZE,
            height: SIZE,
            rx: SIZE / 2,
            // (More asks for a look when a button under it does.)
            fill: (
              b.hasAttribute('data-attention') ||
              (b === moreWatched &&
                overflow.some((o) => o.hasAttribute('data-attention')))
            )
              ? ATTENTION_FILL
              : lit
              ? 'rgba(74,158,255,0.55)'
              : on
              ? 'rgba(74,158,255,0.35)'
              : 'rgba(255,255,255,0.06)',
          }),
          ...(glyph ? [glyph] : icon ? [icon] : []),
          // The gamepad's focus: a ring, so it reads apart from a hover.
          ...(ringed
            ? [
                rect({
                  x: x + 1.5,
                  y: PAD + 1.5,
                  width: SIZE - 3,
                  height: SIZE - 3,
                  rx: SIZE / 2 - 1.5,
                  fill: 'none',
                  stroke: '#ffd25a',
                  'stroke-width': 3,
                }),
              ]
            : [])
        )
      )
    })
  }

  /*
  PRESS AND HOLD is a second verb: the button gets a `systemhold` event
  instead of its click (the scene puts that button's panel back where it
  started). Fired while still held, so it answers without waiting for the
  release; the release is then nothing.
  */
  let holdTimer: ReturnType<typeof setTimeout> | null = null
  const stopHold = () => {
    if (holdTimer != null) clearTimeout(holdTimer)
    holdTimer = null
  }
  const handlePointer = (kind: PointerKind, x: number, y: number) => {
    const i = kind === 'leave' ? -1 : indexAt(x, y)
    if (kind !== 'down' && i !== pressed) stopHold()
    if (kind === 'down') {
      pressed = i
      stopHold()
      if (i >= 0 && !shown[i].disabled) {
        const b = shown[i]
        holdTimer = setTimeout(() => {
          holdTimer = null
          if (shown[pressed] !== b) return
          pressed = -1
          b.dispatchEvent(new CustomEvent('systemhold'))
          build()
        }, HOLD_MS)
      }
    } else if (kind === 'up') {
      stopHold()
      // A press is down and up on the same button, as a click is.
      if (i >= 0 && i === pressed && !shown[i].disabled) shown[i].click()
      pressed = -1
    } else if (kind === 'leave') pressed = -1
    if (i !== hover || kind !== 'move') {
      hover = i
      build()
    }
  }
  ;(root as unknown as { handlePointer: typeof handlePointer }).handlePointer =
    handlePointer

  for (const b of buttons) watch.observe(b, WATCHED)
  build()

  return {
    svg: root,
    get count() {
      return shown.length
    },
    get overflow() {
      return overflow
    },
    refit() {
      if ((options.fit?.() ?? Infinity) === fitWas) return false
      build()
      return true
    },
    buttonCentre(button) {
      const i = shown.indexOf(button)
      return i < 0 ? null : PAD + i * (SIZE + GAP) + SIZE / 2
    },
    get padFocus() {
      return padFocus
    },
    setPadFocus(i) {
      const next = i < 0 ? -1 : Math.min(i, shown.length - 1)
      if (next !== padFocus) {
        padFocus = next
        build()
      }
    },
    padMove(dx) {
      if (shown.length === 0) return false
      let i = padFocus < 0 ? (dx < 0 ? shown.length : -1) : padFocus
      do i += dx
      while (i >= 0 && i < shown.length && shown[i].disabled)
      if (i < 0 || i >= shown.length) return false
      padFocus = i
      build()
      return true
    },
    padActivate() {
      const b = shown[padFocus]
      if (b != null && !b.disabled) b.click()
    },
    dispose() {
      stopHold()
      watch.disconnect()
    },
  }
}
