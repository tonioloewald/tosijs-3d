import { beforeAll, describe, expect, test } from 'bun:test'
import type { RadialItem } from './radial-menu.js'

let radialMenuSvg: typeof import('./radial-menu.js').radialMenuSvg
let radialCrowded: typeof import('./radial-menu.js').radialCrowded
let RADIAL_SIZE: number
let RADIAL_TIP: number

// The drawing needs a document.
beforeAll(async () => {
  const { Window } = await import('happy-dom')
  const win = new Window() as any
  const g = globalThis as any
  g.window ??= win
  for (const k of Object.getOwnPropertyNames(win)) {
    try {
      g[k] ??= win[k]
    } catch {
      /* off-document getters */
    }
  }
  ;({ radialMenuSvg, radialCrowded, RADIAL_SIZE, RADIAL_TIP } = await import(
    './radial-menu.js'
  ))
})

const named = (n: number, icon?: string): RadialItem[] =>
  Array.from({ length: n }, (_, i) => ({ label: `item ${i}`, icon }))
const texts = (svg: SVGSVGElement) =>
  [...svg.querySelectorAll('text')].map((t) => t.textContent ?? '')

describe('a crowded ring', () => {
  test('a few short names are not crowded', () => {
    expect(radialCrowded(named(4))).toBe(false)
    expect(radialCrowded(named(8, 'star'))).toBe(false)
    // The page's own example: five colours, a gated hide, custom set apart.
    expect(
      radialCrowded([
        { label: 'red' },
        { label: 'gold' },
        { label: 'green' },
        { label: 'blue' },
        { label: 'violet' },
        { label: 'hide', gated: true },
        { label: 'custom', icon: 'colorPicker', apart: true },
      ])
    ).toBe(false)
  })

  test('more than eight slices is crowded', () => {
    expect(radialCrowded(named(9, 'star'))).toBe(true)
    // Empty space is not a slice.
    expect(
      radialCrowded([...named(8, 'star'), { label: '', spacer: true }])
    ).toBe(false)
  })

  test('a name that would run over its neighbours is crowded', () => {
    const items = named(8, 'star')
    items[0] = { label: 'Scene navigation and more', icon: 'star' }
    expect(radialCrowded(items)).toBe(true)
    // The same name has room in a ring of two.
    expect(radialCrowded([items[0], { label: 'other', icon: 'star' }])).toBe(
      false
    )
  })

  test('draws icons alone, and names the slice pointed at in the middle', () => {
    const items = named(10, 'star').map((it, i) => ({
      ...it,
      checked: i === 3,
    }))
    const svg = radialMenuSvg(items, { title: 'Tools' })
    expect(svg.compact).toBe(true)
    // Nothing lit: the title and what is current, and no slice's name.
    expect(texts(svg)).toEqual(['Tools', 'item 3'])
    svg.highlight(7)
    expect(texts(svg)).toEqual(['Tools', 'item 7'])
    svg.highlight(-1)
    expect(texts(svg)).toEqual(['Tools', 'item 3'])
  })

  test('a roomy ring keeps its names on its slices, and its middle', () => {
    const items = named(4, 'star').map((it, i) => ({ ...it, checked: i === 1 }))
    const svg = radialMenuSvg(items, { title: 'Tools' })
    expect(svg.compact).toBe(false)
    const before = texts(svg)
    expect(before.filter((t) => t.startsWith('item')).length).toBe(5)
    svg.highlight(2)
    // The middle does not follow the pointer.
    expect(texts(svg)).toEqual(before)
  })

  test('a name with no icon is still drawn, cut short when it must be', () => {
    const items = named(12)
    items[0] = { label: 'An unreasonably long name for one slice' }
    const svg = radialMenuSvg(items)
    const shown = texts(svg)
    expect(shown.some((t) => t.startsWith('An') && t.endsWith('…'))).toBe(true)
    // Pointed at, the middle has it in full (over two lines).
    svg.highlight(0)
    const lines = [...svg.querySelectorAll('tspan')].map((t) => t.textContent)
    expect(lines).toContain('An unreasonably long')
    expect(lines).toContain('name for one slice')
  })

  test('a pick blinking keeps its name', () => {
    const svg = radialMenuSvg(named(10, 'star'))
    svg.highlight(4)
    svg.highlight(-1, -1, true)
    expect(texts(svg)).toContain('item 4')
    svg.highlight(-1)
    svg.highlight(4)
    svg.highlight(-1)
    expect(texts(svg)).not.toContain('item 4')
  })

  test('a caller can force either look', () => {
    expect(radialMenuSvg(named(3, 'star'), { compact: true }).compact).toBe(
      true
    )
    expect(radialMenuSvg(named(12, 'star'), { compact: false }).compact).toBe(
      false
    )
  })
})

describe('the name over a ring a finger is on', () => {
  test('a crowded ring asked for it is taller by its room, and shows it lit', () => {
    const svg = radialMenuSvg(named(10, 'star'), { tip: true })
    expect(svg.head).toBe(RADIAL_TIP)
    expect(svg.viewBox.baseVal.height).toBe(RADIAL_SIZE + RADIAL_TIP)
    expect(svg.viewBox.baseVal.width).toBe(RADIAL_SIZE)
    const tip = () =>
      [...svg.querySelectorAll('g')].find(
        (el) => el.querySelector('rect') != null && el.children.length === 2
      )
    expect(tip()?.getAttribute('display')).toBe('none')
    svg.highlight(2)
    expect(tip()?.getAttribute('display')).toBe('')
    expect(tip()?.querySelector('text')?.textContent).toBe('item 2')
    svg.highlight(-1)
    expect(tip()?.getAttribute('display')).toBe('none')
  })

  test('a roomy ring has no room above it, asked or not', () => {
    const svg = radialMenuSvg(named(4, 'star'), { tip: true })
    expect(svg.head).toBe(0)
    expect(svg.viewBox.baseVal.height).toBe(RADIAL_SIZE)
  })
})
