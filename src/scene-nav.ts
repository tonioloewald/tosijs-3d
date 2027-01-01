/*#
# scene-nav

**Somewhere else to go, on the system bar.** A game has a level editor beside
it, a pinball table has a mode where you build it and one where you play it,
a site has forty demos: `sceneNav` is a button on the bar that lists the
places and takes you to one, flat and in a headset, without leaving the scene
to find a menu.

## Demo

```js
import { b3d, b3dLight, b3dGround, b3dSphere, b3dBox, sceneNav } from 'tosijs-3d'

// Two "modes" of one page, switched in place, and a page to go to.
const ball = b3dSphere({ y: 1, diameter: 1.2, color: '#d9663a' })
const crate = b3dBox({ y: 0.6, width: 1.2, height: 1.2, depth: 1.2, color: '#4f8fd9' })
let mode = 'play'
const scene = b3d(
  { style: 'width: 100%; height: 100%' },
  b3dLight({ intensity: 1 }),
  b3dGround({ width: 20, height: 20, texture: 'checker', textureTiles: 10 }),
  ball,
  sceneNav({
    places: () => [
      { label: 'play the table', icon: 'play', current: mode === 'play', handleSelect: () => show('play') },
      { label: 'build the table', icon: 'settings', current: mode === 'build', handleSelect: () => show('build') },
      { separator: true },
      { label: 'Biped Playground', url: '/playground/' },
    ],
  })
)
// A mode is what is in the scene: the ball to play with, the crate to build.
const show = (next) => {
  mode = next
  const [put, take] = mode === 'play' ? [ball, crate] : [crate, ball]
  take.remove()
  scene.append(put)
}
preview.append(scene)
```
```css
.preview { height: 100%; }
```

The map on the bar opens the list. The first two switch what this scene shows
and tick the one you are in; the last leaves for another page.

## Places

`sceneNav({ places, navigate, icon, title })` returns the bar's button (a
[bar menu](/bar-menu/)): put it in the scene. `places` is a list, or a
function read each time the list opens.

| Field | Default | Description |
| --- | --- | --- |
| `label` | | what the row says |
| `url` | | where it goes: a page of this site, or any address |
| `handleSelect` | | or what it does, in place (show another scene, open an editor) |
| `icon` | | an `svgIcons` name beside the label |
| `places` | | places under it: a list opened beside this one |
| `current` | by its `url` | you are here: it is ticked. A place with a `url` is current when that is this page |
| `separator` | `false` | a rule between groups |

A `url` is gone to by the browser (`location.assign`), unless you say how:
`navigate: (url) => router.go(url)` keeps a single-page app's scene and
session alive.

## For every scene on a page

A site sets its places once and every scene's bar carries them:

```javascript
import { setSceneNavigation } from 'tosijs-3d'

setSceneNavigation({
  places: () => [
    { label: 'Game', url: '/play/' },
    { label: 'Level editor', url: '/levels/' },
    { label: 'Formations', url: '/formations/' },
  ],
})
```

This site does it with its own pages, which is why the map is on every demo
here. A scene that should not have it says `navigation: 'off'`.
`navigateTo(url)` goes somewhere by the page's own way of going, for your own
buttons; the test checklist's **open** uses it.

## In a headset

Going to another page ends the session: a browser keeps one only for the page
that started it. Where the browser hands the session on (Meta's does, for
pages of one site: the `sessiongranted` event), the scene on the page you
arrive at goes straight back in. Elsewhere you arrive flat and press Enter VR
again. A place that is a `handleSelect`, or a `navigate` that swaps content
inside the page, never leaves.
*/
/*{ "parent": "b3d-panel", "order": 32 }*/

import { barMenu, type BarMenu, type BarMenuOption } from './bar-menu.js'

/** Somewhere to go from a scene's system bar. */
export interface NavPlace {
  label?: string
  /** Where it goes: a page of this site, or any address. */
  url?: string
  /** Or what it does, in place. */
  handleSelect?: () => void
  /** An `svgIcons` name beside the label. */
  icon?: string
  /** Places under it. */
  places?: NavPlace[] | (() => NavPlace[])
  /** You are here. Default: its `url` is this page. */
  current?: boolean
  /** A rule between groups. */
  separator?: boolean
}

export interface SceneNavigation {
  places: NavPlace[] | (() => NavPlace[])
  /** Go to an address. Default: the browser does (`location.assign`). */
  navigate?: (url: string) => void
  /** The button's icon (default `map`) and name (default `Go to`). */
  icon?: string
  title?: string
}

/**
 * Are two addresses the same place? The same origin and path, whatever the
 * query and fragment, with or without a trailing slash or `index.html`.
 * `here` is what relative addresses are read against.
 */
export function samePlace(url: string, here: string): boolean {
  const path = (u: URL) =>
    u.pathname.replace(/\/index\.html$/, '/').replace(/\/+$/, '') || '/'
  try {
    const a = new URL(url, here)
    const b = new URL(here)
    return a.origin === b.origin && path(a) === path(b)
  } catch {
    return false
  }
}

const here = (): string =>
  typeof location === 'undefined' ? 'http://localhost/' : location.href

let pageNav: SceneNavigation | null = null
const watchers = new Set<() => void>()

/**
 * The page's places, for every scene on it: each `<tosi-b3d>` puts them on its
 * system bar (unless it says `navigation: 'off'`). Null takes them away.
 * Returns what puts back whatever was set before.
 */
export function setSceneNavigation(nav: SceneNavigation | null): () => void {
  const before = pageNav
  pageNav = nav
  watchers.forEach((fn) => fn())
  return () => {
    pageNav = before
    watchers.forEach((fn) => fn())
  }
}

/** What `setSceneNavigation` was last given. */
export function sceneNavigation(): SceneNavigation | null {
  return pageNav
}

/** Go to an address the way this page goes places (`setSceneNavigation`'s `navigate`, else the browser's). */
export function navigateTo(
  url: string,
  navigate: ((url: string) => void) | undefined = pageNav?.navigate
): void {
  if (navigate != null) navigate(url)
  else if (typeof location !== 'undefined') location.assign(url)
}

/** Places as a bar menu's options: a `url` goes there, the current one is ticked. */
export function navOptions(
  places: NavPlace[] | (() => NavPlace[]),
  navigate?: (url: string) => void,
  at: string = here()
): BarMenuOption[] {
  const list = typeof places === 'function' ? places() : places
  return list.map((p): BarMenuOption => {
    if (p.separator) return { separator: true }
    const current =
      p.current ?? (p.url != null && p.places == null && samePlace(p.url, at))
    const under = p.places
    return {
      label: p.label ?? p.url ?? '',
      ...(p.icon ? { icon: p.icon } : {}),
      ...(under != null
        ? { items: () => navOptions(under, navigate, at) }
        : {
            checked: current,
            handleSelect: () => {
              if (p.handleSelect) p.handleSelect()
              // Already there: nothing to load again.
              else if (p.url != null && !current) navigateTo(p.url, navigate)
            },
          }),
    }
  })
}

/** A system-bar button that lists places to go: put it in the scene. */
export function sceneNav(nav: SceneNavigation): BarMenu {
  return barMenu({
    icon: nav.icon ?? 'map',
    title: nav.title ?? 'Go to',
    layout: 'list',
    options: () => navOptions(nav.places, nav.navigate),
  })
}

/**
 * Keep the page's places (`setSceneNavigation`) on `host`'s bar: added when
 * there are some, changed when they change, taken away when there are none or
 * the host opts out. Returns the way to stop.
 */
export function watchSceneNav(host: {
  append: (...nodes: Node[]) => void
  navigation?: string
}): () => void {
  let menu: BarMenu | null = null
  let shown: SceneNavigation | null = null
  const sync = () => {
    const want = host.navigation === 'off' ? null : pageNav
    if (want === shown) return
    menu?.remove()
    menu = null
    shown = want
    if (want != null) {
      menu = sceneNav(want)
      host.append(menu)
    }
  }
  watchers.add(sync)
  sync()
  return () => {
    watchers.delete(sync)
    menu?.remove()
    menu = null
    shown = null
  }
}

/*
HANDED ON BY THE BROWSER. Arriving from another page of the same site while in
a headset, a browser that supports it (Meta's) fires `sessiongranted` on
`navigator.xr`: this page may start a session without a press. It can fire
before any scene is up, so it is remembered; the first scene ready takes it,
once.
*/
let granted = false
let taken = false
const waiting = new Set<() => void>()
if (typeof navigator !== 'undefined') {
  const xr = (navigator as { xr?: EventTarget }).xr
  xr?.addEventListener?.('sessiongranted', () => {
    granted = true
    const first = waiting.values().next().value as (() => void) | undefined
    if (first != null && !taken) {
      taken = true
      first()
    }
  })
}

/**
 * `enter` is called once if the browser handed this page a headset session
 * from the page before (now, or when it does). Returns the way to stop
 * waiting.
 */
export function whenSessionGranted(enter: () => void): () => void {
  if (granted && !taken) {
    taken = true
    enter()
    return () => {}
  }
  waiting.add(enter)
  return () => waiting.delete(enter)
}
