import { afterAll, beforeAll, describe, expect, test } from 'bun:test'
import { Window } from 'happy-dom'

// scene-nav builds a bar menu (tosijs elements), which needs a DOM before
// import. happy-dom's elements take only its own events: Bun's are swapped out
// for this file and put back after it (as bar-menu's test does).
let nav: typeof import('./scene-nav.js')
const g = globalThis as any
const bunEvents = { Event: g.Event, CustomEvent: g.CustomEvent }
afterAll(() => Object.assign(g, bunEvents))
beforeAll(async () => {
  const win = new Window() as any
  g.Event = win.Event
  g.CustomEvent = win.CustomEvent
  g.window ??= win
  for (const k of Object.getOwnPropertyNames(win)) {
    try {
      g[k] ??= win[k]
    } catch {
      /* off-document getters */
    }
  }
  nav = await import('./scene-nav.js')
})

const HERE = 'https://site.test/play/'

describe('the same place', () => {
  test('with or without a trailing slash, index.html, a query or a fragment', () => {
    expect(nav.samePlace('/play', HERE)).toBe(true)
    expect(nav.samePlace('/play/index.html', HERE)).toBe(true)
    expect(nav.samePlace('/play/?level=3#top', HERE)).toBe(true)
    expect(nav.samePlace('https://site.test/play/', HERE)).toBe(true)
  })
  test('another page, or the same path on another site, is not', () => {
    expect(nav.samePlace('/levels/', HERE)).toBe(false)
    expect(nav.samePlace('https://other.test/play/', HERE)).toBe(false)
    expect(nav.samePlace('/', HERE)).toBe(false)
  })
})

describe('places as a menu', () => {
  test('a place with an address goes there by the way given', () => {
    const went: string[] = []
    const options = nav.navOptions(
      [{ label: 'Levels', url: '/levels/' }],
      (url) => went.push(url),
      HERE
    )
    expect(options[0].label).toBe('Levels')
    expect(options[0].checked).toBe(false)
    options[0].handleSelect?.()
    expect(went).toEqual(['/levels/'])
  })
  test('where you are is ticked, and picking it goes nowhere', () => {
    const went: string[] = []
    const options = nav.navOptions(
      [{ label: 'Game', url: '/play/' }],
      (url) => went.push(url),
      HERE
    )
    expect(options[0].checked).toBe(true)
    options[0].handleSelect?.()
    expect(went).toEqual([])
  })
  test('a place that does something does it, and says itself whether it is current', () => {
    let built = 0
    const options = nav.navOptions(
      [{ label: 'build', current: true, handleSelect: () => built++ }],
      () => {
        throw new Error('not an address')
      },
      HERE
    )
    expect(options[0].checked).toBe(true)
    options[0].handleSelect?.()
    expect(built).toBe(1)
  })
  test('places under a place are a list beside it, read when it opens; a rule is a rule', () => {
    const options = nav.navOptions(
      () => [
        { label: 'Demos', places: () => [{ label: 'City', url: '/city/' }] },
        { separator: true },
        { label: 'Game', url: '/play/' },
      ],
      () => {},
      HERE
    )
    expect(options[1]).toEqual({ separator: true })
    expect(options[0].handleSelect).toBeUndefined()
    const under = (options[0].items as () => any[])()
    expect(under.map((o) => o.label)).toEqual(['City'])
  })
})

describe("the page's places", () => {
  test('navigateTo goes the way the page said', () => {
    const went: string[] = []
    const undo = nav.setSceneNavigation({
      places: [],
      navigate: (url) => went.push(url),
    })
    nav.navigateTo('/levels/')
    expect(went).toEqual(['/levels/'])
    undo()
    expect(nav.sceneNavigation()).toBeNull()
  })
  test('a scene gets them on its bar when they are set, and loses them when they go', () => {
    const added: any[] = []
    const host = { append: (n: any) => added.push(n), navigation: 'on' }
    const stop = nav.watchSceneNav(host)
    expect(added.length).toBe(0)
    const undo = nav.setSceneNavigation({
      places: [{ label: 'a', url: '/a/' }],
    })
    expect(added.length).toBe(1)
    expect(added[0].tagName.toLowerCase()).toBe('tosi-b3d-panel')
    let removed = 0
    added[0].remove = () => removed++
    undo()
    expect(removed).toBe(1)
    stop()
  })
  test('a scene that says off has none', () => {
    const added: any[] = []
    const undo = nav.setSceneNavigation({
      places: [{ label: 'a', url: '/a/' }],
    })
    const stop = nav.watchSceneNav({
      append: (n: any) => added.push(n),
      navigation: 'off',
    })
    expect(added.length).toBe(0)
    stop()
    undo()
  })
})
